import crypto from 'node:crypto';
import type { Request } from 'express';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { articles, auditLogs, notifications } from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { NotFoundError } from '../../lib/errors.ts';
import { recordAuditLog } from '../middleware/security.ts';

export async function listArticlesV1(includeDrafts: boolean) {
  await ensureSeeded();
  const conditions = [isNull(articles.deletedAt)];
  if (!includeDrafts) {
    conditions.push(eq(articles.isPublished, true));
  }
  return db
    .select()
    .from(articles)
    .where(and(...conditions))
    .orderBy(desc(articles.publishedAt), desc(articles.createdAt));
}

export async function getArticleBySlugV1(slug: string, includeDrafts: boolean) {
  await ensureSeeded();
  const conditions = [eq(articles.slug, slug), isNull(articles.deletedAt)];
  if (!includeDrafts) {
    conditions.push(eq(articles.isPublished, true));
  }
  const [found] = await db
    .select()
    .from(articles)
    .where(and(...conditions))
    .limit(1);
  if (!found) {
    throw new NotFoundError('Artikel editorial tidak ditemukan.');
  }
  return found;
}

export async function createArticleV1(
  input: {
    title: string;
    excerpt: string;
    body: string;
    category: string;
    imprintCode: 'PUSTAKA' | 'KARYA';
    isPublished: boolean;
  },
  actorId: number,
  req?: Request,
) {
  await ensureSeeded();
  const baseSlug = input.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;

  const [created] = await db
    .insert(articles)
    .values({
      slug,
      title: input.title,
      excerpt: input.excerpt,
      body: input.body,
      category: input.category,
      imprintCode: input.imprintCode,
      authorUserId: actorId,
      isPublished: input.isPublished,
      publishedAt: input.isPublished ? new Date() : null,
    })
    .returning();

  await recordAuditLog({
    actorUserId: actorId,
    action: 'CMS_ARTICLE_CREATE',
    entityType: 'ARTICLE',
    entityId: created.id,
    req,
    metadata: { slug: created.slug, isPublished: created.isPublished },
  });

  return created;
}

export async function updateArticleV1(
  articleId: string,
  patch: {
    title?: string;
    excerpt?: string;
    body?: string;
    category?: string;
    imprintCode?: 'PUSTAKA' | 'KARYA';
    isPublished?: boolean;
  },
  actorId: number,
  req?: Request,
) {
  const [updated] = await db
    .update(articles)
    .set({
      ...patch,
      ...(patch.isPublished === true ? { publishedAt: new Date() } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(articles.id, articleId), isNull(articles.deletedAt)))
    .returning();

  if (!updated) throw new NotFoundError('Artikel editorial tidak ditemukan.');

  await recordAuditLog({
    actorUserId: actorId,
    action: 'CMS_ARTICLE_UPDATE',
    entityType: 'ARTICLE',
    entityId: updated.id,
    req,
    metadata: { fields: Object.keys(patch) },
  });

  return updated;
}

export async function softDeleteArticleV1(
  articleId: string,
  actorId: number,
  req?: Request,
) {
  const [deleted] = await db
    .update(articles)
    .set({
      isPublished: false,
      deletedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(articles.id, articleId), isNull(articles.deletedAt)))
    .returning();

  if (!deleted) throw new NotFoundError('Artikel tidak ditemukan atau sudah dihapus.');

  await recordAuditLog({
    actorUserId: actorId,
    action: 'CMS_ARTICLE_DELETE',
    entityType: 'ARTICLE',
    entityId: deleted.id,
    req,
  });

  return { id: deleted.id, deletedAt: deleted.deletedAt };
}

export async function listUserNotificationsV1(userId: number) {
  await ensureSeeded();
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt));
}

export async function markNotificationReadV1(notificationId: string, userId: number) {
  const [updated] = await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(
        eq(notifications.id, notificationId),
        eq(notifications.userId, userId),
      ),
    )
    .returning();

  if (!updated) throw new NotFoundError('Notifikasi tidak ditemukan.');
  return updated;
}

export async function listAuditLogsV1(limit = 50) {
  return db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(Math.min(Math.max(limit, 1), 200));
}
