import crypto from 'node:crypto';
import type { Request } from 'express';
import { and, count, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  adminDepartments,
  adminPermissions,
  adminProfiles,
  adminUserPermissions,
  authorProfiles,
  customerProfiles,
  loginSessions,
  superadminProfiles,
  users,
  writerInvitations,
  writerProfiles,
} from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import {
  ADMIN_DEPARTMENTS,
  GRANULAR_ADMIN_PERMISSIONS,
  normalizeEmail,
  resolveAccountType,
  resolveLegacyRoleForAccountType,
  validatePasswordStrength,
  type AccountStatus,
  type AccountType,
  type AdminDepartmentCode,
} from '../../lib/authDomain.ts';
import { AppError, ForbiddenError, NotFoundError } from '../../lib/errors.ts';
import { recordAuditLog } from '../middleware/security.ts';
import { hashPassword } from '../utils/password.ts';
import { generateOneTimeToken, hashOneTimeToken } from '../utils/token.ts';
import { sanitizePublicUser } from './auth.service.ts';

function slugifyAuthor(text: string, suffixId?: number): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return suffixId ? `${base || 'penulis'}-${suffixId}` : base || 'penulis';
}

export async function listAdminDepartmentsAndPermissions() {
  await ensureSeeded();
  const [depts, perms] = await Promise.all([
    db.select().from(adminDepartments).orderBy(adminDepartments.code),
    db.select().from(adminPermissions).orderBy(adminPermissions.module, adminPermissions.action),
  ]);
  return {
    departments: depts,
    permissions: perms,
  };
}

export async function listManagedUsers(opts?: {
  accountType?: AccountType;
  requiresReviewOnly?: boolean;
}) {
  await ensureSeeded();
  const [
    allUsers,
    allCustomers,
    allWriters,
    allAdmins,
    allSuperadmins,
    allUserPerms,
    allInvites,
  ] = await Promise.all([
    db.select().from(users).where(isNull(users.deletedAt)).orderBy(desc(users.createdAt)),
    db.select().from(customerProfiles),
    db.select().from(writerProfiles),
    db.select().from(adminProfiles),
    db.select().from(superadminProfiles),
    db.select().from(adminUserPermissions),
    db.select().from(writerInvitations).orderBy(desc(writerInvitations.createdAt)),
  ]);

  const filtered = allUsers.filter((u) => {
    const t = resolveAccountType(u);
    if (opts?.accountType && t !== opts.accountType) return false;
    if (opts?.requiresReviewOnly && !u.requiresReview) return false;
    return true;
  });

  return filtered.map((u) => {
    const t = resolveAccountType(u);
    const adminProf = allAdmins.find((a) => a.userId === u.id) ?? null;
    const writerProf = allWriters.find((w) => w.userId === u.id) ?? null;
    const customerProf = allCustomers.find((c) => c.userId === u.id) ?? null;
    const superProf = allSuperadmins.find((s) => s.userId === u.id) ?? null;
    const perms = allUserPerms
      .filter((p) => p.userId === u.id)
      .map((p) => p.permissionCode);
    const latestInvite = allInvites.find((inv) => inv.userId === u.id) ?? null;

    return {
      ...sanitizePublicUser(u, { departmentCode: adminProf?.departmentCode ?? null }),
      migrationNote: u.migrationNote,
      customerProfile: customerProf,
      writerProfile: writerProf,
      adminProfile: adminProf,
      superadminProfile: superProf,
      granularPermissions: t === 'SUPERADMIN'
        ? GRANULAR_ADMIN_PERMISSIONS.map((p) => p.code)
        : perms,
      latestInvitation: latestInvite
        ? {
            id: latestInvite.id,
            status: latestInvite.status,
            invitationType: latestInvite.invitationType,
            expiresAt: latestInvite.expiresAt,
            sentAt: latestInvite.sentAt,
            acceptedAt: latestInvite.acceptedAt,
          }
        : null,
    };
  });
}

