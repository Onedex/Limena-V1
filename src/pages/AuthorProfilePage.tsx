import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Briefcase, FileText } from 'lucide-react';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useCart } from '../components/CartContext';
import { SeoHead } from '../components/SeoHead';
import { buildAuthorJsonLd } from '../lib/seo';
import {
  ArticleCard,
  BookGrid,
  type BookCardData,
} from '../components/ds/CatalogCards';

interface AuthorProfileResponse {
  author: {
    id?: string;
    slug: string;
    penName: string;
    affiliation: string | null;
    expertise: string | null;
    biography: string | null;
    avatarUrl: string | null;
  };
  books: BookCardData[];
  articles: Array<{
    id: string;
    slug: string;
    title: string;
    excerpt: string;
    category: string;
    imprintCode: string;
    publishedAt: string | null;
    readMinutes: number;
  }>;
}

export function AuthorProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const { addItem } = useCart();

  const { data, isLoading, isError, error, refetch } =
    useQuery<AuthorProfileResponse>({
      queryKey: ['public-author', slug],
      queryFn: async () => {
        const res = await fetch(`/api/authors/${slug}`);
        if (!res.ok) throw new Error('Profil penulis tidak ditemukan.');
        return res.json();
      },
      enabled: Boolean(slug),
    });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12">
        <LoadingState label="Memuat profil penulis..." rows={4} />
      </div>
    );
  }

  if (isError || !data?.author) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <Link
          to="/buku"
          className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#5C5855] hover:text-[#141414]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Katalog Buku
        </Link>
        <ErrorState
          message={
            error instanceof Error
              ? error.message
              : 'Profil penulis tidak ditemukan.'
          }
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const { author, books, articles } = data;
  const initials = author.penName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      <SeoHead
        title={`${author.penName} — Profil Penulis LIMENA`}
        description={
          author.biography ||
          `Profil profesional, daftar buku, dan tulisan ${author.penName} di ekosistem penerbitan LIMENA.`
        }
        canonicalPath={`/penulis/${author.slug}`}
        ogType="profile"
        jsonLd={buildAuthorJsonLd(window.location.origin, author)}
      />

      <Link
        to="/buku"
        className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#5C5855] hover:text-[#141414] transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Kembali ke Katalog Buku
      </Link>

      {/* Author Identity & Professional Profile */}
      <section className="border border-[#141414] bg-[#FFFFFF] p-8 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        <div className="md:col-span-3 flex flex-col items-start">
          {author.avatarUrl ? (
            <img
              src={author.avatarUrl}
              alt={`Foto ${author.penName}`}
              referrerPolicy="no-referrer"
              className="h-36 w-36 object-cover border border-[#141414]"
            />
          ) : (
            <div className="h-36 w-36 border border-[#141414] bg-[#141414] text-[#F7F5F0] font-editorial text-4xl font-normal flex items-center justify-center">
              {initials || 'LN'}
            </div>
          )}
        </div>

        <div className="md:col-span-9 space-y-4">
          <div className="space-y-2 pb-4 border-b border-[#D8D2C8]">
            <p className="type-eyebrow">Profil Penulis Resmi LIMENA</p>
            <h1 className="type-page-title">{author.penName}</h1>
            {author.affiliation && (
              <p className="inline-flex items-center gap-2 font-mono text-xs text-[#5C5855]">
                <Briefcase className="h-3.5 w-3.5 text-[#6B1D2A]" />
                {author.affiliation}
              </p>
            )}
          </div>

          {author.expertise && (
            <div className="space-y-1">
              <p className="type-tech-label">Bidang Keahlian</p>
              <p className="text-sm font-medium text-[#141414]">
                {author.expertise}
              </p>
            </div>
          )}

          <div className="space-y-1.5 pt-2">
            <p className="type-tech-label">Biografi</p>
            <p className="font-editorial text-base text-[#141414]/85 leading-relaxed max-w-prose">
              {author.biography ||
                `${author.penName} adalah penulis kontributor dalam ekosistem penerbitan PT Lintas Menara Nalar.`}
            </p>
          </div>
        </div>
      </section>

      {/* Author Books */}
      <section className="space-y-8">
        <div className="flex items-center gap-2.5 pb-4 border-b border-[#141414]">
          <BookOpen className="h-4 w-4 text-[#6B1D2A]" />
          <h2 className="type-section-heading">
            Daftar Buku Karya {author.penName}
          </h2>
        </div>

        <BookGrid
          books={books}
          columns={3}
          onAddToCart={(b) =>
            addItem({
              bookId: b.id,
              slug: b.slug,
              title: b.title,
              authorName: b.authorName,
              imprint: b.imprint,
              priceIdr: b.priceIdr,
              coverUrl: b.coverUrl ?? null,
              maxStock: b.stock,
            })
          }
        />
      </section>

      {/* Related Articles */}
      {articles.length > 0 && (
        <section className="space-y-8 pt-6 border-t border-[#D8D2C8]">
          <div className="flex items-center gap-2.5">
            <FileText className="h-4 w-4 text-[#6B1D2A]" />
            <h2 className="type-section-heading">
              Artikel &amp; Esai Terkait
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {articles.map((art) => (
              <ArticleCard
                key={art.id}
                title={art.title}
                excerpt={art.excerpt}
                category={art.category}
                imprintCode={art.imprintCode}
                readMinutes={art.readMinutes}
                publishedLabel={
                  art.publishedAt
                    ? new Date(art.publishedAt).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'Redaksi'
                }
                to={`/artikel/${art.slug}`}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
