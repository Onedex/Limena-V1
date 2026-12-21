import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Mail,
  MessageSquare,
  PenTool,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/primitives';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useCart } from '../components/CartContext';
import { SeoHead } from '../components/SeoHead';
import { LimenaLogo, LimenaMark } from '../components/LimenaLogo';
import { LIMENA_BRAND } from '../design-system/tokens';
import { buildOrganizationJsonLd } from '../lib/seo';
import { formatKaryaCategoryLabel } from '../lib/karyaScheme';
import {
  ArticleCard,
  BookGrid,
  CategoryCard,
  ServiceCard,
  type BookCardData,
} from '../components/ds/CatalogCards';
import { SectionHeading } from '../components/ds/EditorialSections';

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
    title: 'Kirim Naskah atau Konsultasi',
    description:
      'Ajukan manuskrip lengkap ke dewan redaksi Limena Pustaka atau konsultasikan kerangka gagasan Anda bersama editor Limena Karya.',
  },
  {
    step: '02',
    title: 'Kurasi Editorial & Evaluasi Grade',
    description:
      'Setiap naskah mendapat laporan evaluasi tertulis. Grade A ditawarkan terbit penuh oleh Limena Pustaka; Grade B memiliki opsi pengembangan sukarela.',
  },
  {
    step: '03',
    title: 'Penyuntingan, Sampul & Layout',
    description:
      'Tim editorial dan desain merawat struktur bahasa, tata letak tipografi bookpaper, identitas sampul, serta pengurusan ISBN resmi.',
  },
  {
    step: '04',
    title: 'Cetak, Distribusi & Royalti',
    description:
      'Terbitan diproduksi dengan kontrol mutu ketat, dipasarkan di toko buku resmi LIMENA, serta dilaporkan royaltinya secara transparan.',
  },
];

