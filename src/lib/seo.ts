export interface JsonLdOrganizationInput {
  origin: string;
}

export function buildOrganizationJsonLd(origin: string) {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'PT Lintas Menara Nalar',
    alternateName: 'LIMENA',
    url: cleanOrigin,
    description:
      'Ekosistem penerbitan buku terpadu di Indonesia yang menaungi penerbit kurasi Limena Pustaka dan layanan penerbitan profesional Limena Karya.',
    subOrganization: [
      {
        '@type': 'Organization',
        name: 'Limena Pustaka',
        slogan: 'Setiap gagasan punya ruang untuk tumbuh.',
      },
      {
        '@type': 'Organization',
        name: 'Limena Karya',
      },
    ],
  };
}

export function buildBookJsonLd(
  origin: string,
  book: {
    slug: string;
    title: string;
    subtitle?: string | null;
    authorName: string;
    isbn?: string | null;
    pages: number;
    publishYear: number;
    priceIdr: number;
    stock: number;
    synopsis: string;
    imprint: string;
  },
) {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: book.subtitle ? `${book.title}: ${book.subtitle}` : book.title,
    url: `${cleanOrigin}/buku/${book.slug}`,
    author: {
      '@type': 'Person',
      name: book.authorName,
    },
    publisher: {
      '@type': 'Organization',
      name:
        book.imprint === 'KARYA'
          ? 'Limena Karya (PT Lintas Menara Nalar)'
          : 'Limena Pustaka (PT Lintas Menara Nalar)',
    },
    isbn: book.isbn || undefined,
    numberOfPages: book.pages,
    datePublished: String(book.publishYear),
    description: book.synopsis,
    inLanguage: 'id',
    offers: {
      '@type': 'Offer',
      priceCurrency: 'IDR',
      price: book.priceIdr,
      availability:
        book.stock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      url: `${cleanOrigin}/buku/${book.slug}`,
    },
  };
}

export function buildArticleJsonLd(
  origin: string,
  article: {
    slug: string;
    title: string;
    excerpt: string;
    authorName: string;
    publishedAt?: string | Date | null;
    category: string;
  },
) {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.excerpt,
    articleSection: article.category,
    url: `${cleanOrigin}/artikel/${article.slug}`,
    author: {
      '@type': 'Person',
      name: article.authorName,
    },
    publisher: {
      '@type': 'Organization',
      name: 'PT Lintas Menara Nalar',
    },
    datePublished: article.publishedAt
      ? new Date(article.publishedAt).toISOString()
      : undefined,
    inLanguage: 'id',
  };
}

export function buildAuthorJsonLd(
  origin: string,
  author: {
    slug: string;
    penName: string;
    affiliation?: string | null;
    biography?: string | null;
  },
) {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: author.penName,
    url: `${cleanOrigin}/penulis/${author.slug}`,
    description: author.biography || undefined,
    affiliation: author.affiliation
      ? {
          '@type': 'Organization',
          name: author.affiliation,
        }
      : undefined,
  };
}

export function buildServiceJsonLd(
  origin: string,
  service: {
    slug: string;
    name: string;
    summary: string;
    basePriceIdr: number;
  },
) {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.name,
    description: service.summary,
    url: `${cleanOrigin}/layanan/${service.slug}`,
    provider: {
      '@type': 'Organization',
      name: 'Limena Karya — PT Lintas Menara Nalar',
    },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'IDR',
      price: service.basePriceIdr,
    },
  };
}
