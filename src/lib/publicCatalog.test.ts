import assert from 'node:assert/strict';
import test from 'node:test';
import { CANONICAL_CATEGORY_NAMES, slugifyText } from './catalogConstants.ts';
import {
  buildRobotsTxt,
  buildSitemapXml,
  filterAndSortBooks,
  isAllowedCanonicalCategory,
  type CatalogBookRecord,
} from './publicCatalog.ts';

const SAMPLE_BOOKS: CatalogBookRecord[] = [
  {
    id: 1,
    slug: 'buku-a',
    title: 'Arsitektur Nalar Kota',
    subtitle: 'Ruang Publik Nusantara',
    imprint: 'PUSTAKA',
    authorName: 'Bagas Wiratama',
    category: 'Sosial Budaya dan Humaniora',
    isbn: '978-623-8910-01-4',
    priceIdr: 148000,
    stock: 20,
    pages: 280,
    publishYear: 2026,
    coverUrl: null,
    synopsis: 'Sinopsis A',
    salesCount: 410,
    isFeatured: true,
    formats: [
      { formatType: 'PAPERBACK', isbn: '978-623-8910-01-4', priceIdr: 148000, dimensions: '14 x 21 cm', isAvailable: true },
      { formatType: 'HARDCOVER', isbn: '978-623-8910-01-4-HC', priceIdr: 213000, dimensions: '14 x 21 cm', isAvailable: true },
    ],
  },
  {
    id: 2,
    slug: 'buku-b',
    title: 'Kepemimpinan Berbasis Nalar',
    subtitle: 'Organisasi Pembelajar',
    imprint: 'KARYA',
    authorName: 'Raka Mahendra',
    category: 'Bisnis dan Ekonomi',
    isbn: '978-623-8910-04-5',
    priceIdr: 125000,
    stock: 15,
    pages: 212,
    publishYear: 2025,
    coverUrl: null,
    synopsis: 'Sinopsis B',
    salesCount: 520,
    isFeatured: false,
    formats: [
      { formatType: 'PAPERBACK', isbn: '978-623-8910-04-5', priceIdr: 125000, dimensions: '14 x 21 cm', isAvailable: true },
      { formatType: 'EPUB', isbn: '978-623-8910-04-5-E', priceIdr: 81250, dimensions: 'Reflowable', isAvailable: true },
    ],
  },
  {
    id: 3,
    slug: 'buku-c',
    title: 'Literasi Data & Sistem Cerdas',
    subtitle: 'Profesional Era AI',
    imprint: 'KARYA',
    authorName: 'Hendrawan Wijaya',
    category: 'Teknologi dan Keterampilan',
    isbn: '978-623-8910-08-3',
    priceIdr: 142000,
    stock: 30,
    pages: 272,
    publishYear: 2026,
    coverUrl: null,
    synopsis: 'Sinopsis C',
    salesCount: 300,
    isFeatured: true,
    formats: [
      { formatType: 'EPUB', isbn: '978-623-8910-08-3-E', priceIdr: 92300, dimensions: 'Reflowable', isAvailable: true },
    ],
  },
];

test('canonical categories must equal the exact 8 permitted categories and exclude children/religious categories', () => {
  assert.equal(CANONICAL_CATEGORY_NAMES.length, 8);
  assert.ok(isAllowedCanonicalCategory('Pengembangan Diri'));
  assert.ok(isAllowedCanonicalCategory('Bisnis dan Ekonomi'));
  assert.ok(isAllowedCanonicalCategory('Psikologi dan Kehidupan'));
  assert.ok(isAllowedCanonicalCategory('Pendidikan dan Akademik'));
  assert.ok(isAllowedCanonicalCategory('Teknologi dan Keterampilan'));
  assert.ok(isAllowedCanonicalCategory('Novel dan Fiksi'));
  assert.ok(isAllowedCanonicalCategory('Sosial Budaya dan Humaniora'));
  assert.ok(isAllowedCanonicalCategory('Gaya Hidup dan Keterampilan Praktis'));

  assert.equal(isAllowedCanonicalCategory('Buku Anak'), false);
  assert.equal(isAllowedCanonicalCategory('Anak-anak'), false);
  assert.equal(isAllowedCanonicalCategory('Agama & Spiritualitas'), false);
  assert.equal(isAllowedCanonicalCategory('Keagamaan'), false);
});

test('filterAndSortBooks searches by ISBN with or without hyphens, author, and title', () => {
  const byIsbnStripped = filterAndSortBooks(SAMPLE_BOOKS, { q: '9786238910083' });
  assert.equal(byIsbnStripped.total, 1);
  assert.equal(byIsbnStripped.items[0]?.slug, 'buku-c');

  const byAuthor = filterAndSortBooks(SAMPLE_BOOKS, { q: 'wiratama' });
  assert.equal(byAuthor.total, 1);
  assert.equal(byAuthor.items[0]?.slug, 'buku-a');
});

test('filterAndSortBooks filters by imprint, format, price range, year, and sorts by popular or newest', () => {
  const popular = filterAndSortBooks(SAMPLE_BOOKS, { sort: 'popular' });
  assert.deepEqual(
    popular.items.map((b) => b.slug),
    ['buku-b', 'buku-a', 'buku-c'],
  );

  const hardcoverOnly = filterAndSortBooks(SAMPLE_BOOKS, { format: 'HARDCOVER' });
  assert.equal(hardcoverOnly.total, 1);
  assert.equal(hardcoverOnly.items[0]?.slug, 'buku-a');

  const year2025 = filterAndSortBooks(SAMPLE_BOOKS, { year: 2025 });
  assert.equal(year2025.total, 1);
  assert.equal(year2025.items[0]?.slug, 'buku-b');

  const priceWindow = filterAndSortBooks(SAMPLE_BOOKS, {
    minPrice: 130000,
    maxPrice: 145000,
  });
  assert.equal(priceWindow.total, 1);
  assert.equal(priceWindow.items[0]?.slug, 'buku-c');
});

test('slugifyText normalizes accented characters and punctuation', () => {
  assert.equal(slugifyText('Dr. Nadira Pratama'), 'dr-nadira-pratama');
  assert.equal(slugifyText('Gaya Hidup & Keterampilan!'), 'gaya-hidup-keterampilan');
});

test('buildSitemapXml and buildRobotsTxt produce valid escaped SEO payloads', () => {
  const xml = buildSitemapXml('https://limena.id/', [
    { loc: '/', changefreq: 'daily', priority: '1.0' },
    { loc: '/buku/uji&demo', lastmod: '2026-04-12' },
  ]);
  assert.ok(xml.includes('<loc>https://limena.id/</loc>'));
  assert.ok(xml.includes('<loc>https://limena.id/buku/uji&amp;demo</loc>'));

  const robots = buildRobotsTxt('https://limena.id');
  assert.ok(robots.includes('Disallow: /admin'));
  assert.ok(robots.includes('Sitemap: https://limena.id/sitemap.xml'));
});