export async function createWriterAccount(
  input: {
    name: string;
    email: string;
    penName?: string;
    phone?: string | null;
    expertise?: string | null;
    genreFocus?: string | null;
    affiliation?: string | null;
    biography?: string | null;
    cooperationStatus?: 'CANDIDATE' | 'ACTIVE' | 'CONTRACTED';
  },
  actorUserId: number,
  req?: Request,
) {
  await ensureSeeded();
  const normalizedEmail = normalizeEmail(input.email);

  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing) {
    const existingType = resolveAccountType(existing);
    if (existingType === 'CUSTOMER') {
      throw new AppError(
        'Email ini sudah terdaftar sebagai akun Customer. Sesuai kebijakan pemisahan akun LIMENA, akun Writer wajib menggunakan alamat email yang berbeda.',
        409,
        'EMAIL_BELONGS_TO_CUSTOMER',
      );
    }
    throw new AppError(
      'Alamat email ini sudah digunakan oleh akun lain pada sistem LIMENA.',
      409,
      'EMAIL_ALREADY_EXISTS',
    );
  }

  const uid = `wrt-${crypto.randomUUID()}`;
  const { rawToken, tokenHash } = generateOneTimeToken();
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72 hours
  const penName = (input.penName || input.name).trim();

  const created = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        name: input.name.trim(),
        phone: input.phone?.trim() || null,
        bio: input.biography?.trim() || null,
        passwordHash: null,
        role: 'AUTHOR',
        accountType: 'WRITER',
        accountStatus: 'INVITATION_SENT',
        createdByUserId: actorUserId,
        isActive: true,
      })
      .returning();

    const [writerProfile] = await tx
      .insert(writerProfiles)
      .values({
        userId: user.id,
        writerCode: `WRT-${String(user.id).padStart(4, '0')}`,
        penName,
        expertise: input.expertise?.trim() || null,
        genreFocus: input.genreFocus?.trim() || null,
        biography: input.biography?.trim() || null,
        affiliation: input.affiliation?.trim() || null,
        cooperationStatus: input.cooperationStatus || 'CANDIDATE',
        recruitedByUserId: actorUserId,
      })
      .returning();

    await tx.insert(authorProfiles).values({
      userId: user.id,
      slug: slugifyAuthor(penName, user.id),
      penName,
      expertise: input.expertise?.trim() || null,
      biography: input.biography?.trim() || null,
      affiliation: input.affiliation?.trim() || null,
      phone: input.phone?.trim() || null,
    });

    const [invitation] = await tx
      .insert(writerInvitations)
      .values({
        userId: user.id,
        invitationType: 'WRITER',
        email: normalizedEmail,
        tokenHash,
        status: 'INVITATION_SENT',
        expiresAt,
        sentAt: new Date(),
        createdByUserId: actorUserId,
        metadata: { penName, expertise: input.expertise ?? null },
      })
      .returning();

    return { user, writerProfile, invitation };
  });

  await recordAuditLog({
    actorUserId,
    action: 'WRITER_ACCOUNT_CREATED',
    entityType: 'USER',
    entityId: created.user.id,
    req,
    metadata: {
      email: created.user.email,
      writerCode: created.writerProfile.writerCode,
      invitationId: created.invitation.id,
    },
  });

  return {
    user: sanitizePublicUser(created.user),
    writerProfile: created.writerProfile,
    invitation: {
      id: created.invitation.id,
      status: created.invitation.status,
      expiresAt: created.invitation.expiresAt,
      activationUrlPreview: `/aktivasi?token=${rawToken}`,
      activationToken: rawToken,
    },
  };
}

