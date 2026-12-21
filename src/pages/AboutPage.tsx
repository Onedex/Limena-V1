import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Compass, Layers, ShieldCheck } from 'lucide-react';
import { Button } from '../components/ui/button';
import { SeoHead } from '../components/SeoHead';
import { LimenaLogo } from '../components/LimenaLogo';
import { LIMENA_ADDRESS_TIERS, LIMENA_BRAND } from '../design-system/tokens';
import { buildOrganizationJsonLd } from '../lib/seo';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      <SeoHead
        title="Tentang PT Lintas Menara Nalar & LIMENA"
        description="Mengenal PT Lintas Menara Nalar, rumah bagi ekosistem penerbitan kurasi Limena Pustaka dan layanan penerbitan profesional Limena Karya."
        canonicalPath="/tentang-kami"
        jsonLd={buildOrganizationJsonLd(window.location.origin)}
      />

      {/* Intro */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center pb-12 border-b border-[#141414]">
        <div className="lg:col-span-7 space-y-5">
          <p className="type-eyebrow">
            {LIMENA_BRAND.legalEntity} · Tentang Kami
          </p>
          <h1 className="type-page-title leading-tight">
            Membangun rumah penerbitan modern yang jujur pada mutu isi dan
            transparansi tata kelola.
          </h1>
          <p className="font-editorial text-lg text-[#5C5855] leading-relaxed">
            LIMENA didirikan oleh {LIMENA_BRAND.legalEntity} di{' '}
            {LIMENA_ADDRESS_TIERS.tier1.value} untuk menjembatani dua kebutuhan
            besar ekosistem perbukuan Indonesia: penerbitan berbasis kurasi
            editorial yang ketat serta layanan produksi buku profesional yang
            terbuka dan terukur.
          </p>
        </div>
        <div className="lg:col-span-5 border border-[#141414] bg-[#E8E3DA] aspect-[4/3] overflow-hidden">
          <img
            src="/src/assets/images/hero_limena_atelier_1797762632483.jpg"
            alt="Ruang kerja redaksi PT Lintas Menara Nalar"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>
      </section>

      {/* Dual Imprint */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border border-[#141414] border-t-2 border-t-[#6B1D2A] bg-[#141414] text-[#F7F5F0] p-8 sm:p-10 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-[#F7F5F0]/15">
            <LimenaLogo variant="master-reverse" width={132} />
            <BookOpen className="h-4 w-4 text-[#F7F5F0]/70" />
          </div>
          <h2 className="font-editorial text-2xl font-normal text-[#F7F5F0]">
            &ldquo;{LIMENA_BRAND.tagline}&rdquo;
          </h2>
          <p className="font-editorial text-sm sm:text-base text-[#F7F5F0]/80 leading-relaxed">
            Imprint utama yang menerbitkan karya nonfiksi, humaniora, sastra,
            dan referensi strategis berdasarkan seleksi dewan redaksi. Penulis
            tidak dikenakan biaya penerbitan dan menerima laporan royalti
            penjualan secara berkala.
          </p>
        </div>

        <div className="border border-[#141414] border-t-2 border-t-[#141414] bg-[#FFFFFF] text-[#141414] p-8 sm:p-10 space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-[#D8D2C8]">
            <LimenaLogo variant="karya-horizontal" width={132} />
            <Layers className="h-4 w-4 text-[#6B1D2A]" />
          </div>
          <h2 className="font-editorial text-2xl font-normal text-[#141414]">
            Pendampingan Naskah hingga Cetak Profesional
          </h2>
          <p className="font-editorial text-sm sm:text-base text-[#5C5855] leading-relaxed">
            Divisi jasa penerbitan profesional untuk individu, dosen, peneliti,
            maupun korporasi yang membutuhkan ghostwriting, penyuntingan EYD V,
            desain sampul, tata letak tipografi, administrasi ISBN, dan cetak.
          </p>
        </div>
      </section>

      {/* Core Principles */}
      <section className="border border-[#D8D2C8] bg-[#FFFFFF] p-8 sm:p-10 space-y-8">
        <div className="max-w-2xl space-y-2 pb-5 border-b border-[#D8D2C8]">
          <p className="type-eyebrow">Prinsip Kerja Redaksi</p>
          <h2 className="type-section-heading">
            Etika Penerbitan {LIMENA_BRAND.legalEntity}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2.5">
            <ShieldCheck className="h-5 w-5 text-[#6B1D2A]" />
            <h3 className="font-editorial text-xl font-normal text-[#141414]">
              Pemisahan Tegas Kurasi &amp; Jasa
            </h3>
            <p className="text-sm text-[#5C5855] leading-relaxed">
              Naskah kurasi Grade B tidak pernah otomatis diubah menjadi pesanan
              berbayar. Keputusan selalu berada di tangan penulis dengan
              persetujuan eksplisit.
            </p>
          </div>
          <div className="space-y-2.5">
            <Compass className="h-5 w-5 text-[#6B1D2A]" />
            <h3 className="font-editorial text-xl font-normal text-[#141414]">
              Standar Kerajinan Buku
            </h3>
            <p className="text-sm text-[#5C5855] leading-relaxed">
              Dari penyuntingan substantif, penataan margin bookpaper, hingga
              uji bukti cetak fisik, setiap judul mengikuti tahapan produksi
              terkendali.
            </p>
          </div>
          <div className="space-y-2.5">
            <BookOpen className="h-5 w-5 text-[#6B1D2A]" />
            <h3 className="font-editorial text-xl font-normal text-[#141414]">
              Transparansi Penjualan &amp; Royalti
            </h3>
            <p className="text-sm text-[#5C5855] leading-relaxed">
              Seluruh transaksi toko buku dan laporan royalti tercatat dalam satu
              sistem terintegrasi sehingga penulis memiliki visibilitas penuh.
            </p>
          </div>
        </div>

        <div className="pt-6 border-t border-[#D8D2C8] flex flex-wrap gap-3">
          <Button variant="default" asChild>
            <Link to="/program-penulis">
              Pelajari Program Penulis
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/kontak">Hubungi {LIMENA_BRAND.legalEntity}</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
