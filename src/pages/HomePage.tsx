import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { ErrorState, LoadingState } from '../components/StateViews';
import { useCart } from '../components/CartContext';
import { SeoHead } from '../components/SeoHead';
import { LimenaMark } from '../components/LimenaLogo';
import { BookCard, type BookCardData } from '../components/ds/CatalogCards';
import { buildOrganizationJsonLd } from '../lib/seo';
import { formatIdr } from '../lib/domain';
import { SERVICE_PACKAGE_CHECKLISTS } from '../lib/karyaScheme';

interface OverviewResponse {
  featuredBooks: BookCardData[];
  newestBooks: BookCardData[];
}

const BENEFITS = [
  {
    number: '01',
    title: 'Aman dari klaim sepihak (Sertifikat HKI)',
    description:
      'Namamu tercatat resmi sebagai pemilik sah karya. Lebih tenang saat isi bukumu dibagikan, dijual, atau jadi bahan konten di media sosial.',
  },
  {
    number: '02',
    title: 'Naik kelas jadi karya sungguhan (ISBN)',
    description:
      'Punya nomor identitas resmi penerbitan, bukan sekadar PDF atau cetakan biasa. Pas banget untuk bangun personal branding, profil kreator, sampai bukti portofolio nyata.',
  },
  {
    number: '03',
    title: 'Proses rapi tanpa pusing birokrasi',
    description:
      'Nggak perlu belajar layout dari nol atau bingung alur pengajuan. Kirim naskahmu (atau cukup ceritakan konsepnya lewat layanan Ghostwriting), lalu terima hasil jadi yang siap dibanggakan.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Kirim draf atau ide',
    description:
      'Sudah punya naskah siap? Langsung pilih paket terbit. Baru punya gagasan? Serahkan ke tim Ghostwriting.',
  },
  {
    step: '02',
    title: 'Kami rapikan & urus legalitas',
    description:
      'Naskah ditata agar nyaman dibaca, lalu kami bantu proses penerbitannya sesuai paket pilihanmu.',
  },
  {
    step: '03',
    title: 'Buku & sertifikat siap rilis',
    description:
      'Karyamu resmi terbit atas namamu sendiri, lengkap dengan pegangan fisik maupun digital yang siap dipamerkan.',
  },
];

interface HomePackageCard {
  pkgCode: string;
  name: string;
  priceIdr: number;
  copiesLabel: string;
  tagline: string;
  legalNote: string;
  featured?: boolean;
  features: string[];
}

const PUBLISHING_PACKAGES: HomePackageCard[] = [
  {
    pkgCode: 'NAR',
    name: 'Narasi',
    priceIdr: 149000,
    copiesLabel: '0 cetak',
    tagline:
      'Langkah awal paling ringan untuk mulai punya karya resmi dalam format digital.',
    legalNote: 'e-ISBN & Fasilitasi HKI',
    features: SERVICE_PACKAGE_CHECKLISTS.narasi,
  },
  {
    pkgCode: 'AKS',
    name: 'Aksara',
    priceIdr: 269000,
    copiesLabel: '1 eksemplar cetak',
    tagline:
      'Pas untuk penulis pertama yang ingin memegang buku fisiknya sendiri sebagai bukti karya perdana.',
    legalNote: 'e-ISBN, ISBN Cetak & Fasilitasi HKI',
    features: SERVICE_PACKAGE_CHECKLISTS.aksara,
  },
  {
    pkgCode: 'TER',
    name: 'Terbit',
    priceIdr: 449000,
    copiesLabel: '2 eksemplar cetak',
    tagline:
      'Pilihan seimbang buat kamu yang mulai serius membangun portofolio dan butuh stok fisik untuk koleksi atau bahan konten.',
    legalNote: 'e-ISBN, ISBN Cetak & Fasilitasi HKI',
    featured: true,
    features: SERVICE_PACKAGE_CHECKLISTS.terbit,
  },
  {
    pkgCode: 'MAE',
    name: 'Maestro',
    priceIdr: 749000,
    copiesLabel: '3 eksemplar cetak',
    tagline:
      'Paket paling lengkap untuk rilisan maksimal—cocok saat kamu ingin tampil total di depan audiens dan komunitasmu.',
    legalNote: 'e-ISBN, ISBN Cetak & Fasilitasi HKI',
    features: SERVICE_PACKAGE_CHECKLISTS.maestro,
  },
];