export async function createAdminAccount(
  input: {
    name: string;
    email: string;
    departmentCode: AdminDepartmentCode;
    jobTitle?: string | null;
    phone?: string | null;
    permissionCodes?: string[];
  },
  actorUserId: number,
  req?: Request,
) {
  await ensureSeeded();
  const normalizedEmail = normalizeEmail(input.email);

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing) {
    throw new AppError(
      'Alamat email ini sudah digunakan oleh akun lain pada sistem LIMENA.',
      409,
      'EMAIL_ALREADY_EXISTS',
    );
  }

  const [dept] = await db
    .select()
    .from(adminDepartments)
    .where(eq(adminDepartments.code, input.departmentCode))
    .limit(1);

  const preset = ADMIN_DEPARTMENTS.find((d) => d.code === input.departmentCode);
  if (!dept && !preset) {
    throw new AppError('Divisi Admin tidak dikenali.', 400, 'INVALID_DEPARTMENT');
  }

  const chosenPerms =
    input.permissionCodes && input.permissionCodes.length > 0
      ? input.permissionCodes
      : dept?.defaultPermissionCodes ?? preset?.defaultPermissions ?? [];

  const validDefs = GRANULAR_ADMIN_PERMISSIONS.filter((p) =>
    chosenPerms.includes(p.code),
  );

  const uid = `adm-${crypto.randomUUID()}`;
  const { rawToken, tokenHash } = generateOneTimeToken();
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
  const legacyRole = resolveLegacyRoleForAccountType('ADMIN', input.departmentCode);

  const created = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        name: input.name.trim(),
        phone: input.phone?.trim() || null,
        passwordHash: null,
        role: legacyRole,
        accountType: 'ADMIN',
        accountStatus: 'INVITATION_SENT',
        createdByUserId: actorUserId,
        isActive: true,
      })
      .returning();

    const [adminProfile] = await tx
      .insert(adminProfiles)
      .values({
        userId: user.id,
        adminCode: `ADM-${String(user.id).padStart(4, '0')}`,
        departmentId: dept?.id ?? null,
        departmentCode: input.departmentCode,
        jobTitle: input.jobTitle?.trim() || dept?.name || preset?.name || 'Admin',
        invitedByUserId: actorUserId,
      })
      .returning();

    for (const def of validDefs) {
      await tx.insert(adminUserPermissions).values({
        userId: user.id,
        permissionCode: def.code,
        module: def.module,
        action: def.action,
        grantedByUserId: actorUserId,
      });
    }

    const [invitation] = await tx
      .insert(writerInvitations)
      .values({
        userId: user.id,
        invitationType: 'ADMIN',
        email: normalizedEmail,
        tokenHash,
        status: 'INVITATION_SENT',
        expiresAt,
        sentAt: new Date(),
        createdByUserId: actorUserId,
        departmentCode: input.departmentCode,
        metadata: { jobTitle: adminProfile.jobTitle },
      })
      .returning();

    return { user, adminProfile, invitation };
  });

  await recordAuditLog({
    actorUserId,
    action: 'ADMIN_ACCOUNT_CREATED',
    entityType: 'USER',
    entityId: created.user.id,
    req,
    metadata: {
      email: created.user.email,
      departmentCode: input.departmentCode,
      permissionCount: validDefs.length,
    },
  });

  return {
    user: sanitizePublicUser(created.user, { departmentCode: input.departmentCode }),
    adminProfile: created.adminProfile,
    granularPermissions: validDefs.map((d) => d.code),
    invitation: {
      id: created.invitation.id,
      status: created.invitation.status,
      expiresAt: created.invitation.expiresAt,
      activationUrlPreview: `/aktivasi?token=${rawToken}`,
      activationToken: rawToken,
    },
  };
}

export async function createAdditionalSuperadmin(
  input: {
    name: string;
    email: string;
    password: string;
    phone?: string | null;
    title?: string | null;
  },
  actorUserId: number,
  req?: Request,
) {
  await ensureSeeded();
  const normalizedEmail = normalizeEmail(input.email);
  const strength = validatePasswordStrength(input.password);
  if (!strength.valid) {
    throw new AppError(strength.error!, 400, 'WEAK_PASSWORD');
  }

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing) {
    throw new AppError('Alamat email sudah terdaftar pada sistem LIMENA.', 409, 'EMAIL_ALREADY_EXISTS');
  }

  const passwordHash = await hashPassword(input.password);
  const uid = `super-${crypto.randomUUID()}`;

  const created = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        name: input.name.trim(),
        phone: input.phone?.trim() || null,
        passwordHash,
        role: 'ADMIN',
        accountType: 'SUPERADMIN',
        accountStatus: 'ACTIVE',
        emailVerifiedAt: new Date(),
        passwordUpdatedAt: new Date(),
        createdByUserId: actorUserId,
        isActive: true,
      })
      .returning();

    const [profile] = await tx
      .insert(superadminProfiles)
      .values({
        userId: user.id,
        superadminCode: `SUP-${String(user.id).padStart(4, '0')}`,
        title: input.title?.trim() || 'Superadmin LIMENA',
        isInitialSetup: false,
        appointedByUserId: actorUserId,
      })
      .returning();

    return { user, profile };
  });

  await recordAuditLog({
    actorUserId,
    action: 'SUPERADMIN_ACCOUNT_CREATED',
    entityType: 'USER',
    entityId: created.user.id,
    req,
    metadata: { email: created.user.email },
  });

  return {
    user: sanitizePublicUser(created.user),
    superadminProfile: created.profile,
  };
}

