import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { Button } from '../components/ui/button';
import { LoadingState } from '../components/StateViews';
import { LimenaMark } from '../components/LimenaLogo';
import { LIMENA_BRAND } from '../design-system/tokens';
import { useCart } from '../components/CartContext';
import { SeoHead } from '../components/SeoHead';
import { BookGrid, type BookCardData } from '../components/ds/CatalogCards';

export function PustakaPage() {
  const { addItem } = useCart();
  const { data, isLoading } = useQuery<{
    books: BookCardData[];
  }>({
    queryKey: ['books', 'PUSTAKA'],
    queryFn: async () => {
      const res = await fetch('/api/books?imprint=PUSTAKA');
      if (!res.ok) throw new Error('Gagal memuat buku Limena Pustaka.');
      return res.json();
    },
  });

  return (
    <div className="bg-[#F7F5F0]">
      <SeoHead
        title="Limena Pustaka — Lini Unggulan Pilihan Redaksi"
        description="Lini unggulan untuk karya-karya pilihan redaksi. Limena Pustaka tidak membuka jalur pengajuan terpisah—penempatan di lini ini ditentukan melalui kurasi internal terhadap naskah di ekosistem penerbitan Limena."
        canonicalPath="/pustaka"
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12 sm:space-y-16">
        {/* Imprint Hero — Editorial Flagship */}
        <section className="relative overflow-hidden rounded-2xl bg-[#141414] bg-gradient-to-br from-[#141414] via-[#1B1617] to-[#3B141D] text-[#F7F5F0] p-6 sm:p-10 lg:p-12 shadow-[0_14px_38px_rgba(20,20,20,0.18)] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#6B1D2A]/25 blur-3xl"
          />

          <div className="relative z-10 lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2.5">
              <LimenaMark
                mode="solid"
                size={24}
                inkColor="#F7F5F0"
                accentColor="#F7F5F0"
              />
              <span className="font-display text-base tracking-[0.12em] text-[#F7F5F0]">
                LIMENA PUSTAKA
              </span>
              <span className="rounded-full bg-[#F7F5F0]/12 px-3 py-0.5 text-[11px] font-medium text-[#F7F5F0]/90">
                Pilihan redaksi
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#F7F5F0] leading-[1.12] tracking-[-0.02em]">
              &ldquo;{LIMENA_BRAND.tagline}&rdquo;
            </h1>

            <p className="text-[15px] sm:text-base text-[#F7F5F0]/80 leading-relaxed max-w-2xl">
              Lini unggulan untuk karya-karya pilihan redaksi. Limena Pustaka
              tidak membuka jalur pengajuan terpisah—penempatan di lini ini
              ditentukan melalui kurasi internal terhadap naskah di ekosistem
              penerbitan Limena.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Button
                size="lg"
                className="bg-[#F7F5F0] text-[#141414] hover:bg-[#FFFFFF]"
                asChild
              >
                <Link to="/buku?imprint=PUSTAKA">
                  Jelajahi Katalog
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="border-[#F7F5F0]/35 bg-transparent text-[#F7F5F0] hover:bg-[#F7F5F0]/12 hover:text-[#F7F5F0] hover:border-[#F7F5F0]/60"
                asChild
              >
                <Link to="/layanan">Layanan Limena Karya</Link>
              </Button>
            </div>
          </div>

          <div className="relative z-10 lg:col-span-5 rounded-2xl border border-[#F7F5F0]/15 bg-[#F7F5F0]/[0.05] p-6 sm:p-7 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F7F5F0]/80">
              <Sparkles className="h-4 w-4 text-[#F7F5F0]" />
              <span>Karakteristik rilisan Limena Pustaka</span>
            </div>
            <ul className="space-y-3 text-sm text-[#F7F5F0]/85 leading-relaxed">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#F7F5F0] shrink-0 mt-0.5" />
                <span>
                  Ditetapkan melalui kurasi internal dewan redaksi di lingkungan ekosistem penerbitan Limena.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#F7F5F0] shrink-0 mt-0.5" />
                <span>
                  Mengutamakan orisinalitas gagasan, kekuatan riset, serta relevansi jangka panjang bagi pembaca.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#F7F5F0] shrink-0 mt-0.5" />
                <span>
                  Didukung jaringan distribusi resmi dan pelaporan royalti yang transparan.
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* Mekanisme Kurasi Internal */}
        <section className="space-y-6">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#141414]">
              Bagaimana karya dipilih untuk Limena Pustaka?
            </h2>
            <p className="text-sm sm:text-[15px] text-[#5C5855] leading-relaxed">
              Naskah yang masuk dalam layanan penerbitan Limena ditinjau oleh redaksi; karya yang memenuhi standar kurasi unggulan ditempatkan di Limena Pustaka, sedangkan karya lainnya diterbitkan secara profesional di bawah Limena Karya.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                step: '01',
                title: 'Penerbitan di ekosistem Limena',
                desc: 'Penulis memulai proses penerbitan secara profesional melalui paket penerbitan atau jasa Ghostwriting di Limena Karya.',
              },
              {
                step: '02',
                title: 'Peninjauan & kurasi internal redaksi',
                desc: 'Setiap naskah ditinjau dari sisi substansi, keutuhan gagasan, dan nilai literasi untuk menentukan penempatan lini yang paling tepat.',
              },
              {
                step: '03',
                title: 'Kerja sama penerbitan lanjutan',
                desc: 'Karya yang memenuhi standar kurasi unggulan ditempatkan di Limena Pustaka, sementara penulis dengan potensi komersial berkesempatan dihubungi tim scouting kami.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-black/5 bg-[#FFFFFF] p-6 shadow-sm space-y-2.5"
              >
                <span className="font-display text-xl font-medium text-[#6B1D2A] tabular-nums">
                  {item.step}
                </span>
                <h3 className="font-display text-lg font-medium text-[#141414] leading-snug">
                  {item.title}
                </h3>
                <p className="text-sm text-[#5C5855] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Pustaka Titles */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#141414]">
              Terbitan Limena Pustaka
            </h2>
            <Link
              to="/buku?imprint=PUSTAKA"
              className="text-[13px] font-semibold text-[#6B1D2A] hover:text-[#141414] transition-colors"
            >
              Lihat semua di katalog →
            </Link>
          </div>
          {isLoading ? (
            <LoadingState label="Memuat terbitan Limena Pustaka..." />
          ) : (
            <BookGrid
              books={data?.books ?? []}
              columns={4}
              onAddToCart={(book) =>
                addItem({
                  bookId: book.id,
                  slug: book.slug,
                  title: book.title,
                  authorName: book.authorName,
                  imprint: book.imprint,
                  priceIdr: book.priceIdr,
                  coverUrl: book.coverUrl ?? null,
                  maxStock: book.stock,
                })
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}
