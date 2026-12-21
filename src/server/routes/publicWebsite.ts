import crypto from 'node:crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { getServerConfig } from '../../config/env.ts';
import { db } from '../../db/index.ts';
import {
  articles,
  authorProfiles,
  bookChannelListings,
  bookFormats,
  books,
  categories,
  contactInquiries,
  imprints,
  newsletterSubscribers,
  salesChannels,
  servicePackages,
  servicesCatalog,
  users,
} from '../../db/schema.ts';
import { isSafeExternalUrl } from '../../lib/productionDomain.ts';
import { ensureSeeded } from '../../db/seed.ts';
import {
  getPublicKaryaServiceBySlug,
  listPublicKaryaServices,
} from '../services/karya.service.ts';
import {
  CANONICAL_BOOK_CATEGORIES,
  slugifyText,
} from '../../lib/catalogConstants.ts';
import {
  buildRobotsTxt,
  buildSitemapXml,
  filterAndSortBooks,
  type BookSortOption,
  type CatalogBookRecord,
} from '../../lib/publicCatalog.ts';

export const publicWebsiteRouter = Router();

function resolvePublicBaseUrl(req: Request): string {
  const config = getServerConfig();
  if (
    config.appUrl &&
    !config.appUrl.includes('MY_APP_URL') &&
    !config.appUrl.startsWith('http://localhost')
  ) {
    return config.appUrl;
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || `localhost:${config.port}`;
  return `${proto}://${host}`;
}

async function loadEnrichedPublishedBooks() {
  const [bookRows, formatRows, profileRows] = await Promise.all([
    db
      .select()
      .from(books)
      .where(and(eq(books.isPublished, true), isNull(books.deletedAt))),
    db.select().from(bookFormats),
    db
      .select()
      .from(authorProfiles)
      .where(isNull(authorProfiles.deletedAt)),
  ]);

  const formatsByBook = new Map<number, typeof formatRows>();
  for (const fmt of formatRows) {
    const arr = formatsByBook.get(fmt.bookId) ?? [];
    arr.push(fmt);
    formatsByBook.set(fmt.bookId, arr);
  }

  const profileByUserId = new Map(profileRows.map((p) => [p.userId, p]));
  const profileByName = new Map(
    profileRows.map((p) => [p.penName.trim().toLowerCase(), p]),
  );

  return bookRows.map((b) => {
    const profile =
      (b.authorUserId ? profileByUserId.get(b.authorUserId) : undefined) ??
      profileByName.get(b.authorName.trim().toLowerCase());
    return {
      ...b,
      authorSlug: profile?.slug || slugifyText(b.authorName),
      formats: (formatsByBook.get(b.id) ?? []).map((f) => ({
        formatType: f.formatType,
        isbn: f.isbn,
        priceIdr: f.priceIdr,
        weightGrams: f.weightGrams,
        dimensions: f.dimensions,
        isAvailable: f.isAvailable,
      })),
    };
  });
}

// 1. Public Homepage Overview
publicWebsiteRouter.get('/api/public/overview', async (_req, res) => {
  try {
    await ensureSeeded();
    const [allBooks, activeServices, imprintRows, categoryRows, articleRows, authorRows] =
      await Promise.all([
        loadEnrichedPublishedBooks(),
        db
          .select()
          .from(servicesCatalog)
          .where(eq(servicesCatalog.isActive, true))
          .orderBy(servicesCatalog.id),
        db
          .select()
          .from(imprints)
          .where(and(eq(imprints.isActive, true), isNull(imprints.deletedAt))),
        db
          .select()
          .from(categories)
          .where(isNull(categories.deletedAt)),
        db
          .select({
            article: articles,
            authorName: users.name,
          })
          .from(articles)
          .leftJoin(users, eq(articles.authorUserId, users.id))
          .where(and(eq(articles.isPublished, true), isNull(articles.deletedAt)))
          .orderBy(desc(articles.publishedAt), desc(articles.createdAt)),
        db
          .select()
          .from(authorProfiles)
          .where(isNull(authorProfiles.deletedAt)),
      ]);

    const featuredBooks = allBooks
      .filter((b) => b.isFeatured)
      .sort((a, b) => b.salesCount - a.salesCount)
      .slice(0, 4);

    const newestBooks = filterAndSortBooks(allBooks, {
      sort: 'newest',
      limit: 4,
      page: 1,
    }).items;

    const categoryCounts = new Map<string, number>();
    for (const book of allBooks) {
      categoryCounts.set(book.category, (categoryCounts.get(book.category) ?? 0) + 1);
    }

    const categoryMap = new Map(categoryRows.map((c) => [c.name, c]));
    const canonicalCategories = CANONICAL_BOOK_CATEGORIES.map((c) => {
      const dbCat = categoryMap.get(c.name);
      return {
        slug: c.slug,
        name: c.name,
        description: dbCat?.description ?? c.description,
        bookCount: categoryCounts.get(c.name) ?? 0,
      };
    });

    const formattedArticles = articleRows.map((r) => ({
      ...r.article,
      authorName: r.authorName ?? 'Dewan Redaksi LIMENA',
      authorSlug: slugifyText(r.authorName ?? 'Dewan Redaksi LIMENA'),
    }));

    res.json({
      featuredBooks,
      newestBooks,
      totalBooks: allBooks.length,
      categories: canonicalCategories,
      imprints: imprintRows,
      services: activeServices,
      latestArticles: formattedArticles.slice(0, 3),
      featuredArticles: formattedArticles.filter((a) => a.isFeatured).slice(0, 2),
      stats: {
        totalBooks: allBooks.length,
        totalServices: activeServices.length,
        totalAuthors: authorRows.length,
        totalArticles: formattedArticles.length,
      },
    });
  } catch (error) {
    console.error('Failed to load overview:', error);
    res.status(500).json({ error: 'Gagal memuat ringkasan ekosistem LIMENA.' });
  }
});

// 2. Book Catalog with Search, Multi-Filters, Sort & Pagination
publicWebsiteRouter.get('/api/books', async (req, res) => {
  try {
    await ensureSeeded();
    const allBooks = await loadEnrichedPublishedBooks();

    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const imprint = typeof req.query.imprint === 'string' ? req.query.imprint : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const format = typeof req.query.format === 'string' ? req.query.format : undefined;
    const minPriceRaw = req.query.minPrice ? Number(req.query.minPrice) : undefined;
    const maxPriceRaw = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
    const yearRaw = req.query.year ? Number(req.query.year) : undefined;
    const sortRaw = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
    const sort: BookSortOption =
      sortRaw === 'popular' || sortRaw === 'price_asc' || sortRaw === 'price_desc'
        ? sortRaw
        : 'newest';
    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = req.query.limit ? Number(req.query.limit) : 12;

    const result = filterAndSortBooks<CatalogBookRecord>(allBooks, {
      q,
      imprint,
      category,
      format,
      minPrice: Number.isFinite(minPriceRaw) ? minPriceRaw : undefined,
      maxPrice: Number.isFinite(maxPriceRaw) ? maxPriceRaw : undefined,
      year: Number.isFinite(yearRaw) ? yearRaw : undefined,
      sort,
      page,
      limit,
    });

    const years = Array.from(new Set(allBooks.map((b) => b.publishYear))).sort(
      (a, b) => b - a,
    );
    const formats = Array.from(
      new Set(allBooks.flatMap((b) => b.formats.map((f) => f.formatType))),
    );
    const prices = allBooks.map((b) => b.priceIdr);

    res.json({
      books: result.items,
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
      filtersMeta: {
        categories: CANONICAL_BOOK_CATEGORIES.map((c) => c.name),
        years,
        formats,
        minAvailablePrice: prices.length ? Math.min(...prices) : 0,
        maxAvailablePrice: prices.length ? Math.max(...prices) : 0,
      },
    });
  } catch (error) {
    console.error('Failed to list books:', error);
    res.status(500).json({ error: 'Gagal memuat katalog buku.' });
  }
});

// 3. Book Detail + Formats + Author Profile + Related Books
publicWebsiteRouter.get('/api/books/:slug', async (req, res) => {
  try {
    await ensureSeeded();
    const slug = String(req.params.slug || '').trim();
    const allBooks = await loadEnrichedPublishedBooks();
    const found = allBooks.find((b) => b.slug === slug);

    if (!found) {
      res.status(404).json({ error: 'Buku tidak ditemukan dalam katalog.' });
      return;
    }

    const profiles = await db
      .select()
      .from(authorProfiles)
      .where(isNull(authorProfiles.deletedAt));

    const matchedProfile =
      (found.authorUserId
        ? profiles.find((p) => p.userId === found.authorUserId)
        : undefined) ??
      profiles.find(
        (p) => p.penName.trim().toLowerCase() === found.authorName.trim().toLowerCase(),
      );

    const relatedBooks = allBooks
      .filter(
        (b) =>
          b.id !== found.id &&
          (b.category === found.category || b.imprint === found.imprint),
      )
      .sort((a, b) => {
        const aSameCat = a.category === found.category ? 1 : 0;
        const bSameCat = b.category === found.category ? 1 : 0;
        return bSameCat - aSameCat || b.salesCount - a.salesCount;
      })
      .slice(0, 4);

    const channelListingRows = await db
      .select({
        id: bookChannelListings.id,
        externalUrl: bookChannelListings.externalUrl,
        channelPriceIdr: bookChannelListings.channelPriceIdr,
        isListed: bookChannelListings.isListed,
        channelName: salesChannels.name,
        channelCode: salesChannels.code,
        channelType: salesChannels.channelType,
        channelActive: salesChannels.isActive,
      })
      .from(bookChannelListings)
      .innerJoin(salesChannels, eq(bookChannelListings.channelId, salesChannels.id))
      .where(eq(bookChannelListings.bookId, found.id));

    const externalListings = channelListingRows
      .filter(
        (l) =>
          l.isListed &&
          l.channelActive &&
          l.channelType !== 'DIRECT' &&
          isSafeExternalUrl(l.externalUrl),
      )
      .map((l) => ({
        id: l.id,
        channelName: l.channelName,
        channelCode: l.channelCode,
        channelType: l.channelType,
        externalUrl: l.externalUrl!.trim(),
        channelPriceIdr: l.channelPriceIdr,
      }));

    res.json({
      book: found,
      formats: found.formats,
      externalListings,
      author: matchedProfile
        ? {
            slug: matchedProfile.slug || slugifyText(matchedProfile.penName),
            penName: matchedProfile.penName,
            affiliation: matchedProfile.affiliation,
            expertise: matchedProfile.expertise,
            biography: matchedProfile.biography,
            avatarUrl: matchedProfile.avatarUrl,
          }
        : {
            slug: slugifyText(found.authorName),
            penName: found.authorName,
            affiliation: 'Penulis Kontributor LIMENA',
            expertise: found.category,
            biography: null,
            avatarUrl: null,
          },
      relatedBooks,
    });
  } catch (error) {
    console.error('Failed to get book detail:', error);
    res.status(500).json({ error: 'Gagal memuat detail buku.' });
  }
});

// 4. Public Authors List & Public Author Profile (/penulis/:slug)
publicWebsiteRouter.get('/api/authors', async (_req, res) => {
  try {
    await ensureSeeded();
    const [profiles, allBooks] = await Promise.all([
      db
        .select()
        .from(authorProfiles)
        .where(isNull(authorProfiles.deletedAt)),
      loadEnrichedPublishedBooks(),
    ]);

    const result = profiles.map((p) => {
      const authorSlug = p.slug || slugifyText(p.penName);
      const authorBooks = allBooks.filter(
        (b) =>
          b.authorUserId === p.userId ||
          b.authorName.trim().toLowerCase() === p.penName.trim().toLowerCase(),
      );
      return {
        id: p.id,
        slug: authorSlug,
        penName: p.penName,
        affiliation: p.affiliation,
        expertise: p.expertise,
        biography: p.biography,
        avatarUrl: p.avatarUrl,
        bookCount: authorBooks.length,
      };
    });

    res.json({ authors: result });
  } catch (error) {
    console.error('Failed to list authors:', error);
    res.status(500).json({ error: 'Gagal memuat daftar penulis.' });
  }
});

publicWebsiteRouter.get('/api/authors/:slug', async (req, res) => {
  try {
    await ensureSeeded();
    const slug = slugifyText(String(req.params.slug || ''));
    const [profiles, allBooks, publishedArticles] = await Promise.all([
      db
        .select()
        .from(authorProfiles)
        .where(isNull(authorProfiles.deletedAt)),
      loadEnrichedPublishedBooks(),
      db
        .select({
          article: articles,
          authorName: users.name,
        })
        .from(articles)
        .leftJoin(users, eq(articles.authorUserId, users.id))
        .where(and(eq(articles.isPublished, true), isNull(articles.deletedAt)))
        .orderBy(desc(articles.publishedAt)),
    ]);

    let profile = profiles.find(
      (p) => (p.slug ? slugifyText(p.slug) : slugifyText(p.penName)) === slug,
    );

    if (!profile) {
      const bookFallback = allBooks.find(
        (b) => slugifyText(b.authorName) === slug,
      );
      if (!bookFallback) {
        res.status(404).json({ error: 'Profil penulis tidak ditemukan.' });
        return;
      }

      const authorBooks = allBooks.filter(
        (b) => slugifyText(b.authorName) === slug,
      );
      res.json({
        author: {
          slug,
          penName: bookFallback.authorName,
          affiliation: 'Penulis Kontributor LIMENA',
          expertise: bookFallback.category,
          biography: null,
          avatarUrl: null,
        },
        books: authorBooks,
        articles: [],
      });
      return;
    }

    const authorBooks = allBooks.filter(
      (b) =>
        b.authorUserId === profile.userId ||
        slugifyText(b.authorName) === slug,
    );

    const directArticles = publishedArticles
      .filter((r) => r.article.authorUserId === profile.userId)
      .map((r) => ({
        ...r.article,
        authorName: r.authorName ?? profile.penName,
      }));

    const relatedArticles =
      directArticles.length > 0
        ? directArticles
        : publishedArticles.slice(0, 2).map((r) => ({
            ...r.article,
            authorName: r.authorName ?? 'Dewan Redaksi LIMENA',
          }));

    res.json({
      author: {
        id: profile.id,
        slug: profile.slug || slugifyText(profile.penName),
        penName: profile.penName,
        affiliation: profile.affiliation,
        expertise: profile.expertise,
        biography: profile.biography,
        avatarUrl: profile.avatarUrl,
      },
      books: authorBooks,
      articles: relatedArticles,
    });
  } catch (error) {
    console.error('Failed to get author profile:', error);
    res.status(500).json({ error: 'Gagal memuat profil penulis.' });
  }
});

// 5. Public Services Catalog & Detail (all 9 Limena Karya services + packages + add-ons)
publicWebsiteRouter.get('/api/services', async (_req, res) => {
  try {
    const services = await listPublicKaryaServices();
    res.json({ services });
  } catch (error) {
    console.error('Failed to list services:', error);
    res.status(500).json({ error: 'Gagal memuat daftar layanan Limena Karya.' });
  }
});

publicWebsiteRouter.get('/api/services/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug || '').trim();
    const service = await getPublicKaryaServiceBySlug(slug);
    if (!service) {
      res.status(404).json({ error: 'Layanan tidak ditemukan.' });
      return;
    }
    res.json({ service });
  } catch (error) {
    console.error('Failed to get service detail:', error);
    res.status(500).json({ error: 'Gagal memuat detail layanan.' });
  }
});