export async function resendAccountInvitation(
  targetUserId: number,
  actorUserId: number,
  req?: Request,
) {
  await ensureSeeded();
  const [target] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, targetUserId), isNull(users.deletedAt)))
    .limit(1);

  if (!target) {
    throw new NotFoundError('Akun pengguna tidak ditemukan.');
  }
  const accountType = resolveAccountType(target);
  if (accountType !== 'WRITER' && accountType !== 'ADMIN') {
    throw new AppError(
      'Undangan aktivasi hanya berlaku untuk akun Writer dan Admin.',
      400,
      'INVALID_INVITATION_TARGET',
    );
  }
  if (target.accountStatus === 'ACTIVE') {
    throw new AppError('Akun ini sudah aktif dan tidak memerlukan undangan baru.', 400, 'ALREADY_ACTIVE');
  }

  const { rawToken, tokenHash } = generateOneTimeToken();
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
  const [adminProf] =
    accountType === 'ADMIN'
      ? await db.select().from(adminProfiles).where(eq(adminProfiles.userId, target.id)).limit(1)
      : [];

  const createdInvite = await db.transaction(async (tx) => {
    await tx
      .update(writerInvitations)
      .set({ status: 'REVOKED', revokedAt: new Date() })
      .where(
        and(
          eq(writerInvitations.userId, target.id),
          eq(writerInvitations.status, 'INVITATION_SENT'),
        ),
      );

    await tx
      .update(users)
      .set({ accountStatus: 'INVITATION_SENT', updatedAt: new Date() })
      .where(eq(users.id, target.id));

    const [inv] = await tx
      .insert(writerInvitations)
      .values({
        userId: target.id,
        invitationType: accountType === 'ADMIN' ? 'ADMIN' : 'WRITER',
        email: target.email,
        tokenHash,
        status: 'INVITATION_SENT',
        expiresAt,
        sentAt: new Date(),
        createdByUserId: actorUserId,
        departmentCode: adminProf?.departmentCode ?? null,
      })
      .returning();

    return inv;
  });

  await recordAuditLog({
    actorUserId,
    action: 'INVITATION_RESENT',
    entityType: 'WRITER_INVITATION',
    entityId: createdInvite.id,
    req,
    metadata: { targetUserId: target.id, email: target.email, accountType },
  });

  return {
    id: createdInvite.id,
    status: createdInvite.status,
    expiresAt: createdInvite.expiresAt,
    activationUrlPreview: `/aktivasi?token=${rawToken}`,
    activationToken: rawToken,
  };
}

export async function inspectInvitationToken(rawToken: string) {
  await ensureSeeded();
  const tokenHash = hashOneTimeToken(rawToken);
  const [inv] = await db
    .select()
    .from(writerInvitations)
    .where(eq(writerInvitations.tokenHash, tokenHash))
    .limit(1);

  if (!inv) {
    throw new AppError('Tautan undangan aktivasi tidak valid.', 404, 'INVALID_INVITATION');
  }
  if (inv.status === 'ACCEPTED' || inv.acceptedAt) {
    throw new AppError('Undangan aktivasi ini sudah pernah digunakan.', 400, 'INVITATION_USED');
  }
  if (inv.status === 'REVOKED' || inv.revokedAt) {
    throw new AppError('Undangan aktivasi ini telah dibatalkan.', 400, 'INVITATION_REVOKED');
  }
  if (new Date(inv.expiresAt).getTime() <= Date.now()) {
    throw new AppError('Tautan undangan aktivasi telah kedaluwarsa. Hubungi administrator LIMENA.', 400, 'INVITATION_EXPIRED');
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, inv.userId))
    .limit(1);

  if (!user) {
    throw new NotFoundError('Akun terkait undangan tidak ditemukan.');
  }

  return {
    email: user.email,
    name: user.name,
    invitationType: inv.invitationType as 'WRITER' | 'ADMIN',
    departmentCode: inv.departmentCode,
    expiresAt: inv.expiresAt,
  };
}

