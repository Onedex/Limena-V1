import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { ErrorState, EmptyState, LoadingState } from '../components/StateViews';
import { SeoHead } from '../components/SeoHead';
import { ArticleCard } from '../components/ds/CatalogCards';
import { FilterPanel, SearchBar } from '../components/ds/SearchAndFilters';

interface ArticleRow {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  imprintCode: string;
  authorName: string;
  authorSlug: string;
  coverImageUrl: string | null;
  readMinutes: number;
  isFeatured: boolean;
  publishedAt: string | null;
}

interface ArticlesResponse {
  articles: ArticleRow[];
  featuredArticles: ArticleRow[];
  categories: string[];
  total: number;
}

export function ArticlesPage() {
  const [category, setCategory] = useState<string>('ALL');
  const [queryText, setQueryText] = useState<string>('');

  const { data, isLoading, isError, error, refetch } =
    useQuery<ArticlesResponse>({
      queryKey: ['public-articles', category, queryText],
      queryFn: async () => {
        const params = new URLSearchParams();
        if (category !== 'ALL') params.set('category', category);
        if (queryText.trim()) params.set('q', queryText.trim());
        const res = await fetch(`/api/articles?${params.toString()}`);
        if (!res.ok) throw new Error('Gagal memuat daftar artikel.');
        return res.json();
      },
    });

  const featuredLead = data?.featuredArticles?.[0];
  const latestArticles = data?.articles ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <SeoHead
        title="Artikel & Esai Redaksi — LIMENA"
        description="Esai editorial, panduan penulisan, strategi kurasi naskah, dan ulasan kerajinan penerbitan buku dari PT Lintas Menara Nalar."
        canonicalPath="/artikel"
      />

      {/* Editorial Publication Header */}
      <div className="space-y-3 pb-8 border-b border-[#141414] max-w-3xl">
        <p className="type-eyebrow">Jurnal &amp; Esai Editorial LIMENA</p>
        <h1 className="type-page-title">Artikel, Esai &amp; Panduan Penulis</h1>
        <p className="font-editorial text-lg text-[#5C5855] leading-relaxed">
          Gagasan seputar dunia literasi, proses penyuntingan berjenjang, desain
          tipografi buku, dan panduan praktis bagi penulis Indonesia.
        </p>
      </div>

      {/* Featured Article Highlight */}
      {featuredLead && !queryText.trim() && category === 'ALL' && (
        <section className="space-y-4">
          <p className="type-tech-label text-[#6B1D2A]">Sorotan Redaksi</p>
          <Link
            to={`/artikel/${featuredLead.slug}`}
            className="group border border-[#141414] bg-[#FFFFFF] grid grid-cols-1 lg:grid-cols-12 items-stretch hover:bg-[#F7F5F0]/50 transition-colors"
          >
            {featuredLead.coverImageUrl && (
              <div className="lg:col-span-5 min-h-[260px] bg-[#E8E3DA] border-b lg:border-b-0 lg:border-r border-[#141414] overflow-hidden">
                <img
                  src={featuredLead.coverImageUrl}
                  alt={featuredLead.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between space-y-6">
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#5C5855]">
                  <span className="text-[#6B1D2A]">
                    {featuredLead.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {featuredLead.publishedAt
                      ? new Date(featuredLead.publishedAt).toLocaleDateString(
                          'id-ID',
                          { day: 'numeric', month: 'long', year: 'numeric' },
                        )
                      : 'Pilihan Redaksi'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {featuredLead.readMinutes} menit baca
                  </span>
                </div>
                <h2 className="font-editorial text-3xl font-normal text-[#141414] group-hover:text-[#6B1D2A] leading-snug transition-colors">
                  {featuredLead.title}
                </h2>
                <p className="font-editorial text-base text-[#5C5855] leading-relaxed max-w-prose">
                  {featuredLead.excerpt}
                </p>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[#D8D2C8] text-sm">
                <span className="text-[#5C5855]">
                  Oleh{' '}
                  <strong className="font-medium text-[#141414]">
                    {featuredLead.authorName}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.1em] text-[#141414] group-hover:text-[#6B1D2A]">
                  Baca Artikel
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          </Link>
        </section>
      )}

      {/* Search & Category Filter */}
      <div className="space-y-4">
        <SearchBar
          value={queryText}
          onChange={setQueryText}
          placeholder="Cari judul artikel, topik penulisan, atau nama penulis..."
          ariaLabel="Cari artikel editorial"
        />

        <FilterPanel
          tabs={[
            { value: 'ALL', label: 'Semua Kategori' },
            ...(data?.categories ?? []).map((cat) => ({
              value: cat,
              label: cat,
            })),
          ]}
          activeTab={category}
          onTabChange={setCategory}
          onReset={
            category !== 'ALL' || queryText
              ? () => {
                  setCategory('ALL');
                  setQueryText('');
                }
              : undefined
          }
        />
      </div>

      {/* Latest / Filtered Articles */}
      <section className="space-y-6">
        <h2 className="type-section-heading">
          {category === 'ALL' && !queryText
            ? 'Artikel Terbaru'
            : `Hasil Artikel (${latestArticles.length})`}
        </h2>

        {isLoading && <LoadingState label="Memuat artikel editorial..." rows={4} />}
        {isError && (
          <ErrorState
            message={
              error instanceof Error ? error.message : 'Gagal memuat artikel.'
            }
            onRetry={() => refetch()}
          />
        )}

        {!isLoading && latestArticles.length === 0 && (
          <EmptyState
            title="Artikel tidak ditemukan"
            description="Tidak ada artikel yang cocok dengan kata kunci atau kategori yang dipilih."
            actionLabel="Tampilkan Semua Artikel"
            onAction={() => {
              setCategory('ALL');
              setQueryText('');
            }}
          />
        )}

        {latestArticles.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {latestArticles.map((art) => (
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
        )}
      </section>
    </div>
  );
}
