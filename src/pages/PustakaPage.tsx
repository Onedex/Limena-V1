import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Button } from '../components/ui/button';
import { BookCover } from '../components/BookCover';
import { LoadingState } from '../components/StateViews';
import { LimenaLogo } from '../components/LimenaLogo';
import { LIMENA_BRAND } from '../design-system/tokens';
import { formatIdr } from '../lib/domain';

export function PustakaPage() {
  const { data, isLoading } = useQuery<{
    books: Array<{
      id: number;
      slug: string;
      title: string;
      authorName: string;
      imprint: string;
      category: string;
      priceIdr: number;
      coverUrl: string | null;
    }>;
  }>({
    queryKey: ['books', 'PUSTAKA'],
    queryFn: async () => {
      const res = await fetch('/api/books?imprint=PUSTAKA');
      if (!res.ok) throw new Error('Gagal memuat buku Limena Pustaka.');
      return res.json();
    },
  });

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      {/* Imprint Hero — 60% Obsidian / 30% Paper Ivory / 10% Maroon */}
      <section className="border border-[#141414] border-t-2 border-t-[#6B1D2A] bg-[#141414] text-[#F7F5F0] p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-[#F7F5F0]/15">
            <LimenaLogo variant="master-reverse" width={144} />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F7F5F0]/65">
              IMPRINT 01 · PENERBIT UTAMA
            </span>
          </div>
          <h1 className="font-editorial text-4xl sm:text-5xl font-normal text-[#F7F5F0] leading-tight">
            &ldquo;{LIMENA_BRAND.tagline}&rdquo;
          </h1>
          <p className="font-editorial text-lg text-[#F7F5F0]/80 leading-relaxed max-w-2xl">
            Limena Pustaka menerbitkan buku-buku pilihan nonfiksi, esai
            kebudayaan, pemikiran sosial, dan sastra berbasis kurasi editorial
            independen. Seluruh biaya produksi terbitan Grade A ditanggung
            penerbit dengan skema royalti transparan bagi penulis.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              size="lg"
              className="bg-[#F7F5F0] text-[#141414] border-[#F7F5F0] hover:bg-[#E8E3DA]"
              asChild
            >
              <Link to="/penulis">
                Kirim Naskah ke Redaksi
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="border-[#F7F5F0]/35 bg-transparent text-[#F7F5F0] hover:bg-[#F7F5F0]/10 hover:text-[#F7F5F0]"
              asChild
            >
              <Link to="/buku?imprint=PUSTAKA">Lihat Terbitan Pustaka</Link>
            </Button>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4 border border-[#F7F5F0]/20 bg-[#141414] p-7">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F7F5F0]/70 pb-3 border-b border-[#F7F5F0]/15">
            Kriteria Penilaian Dewan Redaksi
          </p>
          <ul className="space-y-3.5 text-sm text-[#F7F5F0]/85 leading-relaxed">
            <li className="flex items-start gap-3">
              <CheckCircle2 className="h-4 w-4 text-[#F7F5F0] shrink-0 mt-0.5" />
              <span>
                Kedalaman riset, keaslian gagasan, dan kekuatan argumentasi.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2 className="h-4 w-4 text-[#F7F5F0] shrink-0 mt-0.5" />
              <span>
                Kualitas struktur naskah dan keluwesan bahasa Indonesia yang
                bernas.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2 className="h-4 w-4 text-[#F7F5F0] shrink-0 mt-0.5" />
              <span>
                Relevansi jangka panjang dan daya jangkau komunitas pembaca.
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* Grading System A/B/C/D */}
      <section className="space-y-8">
        <div className="max-w-2xl space-y-2 pb-5 border-b border-[#D8D2C8]">
          <p className="type-eyebrow">Sistem Kurasi Terbuka</p>
          <h2 className="type-section-heading">
            Mekanisme Evaluasi Grade A, B, C, dan D
          </h2>
          <p className="text-sm text-[#5C5855]">
            Setiap naskah memperoleh laporan penilaian tertulis dari editor
            Limena Pustaka.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-[#D8D2C8] border border-[#D8D2C8]">
          {[
            {
              grade: 'GRADE A',
              accent: 'text-[#6B1D2A]',
              topBar: 'border-t-2 border-t-[#6B1D2A]',
              title: 'Ditawarkan Terbit Limena Pustaka',
              desc: 'Naskah memenuhi seluruh standar editorial dan siap masuk perjanjian penerbitan reguler dengan royalti penulis.',
            },
            {
              grade: 'GRADE B',
              accent: 'text-[#141414]',
              topBar: 'border-t-2 border-t-[#141414]',
              title: 'Opsi Pengembangan Limena Karya',
              desc: 'Naskah potensial yang membutuhkan pendampingan intensif. Penawaran Limena Karya hanya diproses bila penulis menyetujui secara eksplisit.',
            },
            {
              grade: 'GRADE C',
              accent: 'text-[#5C5855]',
              topBar: 'border-t-2 border-t-[#5C5855]',
              title: 'Dikembalikan untuk Revisi',
              desc: 'Penulis menerima catatan perbaikan struktural dan dapat mengirimkan ulang naskah revisi melalui Portal Penulis.',
            },
            {
              grade: 'GRADE D',
              accent: 'text-[#4A121C]',
              topBar: 'border-t-2 border-t-[#D8D2C8]',
              title: 'Belum Dapat Diterbitkan',
              desc: 'Naskah belum sesuai arah kurasi atau standar redaksi Limena Pustaka saat ini.',
            },
          ].map((item) => (
            <div
              key={item.grade}
              className={`bg-[#FFFFFF] p-7 space-y-3 ${item.topBar}`}
            >
              <p className={`font-mono text-[11px] font-semibold tracking-[0.14em] ${item.accent}`}>
                {item.grade}
              </p>
              <h3 className="font-editorial text-xl font-normal text-[#141414] leading-snug">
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
      <section className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#141414]">
          <div className="space-y-1">
            <p className="type-eyebrow">Katalog Kurasi</p>
            <h2 className="type-section-heading">
              Terbitan Limena Pustaka
            </h2>
          </div>
          <Link
            to="/buku?imprint=PUSTAKA"
            className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#141414] underline underline-offset-4 decoration-[#6B1D2A] hover:text-[#6B1D2A]"
          >
            Buka Toko Buku
          </Link>
        </div>
        {isLoading ? (
          <LoadingState label="Memuat terbitan Limena Pustaka..." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {data?.books.map((book) => (
              <Link
                key={book.id}
                to={`/buku/${book.slug}`}
                className="group border border-[#D8D2C8] bg-[#FFFFFF] hover:border-[#141414] transition-colors"
              >
                <div className="border-b border-[#D8D2C8] bg-[#E8E3DA]/40 p-5">
                  <BookCover
                    coverUrl={book.coverUrl}
                    title={book.title}
                    authorName={book.authorName}
                    imprint={book.imprint}
                  />
                </div>
                <div className="p-6 space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6B1D2A]">
                    {book.category}
                  </p>
                  <h3 className="font-editorial text-xl font-normal text-[#141414] group-hover:text-[#6B1D2A] transition-colors leading-snug">
                    {book.title}
                  </h3>
                  <div className="flex items-center justify-between pt-3 border-t border-[#D8D2C8] text-sm">
                    <span className="text-[#5C5855]">{book.authorName}</span>
                    <span className="font-mono text-xs font-semibold text-[#141414] tabular-nums">
                      {formatIdr(book.priceIdr)}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