// 6. Public Articles (Categories, Search, Featured, Latest, Detail)
publicWebsiteRouter.get('/api/articles', async (req, res) => {
  try {
    await ensureSeeded();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const category =
      typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const featuredOnly = req.query.featured === 'true';

    const rows = await db
      .select({
        article: articles,
        authorName: users.name,
      })
      .from(articles)
      .leftJoin(users, eq(articles.authorUserId, users.id))
      .where(and(eq(articles.isPublished, true), isNull(articles.deletedAt)))
      .orderBy(desc(articles.publishedAt), desc(articles.createdAt));

    const allArticles = rows.map((r) => ({
      ...r.article,
      authorName: r.authorName ?? 'Dewan Redaksi LIMENA',
      authorSlug: slugifyText(r.authorName ?? 'Dewan Redaksi LIMENA'),
    }));

    const categoriesList = Array.from(new Set(allArticles.map((a) => a.category)));

    const filtered = allArticles.filter((a) => {
      if (category && category !== 'ALL' && a.category !== category) return false;
      if (featuredOnly && !a.isFeatured) return false;
      if (q) {
        const match =
          a.title.toLowerCase().includes(q) ||
          a.excerpt.toLowerCase().includes(q) ||
          a.body.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.authorName.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });

    res.json({
      articles: filtered,
      featuredArticles: allArticles.filter((a) => a.isFeatured),
      categories: categoriesList,
      total: filtered.length,
    });
  } catch (error) {
    console.error('Failed to list articles:', error);
    res.status(500).json({ error: 'Gagal memuat artikel editorial.' });
  }
});

publicWebsiteRouter.get('/api/articles/:slug', async (req, res) => {
  try {
    await ensureSeeded();
    const slug = String(req.params.slug || '').trim();
    const rows = await db
      .select({
        article: articles,
        authorName: users.name,
      })
      .from(articles)
      .leftJoin(users, eq(articles.authorUserId, users.id))
      .where(and(eq(articles.isPublished, true), isNull(articles.deletedAt)))
      .orderBy(desc(articles.publishedAt));

    const allArticles = rows.map((r) => ({
      ...r.article,
      authorName: r.authorName ?? 'Dewan Redaksi LIMENA',
      authorSlug: slugifyText(r.authorName ?? 'Dewan Redaksi LIMENA'),
    }));

    const found = allArticles.find((a) => a.slug === slug);
    if (!found) {
      res.status(404).json({ error: 'Artikel tidak ditemukan.' });
      return;
    }

    const relatedArticles = allArticles
      .filter((a) => a.slug !== found.slug)
      .sort((a, b) => {
        const sameCatA = a.category === found.category ? 1 : 0;
        const sameCatB = b.category === found.category ? 1 : 0;
        return sameCatB - sameCatA;
      })
      .slice(0, 3);

    res.json({ article: found, relatedArticles });
  } catch (error) {
    console.error('Failed to get article:', error);
    res.status(500).json({ error: 'Gagal memuat artikel.' });
  }
});

// 7. Public Newsletter Subscription & Contact Form Submission
const newsletterSchema = z.object({
  email: z.string().trim().email('Alamat email tidak valid.').max(160),
  name: z.string().trim().max(120).optional(),
  source: z.string().trim().max(60).optional(),
});

publicWebsiteRouter.post('/api/public/newsletter', async (req, res) => {
  const parsed = newsletterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Email newsletter tidak valid.',
    });
    return;
  }

  try {
    const email = parsed.data.email.toLowerCase();
    const [subscriber] = await db
      .insert(newsletterSubscribers)
      .values({
        email,
        name: parsed.data.name || null,
        status: 'ACTIVE',
        source: parsed.data.source || 'HOMEPAGE',
      })
      .onConflictDoUpdate({
        target: newsletterSubscribers.email,
        set: {
          status: 'ACTIVE',
          name: parsed.data.name || undefined,
          updatedAt: new Date(),
        },
      })
      .returning();

    res.status(201).json({
      subscriber,
      message: 'Terima kasih, Anda telah terdaftar pada buletin redaksi LIMENA.',
    });
  } catch (error) {
    console.error('Failed to subscribe newsletter:', error);
    res.status(500).json({ error: 'Gagal mendaftarkan newsletter.' });
  }
});

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(120),
  email: z.string().trim().email('Alamat email tidak valid.').max(160),
  phone: z.string().trim().max(40).optional(),
  topic: z
    .enum([
      'UMUM',
      'REDAKSI_PUSTAKA',
      'LAYANAN_KARYA',
      'PEMESANAN_BUKU',
      'KERJA_SAMA',
    ])
    .default('UMUM'),
  subject: z.string().trim().min(4, 'Subjek pesan minimal 4 karakter.').max(180),
  message: z.string().trim().min(15, 'Pesan minimal 15 karakter.').max(3000),
});

