import { count, eq } from 'drizzle-orm';
import {
  ADMIN_DEPARTMENTS,
  GRANULAR_ADMIN_PERMISSIONS,
  LEGACY_ALL_ADMIN_PERMISSIONS,
  normalizeEmail,
} from '../lib/authDomain.ts';
import { db } from './index.ts';
import {
  adminDepartments,
  adminPermissions,
  adminProfiles,
  adminUserPermissions,
  authorProfiles,
  customerProfiles,
  customers,
  manuscripts,
  permissions,
  rolePermissions,
  roles,
  users,
  writerProfiles,
} from './schema.ts';

function slugifyCode(prefix: string, id: number): string {
  return `${prefix}-${String(id).padStart(4, '0')}`;
}

export async function ensureAuthFoundationAndMigrate(): Promise<void> {
  // 1. Seed 6 canonical Admin Departments
  for (const dept of ADMIN_DEPARTMENTS) {
    const [existingDept] = await db
      .select()
      .from(adminDepartments)
      .where(eq(adminDepartments.code, dept.code))
      .limit(1);
    if (!existingDept) {
      await db
        .insert(adminDepartments)
        .values({
          code: dept.code,
          name: dept.name,
          description: dept.description,
          defaultPermissionCodes: dept.defaultPermissions,
          isActive: true,
        })
        .onConflictDoNothing();
    }
  }

  // 2. Seed granular Admin Permissions
  for (const perm of GRANULAR_ADMIN_PERMISSIONS) {
    const [existingPerm] = await db
      .select()
      .from(adminPermissions)
      .where(eq(adminPermissions.code, perm.code))
      .limit(1);
    if (!existingPerm) {
      await db
        .insert(adminPermissions)
        .values({
          code: perm.code,
          module: perm.module,
          action: perm.action,
          description: perm.description,
        })
        .onConflictDoNothing();
    }
  }

  // 3. Ensure legacy permissions table includes all legacy codes (for existing /api/admin/roles compatibility)
  const existingLegacyPerms = await db.select().from(permissions);
  const existingLegacyCodes = new Set(existingLegacyPerms.map((p) => p.code));
  for (const code of LEGACY_ALL_ADMIN_PERMISSIONS) {
    if (!existingLegacyCodes.has(code)) {
      const [resource, action] = code.split(':');
      await db
        .insert(permissions)
        .values({
          code,
          resource: resource || 'system',
          action: action || 'manage',
          description: `Izin operasional ${code}`,
        })
        .onConflictDoNothing();
    }
  }

  // Ensure SUPERADMIN & WRITER legacy role rows exist for backwards compatibility
  const roleSeeds = [
    { code: 'SUPERADMIN', name: 'Superadmin', description: 'Otoritas penuh platform PT Lintas Menara Nalar.' },
    { code: 'ADMIN', name: 'Admin Operasional', description: 'Administrator operasional sesuai divisi & permission.' },
    { code: 'WRITER', name: 'Penulis Resmi (Writer)', description: 'Akun penulis terkurasi untuk pengajuan naskah dan royalti.' },
    { code: 'CUSTOMER', name: 'Pelanggan (Customer)', description: 'Akun pelanggan toko buku & layanan Limena Karya.' },
  ];
  for (const r of roleSeeds) {
    await db.insert(roles).values(r).onConflictDoNothing();
  }

  const allDepts = await db.select().from(adminDepartments);
  const allLegacyUsers = await db.select().from(users);
  const allManuscripts = await db.select().from(manuscripts);
  const allAuthorProfiles = await db.select().from(authorProfiles);
  const allCustomers = await db.select().from(customers);

  // 4. Safely migrate existing/legacy accounts WITHOUT deleting data or merging Customer + Writer
  for (const u of allLegacyUsers) {
    const normalized = normalizeEmail(u.email);
    const hasNormalizedDiff = normalized !== u.email;
    const rawRole = (u.role || 'CUSTOMER').toUpperCase();
    const rawType = (u.accountType || '').toUpperCase();

    // Determine canonical account type safely
    let nextType = rawType;
    let nextRole = rawRole;
    let requiresReview = Boolean(u.requiresReview);
    let migrationNote = u.migrationNote;

    if (
      !nextType ||
      !['CUSTOMER', 'WRITER', 'ADMIN', 'SUPERADMIN'].includes(nextType) ||
      (rawRole === 'AUTHOR' && nextType === 'CUSTOMER') ||
      ((rawRole === 'ADMIN' || rawRole === 'EDITOR') && nextType === 'CUSTOMER')
    ) {
      if (rawRole === 'SUPERADMIN') {
        nextType = 'SUPERADMIN';
        nextRole = 'ADMIN';
      } else if (rawRole === 'ADMIN') {
        nextType = 'ADMIN';
        nextRole = 'ADMIN';
        requiresReview = true;
        migrationNote =
          migrationNote ?? 'Migrasi dari akun ADMIN lama; verifikasi divisi dan aktifkan 2FA.';
      } else if (rawRole === 'EDITOR') {
        nextType = 'ADMIN';
        nextRole = 'EDITOR';
        requiresReview = true;
        migrationNote =
          migrationNote ?? 'Migrasi dari akun EDITOR lama ke Admin Editorial.';
      } else if (rawRole === 'AUTHOR') {
        nextType = 'WRITER';
        nextRole = 'AUTHOR';
      } else {
        // Legacy 'USER' or 'CUSTOMER' -> strictly CUSTOMER, never auto-promoted to WRITER/ADMIN
        nextType = 'CUSTOMER';
        nextRole = 'CUSTOMER';
        const hadLegacyManuscripts = allManuscripts.some((m) => m.authorUserId === u.id);
        if (hadLegacyManuscripts) {
          requiresReview = true;
          migrationNote =
            migrationNote ??
            'Akun Customer terdeteksi memiliki naskah lama; buatkan akun Writer terpisah jika diperlukan.';
        }
      }
    }

    const nextStatus = u.accountStatus || (u.isActive ? 'ACTIVE' : 'INACTIVE');
    const needsUpdate =
      hasNormalizedDiff ||
      u.accountType !== nextType ||
      u.role !== nextRole ||
      u.accountStatus !== nextStatus ||
      requiresReview !== Boolean(u.requiresReview) ||
      migrationNote !== u.migrationNote;

    if (needsUpdate) {
      await db
        .update(users)
        .set({
          email: normalized,
          accountType: nextType,
          role: nextRole,
          accountStatus: nextStatus,
          emailVerifiedAt: u.emailVerifiedAt ?? (nextStatus === 'ACTIVE' ? u.createdAt : null),
          requiresReview,
          migrationNote: migrationNote ?? null,
        })
        .where(eq(users.id, u.id));
    }

    // Ensure normalized profile record exists per account type
    if (nextType === 'CUSTOMER') {
      const [cp] = await db
        .select()
        .from(customerProfiles)
        .where(eq(customerProfiles.userId, u.id))
        .limit(1);
      if (!cp) {
        const legacyCust = allCustomers.find((c) => c.userId === u.id);
        await db
          .insert(customerProfiles)
          .values({
            userId: u.id,
            customerCode: slugifyCode('CUST', u.id),
            organizationName: legacyCust?.organizationName ?? null,
            billingAddress: legacyCust?.billingAddress ?? null,
            address: legacyCust?.billingAddress ?? null,
            taxId: legacyCust?.taxId ?? null,
          })
          .onConflictDoNothing();
      }
    } else if (nextType === 'WRITER') {
      const [wp] = await db
        .select()
        .from(writerProfiles)
        .where(eq(writerProfiles.userId, u.id))
        .limit(1);
      if (!wp) {
        const ap = allAuthorProfiles.find((a) => a.userId === u.id);
        await db
          .insert(writerProfiles)
          .values({
            userId: u.id,
            writerCode: slugifyCode('WRT', u.id),
            penName: ap?.penName ?? u.name,
            expertise: ap?.expertise ?? 'Penulisan & Kurasi Editorial',
            biography: ap?.biography ?? u.bio ?? null,
            affiliation: ap?.affiliation ?? null,
            education: ap?.education ?? null,
            occupation: ap?.occupation ?? null,
            writingExperience: ap?.writingExperience ?? null,
            cooperationStatus: nextStatus === 'ACTIVE' ? 'ACTIVE' : 'CANDIDATE',
            royaltyBankName: ap?.royaltyBankName ?? null,
            royaltyAccountNumber: ap?.royaltyAccountNumber ?? null,
            npwp: ap?.npwp ?? null,
            activatedAt: nextStatus === 'ACTIVE' ? u.createdAt : null,
          })
          .onConflictDoNothing();
      }
    } else if (nextType === 'ADMIN') {
      const [ap] = await db
        .select()
        .from(adminProfiles)
        .where(eq(adminProfiles.userId, u.id))
        .limit(1);
      const deptCode = nextRole === 'EDITOR' ? 'ADMIN_EDITORIAL' : 'ADMIN_OPERASIONAL';
      const dept = allDepts.find((d) => d.code === deptCode);
      if (!ap) {
        await db
          .insert(adminProfiles)
          .values({
            userId: u.id,
            adminCode: slugifyCode('ADM', u.id),
            departmentId: dept?.id ?? null,
            departmentCode: deptCode,
            jobTitle: dept?.name ?? 'Admin Operasional',
            activatedAt: nextStatus === 'ACTIVE' ? u.createdAt : null,
          })
          .onConflictDoNothing();
      }

      const existingPermsCount = await db
        .select({ value: count() })
        .from(adminUserPermissions)
        .where(eq(adminUserPermissions.userId, u.id));
      if (Number(existingPermsCount[0]?.value ?? 0) === 0 && dept) {
        for (const pCode of dept.defaultPermissionCodes ?? []) {
          const def = GRANULAR_ADMIN_PERMISSIONS.find((p) => p.code === pCode);
          if (def) {
            await db
              .insert(adminUserPermissions)
              .values({
                userId: u.id,
                permissionCode: def.code,
                module: def.module,
                action: def.action,
              })
              .onConflictDoNothing();
          }
        }
      }
    }
  }

  // Ensure all legacy admin role permissions include every legacy permission
  const [adminRoleRow] = await db.select().from(roles).where(eq(roles.code, 'ADMIN')).limit(1);
  if (adminRoleRow) {
    const allPermsRows = await db.select().from(permissions);
    for (const p of allPermsRows) {
      await db
        .insert(rolePermissions)
        .values({ roleId: adminRoleRow.id, permissionId: p.id })
        .onConflictDoNothing();
    }
  }
}