function BarcodeBars() {
  const bars = [
    2, 1, 2, 1, 1, 2, 1, 2, 1, 2, 1, 1, 2, 1, 2, 1, 1, 2, 1, 2, 1, 2, 1, 1,
  ];
  return (
    <div aria-hidden="true" className="flex items-stretch h-7 gap-[2px] overflow-hidden">
      {bars.map((width, idx) => (
        <span
          key={idx}
          className={idx % 2 === 0 ? 'bg-[#141414]' : 'bg-transparent'}
          style={{ width: `${width}px` }}
        />
      ))}
    </div>
  );
}

function HeroIndonesianBookMockup() {
  return (
    <div
      className="relative mx-auto w-full max-w-[360px] sm:max-w-[596px] py-4 sm:py-6"
      aria-label="Ilustrasi mockup buku berbahasa Indonesia lengkap dengan pratinjau barcode ISBN dan Sertifikat HKI"
    >
      {/* Subtle soft glow backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-6 rounded-full bg-[#6B1D2A]/[0.06] blur-3xl"
      />

      {/* Centered physical Indonesian book mockup */}
      <div className="relative mx-auto w-[228px] sm:w-[244px] aspect-[2/3] rounded-r-2xl rounded-l-md bg-[#FFFFFF] border border-[#141414]/[0.08] shadow-[0_24px_55px_rgba(20,20,20,0.14)] overflow-hidden flex">
        {/* Book spine strip */}
        <div
          aria-hidden="true"
          className="w-4 sm:w-5 shrink-0 bg-gradient-to-r from-[#581622] via-[#6B1D2A] to-[#4A121C] shadow-inner flex flex-col items-center justify-between py-5"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#F7F5F0]/50" />
          <span className="h-10 w-[1px] bg-[#F7F5F0]/25" />
          <span className="h-1.5 w-1.5 rounded-full bg-[#F7F5F0]/50" />
        </div>

        {/* Cover face */}
        <div className="relative flex-1 bg-gradient-to-b from-[#FAF8F4] via-[#F7F5F0] to-[#EFE9DF] p-5 flex flex-col justify-between">
          {/* Thin architectural inner hairline frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 rounded-lg border border-[#6B1D2A]/15"
          />

          <div className="relative z-10 flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-semibold tracking-[0.06em] text-[#6B1D2A]">
              Limena Karya
            </span>
            <LimenaMark
              mode="solid"
              size={18}
              inkColor="#141414"
              accentColor="#6B1D2A"
              title="LIMENA"
            />
          </div>

          <div className="relative z-10 space-y-2.5 my-auto py-4">
            <div aria-hidden="true" className="h-[2px] w-8 bg-[#6B1D2A]" />
            <p className="font-display text-[22px] sm:text-[23px] font-medium leading-[1.18] tracking-[-0.015em] text-[#141414]">
              Catatan Langkah Pertama
            </p>
            <p className="text-[12px] leading-snug text-[#5C5855]">
              Dari draf di layar menjadi karya cetak yang resmi dan siap dibagikan.
            </p>
          </div>

          <div className="relative z-10 space-y-0.5 border-t border-[#141414]/10 pt-3">
            <p className="text-[11px] text-[#5C5855]">Penulis</p>
            <p className="text-[13px] font-semibold text-[#141414]">
              Nama Kamu di Sini
            </p>
          </div>
        </div>
      </div>

      {/* Supporting proof cards: side-by-side below book on mobile, flanking cleanly outside cover on tablet/desktop */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-0 sm:contents">
        {/* HKI certificate mini-card */}
        <div className="sm:absolute sm:top-12 sm:right-0 sm:w-[158px] rounded-xl bg-[#FFFFFF] border border-[#141414]/[0.08] shadow-[0_12px_30px_rgba(20,20,20,0.09)] p-3 flex items-start gap-2.5 z-20">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#6B1D2A]/[0.08] text-[#6B1D2A]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-[#141414] leading-tight">
              Sertifikat HKI
            </p>
            <p className="text-[11px] text-[#5C5855] leading-snug mt-0.5">
              Terdaftar atas namamu
            </p>
          </div>
        </div>

        {/* ISBN barcode preview card */}
        <div className="sm:absolute sm:bottom-10 sm:left-0 sm:w-[158px] rounded-xl bg-[#FFFFFF] border border-[#141414]/[0.08] shadow-[0_12px_30px_rgba(20,20,20,0.09)] p-3 space-y-1.5 z-20">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6B1D2A]">
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span>Pratinjau ISBN</span>
          </div>
          <BarcodeBars />
          <p className="text-[10.5px] font-medium tabular-nums text-[#5C5855] whitespace-nowrap">
            978-623-XXXX-XX-X
          </p>
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const { addItem } = useCart();

  const { data, isLoading, isError, error, refetch } = useQuery<OverviewResponse>({
    queryKey: ['public-overview'],
    queryFn: async () => {
      const res = await fetch('/api/public/overview');
      if (!res.ok) throw new Error('Gagal memuat data contoh buku terbitan.');
      return res.json();
    },
  });

  const sampleBooks = useMemo(() => {
    const source = data?.featuredBooks ?? data?.newestBooks ?? [];
    return source.slice(0, 3);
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

  return (
    <div className="bg-[#F7F5F0] text-[#141414]">
      <SeoHead
        title="LIMENA — Jasa Penerbitan Buku Resmi, Ber-ISBN & Ber-HKI"
        description="Bikin buku pertamamu bersama Limena Karya (PT Lintas Menara Nalar). Layanan penerbitan buku ber-ISBN, fasilitasi sertifikat HKI, dan Ghostwriting mulai Rp149.000."
        canonicalPath="/"
        jsonLd={buildOrganizationJsonLd(window.location.origin)}
      />

      {/* 1. HERO SECTION — 100% Fokus Jasa Penerbitan */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 pb-12 sm:pt-12 sm:pb-16 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3.5">
              <p className="text-[13px] font-semibold text-[#6B1D2A]">
                Penerbitan Resmi · PT Lintas Menara Nalar
              </p>
              <h1 className="font-display text-[2.15rem] sm:text-[2.95rem] lg:text-[3.45rem] font-medium leading-[1.12] tracking-[-0.02em] text-[#141414]">
                Bikin Buku Pertamamu. Resmi, Ber-ISBN &amp; Ber-HKI.
              </h1>
              <p className="text-[15px] sm:text-[17px] text-[#5C5855] leading-relaxed max-w-xl">
                Punya draf di laptop atau baru sebatas ide? Limena Karya bantu
                rapikan, tata letak, sampai urus pendaftaran ISBN dan sertifikat
                HKI atas namamu sendiri—siap terbit tanpa ribet.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <Button
                size="lg"
                className="bg-[#141414] text-[#F7F5F0] hover:bg-[#6B1D2A] rounded-full px-6 min-h-[48px] text-[14px] font-semibold shadow-[0_6px_18px_rgba(20,20,20,0.12)]"
                asChild
              >
                <a href="#paket-penerbitan">
                  Pilih Paket Penerbitan
                  <ArrowRight className="h-4 w-4" />
                </a>
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="bg-[#FFFFFF] text-[#141414] border border-[#141414]/15 hover:bg-[#ECE8E0] hover:border-[#141414]/25 rounded-full px-6 min-h-[48px] text-[14px] font-semibold shadow-[0_2px_10px_rgba(20,20,20,0.04)]"
                asChild
              >
                <Link to="/layanan?tab=ghostwriting">
                  Cek Layanan Ghostwriting
                </Link>
              </Button>
            </div>

            <p className="text-[13px] font-medium text-[#5C5855] tabular-nums pt-0.5">
              ISBN Resmi · Sertifikat HKI · Mulai Rp149.000
            </p>
          </div>

          <div className="lg:col-span-6">
            <HeroIndonesianBookMockup />
          </div>
        </div>
      </section>

      {/* 2. KENAPA PERLU ISBN & HKI? */}
      <section className="py-12 lg:py-16 border-t border-[#141414]/[0.06]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl space-y-2.5">
            <h2 className="font-display text-[1.65rem] sm:text-[2.15rem] font-medium leading-tight tracking-[-0.015em] text-[#141414]">
              Bukan Sekadar Cetak Buku, Karyamu Juga Resmi &amp; Terlindungi
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
            {BENEFITS.map((item) => (
              <article
                key={item.number}
                className="rounded-2xl bg-[#FFFFFF] border border-[#141414]/[0.06] shadow-[0_4px_24px_rgba(20,20,20,0.045)] p-6 sm:p-7 flex flex-col gap-3.5"
              >
                <span className="font-display text-lg font-medium text-[#6B1D2A] tabular-nums">
                  {item.number}
                </span>
                <h3 className="font-display text-[19px] sm:text-[20px] font-medium leading-snug text-[#141414]">
                  {item.title}
                </h3>
                <p className="text-[14px] sm:text-[15px] text-[#5C5855] leading-relaxed">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3. ALUR KERJA (3 LANGKAH RINGKAS) */}
      <section className="py-12 lg:py-16 bg-[#EFEAE1]/55 border-y border-[#141414]/[0.05]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-xl">
            <h2 className="font-display text-[1.65rem] sm:text-[2.15rem] font-medium leading-tight tracking-[-0.015em] text-[#141414]">
              Cara Terbit Tanpa Ribet
            </h2>
          </div>

          <ol className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            {WORKFLOW_STEPS.map((item, idx) => (
              <li
                key={item.step}
                className="relative flex md:flex-col items-start gap-4 md:gap-3"
              >
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="md:hidden absolute left-[17px] top-10 bottom-[-20px] w-px bg-[#6B1D2A]/20"
                  />
                )}
                <div className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFFFFF] border border-[#6B1D2A]/25 font-display text-[15px] font-semibold text-[#6B1D2A] tabular-nums shadow-[0_2px_8px_rgba(20,20,20,0.04)]">
                  {item.step}
                </div>
                <div className="space-y-1.5 pt-0.5 md:pt-1">
                  <h3 className="font-display text-[18px] sm:text-[19px] font-medium text-[#141414] leading-snug">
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
      </section>

      {/* 4. MENU LAYANAN UTAMA — LIMENA KARYA (Pusat Konversi) */}
      <section
        id="paket-penerbitan"
        className="scroll-mt-20 py-14 lg:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-[13px] font-semibold text-[#6B1D2A]">
              Limena Karya
            </p>
            <h2 className="font-display text-[1.75rem] sm:text-[2.25rem] font-medium leading-tight tracking-[-0.015em] text-[#141414]">
              Pilih Paket yang Pas buat Karyamu
            </h2>
            <p className="text-[15px] text-[#5C5855] leading-relaxed">
              Semua fasilitas ditulis jelas sejak awal, tanpa biaya tersembunyi.
              Tinggal sesuaikan dengan target cetak dan kebutuhan promosimu.
            </p>
          </div>

          {/* 4 Paket Penerbitan */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
            {PUBLISHING_PACKAGES.map((pkg) => {
              const isFeatured = Boolean(pkg.featured);
              return (
                <article
                  key={pkg.pkgCode}
                  className={`relative flex flex-col h-full rounded-2xl bg-[#FFFFFF] p-6 transition-all duration-200 hover:-translate-y-0.5 ${
                    isFeatured
                      ? 'border border-[#6B1D2A]/45 shadow-[0_14px_38px_rgba(107,29,42,0.10)] ring-1 ring-[#6B1D2A]/20'
                      : 'border border-[#141414]/[0.07] shadow-[0_4px_24px_rgba(20,20,20,0.045)] hover:shadow-[0_10px_30px_rgba(20,20,20,0.08)]'
                  }`}
                >
                  {isFeatured && (
                    <span className="absolute -top-3 right-5 rounded-full bg-[#6B1D2A] px-3 py-0.5 text-[12px] font-semibold text-[#F7F5F0] shadow-sm whitespace-nowrap">
                      Pilihan seimbang
                    </span>
                  )}

                  <div className="space-y-3 pb-5 border-b border-[#EFEAE1]">
                    <div className="space-y-1">
                      <h3 className="font-display text-2xl font-medium text-[#141414] leading-tight">
                        {pkg.name}
                      </h3>
                      <p className="text-[13px] font-medium text-[#5C5855]">
                        {pkg.copiesLabel}
                      </p>
                    </div>

                    <p className="text-[1.7rem] font-semibold text-[#141414] tabular-nums tracking-[-0.02em]">
                      {formatIdr(pkg.priceIdr)}
                    </p>

                    <p className="text-[14px] text-[#5C5855] leading-relaxed">
                      {pkg.tagline}
                    </p>

                    {/* Penanda ISBN & Sertifikat HKI */}
                    <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#6B1D2A]/[0.07] px-2.5 py-1.5 text-[12px] font-semibold text-[#6B1D2A]">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                      <span>{pkg.legalNote}</span>
                    </div>
                  </div>

                  {/* Checklist LENGKAP per paket */}
                  <ul className="flex-1 py-5 space-y-2.5">
                    {pkg.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-[14px] text-[#141414]/85 leading-snug"
                      >
                        <Check
                          className="h-4 w-4 text-[#6B1D2A] shrink-0 mt-0.5"
                          strokeWidth={2.25}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-4 mt-auto">
                    <Button
                      size="lg"
                      className={`w-full rounded-full min-h-[46px] text-[14px] font-semibold ${
                        isFeatured
                          ? 'bg-[#6B1D2A] text-[#F7F5F0] hover:bg-[#521420]'
                          : 'bg-[#141414] text-[#F7F5F0] hover:bg-[#6B1D2A]'
                      }`}
                      asChild
                    >
                      <Link to={`/layanan?tab=penerbitan&paket=${pkg.pkgCode}`}>
                        Pilih {pkg.name}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Kartu Layanan Ghostwriting */}
          <article className="rounded-2xl bg-[#FFFFFF] border border-[#141414]/[0.07] shadow-[0_6px_28px_rgba(20,20,20,0.05)] p-6 sm:p-8 lg:p-9">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
              <div className="lg:col-span-5 space-y-4">
                <div className="space-y-1.5">
                  <p className="text-[13px] font-semibold text-[#6B1D2A]">
                    Jasa penulisan naskah &amp; buku
                  </p>
                  <h3 className="font-display text-2xl sm:text-[1.85rem] font-medium text-[#141414] leading-tight">
                    Ghostwriting
                  </h3>
                  <p className="text-[1.75rem] font-semibold text-[#141414] tabular-nums tracking-[-0.02em] pt-1">
                    {formatIdr(529000)}
                  </p>
                </div>

                <p className="text-[14px] sm:text-[15px] text-[#5C5855] leading-relaxed">
                  Punya cerita atau ide bagus tapi nggak sempat menulisnya?
                  Ceritakan konsepnya, tim penulis kami bantu wujudkan jadi
                  naskah siap terbit.
                </p>

                <p className="text-[13px] text-[#5C5855]">
                  Bukan paket penerbitan ISBN/HKI—bisa langsung dipadukan lewat{' '}
                  <Link
                    to="/layanan?tab=bundel"
                    className="font-semibold text-[#6B1D2A] hover:underline underline-offset-4"
                  >
                    paket bundel Ghostwriting + Penerbitan
                  </Link>
                  .
                </p>

                <div className="pt-1 flex flex-col sm:flex-row gap-3">
                  <Button
                    size="lg"
                    className="rounded-full min-h-[46px] px-6 bg-[#141414] text-[#F7F5F0] hover:bg-[#6B1D2A] text-[14px] font-semibold"
                    asChild
                  >
                    <Link to="/layanan?tab=ghostwriting&paket=NRK">
                      Pilih Layanan Ghostwriting
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>

              <div className="lg:col-span-7 lg:border-l lg:border-[#EFEAE1] lg:pl-10">
                <p className="text-[13px] font-semibold text-[#141414] mb-4">
                  Yang kamu dapatkan
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                  {SERVICE_PACKAGE_CHECKLISTS.ghostwriting.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-[14px] text-[#141414]/85 leading-snug"
                    >
                      <Check
                        className="h-4 w-4 text-[#6B1D2A] shrink-0 mt-0.5"
                        strokeWidth={2.25}
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </article>

          {/* Info Biaya Tambahan Transparan */}
          <div className="rounded-2xl bg-[#EFEAE1]/70 border border-[#141414]/[0.06] px-5 py-5 sm:px-7 sm:py-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <p className="text-[14px] sm:text-[15px] font-semibold text-[#141414] shrink-0">
              Info biaya tambahan transparan
            </p>
            <ul className="space-y-1.5 md:space-y-0 md:flex md:items-center md:gap-6 text-[14px] text-[#141414]/85">
              <li className="flex items-start gap-2">
                <span aria-hidden="true" className="text-[#6B1D2A] font-semibold">·</span>
                <span>
                  Kelebihan halaman Ghostwriting di atas 100 halaman:{' '}
                  <strong className="font-semibold text-[#141414] tabular-nums">
                    Rp1.000/halaman
                  </strong>
                  .
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span aria-hidden="true" className="text-[#6B1D2A] font-semibold">·</span>
                <span>
                  Tambahan cetak fisik:{' '}
                  <strong className="font-semibold text-[#141414] tabular-nums">
                    Rp49.000/eksemplar
                  </strong>{' '}
                  (+Rp10.000 per tambahan kelipatan 100 halaman).
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* 5. CONTOH HASIL TERBIT (Porsi Kecil & Mendukung) */}
      <section className="py-12 lg:py-16 border-t border-[#141414]/[0.06]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-[13px] font-semibold text-[#6B1D2A]">
              Contoh Hasil Terbit
            </p>
            <h2 className="font-display text-[1.65rem] sm:text-[2.1rem] font-medium leading-tight tracking-[-0.015em] text-[#141414]">
              Wujud Asli dari Draf ke Buku Siap Baca
            </h2>
            <p className="text-[14px] sm:text-[15px] text-[#5C5855] leading-relaxed">
              Begini gambaran kualitas layout, sampul, dan standar produksi yang
              kamu dapatkan bersama Limena Karya. Karya yang dinilai kuat dan
              potensial juga terbuka untuk masuk kurasi dan kolaborasi penerbitan
              bersama Limena Pustaka.
            </p>
          </div>

          {isLoading && <LoadingState label="Memuat contoh buku terbitan..." />}
          {isError && (
            <ErrorState
              message={
                error instanceof Error
                  ? error.message
                  : 'Gagal memuat contoh buku.'
              }
              onRetry={() => refetch()}
            />
          )}

          {sampleBooks.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-5 items-stretch">
              {sampleBooks.map((book, idx) => (
                <div
                  key={book.id}
                  className={idx === 2 ? 'hidden md:block h-full' : 'h-full'}
                >
                  <BookCard book={book} onAddToCart={handleAddBookToCart} />
                </div>
              ))}
            </div>
          )}

          <div>
            <Link
              to="/buku"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#6B1D2A] hover:text-[#141414] hover:underline underline-offset-4 transition-colors"
            >
              Lihat katalog lengkap →
            </Link>
          </div>
        </div>
      </section>

      {/* 6. PENUTUP (FINAL PUSH) */}
      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-4 pb-6">
        <div className="rounded-2xl bg-[#FFFFFF] border border-[#6B1D2A]/15 shadow-[0_8px_30px_rgba(20,20,20,0.05)] px-6 py-8 sm:px-10 sm:py-11 text-center space-y-5">
          <h2 className="font-display text-[1.5rem] sm:text-[2rem] font-medium leading-snug tracking-[-0.015em] text-[#141414] max-w-xl mx-auto">
            Punya draf yang sudah lama tersimpan? Yuk, wujudkan jadi buku
            pertamamu tanpa ribet.
          </h2>
          <div>
            <Button
              size="lg"
              className="bg-[#141414] text-[#F7F5F0] hover:bg-[#6B1D2A] rounded-full px-7 min-h-[48px] text-[14px] font-semibold shadow-[0_6px_18px_rgba(20,20,20,0.12)]"
              asChild
            >
              <a href="#paket-penerbitan">
                Pilih Paket &amp; Mulai Sekarang →
              </a>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