publicWebsiteRouter.post('/api/public/contact', async (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Formulir kontak tidak valid.',
    });
    return;
  }

  try {
    const code = `MSG-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const [inquiry] = await db
      .insert(contactInquiries)
      .values({
        code,
        name: parsed.data.name,
        email: parsed.data.email.toLowerCase(),
        phone: parsed.data.phone || null,
        topic: parsed.data.topic,
        subject: parsed.data.subject,
        message: parsed.data.message,
        status: 'NEW',
      })
      .returning();

    res.status(201).json({
      inquiry,
      message: `Pesan Anda (${inquiry.code}) telah diterima oleh tim PT Lintas Menara Nalar.`,
    });
  } catch (error) {
    console.error('Failed to submit contact inquiry:', error);
    res.status(500).json({ error: 'Gagal mengirim pesan kontak.' });
  }
});

// 8. Dynamic SEO Endpoints: /robots.txt and /sitemap.xml
publicWebsiteRouter.get('/robots.txt', (req, res) => {
  const baseUrl = resolvePublicBaseUrl(req);
  res.type('text/plain; charset=utf-8').send(buildRobotsTxt(baseUrl));
});

publicWebsiteRouter.get('/sitemap.xml', async (req, res) => {
  try {
    await ensureSeeded();
    const baseUrl = resolvePublicBaseUrl(req);
    const [allBooks, allServices, allProfiles, allArticles] = await Promise.all([
      db
        .select({ slug: books.slug, updatedAt: books.updatedAt })
        .from(books)
        .where(and(eq(books.isPublished, true), isNull(books.deletedAt))),
      db
        .select({ slug: servicesCatalog.slug, updatedAt: servicesCatalog.updatedAt })
        .from(servicesCatalog)
        .where(eq(servicesCatalog.isActive, true)),
      db
        .select({
          slug: authorProfiles.slug,
          penName: authorProfiles.penName,
          updatedAt: authorProfiles.updatedAt,
        })
        .from(authorProfiles)
        .where(isNull(authorProfiles.deletedAt)),
      db
        .select({ slug: articles.slug, updatedAt: articles.updatedAt })
        .from(articles)
        .where(and(eq(articles.isPublished, true), isNull(articles.deletedAt))),
    ]);

    const entries = [
      { loc: '/', changefreq: 'daily' as const, priority: '1.0' },
      { loc: '/buku', changefreq: 'daily' as const, priority: '0.9' },
      { loc: '/layanan', changefreq: 'weekly' as const, priority: '0.9' },
      { loc: '/artikel', changefreq: 'daily' as const, priority: '0.8' },
      { loc: '/pustaka', changefreq: 'weekly' as const, priority: '0.8' },
      { loc: '/karya', changefreq: 'weekly' as const, priority: '0.8' },
      { loc: '/tentang-kami', changefreq: 'monthly' as const, priority: '0.7' },
      { loc: '/program-penulis', changefreq: 'monthly' as const, priority: '0.8' },
      { loc: '/kontak', changefreq: 'monthly' as const, priority: '0.6' },
      ...allBooks.map((b) => ({
        loc: `/buku/${b.slug}`,
        lastmod: b.updatedAt.toISOString().slice(0, 10),
        changefreq: 'weekly' as const,
        priority: '0.8',
      })),
      ...allServices.map((s) => ({
        loc: `/layanan/${s.slug}`,
        lastmod: s.updatedAt.toISOString().slice(0, 10),
        changefreq: 'monthly' as const,
        priority: '0.7',
      })),
      ...allProfiles.map((p) => ({
        loc: `/penulis/${p.slug || slugifyText(p.penName)}`,
        lastmod: p.updatedAt.toISOString().slice(0, 10),
        changefreq: 'monthly' as const,
        priority: '0.7',
      })),
      ...allArticles.map((a) => ({
        loc: `/artikel/${a.slug}`,
        lastmod: a.updatedAt.toISOString().slice(0, 10),
        changefreq: 'weekly' as const,
        priority: '0.7',
      })),
    ];

    res.type('application/xml; charset=utf-8').send(buildSitemapXml(baseUrl, entries));
  } catch (error) {
    console.error('Failed to generate sitemap:', error);
    res.status(500).type('text/plain').send('Failed to generate sitemap');
  }
});
