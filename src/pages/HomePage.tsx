import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/primitives';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useCart } from '../components/CartContext';
import { SeoHead } from '../components/SeoHead';
import { LimenaMark } from '../components/LimenaLogo';
import { BookCover } from '../components/BookCover';
import { LIMENA_BRAND } from '../design-system/tokens';
import { buildOrganizationJsonLd } from '../lib/seo';
import { formatIdr } from '../lib/domain';
import { humanizeServiceCopy } from '../lib/karyaScheme';
import { BookCard, type BookCardData } from '../components/ds/CatalogCards';

interface OverviewResponse {
  featuredBooks: BookCardData[];
  newestBooks: BookCardData[];
  totalBooks: number;
  categories: Array<{
    slug: string;
    name: string;
    description: string;
    bookCount: number;
  }>;
  services: Array<{
    id: number;
    slug: string;
    code: string;
    name: string;
    category: string;
    summary: string;
    deliverables: string;
    basePriceIdr: number;
    estimatedDays: number;
  }>;
  latestArticles: Array<{
    id: string;
    slug: string;
    title: string;
    excerpt: string;
    category: string;
    imprintCode: string;
    publishedAt: string | null;
    readMinutes: number;
  }>;
  stats: {
    totalBooks: number;
    totalServices: number;
    totalAuthors: number;
    totalArticles: number;
  };
}

const PUBLISHING_FLOW = [
  {
    step: '01',
    title: 'Pilih paket & daftar mitra',
    description: 'Pilih paket penerbitan (Narasi, Aksara, Terbit, Maestro), atau jasa Ghostwriting di Limena Karya.',
  },
  {
    step: '02',
    title: 'Produksi & penyuntingan',
    description: 'Tata letak, desain sampul, penyuntingan, dan pengurusan ISBN sesuai paket yang Anda pilih.',
  },
  {
    step: '03',
    title: 'Terbit & distribusi',
    description: 'Buku rilis resmi dengan pelaporan transaksi dan royalti yang transparan.',
  },
  {
    step: '04',
    title: 'Peluang scouting',
    description: 'Karya mitra Limena Karya yang menonjol berpeluang dihubungi tim scouting untuk naik ke lini Limena Pustaka.',
  },
];

const IMPRINT_DATA = {
  pustaka: {
    id: 'pustaka' as const,
    name: 'Limena Pustaka',
    tagline: LIMENA_BRAND.tagline,
    description:
      'Lini unggulan untuk karya-karya pilihan redaksi. Limena Pustaka tidak membuka jalur pengajuan terpisah—penempatan di lini ini ditentukan melalui kurasi internal terhadap naskah di ekosistem penerbitan Limena.',
    primaryLabel: 'Jelajahi Katalog',
    primaryTo: '/buku?imprint=PUSTAKA',
    secondaryLabel: 'Layanan Limena Karya',
    secondaryTo: '/layanan',
    dark: true,
    markMode: 'solid' as const,
  },
  karya: {
    id: 'karya' as const,
    name: 'Limena Karya',
    tagline: 'Pendampingan profesional dari draf hingga siap edar.',
    description:
      'Layanan penulisan dan penerbitan terukur untuk penulis mandiri, akademisi, dan institusi—mulai dari jasa Ghostwriting hingga paket penerbitan lengkap.',
    primaryLabel: 'Lihat layanan',
    primaryTo: '/layanan',
    secondaryLabel: 'Cara kerja',
    secondaryTo: '/karya',
    dark: false,
    markMode: 'outline' as const,
  },
};

type ImprintKey = keyof typeof IMPRINT_DATA;

