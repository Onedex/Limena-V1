import { CANONICAL_CATEGORY_NAMES } from './catalogConstants.ts';

export type BookSortOption = 'newest' | 'popular' | 'price_asc' | 'price_desc';

export interface CatalogBookRecord {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  imprint: string;
  authorName: string;
  authorSlug?: string | null;
  category: string;
  isbn: string | null;
  priceIdr: number;
  stock: number;
  pages: number;
  dimensions?: string | null;
  publishYear: number;
  coverUrl: string | null;
  synopsis: string;
  tableOfContents?: string | null;
  previewExcerpt?: string | null;
  salesCount?: number;
  isFeatured: boolean;
  formats?: Array<{
    formatType: string;
    isbn: string | null;
    priceIdr: number;
    dimensions: string | null;
    isAvailable: boolean;
  }>;
  createdAt?: string | Date;
}

export interface BookQueryFilter {
  q?: string;
  imprint?: string;
  category?: string;
  format?: string;
  minPrice?: number;
  maxPrice?: number;
  year?: number;
  sort?: BookSortOption;
  page?: number;
  limit?: number;
}

export function isAllowedCanonicalCategory(categoryName: string): boolean {
  return CANONICAL_CATEGORY_NAMES.includes(categoryName);
}

export function filterAndSortBooks<T extends CatalogBookRecord>(
  allBooks: T[],
  filter: BookQueryFilter,
): {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
} {
  const q = filter.q?.trim().toLowerCase() ?? '';
  const imprint = filter.imprint?.trim().toUpperCase() ?? '';
  const category = filter.category?.trim() ?? '';
  const format = filter.format?.trim().toUpperCase() ?? '';
  const minPrice =
    typeof filter.minPrice === 'number' && Number.isFinite(filter.minPrice)
      ? filter.minPrice
      : undefined;
  const maxPrice =
    typeof filter.maxPrice === 'number' && Number.isFinite(filter.maxPrice)
      ? filter.maxPrice
      : undefined;
  const year =
    typeof filter.year === 'number' && Number.isFinite(filter.year)
      ? filter.year
      : undefined;

  const filtered = allBooks.filter((book) => {
    if (imprint && imprint !== 'ALL' && book.imprint.toUpperCase() !== imprint) {
      return false;
    }
    if (category && category !== 'ALL' && book.category !== category) {
      return false;
    }
    if (format && format !== 'ALL') {
      const hasFormat = (book.formats ?? []).some(
        (f) => f.formatType.toUpperCase() === format && f.isAvailable,
      );
      if (!hasFormat) return false;
    }
    if (minPrice !== undefined && book.priceIdr < minPrice) {
      return false;
    }
    if (maxPrice !== undefined && book.priceIdr > maxPrice) {
      return false;
    }
    if (year !== undefined && book.publishYear !== year) {
      return false;
    }
    if (q) {
      const normalizedQueryIsbn = q.replace(/[-\s]/g, '');
      const normalizedBookIsbn = (book.isbn ?? '').toLowerCase().replace(/[-\s]/g, '');
      const matchesTitle = book.title.toLowerCase().includes(q);
      const matchesSubtitle = (book.subtitle ?? '').toLowerCase().includes(q);
      const matchesAuthor = book.authorName.toLowerCase().includes(q);
      const matchesIsbn =
        (book.isbn ?? '').toLowerCase().includes(q) ||
        (normalizedQueryIsbn.length >= 3 &&
          normalizedBookIsbn.includes(normalizedQueryIsbn));
      const matchesCategory = book.category.toLowerCase().includes(q);
      if (
        !matchesTitle &&
        !matchesSubtitle &&
        !matchesAuthor &&
        !matchesIsbn &&
        !matchesCategory
      ) {
        return false;
      }
    }
    return true;
  });

  const sort = filter.sort ?? 'newest';
  const sorted = [...filtered].sort((a, b) => {
    if (sort === 'popular') {
      const diff = (b.salesCount ?? 0) - (a.salesCount ?? 0);
      if (diff !== 0) return diff;
      return b.publishYear - a.publishYear;
    }
    if (sort === 'price_asc') {
      return a.priceIdr - b.priceIdr;
    }
    if (sort === 'price_desc') {
      return b.priceIdr - a.priceIdr;
    }
    // newest: publishYear desc, then featured, then id desc
    if (b.publishYear !== a.publishYear) {
      return b.publishYear - a.publishYear;
    }
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (timeB !== timeA) return timeB - timeA;
    return b.id - a.id;
  });

  const limit = Math.max(1, Math.min(48, Math.floor(filter.limit ?? 6)));
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.max(1, Math.min(totalPages, Math.floor(filter.page ?? 1)));
  const start = (page - 1) * limit;

  return {
    items: sorted.slice(start, start + limit),
    total,
    page,
    limit,
    totalPages,
  };
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq?: 'daily' | 'weekly' | 'monthly';
  priority?: string;
}

export function buildSitemapXml(baseUrl: string, entries: SitemapEntry[]): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const urls = entries
    .map((entry) => {
      const fullUrl = entry.loc.startsWith('http')
        ? entry.loc
        : `${cleanBase}${entry.loc.startsWith('/') ? '' : '/'}${entry.loc}`;
      const lines = [`    <loc>${escapeXml(fullUrl)}</loc>`];
      if (entry.lastmod) {
        lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
      }
      if (entry.changefreq) {
        lines.push(`    <changefreq>${entry.changefreq}</changefreq>`);
      }
      if (entry.priority) {
        lines.push(`    <priority>${entry.priority}</priority>`);
      }
      return `  <url>\n${lines.join('\n')}\n  </url>`;
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urls,
    '</urlset>',
  ].join('\n');
}

export function buildRobotsTxt(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    'Disallow: /checkout',
    'Disallow: /keranjang',
    `Sitemap: ${cleanBase}/sitemap.xml`,
    '',
  ].join('\n');
}