const AUTHOR_PILLARS = [
  {
    code: '01',
    title: 'Kurasi Transparan',
    detail:
      'Laporan penilaian editorial tertulis pada skala Grade A, B, C, dan D tanpa konversi otomatis ke layanan berbayar.',
  },
  {
    code: '02',
    title: 'Kontrak & Royalti Jelas',
    detail:
      'Persentase royalti mengikuti kontrak masing-masing penulis dan dapat dipantau per periode langsung dari Portal Penulis.',
  },
  {
    code: '03',
    title: 'Pendampingan Penuh',
    detail:
      'Setiap tahapan produksi—dari penyuntingan substantif hingga persetujuan cetak akhir—terdokumentasi secara terstruktur.',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const { addItem } = useCart();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterName, setNewsletterName] = useState('');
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

  const featuredAuthors = useMemo(() => {
    const source = [...(data?.featuredBooks ?? []), ...(data?.newestBooks ?? [])];
    const seen = new Set<string>();
    const list: Array<{
      name: string;
      slug: string;
      imprint: string;
      sampleTitle: string;
      category: string;
    }> = [];
    for (const book of source) {
      const key = book.authorSlug || book.authorName;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push({
        name: book.authorName,
        slug: book.authorSlug || '',
        imprint: book.imprint,
        sampleTitle: book.title,
        category: book.category,
      });
      if (list.length >= 4) break;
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
          name: newsletterName.trim() || undefined,
          source: 'HOMEPAGE',
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || 'Gagal mendaftar buletin.');
      }
      setSubscribedMessage(payload.message);
      setNewsletterEmail('');
      setNewsletterName('');
      toast.success(payload.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mendaftar newsletter.');
    } finally {
      setSubmittingNewsletter(false);
    }
  };

  return (
    <div className="bg-[#F7F5F0] text-[#141414]">
      <SeoHead
        title="LIMENA — Penerbitan Buku & Layanan Editorial PT Lintas Menara Nalar"
        description="Setiap gagasan punya ruang untuk tumbuh. LIMENA memadukan penerbit kurasi Limena Pustaka dan layanan penerbitan profesional Limena Karya dalam satu ekosistem."
        canonicalPath="/"
        jsonLd={buildOrganizationJsonLd(window.location.origin)}
      />

      {/* 1. Hero Section — Swiss-Editorial Monograf */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-10 py-1">
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#D8D2C8]">
                <LimenaLogo variant="master-horizontal" width={132} />
                <span className="type-tech-label text-[#5C5855]">
                  {LIMENA_BRAND.edition}
                </span>
              </div>

              <div className="space-y-4">
                <p className="type-eyebrow">
                  {LIMENA_BRAND.legalEntity} · Surabaya
                </p>
                <h1 className="type-display text-[#141414]">
                  Setiap gagasan punya ruang untuk tumbuh.
                </h1>
                <p className="font-editorial text-lg text-[#5C5855] leading-relaxed max-w-xl">
                  LIMENA memadukan penerbitan kurasi bermutu melalui{' '}
                  <strong className="font-semibold text-[#141414]">
                    Limena Pustaka
                  </strong>{' '}
                  dan layanan pengembangan naskah serta produksi profesional
                  melalui{' '}
                  <strong className="font-semibold text-[#141414]">
                    Limena Karya
                  </strong>{' '}
                  dalam satu ekosistem editorial terpadu.
                </p>
              </div>
            </div>

            <div className="space-y-7">
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="default" size="lg" asChild>
                  <Link to="/buku">
                    Jelajahi Katalog
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <Link to="/program-penulis">Terbitkan Buku</Link>
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-4 sm:gap-6 pt-6 border-t border-[#141414]">
                <div>
                  <p className="font-editorial text-xl sm:text-2xl font-normal text-[#141414] tabular-nums whitespace-nowrap">
                    02
                  </p>
                  <p className="type-metadata mt-1">Imprint Resmi</p>
                </div>
                <div>
                  <p className="font-editorial text-xl sm:text-2xl font-normal text-[#141414] tabular-nums whitespace-nowrap">
                    {String(data?.stats?.totalServices ?? 8).padStart(2, '0')}
                  </p>
                  <p className="type-metadata mt-1">Layanan Karya</p>
                </div>
                <div>
                  <p className="font-editorial text-xl sm:text-2xl font-normal text-[#141414] tabular-nums whitespace-nowrap">
                    {String(data?.totalBooks ?? 9).padStart(2, '0')}
                  </p>
                  <p className="type-metadata mt-1">Judul Katalog</p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col">
            <div className="relative flex-1 min-h-[340px] lg:min-h-[480px] border border-[#141414] bg-[#E8E3DA] overflow-hidden">
              <img
                src="/src/assets/images/hero_limena_atelier_1797762632483.jpg"
                alt="Ruang kerja editorial LIMENA dengan tumpukan buku dan naskah cetak"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              {/* Minimal Swiss-Editorial geometric plate footer */}
              <div className="absolute inset-x-0 bottom-0 border-t border-[#141414] bg-[#F7F5F0]/95 px-5 py-3 flex items-center justify-between gap-4">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#141414]">
                  MONOGRAF &amp; RUANG KERJA REDAKSI
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6B1D2A] shrink-0">
                  PLATE 01
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Buku Unggulan */}
      <section className="border-t border-[#D8D2C8] bg-[#FFFFFF] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <SectionHeading
            eyebrow="Buku Unggulan"
            title="Pilihan Dewan Redaksi LIMENA"
            description="Karya nonfiksi, sastra, dan referensi strategis pilihan yang hadir dalam edisi cetak serta digital."
            actionLabel="Lihat Semua Katalog"
            actionTo="/buku"
            accent="pustaka"
          />

          {isLoading && <LoadingState label="Memuat buku unggulan..." />}
          {isError && (
            <ErrorState
              message={
                error instanceof Error ? error.message : 'Gagal memuat katalog.'
              }
              onRetry={() => refetch()}
            />
          )}
          {data && (
            <BookGrid
              books={data.featuredBooks}
              columns={4}
              onAddToCart={handleAddBookToCart}
            />
          )}
        </div>
      </section>

      {/* 3. Kategori Buku (Strictly 8 Canonical Categories) */}
      <section className="border-t border-[#D8D2C8] bg-[#F7F5F0] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <SectionHeading
            eyebrow="Delapan Kategori Utama"
            title="Jelajahi Berdasarkan Bidang Pengetahuan"
            description="Katalog LIMENA dikurasi secara terstruktur ke dalam delapan bidang pengetahuan, sastra, dan pemikiran."
            actionLabel="Telusuri Katalog"
            actionTo="/buku"
          />

          {data?.categories && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#D8D2C8] border border-[#D8D2C8]">
              {data.categories.map((cat) => (
                <div key={cat.slug} className="bg-[#FFFFFF]">
                  <CategoryCard
                    name={cat.name}
                    description={cat.description}
                    count={cat.bookCount}
                    to={`/buku?category=${encodeURIComponent(cat.name)}`}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Limena Pustaka & Limena Karya (60/30/10 Imprint Separation) */}
      <section className="border-y border-[#D8D2C8] bg-[#FFFFFF] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <SectionHeading
            eyebrow="Dua Imprint Terpadu"
            title="Satu Ekosistem, Dua Jalur Penerbitan"
            description="Setiap naskah ditangani sesuai kebutuhan melalui dua imprint berkarakter visual dan editorial yang tegas."
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {/* Limena Pustaka — 60% Obsidian / 30% Paper Ivory / 10% Maroon */}
            <div className="border border-[#141414] border-t-2 border-t-[#6B1D2A] bg-[#141414] text-[#F7F5F0] p-8 sm:p-10 flex flex-col justify-between space-y-8">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#F7F5F0]/15">
                  <LimenaLogo variant="master-reverse" width={136} />
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F7F5F0]/65">
                    IMPRINT 01
                  </span>
                </div>
                <div className="space-y-2">
                  <h3 className="font-editorial text-3xl font-normal text-[#F7F5F0]">
                    Limena Pustaka
                  </h3>
                  <p className="font-editorial italic text-sm text-[#F7F5F0]/75">
                    &ldquo;{LIMENA_BRAND.tagline}&rdquo;
                  </p>
                </div>
                <p className="font-editorial text-base text-[#F7F5F0]/85 leading-relaxed">
                  Menerbitkan karya pilihan berdasarkan kurasi editorial ketat,
                  orisinalitas pemikiran, dan relevansi pembaca. Naskah Grade A
                  diterbitkan penuh dengan skema royalti transparan.
                </p>
                <ul className="space-y-2.5 text-sm text-[#F7F5F0]/80 pt-4 border-t border-[#F7F5F0]/15">
                  <li>
                    <strong className="text-[#F7F5F0]">Kurasi Terbuka:</strong>{' '}
                    Evaluasi tertulis jelas pada skala Grade A, B, C, dan D.
                  </li>
                  <li>
                    <strong className="text-[#F7F5F0]">Perlindungan Penulis:</strong>{' '}
                    Naskah Grade B tidak pernah dikonversi otomatis ke layanan
                    berbayar tanpa persetujuan eksplisit.
                  </li>
                </ul>
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  size="default"
                  className="bg-[#F7F5F0] text-[#141414] border-[#F7F5F0] hover:bg-[#E8E3DA]"
                  asChild
                >
                  <Link to="/pustaka">
                    Profil Limena Pustaka
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  className="border-[#F7F5F0]/35 bg-transparent text-[#F7F5F0] hover:bg-[#F7F5F0]/10 hover:text-[#F7F5F0]"
                  asChild
                >
                  <Link to="/program-penulis">Program Penulis</Link>
                </Button>
              </div>
            </div>

            {/* Limena Karya — 60% Paper Ivory / 30% Obsidian / 10% Maroon */}
            <div className="border border-[#141414] border-t-2 border-t-[#141414] bg-[#F7F5F0] text-[#141414] p-8 sm:p-10 flex flex-col justify-between space-y-8">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#D8D2C8]">
                  <LimenaLogo variant="karya-horizontal" width={136} />
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5855]">
                    IMPRINT 02
                  </span>
                </div>
                <div className="space-y-2">
                  <h3 className="font-editorial text-3xl font-normal text-[#141414]">
                    Limena Karya
                  </h3>
                  <p className="font-editorial italic text-sm text-[#6B1D2A]">
                    Pendampingan editorial, desain, ISBN, hingga percetakan.
                  </p>
                </div>
                <p className="font-editorial text-base text-[#5C5855] leading-relaxed">
                  Jasa pengembangan naskah dan produksi buku profesional untuk
                  penulis mandiri, akademisi, dan korporasi—mulai dari penulisan
                  Narakarya, paket penerbitan Narasi hingga Maestro, desain
                  sampul, tata letak, e-ISBN/ISBN, hingga fasilitasi HKI.
                </p>
                <ul className="space-y-2.5 text-sm text-[#141414]/85 pt-4 border-t border-[#D8D2C8]">
                  <li>
                    <strong className="text-[#141414]">Quotation Transparan:</strong>{' '}
                    Penawaran harga resmi, kontrak kerja, dan invoice terukur.
                  </li>
                  <li>
                    <strong className="text-[#141414]">Pantau Produksi:</strong>{' '}
                    Progres penyuntingan hingga cetak terpantau langsung di
                    portal pelanggan.
                  </li>
                </ul>
              </div>
              <div className="flex flex-wrap gap-3 pt-2">
                <Button variant="default" asChild>
                  <Link to="/layanan">
                    Lihat Katalog Layanan Karya
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link to="/karya">Alur Layanan</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Terbitan Terbaru */}
      <section className="bg-[#F7F5F0] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <SectionHeading
            eyebrow="Terbitan Terbaru"
            title="Rilisan Mutakhir dari Meja Redaksi"
            description="Judul-judul terbaru dari kedua imprint yang baru saja memasuki toko buku resmi LIMENA."
            actionLabel="Semua Terbitan Terbaru"
            actionTo="/buku?sort=newest"
          />

          {data?.newestBooks && (
            <BookGrid
              books={data.newestBooks}
              columns={4}
              onAddToCart={handleAddBookToCart}
            />
          )}
        </div>
      </section>

      {/* 6. Layanan Unggulan Limena Karya */}
      <section className="border-y border-[#D8D2C8] bg-[#FFFFFF] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <SectionHeading
            eyebrow="Limena Karya · Jasa Penerbitan"
            title="Paket Penerbitan & Layanan Penulisan Resmi"
            description="Pilih paket penerbitan terstandar, layanan penulisan Narakarya, atau bundel kombinasi sesuai kebutuhan naskah Anda."
            actionLabel="Buka Halaman Layanan"
            actionTo="/layanan"
            accent="karya"
          />

          {data?.services && (
            <div
              className={
                data.services.length === 3
                  ? 'grid grid-cols-1 md:grid-cols-3 gap-5'
                  : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5'
              }
            >
              {data.services.map((svc, idx) => (
                <ServiceCard
                  key={svc.id}
                  index={idx}
                  name={svc.name}
                  category={formatKaryaCategoryLabel(svc.category)}
                  summary={svc.summary}
                  basePriceIdr={svc.basePriceIdr}
                  estimatedDays={svc.estimatedDays}
                  actionLabel="Detail Layanan"
                  onSelect={() => navigate(`/layanan/${svc.slug}`)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 7. Alur Penerbitan */}
      <section className="bg-[#F7F5F0] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <SectionHeading
            eyebrow="Alur Penerbitan"
            title="Bagaimana Naskah Anda Menjadi Buku Bermutu"
            description="Empat tahapan kerja terstandar PT Lintas Menara Nalar yang menjaga mutu isi maupun ketepatan jadwal cetak."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#D8D2C8] border border-[#D8D2C8]">
            {PUBLISHING_FLOW.map((item) => (
              <div
                key={item.step}
                className="bg-[#FFFFFF] p-7 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#6B1D2A] tabular-nums block">
                    TAHAP {item.step}
                  </span>
                  <h3 className="font-editorial text-xl font-normal text-[#141414] leading-snug">
                    {item.title}
                  </h3>
                  <p className="font-editorial text-sm text-[#5C5855] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Fitur & Profil Penulis */}
      <section className="border-t border-[#D8D2C8] bg-[#E8E3DA]/45 py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <SectionHeading
            eyebrow="Program & Penulis LIMENA"
            title="Ruang Kerja bagi Penulis & Pemikir"
            description="Setiap penulis memperoleh sistem kurasi, produksi, dan pelaporan royalti yang tertata rapi dalam satu portal."
            actionLabel="Pelajari Program Penulis"
            actionTo="/program-penulis"
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 grid grid-cols-1 gap-px bg-[#D8D2C8] border border-[#D8D2C8]">
              {AUTHOR_PILLARS.map((pillar) => (
                <div key={pillar.code} className="bg-[#FFFFFF] p-6 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-editorial text-lg font-normal text-[#141414]">
                      {pillar.title}
                    </h3>
                    <span className="font-mono text-[11px] text-[#6B1D2A] tabular-nums">
                      {pillar.code}
                    </span>
                  </div>
                  <p className="text-sm text-[#5C5855] leading-relaxed">
                    {pillar.detail}
                  </p>
                </div>
              ))}
            </div>

            <div className="lg:col-span-7">
              {featuredAuthors.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {featuredAuthors.map((author) => {
                    const initials = author.name
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase())
                      .join('');
                    return (
                      <Link
                        key={author.slug || author.name}
                        to={author.slug ? `/penulis/${author.slug}` : '/buku'}
                        className="group border border-[#D8D2C8] bg-[#FFFFFF] p-6 hover:border-[#141414] transition-colors flex flex-col justify-between space-y-5"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="h-11 w-11 border border-[#141414] bg-[#141414] text-[#F7F5F0] font-editorial text-base flex items-center justify-center shrink-0">
                            {initials}
                          </div>
                          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5C5855]">
                            {author.imprint === 'KARYA' ? 'KARYA' : 'PUSTAKA'}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          <h3 className="font-editorial text-xl font-normal text-[#141414] group-hover:text-[#6B1D2A] transition-colors">
                            {author.name}
                          </h3>
                          <p className="font-mono text-[11px] text-[#5C5855]">
                            {author.category}
                          </p>
                          <p className="font-editorial text-sm italic text-[#5C5855] line-clamp-1 pt-1">
                            &ldquo;{author.sampleTitle}&rdquo;
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-8 flex items-center gap-5">
                  <LimenaMark mode="outline" size={40} inkColor="#141414" accentColor="#6B1D2A" />
                  <div className="space-y-1">
                    <p className="font-editorial text-xl text-[#141414]">
                      Daftar penulis sedang dimuat
                    </p>
                    <p className="text-sm text-[#5C5855]">
                      Kunjungi katalog untuk menelusuri seluruh penulis LIMENA.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 9. Artikel Terbaru */}
      <section className="border-t border-[#D8D2C8] bg-[#FFFFFF] py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <SectionHeading
            eyebrow="Jurnal & Esai Redaksi"
            title="Artikel Terbaru Seputar Dunia Perbukuan"
            description="Catatan editorial, panduan penulisan, dan pemikiran di balik kerajinan menerbitkan buku."
            actionLabel="Semua Artikel"
            actionTo="/artikel"
          />

          {data?.latestArticles && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {data.latestArticles.map((art) => (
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
                      : 'Terbaru'
                  }
                  to={`/artikel/${art.slug}`}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 10. CTA Pengajuan Naskah & CTA Konsultasi */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="border border-[#141414] border-t-2 border-t-[#6B1D2A] bg-[#141414] text-[#F7F5F0] p-8 sm:p-10 flex flex-col justify-between space-y-7">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F7F5F0]/75">
                <PenTool className="h-3.5 w-3.5" />
                <span>Pengajuan Naskah</span>
              </div>
              <h2 className="font-editorial text-3xl font-normal text-[#F7F5F0] leading-tight">
                Punya naskah siap terbit untuk Limena Pustaka?
              </h2>
              <p className="font-editorial text-sm sm:text-base text-[#F7F5F0]/80 leading-relaxed">
                Kirimkan sinopsis, daftar isi, dan manuskrip Anda melalui Portal
                Penulis. Dewan redaksi kami meninjau setiap karya dengan laporan
                evaluasi terbuka.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button
                size="lg"
                className="bg-[#F7F5F0] text-[#141414] border-[#F7F5F0] hover:bg-[#E8E3DA]"
                asChild
              >
                <Link to="/penulis">
                  Ajukan Naskah Sekarang
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="border-[#F7F5F0]/35 bg-transparent text-[#F7F5F0] hover:bg-[#F7F5F0]/10 hover:text-[#F7F5F0]"
                asChild
              >
                <Link to="/program-penulis">Syarat Kurasi</Link>
              </Button>
            </div>
          </div>

          <div className="border border-[#141414] bg-[#FFFFFF] text-[#141414] p-8 sm:p-10 flex flex-col justify-between space-y-7">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#6B1D2A]">
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Konsultasi Penerbitan</span>
              </div>
              <h2 className="font-editorial text-3xl font-normal text-[#141414] leading-tight">
                Butuh pendampingan penulisan, desain, atau cetak buku?
              </h2>
              <p className="font-editorial text-sm sm:text-base text-[#5C5855] leading-relaxed">
                Diskusikan rencana buku perorangan maupun terbitan institusi
                bersama editor senior Limena Karya untuk memperoleh estimasi
                jadwal serta penawaran resmi.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button variant="default" size="lg" asChild>
                <Link to="/layanan">
                  Ajukan Layanan Karya
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link to="/kontak">Hubungi Redaksi</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 11. Newsletter Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-8">
        <div className="border border-[#D8D2C8] bg-[#FFFFFF] p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-2.5">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#6B1D2A]">
              <Mail className="h-3.5 w-3.5" />
              <span>Buletin Redaksi LIMENA</span>
            </div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-normal text-[#141414]">
              Kabar buku baru, panggilan naskah, dan esai pilihan.
            </h2>
            <p className="text-sm text-[#5C5855] leading-relaxed">
              Dikirim berkala sebulan dua kali tanpa spam. Dapatkan info
              terbitan perdana dan agenda diskusi penulis {LIMENA_BRAND.legalEntity}.
            </p>
          </div>

          <div className="lg:col-span-6">
            {subscribedMessage ? (
              <div className="border border-[#1E4D3B]/40 bg-[#1E4D3B]/5 p-5 flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-[#1E4D3B] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#141414]">
                    Langganan Newsletter Aktif
                  </p>
                  <p className="text-sm text-[#5C5855] mt-0.5">
                    {subscribedMessage}
                  </p>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleNewsletterSubmit}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3"
              >
                <div className="sm:col-span-4">
                  <Input
                    type="text"
                    aria-label="Nama Anda (opsional)"
                    placeholder="Nama (opsional)"
                    value={newsletterName}
                    onChange={(e) => setNewsletterName(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-5">
                  <Input
                    type="email"
                    required
                    aria-label="Alamat email newsletter"
                    placeholder="nama@email.com"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Button
                    type="submit"
                    variant="default"
                    className="w-full"
                    disabled={submittingNewsletter}
                  >
                    {submittingNewsletter ? 'Mengirim...' : 'Langganan'}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