function ImprintCard({
  imprint,
}: {
  imprint: (typeof IMPRINT_DATA)[ImprintKey];
}) {
  const isDark = imprint.dark;
  return (
    <div
      className={
        isDark
          ? 'relative overflow-hidden rounded-2xl bg-[#141414] bg-gradient-to-br from-[#141414] via-[#191516] to-[#3B141D] text-[#F7F5F0] p-6 sm:p-8 flex flex-col justify-between gap-7 shadow-[0_12px_36px_rgba(20,20,20,0.16)] transition-all duration-200 hover:-translate-y-0.5'
          : 'relative overflow-hidden rounded-2xl bg-[#FFFFFF] text-[#141414] p-6 sm:p-8 flex flex-col justify-between gap-7 shadow-[0_4px_24px_rgba(20,20,20,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_32px_rgba(20,20,20,0.09)]'
      }
    >
      {isDark && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 h-52 w-52 rounded-full bg-[#6B1D2A]/25 blur-3xl"
        />
      )}

      <div className="relative z-10 space-y-4">
        <div className="flex items-center gap-3">
          <div
            className={
              isDark
                ? 'h-10 w-10 rounded-xl bg-[#F7F5F0]/10 flex items-center justify-center shrink-0'
                : 'h-10 w-10 rounded-xl bg-[#F7F5F0] flex items-center justify-center shrink-0'
            }
          >
            <LimenaMark
              mode={imprint.markMode}
              size={22}
              inkColor={isDark ? '#F7F5F0' : '#141414'}
              accentColor="#6B1D2A"
            />
          </div>
          <h3 className="font-display text-2xl font-medium leading-tight">
            {imprint.name}
          </h3>
        </div>

        <p
          className={
            isDark
              ? 'font-display italic text-[15px] text-[#F7F5F0]/80'
              : 'font-display italic text-[15px] text-[#6B1D2A]'
          }
        >
          &ldquo;{imprint.tagline}&rdquo;
        </p>

        <p
          className={
            isDark
              ? 'text-[15px] text-[#F7F5F0]/80 leading-relaxed'
              : 'text-[15px] text-[#5C5855] leading-relaxed'
          }
        >
          {imprint.description}
        </p>
      </div>

      <div className="relative z-10 flex flex-wrap items-center gap-2.5">
        <Button
          size="default"
          className={
            isDark
              ? 'bg-[#F7F5F0] text-[#141414] hover:bg-[#ECE8E0]'
              : 'bg-[#141414] text-[#F7F5F0] hover:bg-[#6B1D2A]'
          }
          asChild
        >
          <Link to={imprint.primaryTo}>{imprint.primaryLabel}</Link>
        </Button>
        <Button
          variant="outline"
          size="default"
          className={
            isDark
              ? 'bg-transparent border-[#F7F5F0]/30 text-[#F7F5F0] hover:bg-[#F7F5F0]/12 hover:text-[#F7F5F0] hover:border-[#F7F5F0]/50'
              : ''
          }
          asChild
        >
          <Link to={imprint.secondaryTo}>{imprint.secondaryLabel}</Link>
        </Button>
      </div>
    </div>
  );
}

