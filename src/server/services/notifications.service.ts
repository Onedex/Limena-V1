import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { adminUserPermissions, notifications, users } from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { expandGranularPermissionsWithLegacy } from '../../lib/authDomain.ts';

export async function notifyUser(params: {
  userId: number;
  title: string;
  message: string;
  linkPath?: string | null;
}) {
  const [created] = await db
    .insert(notifications)
    .values({
      userId: params.userId,
      title: params.title,
      message: params.message,
      linkPath: params.linkPath ?? null,
    })
    .returning();
  return created;
}

export async function notifyActiveStaffByPermission(params: {
  requiredPermission?: string;
  includeSuperadmin?: boolean;
  title: string;
  message: string;
  linkPath?: string | null;
}) {
  const activeAdminsAndSuper = await db
    .select({
      id: users.id,
      accountType: users.accountType,
      role: users.role,
    })
    .from(users)
    .where(and(eq(users.isActive, true), isNull(users.deletedAt)));

  const targetIds = new Set<number>();
  const includeSuper = params.includeSuperadmin !== false;

  const adminIds = activeAdminsAndSuper
    .filter((u) => {
      const t = (u.accountType || '').toUpperCase();
      if (t === 'SUPERADMIN') {
        if (includeSuper) targetIds.add(u.id);
        return false;
      }
      return t === 'ADMIN' || u.role === 'ADMIN' || u.role === 'EDITOR';
    })
    .map((u) => u.id);

  if (!params.requiredPermission) {
    for (const id of adminIds) targetIds.add(id);
  } else if (adminIds.length > 0) {
    const permRows = await db.select().from(adminUserPermissions);
    for (const adminId of adminIds) {
      const rawPerms = permRows
        .filter((p) => p.userId === adminId)
        .map((p) => p.permissionCode);
      const effective = expandGranularPermissionsWithLegacy(rawPerms, false);
      if (
        effective.includes(params.requiredPermission) ||
        rawPerms.includes(params.requiredPermission)
      ) {
        targetIds.add(adminId);
      }
    }
  }

  const inserted = [];
  for (const userId of targetIds) {
    const created = await notifyUser({
      userId,
      title: params.title,
      message: params.message,
      linkPath: params.linkPath ?? '/admin',
    });
    inserted.push(created);
  }
  return inserted;
}

export async function listNotificationsForUser(userId: number) {
  await ensureSeeded();
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(40);
  const unreadCount = rows.filter((n) => !n.isRead).length;
  return { notifications: rows, unreadCount };
}

export async function markNotificationReadForUser(
  userId: number,
  notificationId: string,
) {
  const [updated] = await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(eq(notifications.id, notificationId), eq(notifications.userId, userId)),
    )
    .returning();
  return updated ?? null;
}

export async function markAllNotificationsReadForUser(userId: number) {
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  return { ok: true };
}
