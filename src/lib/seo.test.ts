import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildArticleJsonLd,
  buildAuthorJsonLd,
  buildBookJsonLd,
  buildOrganizationJsonLd,
  buildServiceJsonLd,
} from './seo.ts';

test('SEO JSON-LD builders emit valid Schema.org payloads', () => {
  const org = buildOrganizationJsonLd('https://limena.id/');
  assert.equal(org['@type'], 'Organization');
  assert.equal(org.name, 'PT Lintas Menara Nalar');

  const book = buildBookJsonLd('https://limena.id', {
    slug: 'arsitektur-nalar-kota',
    title: 'Arsitektur Nalar Kota',
    subtitle: 'Ruang Publik',
    authorName: 'Bagas Wiratama',
    isbn: '978-623-8910-01-4',
    pages: 284,
    publishYear: 2026,
    priceIdr: 148000,
    stock: 10,
    synopsis: 'Sinopsis ringkas.',
    imprint: 'PUSTAKA',
  });
  assert.equal(book['@type'], 'Book');
  assert.equal(book.offers.priceCurrency, 'IDR');
  assert.equal(book.offers.availability, 'https://schema.org/InStock');

  const article = buildArticleJsonLd('https://limena.id', {
    slug: 'kurasi',
    title: 'Kurasi Editorial',
    excerpt: 'Ringkasan esai.',
    authorName: 'Dr. Nadira Pratama',
    publishedAt: '2026-04-12T00:00:00Z',
    category: 'Esai Redaksi',
  });
  assert.equal(article['@type'], 'Article');
  assert.equal(article.url, 'https://limena.id/artikel/kurasi');

  const author = buildAuthorJsonLd('https://limena.id', {
    slug: 'bagas-wiratama',
    penName: 'Bagas Wiratama',
    affiliation: 'Kurator Kota',
    biography: 'Arsitek lanskap.',
  });
  assert.equal(author['@type'], 'Person');

  const svc = buildServiceJsonLd('https://limena.id', {
    slug: 'ghostwriting-profesional',
    name: 'Ghostwriting',
    summary: 'Penulisan buku utuh.',
    basePriceIdr: 28000000,
  });
  assert.equal(svc['@type'], 'Service');
});
