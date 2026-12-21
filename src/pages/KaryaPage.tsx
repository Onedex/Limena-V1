import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, FileCheck2 } from 'lucide-react';
import { Button } from '../components/ui/button';
import { ErrorState, LoadingState } from '../components/StateViews';
import { LimenaLogo } from '../components/LimenaLogo';
import { formatIdr } from '../lib/domain';
import { formatKaryaCategoryLabel, humanizeServiceCopy } from '../lib/karyaScheme';

interface ServiceItem {
  id: number;
  slug: string;
  code: string;
  name: string;
  category: string;
  summary: string;
  deliverables: string;
  basePriceIdr: number;
  estimatedDays: number;
}

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Pilih paket & daftar mitra',
    desc: 'Pilih paket penerbitan (Narasi, Aksara, Terbit, Maestro), atau jasa Ghostwriting.',
  },
  {
    step: '02',
    title: 'Produksi & penyuntingan',
    desc: 'Tata letak, desain sampul, penyuntingan, dan pengurusan ISBN sesuai paket.',
  },
  {
    step: '03',
    title: 'Terbit & distribusi',
    desc: 'Buku rilis resmi dengan pelaporan transaksi dan royalti yang transparan.',
  },
  {
    step: '04',
    title: 'Peluang scouting',
    desc: 'Karya mitra yang menonjol berpeluang dihubungi tim scouting untuk lini Limena Pustaka.',
  },
];

export function KaryaPage() {
  const navigate = useNavigate();

  const { data, isLoading, isError, error, refetch } = useQuery<{
    services: ServiceItem[];
  }>({
    queryKey: ['services-catalog'],
    queryFn: async () => {
      const res = await fetch('/api/services');
      if (!res.ok) throw new Error('Gagal memuat daftar layanan.');
      return res.json();
    },
  });

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      {/* Karya Hero — Modern Editorial Light Card */}
      <section className="overflow-hidden rounded-2xl border border-[#141414]/[0.06] bg-[#FFFFFF] shadow-[0_6px_28px_rgba(20,20,20,0.05)] grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-7 sm:p-12 flex flex-col justify-center space-y-5">
          <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-[#E2DDD3]">
            <LimenaLogo variant="karya-horizontal" width={140} />
            <span className="text-xs font-medium text-[#5C5855]">
              Layanan penerbitan profesional
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-medium text-[#141414] leading-tight">
            Pendampingan editorial dan produksi buku terstandar industri.
          </h1>
          <p className="text-[15px] sm:text-base text-[#5C5855] leading-relaxed">
            Limena Karya melayani penulis perorangan, peneliti, akademisi,
            serta institusi melalui Paket Penerbitan terstandar (Narasi, Aksara,
            Terbit, Maestro), jasa Ghostwriting, dan paket Bundel
            berikut kalkulator estimasi yang transparan.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              variant="default"
              size="lg"
              onClick={() => navigate('/layanan')}
            >
              Lihat Paket Layanan
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link to="/pelanggan">Portal Pelanggan</Link>
            </Button>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[260px] bg-[#E8E3DA]">
          <img
            src="/src/assets/images/karya_craft_studio_1797762634061.jpg"
            alt="Studio produksi Limena Karya dengan sampel penjilidan buku"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>
      </section>

      {/* 4-Step Real Business Flow */}
      <section className="space-y-6">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#141414]">
            Alur penerbitan bersama Limena Karya
          </h2>
          <p className="text-sm text-[#5C5855]">
            Dari pemilihan paket hingga peluang scouting menuju lini Limena Pustaka.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-black/5 bg-[#FFFFFF] p-5 shadow-sm space-y-2"
            >
              <span className="font-display text-lg font-medium text-[#6B1D2A] tabular-nums">
                {item.step}
              </span>
              <h3 className="font-display text-base font-medium text-[#141414] leading-snug">
                {item.title}
              </h3>
              <p className="text-xs text-[#5C5855] leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Services Grid */}
      <section className="space-y-8">
        <div className="space-y-2 pb-4 border-b border-[#141414]">
          <p className="type-eyebrow">Katalog Jasa</p>
          <h2 className="type-section-heading">
            Layanan Utama Limena Karya
          </h2>
          <p className="text-sm text-[#5C5855]">
            Pilih layanan sesuai kebutuhan proyek naskah Anda untuk menerima
            penawaran harga resmi (quotation).
          </p>
        </div>

        {isLoading && <LoadingState label="Memuat katalog layanan..." rows={4} />}
        {isError && (
          <ErrorState
            message={
              error instanceof Error ? error.message : 'Gagal memuat layanan.'
            }
            onRetry={() => refetch()}
          />
        )}

        {data && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {data.services.map((svc) => (
              <div
                key={svc.id}
                className="border border-[#D8D2C8] bg-[#FFFFFF] p-7 flex flex-col justify-between space-y-6 hover:border-[#141414] transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-[#6B1D2A]">
                      {formatKaryaCategoryLabel(svc.category)}
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-medium text-[#141414]">
                    {humanizeServiceCopy(svc.name)}
                  </h3>
                  <p className="text-sm text-[#5C5855] leading-relaxed">
                    {humanizeServiceCopy(svc.summary)}
                  </p>
                  <div className="pt-3 border-t border-[#E2DDD3] flex items-start gap-2.5 text-xs text-[#5C5855]">
                    <FileCheck2 className="h-4 w-4 text-[#6B1D2A] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#141414]">Keluaran:</strong>{' '}
                      {humanizeServiceCopy(svc.deliverables)}
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#D8D2C8] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="type-tech-label">Estimasi Mulai Dari</p>
                    <p className="font-mono text-base font-semibold text-[#141414] tabular-nums mt-0.5">
                      {formatIdr(svc.basePriceIdr)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#5C5855] tabular-nums">
                      <Clock className="h-3.5 w-3.5" />
                      {svc.estimatedDays} hari
                    </span>
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => navigate(`/layanan/${svc.slug}`)}
                    >
                      Pesan Layanan
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
