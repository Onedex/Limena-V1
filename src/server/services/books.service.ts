import crypto from 'node:crypto';
import type { Request } from 'express';
import { and, desc, eq, ilike, isNull, or } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  bookCategories,
  bookFormats,
  books,
  categories,
  imprints,
  inventoryMovements,
} from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { NotFoundError } from '../../lib/errors.ts';
import { recordAuditLog } from '../middleware/security.ts';

export async function listBooksV1(filters: {
  imprint?: string;
  category?: string;
  q?: string;
  includeUnpublished?: boolean;
}) {
  await ensureSeeded();
  const conditions = [isNull(books.deletedAt)];
  if (!filters.includeUnpublished) {
    conditions.push(eq(books.isPublished, true));
  }
  const imprint = filters.imprint?.toUpperCase();
  if (imprint === 'PUSTAKA' || imprint === 'KARYA') {
    conditions.push(eq(books.imprint, imprint));
  }
  if (filters.category && filters.category !== 'ALL') {
    conditions.push(eq(books.category, filters.category));
  }
  if (filters.q) {
    const cond = or(
      ilike(books.title, `%${filters.q}%`),
      ilike(books.authorName, `%${filters.q}%`),
      ilike(books.category, `%${filters.q}%`),
    );
    if (cond) conditions.push(cond);
  }

  return db
    .select()
    .from(books)
    .where(and(...conditions))
    .orderBy(desc(books.isFeatured), desc(books.createdAt));
}

export async function getBookDetailV1(slugOrId: string) {
  await ensureSeeded();
  const numericId = Number(slugOrId);
  const whereClause =
    Number.isInteger(numericId) && numericId > 0
      ? and(eq(books.id, numericId), isNull(books.deletedAt))
      : and(eq(books.slug, slugOrId), isNull(books.deletedAt));

  const [found] = await db.select().from(books).where(whereClause).limit(1);
  if (!found) {
    throw new NotFoundError('Buku tidak ditemukan dalam katalog LIMENA.');
  }

  const formats = await db
    .select()
    .from(bookFormats)
    .where(eq(bookFormats.bookId, found.id));

  const cats = await db
    .select({ category: categories })
    .from(bookCategories)
    .innerJoin(categories, eq(bookCategories.categoryId, categories.id))
    .where(eq(bookCategories.bookId, found.id));

  return {
    ...found,
    formats,
    categories: cats.map((c) => c.category),
  };
}

export async function createBookV1(
  input: {
    title: string;
    subtitle?: string | null;
    imprint: 'PUSTAKA' | 'KARYA';
    authorName: string;
    authorUserId?: number | null;
    category: string;
    isbn?: string | null;
    priceIdr: number;
    stock: number;
    pages: number;
    publishYear: number;
    synopsis: string;
    tableOfContents?: string | null;
    royaltyRatePct: number;
    isFeatured: boolean;
    isPublished: boolean;
  },
  actorUserId: number,
  req?: Request,
) {
  await ensureSeeded();
  const baseSlug = input.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;

  const created = await db.transaction(async (tx) => {
    const [book] = await tx
      .insert(books)
      .values({
        slug,
        title: input.title,
        subtitle: input.subtitle ?? null,
        imprint: input.imprint,
        authorName: input.authorName,
        authorUserId: input.authorUserId ?? null,
        category: input.category,
        isbn: input.isbn ?? null,
        priceIdr: input.priceIdr,
        stock: input.stock,
        pages: input.pages,
        publishYear: input.publishYear,
        synopsis: input.synopsis,
        tableOfContents: input.tableOfContents ?? null,
        royaltyRatePct: input.royaltyRatePct,
        isFeatured: input.isFeatured,
        isPublished: input.isPublished,
      })
      .returning();

    await tx.insert(bookFormats).values({
      bookId: book.id,
      formatType: 'PAPERBACK',
      isbn: book.isbn,
      priceIdr: book.priceIdr,
      dimensions: '14 x 21 cm',
      isAvailable: true,
    });

    if (input.stock > 0) {
      await tx.insert(inventoryMovements).values({
        bookId: book.id,
        movementType: 'PRINT_IN',
        quantityDelta: input.stock,
        referenceCode: `INIT-${book.id}`,
      });
    }

    return book;
  });

  await recordAuditLog({
    actorUserId,
    action: 'BOOK_CREATE',
    entityType: 'BOOK',
    entityId: created.id,
    req,
    metadata: { title: created.title, imprint: created.imprint },
  });

  return created;
}

export async function updateBookV1(
  bookId: number,
  patch: Record<string, unknown>,
  actorUserId: number,
  req?: Request,
) {
  const [updated] = await db
    .update(books)
    .set({
      ...patch,
      updatedAt: new Date(),
    })
    .where(and(eq(books.id, bookId), isNull(books.deletedAt)))
    .returning();

  if (!updated) {
    throw new NotFoundError('Buku tidak ditemukan.');
  }

  await recordAuditLog({
    actorUserId,
    action: 'BOOK_UPDATE',
    entityType: 'BOOK',
    entityId: updated.id,
    req,
    metadata: { fields: Object.keys(patch) },
  });

  return updated;
}

export async function softDeleteBookV1(
  bookId: number,
  actorUserId: number,
  req?: Request,
) {
  const [deleted] = await db
    .update(books)
    .set({
      isPublished: false,
      deletedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(books.id, bookId), isNull(books.deletedAt)))
    .returning();

  if (!deleted) {
    throw new NotFoundError('Buku tidak ditemukan atau sudah dihapus.');
  }

  await recordAuditLog({
    actorUserId,
    action: 'BOOK_SOFT_DELETE',
    entityType: 'BOOK',
    entityId: deleted.id,
    req,
  });

  return { id: deleted.id, deletedAt: deleted.deletedAt };
}

export async function listImprintsAndCategories() {
  await ensureSeeded();
  const [allImprints, allCategories] = await Promise.all([
    db.select().from(imprints).where(isNull(imprints.deletedAt)),
    db.select().from(categories).where(isNull(categories.deletedAt)),
  ]);
  return { imprints: allImprints, categories: allCategories };
}
