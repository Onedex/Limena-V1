import type { Request } from 'express';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { permissions, rolePermissions, roles, users } from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { AppError, NotFoundError } from '../../lib/errors.ts';
import { recordAuditLog } from '../middleware/security.ts';
import { sanitizePublicUser } from './auth.service.ts';

export async function listUsers() {
  await ensureSeeded();
  const rows = await db
    .select()
    .from(users)
    .where(isNull(users.deletedAt))
    .orderBy(desc(users.createdAt));
  return rows.map((row) => sanitizePublicUser(row));
}

export async function getUserById(userId: number) {
  await ensureSeeded();
  const [found] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);
  if (!found) {
    throw new NotFoundError('Pengguna tidak ditemukan.');
  }
  return sanitizePublicUser(found);
}

export async function updateUserById(
  userId: number,
  patch: {
    name?: string;
    phone?: string | null;
    bio?: string | null;
    bankAccount?: string | null;
    isActive?: boolean;
  },
  actorUserId: number,
  req?: Request,
) {
  const [updated] = await db
    .update(users)
    .set({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
      ...(patch.bio !== undefined ? { bio: patch.bio } : {}),
      ...(patch.bankAccount !== undefined ? { bankAccount: patch.bankAccount } : {}),
      ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .returning();

  if (!updated) {
    throw new NotFoundError('Pengguna tidak ditemukan.');
  }

  await recordAuditLog({
    actorUserId,
    action: 'USER_UPDATE',
    entityType: 'USER',
    entityId: updated.id,
    req,
    metadata: { fields: Object.keys(patch) },
  });

  return sanitizePublicUser(updated);
}

export async function softDeleteUser(
  userId: number,
  actorUserId: number,
  req?: Request,
) {
  if (userId === actorUserId) {
    throw new AppError(
      'Administrator tidak dapat menghapus akun miliknya sendiri.',
      400,
      'SELF_DELETE_FORBIDDEN',
    );
  }

  const [deleted] = await db
    .update(users)
    .set({
      isActive: false,
      deletedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .returning();

  if (!deleted) {
    throw new NotFoundError('Pengguna tidak ditemukan atau sudah dihapus.');
  }

  await recordAuditLog({
    actorUserId,
    action: 'USER_SOFT_DELETE',
    entityType: 'USER',
    entityId: deleted.id,
    req,
  });

  return { id: deleted.id, deletedAt: deleted.deletedAt };
}

export async function listRolesWithPermissions() {
  await ensureSeeded();
  const allRoles = await db.select().from(roles);
  const allPerms = await db.select().from(permissions);
  const mappings = await db.select().from(rolePermissions);

  return allRoles.map((r) => ({
    ...r,
    permissions: mappings
      .filter((m) => m.roleId === r.id)
      .map((m) => allPerms.find((p) => p.id === m.permissionId))
      .filter(Boolean),
  }));
}

export async function listAllPermissions() {
  await ensureSeeded();
  return db.select().from(permissions);
}

export async function createRole(
  input: {
    code: string;
    name: string;
    description?: string | null;
    permissionCodes?: string[];
  },
  actorUserId: number,
  req?: Request,
) {
  await ensureSeeded();
  const existing = await db
    .select()
    .from(roles)
    .where(eq(roles.code, input.code))
    .limit(1);
  if (existing[0]) {
    throw new AppError(`Peran "${input.code}" sudah tersedia.`, 409, 'ROLE_EXISTS');
  }

  const created = await db.transaction(async (tx) => {
    const [role] = await tx
      .insert(roles)
      .values({
        code: input.code,
        name: input.name,
        description: input.description ?? null,
      })
      .returning();

    if (input.permissionCodes && input.permissionCodes.length > 0) {
      const matchedPerms = await tx
        .select()
        .from(permissions)
        .where(inArray(permissions.code, input.permissionCodes));
      for (const p of matchedPerms) {
        await tx
          .insert(rolePermissions)
          .values({ roleId: role.id, permissionId: p.id })
          .onConflictDoNothing();
      }
    }

    return role;
  });

  await recordAuditLog({
    actorUserId,
    action: 'ROLE_CREATE',
    entityType: 'ROLE',
    entityId: created.id,
    req,
    metadata: { code: created.code },
  });

  return created;
}

export async function assignUserRole(
  userId: number,
  role: string,
  actorUserId: number,
  req?: Request,
) {
  const [updated] = await db
    .update(users)
    .set({ role, updatedAt: new Date() })
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .returning();

  if (!updated) {
    throw new NotFoundError('Pengguna tidak ditemukan.');
  }

  await recordAuditLog({
    actorUserId,
    action: 'USER_ROLE_UPDATE',
    entityType: 'USER',
    entityId: updated.id,
    req,
    metadata: { nextRole: role },
  });

  return sanitizePublicUser(updated);
}