export function HomePage() {
  const { addItem } = useCart();

  const [catalogTab, setCatalogTab] = useState<'featured' | 'newest'>('featured');
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | null>(null);
  const [activeImprint, setActiveImprint] = useState<ImprintKey>('pustaka');

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [submittingNewsletter, setSubmittingNewsletter] = useState(false);
  const [subscribedMessage, setSubscribedMessage] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery<OverviewResponse>({
    queryKey: ['public-overview'],
    queryFn: async () => {
      const res = await fetch('/api/public/overview');
      if (!res.ok) throw new Error('Gagal memuat data ekosistem LIMENA.');
      return res.json();
    },
  });

  const activeBooks = useMemo(() => {
    if (!data) return [];
    return catalogTab === 'featured' ? data.featuredBooks : data.newestBooks;
  }, [data, catalogTab]);

  const heroPrimaryBook = data?.featuredBooks?.[0] ?? null;
  const heroSecondaryBook = data?.featuredBooks?.[1] ?? null;

  const selectedCategory = useMemo(() => {
    if (!data?.categories || !selectedCategorySlug) return null;
    return data.categories.find((c) => c.slug === selectedCategorySlug) ?? null;
  }, [data, selectedCategorySlug]);

  const featuredAuthors = useMemo(() => {
    const source = [...(data?.featuredBooks ?? []), ...(data?.newestBooks ?? [])];
    const seen = new Set<string>();
    const list: Array<{ name: string; slug: string }> = [];
    for (const book of source) {
      const key = book.authorSlug || book.authorName;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push({
        name: book.authorName,
        slug: book.authorSlug || '',
      });
      if (list.length >= 6) break;
    }
    return list;
  }, [data]);

  const handleAddBookToCart = (book: BookCardData) => {
    addItem({
      bookId: book.id,
      slug: book.slug,
      title: book.title,
      authorName: book.authorName,
      imprint: book.imprint,
      priceIdr: book.priceIdr,
      coverUrl: book.coverUrl ?? null,
      maxStock: book.stock,
    });
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubmittingNewsletter(true);
    try {
      const res = await fetch('/api/public/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: newsletterEmail.trim(),
          source: 'HOMEPAGE',
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Gagal mendaftar buletin.');
      }
      setSubscribedMessage(payload.message);
      setNewsletterEmail('');
      toast.success(payload.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mendaftar newsletter.');
    } finally {
      setSubmittingNewsletter(false);
    }
  };

  const totalServices = data?.stats?.totalServices ?? 3;
  const totalBooks = data?.totalBooks ?? 9;

  return (
    <div className="bg-[#F7F5F0] text-[#141414]">
      <SeoHead
        title="LIMENA — Penerbitan Buku & Layanan Editorial PT Lintas Menara Nalar"
        description="Setiap gagasan punya ruang untuk tumbuh. Terbitkan buku melalui layanan profesional Limena Karya dan jelajahi koleksi eksklusif Limena Pustaka."
        canonicalPath="/"
        jsonLd={buildOrganizationJsonLd(window.location.origin)}
      />

      {/* 1. Modern Editorial Hero */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-4">
              <h1 className="font-display text-[2.25rem] sm:text-[3rem] lg:text-[3.5rem] font-medium leading-[1.1] tracking-[-0.025em] text-[#141414]">
                Setiap gagasan punya ruang untuk tumbuh.
              </h1>
              <p className="text-[15px] sm:text-[17px] text-[#5C5855] leading-relaxed max-w-xl">
                Mulai perjalanan penerbitan Anda bersama{' '}
                <Link
                  to="/karya"
                  className="font-semibold text-[#6B1D2A] hover:underline underline-offset-4 transition-all duration-200"
                >
                  Limena Karya
                </Link>{' '}
                dan jelajahi karya pilihan redaksi dari{' '}
                <Link
                  to="/pustaka"
                  className="font-semibold text-[#6B1D2A] hover:underline underline-offset-4 transition-all duration-200"
                >
                  Limena Pustaka
                </Link>
                .
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button variant="default" size="lg" asChild>
                <Link to="/buku">
                  Jelajahi katalog
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link to="/layanan">Terbitkan buku</Link>
              </Button>
            </div>

            {/* Quiet borderless summary line */}
            <p className="text-[13px] text-[#5C5855] tabular-nums pt-1">
              2 imprint resmi · {totalServices} layanan penerbitan · {totalBooks} judul katalog
            </p>
          </div>

          {/* Larger, well-proportioned portrait 2:3 featured book showcase */}
          <div className="lg:col-span-6">
            <div className="relative flex items-center justify-center lg:justify-end">
              <Link
                to={heroPrimaryBook ? `/buku/${heroPrimaryBook.slug}` : '/buku'}
                className="group relative z-10 block w-full max-w-[270px] sm:max-w-[310px] lg:max-w-[320px] rounded-2xl overflow-hidden bg-[#FFFFFF] border border-black/5 shadow-[0_20px_50px_rgba(20,20,20,0.14)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_26px_60px_rgba(20,20,20,0.18)]"
              >
                <div className="aspect-[2/3] overflow-hidden bg-[#ECE8E0]">
                  {heroPrimaryBook ? (
                    <BookCover
                      coverUrl={heroPrimaryBook.coverUrl}
                      title={heroPrimaryBook.title}
                      authorName={heroPrimaryBook.authorName}
                      imprint={heroPrimaryBook.imprint}
                      aspect="portrait"
                      showTitleOnFallback
                      className="h-full w-full"
                    />
                  ) : (
                    <img
                      src="/src/assets/images/cover_pustaka_1_1797762634146.jpg"
                      alt="Buku unggulan Limena Pustaka"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  )}
                </div>
                {heroPrimaryBook && (
                  <div className="px-4 py-3.5 flex items-center justify-between gap-3 bg-[#FFFFFF]">
                    <div className="min-w-0">
                      <p className="font-display text-[15px] font-semibold text-[#141414] truncate group-hover:text-[#6B1D2A] transition-colors">
                        {heroPrimaryBook.title}
                      </p>
                      <p className="text-xs text-neutral-500 truncate">
                        {heroPrimaryBook.authorName}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-[#141414] tabular-nums shrink-0">
                      {formatIdr(heroPrimaryBook.priceIdr)}
                    </span>
                  </div>
                )}
              </Link>

              {/* Subtle offset secondary cover card on desktop */}
              {heroSecondaryBook && (
                <Link
                  to={`/buku/${heroSecondaryBook.slug}`}
                  aria-label={heroSecondaryBook.title}
                  className="hidden sm:block absolute left-4 lg:left-2 xl:left-8 bottom-6 z-0 w-36 lg:w-44 rounded-2xl overflow-hidden shadow-[0_14px_34px_rgba(20,20,20,0.14)] -rotate-3 transition-all duration-300 hover:rotate-0 hover:-translate-y-1 hover:z-20"
                >
                  <BookCover
                    coverUrl={heroSecondaryBook.coverUrl}
                    title={heroSecondaryBook.title}
                    authorName={heroSecondaryBook.authorName}
                    imprint={heroSecondaryBook.imprint}
                    aspect="portrait"
                    compact
                    showTitleOnFallback
                  />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Katalog Buku — Modern Pill Segmented Control + Proportional Carousel / Grid */}
      <section className="py-10 lg:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <h2 className="font-display text-[1.65rem] sm:text-[2rem] font-medium leading-tight tracking-[-0.015em] text-[#141414]">
              Pilihan dewan redaksi
            </h2>

            <div className="flex items-center justify-between sm:justify-end gap-3">
              {/* Pill segmented control */}
              <div
                role="tablist"
                aria-label="Filter tampilan buku"
                className="inline-flex rounded-full bg-[#ECE8E0] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={catalogTab === 'featured'}
                  onClick={() => setCatalogTab('featured')}
                  className={`px-4 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                    catalogTab === 'featured'
                      ? 'bg-[#141414] text-[#F7F5F0] shadow-[0_2px_8px_rgba(20,20,20,0.16)]'
                      : 'text-[#5C5855] hover:text-[#141414]'
                  }`}
                >
                  Pilihan
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={catalogTab === 'newest'}
                  onClick={() => setCatalogTab('newest')}
                  className={`px-4 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                    catalogTab === 'newest'
                      ? 'bg-[#141414] text-[#F7F5F0] shadow-[0_2px_8px_rgba(20,20,20,0.16)]'
                      : 'text-[#5C5855] hover:text-[#141414]'
                  }`}
                >
                  Terbaru
                </button>
              </div>

              <Link
                to={catalogTab === 'newest' ? '/buku?sort=newest' : '/buku'}
                className="hidden sm:inline-flex items-center gap-1 text-[13px] font-semibold text-[#6B1D2A] hover:text-[#141414] whitespace-nowrap transition-colors ml-1"
              >
                Lihat semua
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {isLoading && <LoadingState label="Memuat buku unggulan..." />}
          {isError && (
            <ErrorState
              message={error instanceof Error ? error.message : 'Gagal memuat katalog.'}
              onRetry={() => refetch()}
            />
          )}

          {data && (
            <div
              data-testid="book-rail"
              className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 md:gap-5 items-stretch"
            >
              {activeBooks.slice(0, 4).map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  onAddToCart={handleAddBookToCart}
                />
              ))}
            </div>
          )}

          <div className="flex sm:hidden justify-end">
            <Link
              to={catalogTab === 'newest' ? '/buku?sort=newest' : '/buku'}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#6B1D2A]"
            >
              Lihat semua katalog
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 3. Bidang Pengetahuan — Lightweight Pill Chips */}
      <section className="py-8 lg:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex items-end justify-between gap-3">
            <h2 className="font-display text-[1.65rem] sm:text-[1.9rem] font-medium leading-tight text-[#141414]">
              Bidang pengetahuan
            </h2>
            <Link
              to="/buku"
              className="text-[13px] font-semibold text-[#6B1D2A] hover:text-[#141414] whitespace-nowrap transition-colors"
            >
              Telusuri →
            </Link>
          </div>

          {data?.categories && (
            <>
              <div
                data-testid="category-grid"
                className="flex flex-wrap gap-2.5"
              >
                {data.categories.map((cat) => {
                  const isActive = selectedCategorySlug === cat.slug;
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() =>
                        setSelectedCategorySlug((prev) =>
                          prev === cat.slug ? null : cat.slug,
                        )
                      }
                      className={`rounded-full px-4 py-2 text-[13px] sm:text-[14px] font-medium transition-all duration-200 active:scale-[0.97] cursor-pointer ${
                        isActive
                          ? 'bg-[#6B1D2A] text-[#F7F5F0] shadow-[0_4px_14px_rgba(107,29,42,0.22)]'
                          : 'bg-[#FFFFFF] text-[#141414] shadow-[0_2px_10px_rgba(20,20,20,0.04)] hover:bg-[#ECE8E0]'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>

              {selectedCategory && (
                <div className="rounded-2xl bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_6px_24px_rgba(20,20,20,0.06)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all duration-200">
                  <div className="space-y-1 max-w-2xl">
                    <p className="font-display text-lg font-medium text-[#141414]">
                      {selectedCategory.name}
                    </p>
                    <p className="text-[14px] sm:text-[15px] text-[#5C5855] leading-relaxed">
                      {selectedCategory.description}
                    </p>
                  </div>
                  <Button size="sm" variant="default" className="self-start sm:self-center" asChild>
                    <Link to={`/buku?category=${encodeURIComponent(selectedCategory.name)}`}>
                      Lihat buku
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* 4. Dua Imprint Terpadu — Modern Pill Switch Mobile & 2 Cards Desktop */}
      <section className="py-10 lg:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
          <h2 className="font-display text-[1.65rem] sm:text-[2rem] font-medium leading-tight text-[#141414]">
            Dua imprint, satu ekosistem
          </h2>

          {/* Mobile Pill Segmented Control */}
          <div className="md:hidden space-y-4">
            <div
              role="tablist"
              aria-label="Pilih imprint LIMENA"
              className="grid grid-cols-2 rounded-full bg-[#ECE8E0] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeImprint === 'pustaka'}
                onClick={() => setActiveImprint('pustaka')}
                className={`py-2 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                  activeImprint === 'pustaka'
                    ? 'bg-[#141414] text-[#F7F5F0] shadow-[0_2px_8px_rgba(20,20,20,0.16)]'
                    : 'text-[#5C5855] hover:text-[#141414]'
                }`}
              >
                Limena Pustaka
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeImprint === 'karya'}
                onClick={() => setActiveImprint('karya')}
                className={`py-2 rounded-full text-[13px] font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                  activeImprint === 'karya'
                    ? 'bg-[#6B1D2A] text-[#F7F5F0] shadow-[0_2px_8px_rgba(107,29,42,0.22)]'
                    : 'text-[#5C5855] hover:text-[#141414]'
                }`}
              >
                Limena Karya
              </button>
            </div>
            <ImprintCard imprint={IMPRINT_DATA[activeImprint]} />
          </div>

          {/* Desktop Side-by-Side */}
          <div className="hidden md:grid md:grid-cols-2 gap-6 items-stretch">
            <ImprintCard imprint={IMPRINT_DATA.pustaka} />
            <ImprintCard imprint={IMPRINT_DATA.karya} />
          </div>
        </div>
      </section>

      {/* 5. Dari Naskah Menjadi Buku — Foto Studio + Vertical 1-Col Timeline (Tanpa Kotak Grid) */}
      <section className="py-10 lg:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden bg-[#ECE8E0] aspect-[16/10] lg:aspect-[4/3] shadow-[0_10px_30px_rgba(20,20,20,0.08)]">
              <img
                src="/src/assets/images/hero_limena_atelier_1797762632483.jpg"
                alt="Meja editorial Limena dengan buku dan naskah cetak"
                referrerPolicy="no-referrer"
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <h2 className="font-display text-[1.65rem] sm:text-[2rem] font-medium leading-tight text-[#141414]">
              Dari naskah menjadi buku bermutu
            </h2>

            <ol className="relative space-y-5 pl-1">
              {PUBLISHING_FLOW.map((item, index) => (
                <li key={item.step} className="relative flex items-start gap-4">
                  {/* Vertical connecting line */}
                  {index < PUBLISHING_FLOW.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute left-[15px] top-9 bottom-[-18px] w-px bg-[#6B1D2A]/20"
                    />
                  )}
                  <span className="font-display text-lg font-medium text-[#6B1D2A] tabular-nums w-8 shrink-0 leading-7 text-center bg-[#F7F5F0] relative z-10">
                    {item.step}
                  </span>
                  <div className="space-y-0.5 pt-0.5">
                    <h3 className="font-display text-[17px] sm:text-[18px] font-medium text-[#141414] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-[14px] sm:text-[15px] text-[#5C5855] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* 6. Layanan Limena Karya — 1 Kolom Penuh di Mobile (Tanpa Ellipsis) */}
      {data?.services && data.services.length > 0 && (
        <section className="py-10 lg:py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex items-end justify-between gap-4">
              <h2 className="font-display text-[1.65rem] sm:text-[2rem] font-medium leading-tight text-[#141414]">
                Paket penerbitan &amp; penulisan
              </h2>
              <Link
                to="/layanan"
                className="text-[13px] font-semibold text-[#6B1D2A] hover:text-[#141414] whitespace-nowrap transition-colors"
              >
                Semua layanan →
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {data.services.map((svc) => (
                <article
                  key={svc.id}
                  className="rounded-2xl bg-[#FFFFFF] p-6 shadow-[0_4px_20px_rgba(20,20,20,0.05)] hover:shadow-[0_12px_32px_rgba(20,20,20,0.09)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-6"
                >
                  <div className="space-y-2.5">
                    <h3 className="font-display text-xl font-medium text-[#141414] leading-snug">
                      {humanizeServiceCopy(svc.name)}
                    </h3>
                    <p className="text-[14px] sm:text-[15px] text-[#5C5855] leading-relaxed">
                      {humanizeServiceCopy(svc.summary)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#E2DDD3]/70">
                    <div>
                      <p className="text-[12px] text-[#5C5855]">Mulai dari</p>
                      <p className="text-[18px] font-semibold text-[#141414] tabular-nums">
                        {formatIdr(svc.basePriceIdr)}
                      </p>
                    </div>
                    <Button variant="karya" size="sm" asChild>
                      <Link to={`/layanan/${svc.slug}`}>
                        Lihat detail
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. Catatan Dunia Perbukuan & Penulis Pilihan */}
      <section className="py-10 lg:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-6">
            <div className="flex items-end justify-between gap-4">
              <h2 className="font-display text-[1.65rem] sm:text-[2rem] font-medium leading-tight text-[#141414]">
                Catatan dunia perbukuan
              </h2>
              <Link
                to="/artikel"
                className="text-[13px] font-semibold text-[#6B1D2A] hover:text-[#141414] whitespace-nowrap transition-colors"
              >
                Semua artikel →
              </Link>
            </div>

            {data?.latestArticles && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {data.latestArticles.map((art) => (
                  <article
                    key={art.id}
                    className="group rounded-2xl bg-[#FFFFFF] p-6 shadow-[0_4px_20px_rgba(20,20,20,0.05)] hover:shadow-[0_12px_32px_rgba(20,20,20,0.09)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-2.5">
                      <p className="text-[12px] font-medium text-[#6B1D2A]">
                        {art.category} · {art.readMinutes} menit baca
                      </p>
                      <h3 className="font-display text-[19px] font-medium leading-snug text-[#141414] group-hover:text-[#6B1D2A] transition-colors">
                        {art.title}
                      </h3>
                      <p className="text-[14px] text-[#5C5855] leading-relaxed line-clamp-3">
                        {art.excerpt}
                      </p>
                    </div>
                    <Link
                      to={`/artikel/${art.slug}`}
                      className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#141414] hover:text-[#6B1D2A] transition-colors"
                    >
                      Baca selengkapnya
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </div>

          {featuredAuthors.length > 0 && (
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3">
              <span className="text-[13px] font-medium text-[#5C5855] shrink-0">
                Penulis pilihan
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {featuredAuthors.map((author) => (
                  <Link
                    key={author.slug || author.name}
                    to={author.slug ? `/penulis/${author.slug}` : '/buku'}
                    className="rounded-full bg-[#FFFFFF] px-3.5 py-1.5 text-[13px] font-medium text-[#141414] shadow-[0_2px_8px_rgba(20,20,20,0.04)] hover:bg-[#ECE8E0] hover:text-[#6B1D2A] transition-all duration-200 whitespace-nowrap"
                  >
                    {author.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 8. Penutup Terpadu: CTA Redaksi & Buletin */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 pb-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 rounded-2xl bg-[#141414] bg-gradient-to-br from-[#141414] via-[#1A1617] to-[#3A141C] text-[#F7F5F0] p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-[0_10px_32px_rgba(20,20,20,0.14)]">
            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-[1.75rem] font-medium leading-tight">
                Wujudkan buku Anda bersama Limena Karya
              </h2>
              <p className="text-[14px] text-[#F7F5F0]/75 leading-relaxed">
                Pilih paket penerbitan Narasi, Aksara, Terbit, Maestro, atau jasa Ghostwriting.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                size="default"
                className="bg-[#F7F5F0] text-[#141414] hover:bg-[#ECE8E0]"
                asChild
              >
                <Link to="/layanan">Lihat paket layanan</Link>
              </Button>
              <Button
                variant="outline"
                size="default"
                className="bg-transparent border-[#F7F5F0]/30 text-[#F7F5F0] hover:bg-[#F7F5F0]/12 hover:text-[#F7F5F0] hover:border-[#F7F5F0]/50"
                asChild
              >
                <Link to="/kontak">Konsultasi Karya</Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-[#FFFFFF] p-6 sm:p-8 flex flex-col justify-between gap-5 shadow-[0_4px_24px_rgba(20,20,20,0.05)]">
            <div className="space-y-1.5">
              <h2 className="font-display text-xl sm:text-2xl font-medium text-[#141414]">
                Kabar terbitan baru &amp; catatan redaksi
              </h2>
              <p className="text-[14px] text-[#5C5855]">
                Dapatkan ringkasan judul terbaru langsung ke email Anda.
              </p>
            </div>

            {subscribedMessage ? (
              <div className="rounded-xl bg-[#1E563F]/8 px-4 py-3 flex items-center gap-2.5 text-[14px] text-[#141414]">
                <CheckCircle2 className="h-4 w-4 text-[#1E563F] shrink-0" />
                <span>{subscribedMessage}</span>
              </div>
            ) : (
              <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <Input
                  type="email"
                  required
                  aria-label="Alamat email newsletter"
                  placeholder="nama@email.com"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  className="flex-1 rounded-full px-5"
                />
                <Button
                  type="submit"
                  variant="default"
                  size="default"
                  className="h-11 px-6 shrink-0"
                  disabled={submittingNewsletter}
                >
                  {submittingNewsletter ? 'Mendaftar...' : 'Daftar'}
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