export async function acceptInvitationAndActivate(
  input: { token: string; password: string; name?: string },
  req?: Request,
) {
  await ensureSeeded();
  const strength = validatePasswordStrength(input.password);
  if (!strength.valid) {
    throw new AppError(strength.error!, 400, 'WEAK_PASSWORD');
  }

  const tokenHash = hashOneTimeToken(input.token);
  const [inv] = await db
    .select()
    .from(writerInvitations)
    .where(eq(writerInvitations.tokenHash, tokenHash))
    .limit(1);

  if (!inv || inv.status === 'ACCEPTED' || inv.acceptedAt) {
    throw new AppError('Undangan aktivasi tidak valid atau sudah digunakan.', 400, 'INVITATION_INVALID');
  }
  if (inv.status === 'REVOKED' || inv.revokedAt) {
    throw new AppError('Undangan aktivasi telah dicabut.', 400, 'INVITATION_REVOKED');
  }
  if (new Date(inv.expiresAt).getTime() <= Date.now()) {
    await db
      .update(writerInvitations)
      .set({ status: 'EXPIRED' })
      .where(eq(writerInvitations.id, inv.id));
    throw new AppError('Tautan undangan aktivasi telah kedaluwarsa.', 400, 'INVITATION_EXPIRED');
  }

  const passwordHash = await hashPassword(input.password);
  const now = new Date();

  const activatedUser = await db.transaction(async (tx) => {
    await tx
      .update(writerInvitations)
      .set({ status: 'ACCEPTED', acceptedAt: now })
      .where(eq(writerInvitations.id, inv.id));

    const [existingUser] = await tx
      .select()
      .from(users)
      .where(eq(users.id, inv.userId))
      .limit(1);

    if (!existingUser) {
      throw new NotFoundError('Akun pengguna tidak ditemukan.');
    }

    const [updatedUser] = await tx
      .update(users)
      .set({
        name: input.name?.trim() || existingUser.name,
        passwordHash,
        passwordUpdatedAt: now,
        accountStatus: 'ACTIVE',
        emailVerifiedAt: now,
        isActive: true,
        updatedAt: now,
      })
      .where(eq(users.id, inv.userId))
      .returning();

    if (inv.invitationType === 'WRITER') {
      await tx
        .update(writerProfiles)
        .set({
          cooperationStatus: 'ACTIVE',
          activatedAt: now,
          updatedAt: now,
        })
        .where(eq(writerProfiles.userId, inv.userId));
    } else if (inv.invitationType === 'ADMIN') {
      await tx
        .update(adminProfiles)
        .set({
          activatedAt: now,
          updatedAt: now,
        })
        .where(eq(adminProfiles.userId, inv.userId));
    }

    return updatedUser;
  });

  await recordAuditLog({
    actorUserId: activatedUser.id,
    action: `${inv.invitationType}_ACCOUNT_ACTIVATED`,
    entityType: 'USER',
    entityId: activatedUser.id,
    req,
    metadata: { email: activatedUser.email, invitationId: inv.id },
  });

  return {
    activated: true,
    accountType: resolveAccountType(activatedUser),
    email: activatedUser.email,
    message: 'Akun berhasil diaktivasi. Silakan masuk melalui halaman login.',
  };
}

export async function updateAdminDepartmentAndPermissions(
  targetUserId: number,
  input: {
    departmentCode?: AdminDepartmentCode;
    jobTitle?: string | null;
    permissionCodes: string[];
  },
  actorUserId: number,
  req?: Request,
) {
  await ensureSeeded();
  if (targetUserId === actorUserId) {
    throw new ForbiddenError(
      'Admin maupun pengguna tidak diperbolehkan memodifikasi permission miliknya sendiri.',
    );
  }

  const [target] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, targetUserId), isNull(users.deletedAt)))
    .limit(1);

  if (!target) {
    throw new NotFoundError('Akun Admin tidak ditemukan.');
  }
  const targetType = resolveAccountType(target);
  if (targetType !== 'ADMIN') {
    throw new AppError(
      'Departemen dan matriks izin per-akun hanya dapat diterapkan pada akun bertipe ADMIN.',
      400,
      'NOT_AN_ADMIN',
    );
  }

  const validDefs = GRANULAR_ADMIN_PERMISSIONS.filter((p) =>
    input.permissionCodes.includes(p.code),
  );

  const [dept] = input.departmentCode
    ? await db
        .select()
        .from(adminDepartments)
        .where(eq(adminDepartments.code, input.departmentCode))
        .limit(1)
    : [];

  await db.transaction(async (tx) => {
    if (input.departmentCode) {
      const legacyRole = resolveLegacyRoleForAccountType('ADMIN', input.departmentCode);
      await tx
        .update(users)
        .set({ role: legacyRole, updatedAt: new Date() })
        .where(eq(users.id, target.id));

      const [existingProf] = await tx
        .select()
        .from(adminProfiles)
        .where(eq(adminProfiles.userId, target.id))
        .limit(1);

      if (existingProf) {
        await tx
          .update(adminProfiles)
          .set({
            departmentId: dept?.id ?? existingProf.departmentId,
            departmentCode: input.departmentCode,
            ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle } : {}),
            updatedAt: new Date(),
          })
          .where(eq(adminProfiles.userId, target.id));
      } else {
        await tx.insert(adminProfiles).values({
          userId: target.id,
          adminCode: `ADM-${String(target.id).padStart(4, '0')}`,
          departmentId: dept?.id ?? null,
          departmentCode: input.departmentCode,
          jobTitle: input.jobTitle || dept?.name || 'Admin Operasional',
        });
      }
    }

    await tx
      .delete(adminUserPermissions)
      .where(eq(adminUserPermissions.userId, target.id));

    for (const def of validDefs) {
      await tx.insert(adminUserPermissions).values({
        userId: target.id,
        permissionCode: def.code,
        module: def.module,
        action: def.action,
        grantedByUserId: actorUserId,
      });
    }
  });

  await recordAuditLog({
    actorUserId,
    action: 'ADMIN_PERMISSIONS_UPDATED',
    entityType: 'USER',
    entityId: target.id,
    req,
    metadata: {
      departmentCode: input.departmentCode ?? null,
      permissionCodes: validDefs.map((d) => d.code),
    },
  });

  return {
    userId: target.id,
    departmentCode: input.departmentCode,
    granularPermissions: validDefs.map((d) => d.code),
  };
}

