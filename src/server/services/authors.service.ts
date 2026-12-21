import type { Request } from 'express';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { authorProfiles, books, users } from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { NotFoundError } from '../../lib/errors.ts';
import { recordAuditLog } from '../middleware/security.ts';

export async function listAuthorsV1() {
  await ensureSeeded();
  const rows = await db
    .select({
      profile: authorProfiles,
      userName: users.name,
      userEmail: users.email,
      userBio: users.bio,
    })
    .from(authorProfiles)
    .innerJoin(users, eq(authorProfiles.userId, users.id))
    .where(and(isNull(authorProfiles.deletedAt), isNull(users.deletedAt)))
    .orderBy(desc(authorProfiles.createdAt));

  return rows.map((r) => ({
    id: r.profile.id,
    userId: r.profile.userId,
    penName: r.profile.penName,
    biography: r.profile.biography ?? r.userBio,
    affiliation: r.profile.affiliation,
    userName: r.userName,
    createdAt: r.profile.createdAt,
  }));
}

export async function getAuthorDetailV1(userId: number) {
  await ensureSeeded();
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);
  if (!user) {
    throw new NotFoundError('Profil penulis tidak ditemukan.');
  }

  const [profile] = await db
    .select()
    .from(authorProfiles)
    .where(and(eq(authorProfiles.userId, userId), isNull(authorProfiles.deletedAt)))
    .limit(1);

  const publishedBooks = await db
    .select()
    .from(books)
    .where(
      and(
        eq(books.authorUserId, userId),
        eq(books.isPublished, true),
        isNull(books.deletedAt),
      ),
    );

  return {
    userId: user.id,
    name: user.name,
    penName: profile?.penName ?? user.name,
    biography: profile?.biography ?? user.bio,
    affiliation: profile?.affiliation ?? null,
    books: publishedBooks,
  };
}

export async function upsertMyAuthorProfile(
  userId: number,
  input: {
    penName: string;
    biography?: string | null;
    affiliation?: string | null;
    royaltyBankName?: string | null;
    royaltyAccountNumber?: string | null;
    npwp?: string | null;
  },
  req?: Request,
) {
  await ensureSeeded();
  const [existing] = await db
    .select()
    .from(authorProfiles)
    .where(eq(authorProfiles.userId, userId))
    .limit(1);

  let saved;
  if (existing) {
    const [updated] = await db
      .update(authorProfiles)
      .set({
        penName: input.penName,
        biography: input.biography ?? null,
        affiliation: input.affiliation ?? null,
        royaltyBankName: input.royaltyBankName ?? null,
        royaltyAccountNumber: input.royaltyAccountNumber ?? null,
        npwp: input.npwp ?? null,
        deletedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(authorProfiles.id, existing.id))
      .returning();
    saved = updated;
  } else {
    const [inserted] = await db
      .insert(authorProfiles)
      .values({
        userId,
        penName: input.penName,
        biography: input.biography ?? null,
        affiliation: input.affiliation ?? null,
        royaltyBankName: input.royaltyBankName ?? null,
        royaltyAccountNumber: input.royaltyAccountNumber ?? null,
        npwp: input.npwp ?? null,
      })
      .returning();
    saved = inserted;
  }

  await recordAuditLog({
    actorUserId: userId,
    action: 'AUTHOR_PROFILE_UPSERT',
    entityType: 'AUTHOR_PROFILE',
    entityId: saved.id,
    req,
  });

  return saved;
}
