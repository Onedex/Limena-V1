import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ErrorState, LoadingState } from '../components/StateViews';
import { SeoHead } from '../components/SeoHead';
import { buildArticleJsonLd } from '../lib/seo';
import { ArticleCard } from '../components/ds/CatalogCards';

interface ArticleDetailResponse {
  article: {
    id: string;
    slug: string;
    title: string;
    excerpt: string;
    body: string;
    category: string;
    imprintCode: string;
    authorName: string;
    authorSlug: string;
    coverImageUrl: string | null;
    readMinutes: number;
    publishedAt: string | null;
  };
  relatedArticles: Array<{
    id: string;
    slug: string;
    title: string;
    excerpt: string;
    category: string;
    imprintCode: string;
    readMinutes: number;
    publishedAt: string | null;
  }>;
}

export function ArticleDetailPage() {
  const { slug } = useParams<{ slug: string }>();

  const { data, isLoading, isError, error, refetch } =
    useQuery<ArticleDetailResponse>({
      queryKey: ['public-article', slug],
      queryFn: async () => {
        const res = await fetch(`/api/articles/${slug}`);
        if (!res.ok) throw new Error('Artikel tidak ditemukan.');
        return res.json();
      },
      enabled: Boolean(slug),
    });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12">
        <LoadingState label="Memuat artikel..." rows={5} />
      </div>
    );
  }

  if (isError || !data?.article) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <Link
          to="/artikel"
          className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#5C5855] hover:text-[#141414]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Artikel
        </Link>
        <ErrorState
          message={
            error instanceof Error ? error.message : 'Artikel tidak ditemukan.'
          }
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const { article, relatedArticles } = data;
  const paragraphs = article.body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      <SeoHead
        title={article.title}
        description={article.excerpt}
        canonicalPath={`/artikel/${article.slug}`}
        ogType="article"
        jsonLd={buildArticleJsonLd(window.location.origin, article)}
      />

      <article className="mx-auto max-w-[68ch] space-y-8">
        <Link
          to="/artikel"
          className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#5C5855] hover:text-[#141414] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Semua Artikel Redaksi
        </Link>

        <header className="space-y-4 pb-6 border-b border-[#141414]">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#5C5855]">
            <span className="text-[#6B1D2A]">{article.category}</span>
            <span aria-hidden="true">·</span>
            <span>
              {article.publishedAt
                ? new Date(article.publishedAt).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })
                : 'Terbitan LIMENA'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{article.readMinutes} menit baca</span>
          </div>

          <h1 className="font-editorial text-3xl sm:text-5xl font-normal text-[#141414] leading-[1.14] tracking-[-0.015em]">
            {article.title}
          </h1>

          <p className="font-editorial italic text-lg text-[#5C5855] leading-relaxed">
            {article.excerpt}
          </p>

          <p className="text-sm text-[#5C5855] pt-3 border-t border-[#D8D2C8]">
            Ditulis oleh{' '}
            <Link
              to={`/penulis/${article.authorSlug}`}
              className="font-medium text-[#141414] underline underline-offset-4 decoration-[#6B1D2A] hover:text-[#6B1D2A]"
            >
              {article.authorName}
            </Link>
          </p>
        </header>

        {article.coverImageUrl && (
          <figure className="border border-[#141414] bg-[#E8E3DA] aspect-[16/9] overflow-hidden">
            <img
              src={article.coverImageUrl}
              alt={article.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </figure>
        )}

        <div className="font-editorial text-[18px] text-[#141414]/90 leading-[1.82] space-y-6">
          {paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
      </article>

      {relatedArticles.length > 0 && (
        <section className="pt-12 border-t border-[#141414] space-y-8">
          <div className="space-y-1">
            <p className="type-eyebrow">Bacaan Lanjutan</p>
            <h2 className="type-section-heading">Artikel Terkait Lainnya</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedArticles.map((rel) => (
              <ArticleCard
                key={rel.id}
                title={rel.title}
                excerpt={rel.excerpt}
                category={rel.category}
                imprintCode={rel.imprintCode}
                readMinutes={rel.readMinutes}
                publishedLabel={
                  rel.publishedAt
                    ? new Date(rel.publishedAt).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'Redaksi'
                }
                to={`/artikel/${rel.slug}`}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