export async function updateAccountLifecycleStatus(
  targetUserId: number,
  nextStatus: Extract<AccountStatus, 'ACTIVE' | 'SUSPENDED' | 'INACTIVE'>,
  actor: { id: number; accountType: AccountType },
  req?: Request,
) {
  await ensureSeeded();
  if (targetUserId === actor.id && nextStatus !== 'ACTIVE') {
    throw new AppError(
      'Anda tidak dapat menonaktifkan atau menangguhkan akun Anda sendiri.',
      400,
      'SELF_STATUS_FORBIDDEN',
    );
  }

  const [target] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, targetUserId), isNull(users.deletedAt)))
    .limit(1);

  if (!target) {
    throw new NotFoundError('Akun pengguna tidak ditemukan.');
  }

  const targetType = resolveAccountType(target);
  if ((targetType === 'ADMIN' || targetType === 'SUPERADMIN') && actor.accountType !== 'SUPERADMIN') {
    throw new ForbiddenError('Hanya Superadmin yang dapat mengubah status akun Admin atau Superadmin.');
  }

  if (targetType === 'SUPERADMIN' && nextStatus !== 'ACTIVE') {
    const activeSupers = await db
      .select({ value: count() })
      .from(users)
      .where(
        and(
          eq(users.accountType, 'SUPERADMIN'),
          eq(users.isActive, true),
          isNull(users.deletedAt),
        ),
      );
    if (Number(activeSupers[0]?.value ?? 0) <= 1) {
      throw new AppError(
        'Tidak dapat menonaktifkan Superadmin aktif terakhir pada sistem.',
        400,
        'LAST_SUPERADMIN_PROTECTED',
      );
    }
  }

  const nextActive = nextStatus === 'ACTIVE';
  const [updated] = await db.transaction(async (tx) => {
    const res = await tx
      .update(users)
      .set({
        accountStatus: nextStatus,
        isActive: nextActive,
        updatedAt: new Date(),
      })
      .where(eq(users.id, target.id))
      .returning();

    if (!nextActive) {
      await tx
        .update(loginSessions)
        .set({
          revokedAt: new Date(),
          revokeReason: `ACCOUNT_${nextStatus}`,
        })
        .where(and(eq(loginSessions.userId, target.id), isNull(loginSessions.revokedAt)));
    }
    return res;
  });

  await recordAuditLog({
    actorUserId: actor.id,
    action: `ACCOUNT_STATUS_${nextStatus}`,
    entityType: 'USER',
    entityId: target.id,
    req,
    metadata: { email: target.email, targetType, nextStatus },
  });

  return sanitizePublicUser(updated!);
}

export async function resolveMigrationReviewFlag(
  targetUserId: number,
  notes: string | undefined,
  actorUserId: number,
  req?: Request,
) {
  await ensureSeeded();
  const [updated] = await db
    .update(users)
    .set({
      requiresReview: false,
      migrationNote: notes ? `Ditinjau: ${notes}` : 'Telah ditinjau oleh Superadmin.',
      updatedAt: new Date(),
    })
    .where(and(eq(users.id, targetUserId), isNull(users.deletedAt)))
    .returning();

  if (!updated) {
    throw new NotFoundError('Akun pengguna tidak ditemukan.');
  }

  await recordAuditLog({
    actorUserId,
    action: 'MIGRATION_REVIEW_RESOLVED',
    entityType: 'USER',
    entityId: updated.id,
    req,
    metadata: { note: notes ?? null },
  });

  return sanitizePublicUser(updated);
}
