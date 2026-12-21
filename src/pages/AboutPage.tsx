import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Compass, Layers, Sparkles } from 'lucide-react';
import { Button } from '../components/ui/button';
import { SeoHead } from '../components/SeoHead';
import { LimenaMark } from '../components/LimenaLogo';
import { LIMENA_ADDRESS_TIERS, LIMENA_BRAND } from '../design-system/tokens';
import { buildOrganizationJsonLd } from '../lib/seo';

export function AboutPage() {
  return (
    <div className="bg-[#F7F5F0]">
      <SeoHead
        title="Tentang PT Lintas Menara Nalar & LIMENA"
        description="Mengenal PT Lintas Menara Nalar, rumah bagi layanan penerbitan profesional Limena Karya dan lini unggulan pilihan redaksi Limena Pustaka."
        canonicalPath="/tentang-kami"
        jsonLd={buildOrganizationJsonLd(window.location.origin)}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12 sm:space-y-16">
        {/* Intro */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-4">
            <h1 className="font-display text-3xl sm:text-5xl font-medium text-[#141414] leading-[1.12] tracking-[-0.02em]">
              Membangun rumah penerbitan modern yang jujur pada mutu isi dan tata kelola.
            </h1>
            <p className="text-[15px] sm:text-lg text-[#5C5855] leading-relaxed max-w-2xl">
              LIMENA didirikan oleh {LIMENA_BRAND.legalEntity} di{' '}
              {LIMENA_ADDRESS_TIERS.tier1.value} dengan ekosistem dua imprint
              yang saling terhubung:{' '}
              <strong className="font-semibold text-[#141414]">
                Limena Karya
              </strong>{' '}
              untuk layanan penerbitan profesional dan pengembangan naskah, serta{' '}
              <strong className="font-semibold text-[#141414]">
                Limena Pustaka
              </strong>{' '}
              sebagai lini unggulan untuk karya-karya pilihan redaksi.
            </p>
          </div>
          <div className="lg:col-span-5 rounded-2xl bg-[#ECE8E0] aspect-[4/3] overflow-hidden shadow-md">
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
          <div className="rounded-2xl bg-[#FFFFFF] border border-black/5 shadow-sm text-[#141414] p-7 sm:p-9 space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-2.5">
                  <LimenaMark
                    mode="outline"
                    size={22}
                    inkColor="#141414"
                    accentColor="#6B1D2A"
                  />
                  <span className="font-display text-lg font-medium">
                    Limena Karya
                  </span>
                </div>
                <Layers className="h-4 w-4 text-[#6B1D2A]" />
              </div>
              <h2 className="font-display text-2xl font-medium text-[#141414]">
                Layanan penerbitan &amp; pengembangan naskah
              </h2>
              <p className="text-sm sm:text-[15px] text-[#5C5855] leading-relaxed">
                Layanan terstruktur bagi penulis, akademisi, dan institusi
                melalui paket penerbitan Narasi, Aksara, Terbit, Maestro, serta
                jasa Ghostwriting berikut administrasi ISBN dan cetak.
                Naskah yang masuk dalam layanan penerbitan Limena ditinjau oleh
                redaksi, dan karya yang dinilai potensial secara komersial
                berkesempatan dihubungi tim scouting untuk kerja sama penerbitan
                lanjutan.
              </p>
            </div>
            <div className="pt-2">
              <Button variant="karya" size="sm" asChild>
                <Link to="/layanan">
                  Lihat paket layanan
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="rounded-2xl bg-[#141414] bg-gradient-to-br from-[#141414] via-[#1B1617] to-[#3B141D] text-[#F7F5F0] p-7 sm:p-9 shadow-md space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-2.5">
                  <LimenaMark
                    mode="solid"
                    size={22}
                    inkColor="#F7F5F0"
                    accentColor="#F7F5F0"
                  />
                  <span className="font-display text-lg font-medium">
                    Limena Pustaka
                  </span>
                </div>
                <Sparkles className="h-4 w-4 text-[#F7F5F0]/75" />
              </div>
              <h2 className="font-display text-2xl font-medium text-[#F7F5F0]">
                Lini unggulan pilihan redaksi
              </h2>
              <p className="text-sm sm:text-[15px] text-[#F7F5F0]/80 leading-relaxed">
                Lini unggulan untuk karya-karya pilihan redaksi. Limena Pustaka
                tidak membuka jalur pengajuan terpisah—penempatan di lini ini
                ditentukan melalui kurasi internal terhadap naskah di ekosistem
                penerbitan Limena. Karya yang memenuhi standar kurasi unggulan
                ditempatkan di Limena Pustaka, sedangkan karya lainnya
                diterbitkan secara profesional di bawah Limena Karya.
              </p>
            </div>
            <div className="pt-2">
              <Button
                size="sm"
                className="bg-[#F7F5F0] text-[#141414] hover:bg-[#FFFFFF]"
                asChild
              >
                <Link to="/buku?imprint=PUSTAKA">
                  Jelajahi katalog Pustaka
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Core Principles */}
        <section className="rounded-2xl border border-black/5 bg-[#FFFFFF] shadow-sm p-7 sm:p-10 space-y-8">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#141414]">
              Prinsip kerja {LIMENA_BRAND.legalEntity}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            <div className="space-y-2.5">
              <Sparkles className="h-5 w-5 text-[#6B1D2A]" />
              <h3 className="font-display text-lg font-medium text-[#141414]">
                Jalur kemitraan yang jelas
              </h3>
              <p className="text-sm text-[#5C5855] leading-relaxed">
                Setiap naskah yang masuk dalam ekosistem penerbitan Limena
                ditangani dengan standar editorial yang terukur dan ditinjau
                secara cermat oleh tim redaksi kami.
              </p>
            </div>
            <div className="space-y-2.5">
              <Compass className="h-5 w-5 text-[#6B1D2A]" />
              <h3 className="font-display text-lg font-medium text-[#141414]">
                Standar kerajinan buku
              </h3>
              <p className="text-sm text-[#5C5855] leading-relaxed">
                Dari penyuntingan substantif, penataan margin bookpaper, hingga
                uji bukti cetak fisik, setiap judul mengikuti tahapan produksi
                terkendali.
              </p>
            </div>
            <div className="space-y-2.5">
              <BookOpen className="h-5 w-5 text-[#6B1D2A]" />
              <h3 className="font-display text-lg font-medium text-[#141414]">
                Transparansi penjualan &amp; royalti
              </h3>
              <p className="text-sm text-[#5C5855] leading-relaxed">
                Seluruh transaksi toko buku dan laporan royalti tercatat dalam
                satu sistem terintegrasi sehingga mitra memiliki visibilitas
                penuh melalui Portal Mitra.
              </p>
            </div>
          </div>

          <div className="pt-6 border-t border-[#E2DDD3] flex flex-wrap gap-3">
            <Button variant="default" asChild>
              <Link to="/layanan">
                Lihat paket layanan
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/kontak">Hubungi {LIMENA_BRAND.legalEntity}</Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
