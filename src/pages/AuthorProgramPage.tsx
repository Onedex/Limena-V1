import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, CheckCircle2, FileText, Shield } from 'lucide-react';
import { Button } from '../components/ui/button';
import { SeoHead } from '../components/SeoHead';
import { LimenaLogo } from '../components/LimenaLogo';
import { LIMENA_BRAND } from '../design-system/tokens';

export function AuthorProgramPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      <SeoHead
        title="Program Penulis & Pengajuan Naskah — Limena Pustaka"
        description="Panduan pengiriman naskah ke Limena Pustaka, kriteria penilaian Grade A/B/C/D, skema royalti transparan, serta jalur alternatif Limena Karya."
        canonicalPath="/program-penulis"
      />

      {/* Header */}
      <section className="border border-[#141414] border-t-2 border-t-[#6B1D2A] bg-[#141414] text-[#F7F5F0] p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-[#F7F5F0]/15">
            <LimenaLogo variant="master-reverse" width={136} />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F7F5F0]/65">
              PROGRAM PENULIS · KURASI
            </span>
          </div>
          <h1 className="font-editorial text-4xl sm:text-5xl font-normal text-[#F7F5F0] leading-tight">
            Terbitkan Gagasan Terbaik Anda Bersama Dewan Redaksi LIMENA
          </h1>
          <p className="font-editorial text-lg text-[#F7F5F0]/80 leading-relaxed">
            &ldquo;{LIMENA_BRAND.tagline}&rdquo; Kami mengundang penulis,
            peneliti, praktisi, dan sastrawan mengirimkan naskah utuh untuk
            dinilai secara objektif dalam sistem kurasi terbuka kami.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              size="lg"
              className="bg-[#F7F5F0] text-[#141414] border-[#F7F5F0] hover:bg-[#E8E3DA]"
              asChild
            >
              <Link to="/penulis">
                Kirim Naskah di Portal Penulis
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="border-[#F7F5F0]/35 bg-transparent text-[#F7F5F0] hover:bg-[#F7F5F0]/10 hover:text-[#F7F5F0]"
              asChild
            >
              <Link to="/layanan">
                Lihat Layanan Limena Karya
              </Link>
            </Button>
          </div>
        </div>

        <div className="lg:col-span-5 border border-[#F7F5F0]/20 bg-[#141414] p-7 space-y-4">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F7F5F0]/70 pb-3 border-b border-[#F7F5F0]/15">
            Keuntungan Penulis Terkurasi (Grade A)
          </p>
          <ul className="space-y-3.5 text-sm text-[#F7F5F0]/85 leading-relaxed">
            <li className="flex items-start gap-3">
              <CheckCircle2 className="h-4 w-4 text-[#F7F5F0] shrink-0 mt-0.5" />
              <span>
                100% biaya penyuntingan, sampul, layout, ISBN, dan cetak perdana
                ditanggung oleh Limena Pustaka.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2 className="h-4 w-4 text-[#F7F5F0] shrink-0 mt-0.5" />
              <span>
                Royalti mengikuti kontrak masing-masing penulis dengan laporan
                penjualan dapat dipantau langsung di Portal Penulis.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2 className="h-4 w-4 text-[#F7F5F0] shrink-0 mt-0.5" />
              <span>
                Distribusi di Toko Buku Resmi LIMENA, kanal marketplace mitra,
                serta jaringan pengadaan perpustakaan.
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* Grade Evaluation */}
      <section className="space-y-8">
        <div className="max-w-2xl space-y-2 pb-4 border-b border-[#D8D2C8]">
          <p className="type-eyebrow">Standar Penilaian</p>
          <h2 className="type-section-heading">
            Empat Hasil Evaluasi Kurasi (Grade A–D)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-[#D8D2C8] border border-[#D8D2C8]">
          {[
            {
              grade: 'GRADE A',
              color: 'text-[#6B1D2A]',
              topBar: 'border-t-2 border-t-[#6B1D2A]',
              title: 'Terbit Penuh Limena Pustaka',
              desc: 'Naskah memenuhi seluruh kriteria mutu isi & pasar, langsung ditawarkan kontrak penerbitan resmi.',
            },
            {
              grade: 'GRADE B',
              color: 'text-[#141414]',
              topBar: 'border-t-2 border-t-[#141414]',
              title: 'Opsi Pendampingan Karya',
              desc: 'Naskah berpotensi kuat namun butuh penguatan struktur. Penulis bebas menerima atau menolak opsi layanan berbayar Limena Karya.',
            },
            {
              grade: 'GRADE C',
              color: 'text-[#5C5855]',
              topBar: 'border-t-2 border-t-[#5C5855]',
              title: 'Revisi & Kirim Ulang',
              desc: 'Penulis menerima catatan perbaikan konkret dari editor untuk diperbaiki dan diajukan ulang kapan saja.',
            },
            {
              grade: 'GRADE D',
              color: 'text-[#4A121C]',
              topBar: 'border-t-2 border-t-[#D8D2C8]',
              title: 'Belum Sesuai Kurasi',
              desc: 'Naskah belum selaras dengan fokus delapan kategori penerbitan Limena Pustaka saat ini.',
            },
          ].map((item) => (
            <div
              key={item.grade}
              className={`bg-[#FFFFFF] p-7 space-y-3 ${item.topBar}`}
            >
              <p className={`font-mono text-[11px] font-semibold tracking-[0.14em] ${item.color}`}>
                {item.grade}
              </p>
              <h3 className="font-editorial text-xl font-normal text-[#141414]">
                {item.title}
              </h3>
              <p className="text-sm text-[#5C5855] leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Manuscript Requirements */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-px bg-[#D8D2C8] border border-[#D8D2C8]">
        <div className="bg-[#FFFFFF] p-7 space-y-3">
          <FileText className="h-5 w-5 text-[#6B1D2A]" />
          <h3 className="font-editorial text-xl font-normal text-[#141414]">
            Format Naskah
          </h3>
          <p className="text-sm text-[#5C5855] leading-relaxed">
            Kirimkan naskah utuh (minimal 20.000 kata untuk nonfiksi/novel)
            dalam berkas PDF atau DOCX beserta sinopsis 300–600 kata.
          </p>
        </div>
        <div className="bg-[#FFFFFF] p-7 space-y-3">
          <Shield className="h-5 w-5 text-[#6B1D2A]" />
          <h3 className="font-editorial text-xl font-normal text-[#141414]">
            Keaslian Karya
          </h3>
          <p className="text-sm text-[#5C5855] leading-relaxed">
            Naskah merupakan karya asli penulis, bebas plagiarisme, dan tidak
            sedang terikat kontrak penerbitan eksklusif pihak lain.
          </p>
        </div>
        <div className="bg-[#FFFFFF] p-7 space-y-3">
          <Award className="h-5 w-5 text-[#6B1D2A]" />
          <h3 className="font-editorial text-xl font-normal text-[#141414]">
            Waktu Telaah
          </h3>
          <p className="text-sm text-[#5C5855] leading-relaxed">
            Dewan redaksi memberikan status awal dalam 5 hari kerja dan laporan
            penilaian kurasi lengkap maksimal 21 hari kerja.
          </p>
        </div>
      </section>
    </div>
  );
}
