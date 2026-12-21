import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, FileCheck2 } from 'lucide-react';
import { Button } from '../components/ui/button';
import { ErrorState, LoadingState } from '../components/StateViews';
import { LimenaLogo } from '../components/LimenaLogo';
import { formatIdr } from '../lib/domain';
import { formatKaryaCategoryLabel } from '../lib/karyaScheme';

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
  '01. Request',
  '02. Review',
  '03. Quotation',
  '04. Approval',
  '05. Contract',
  '06. Invoice',
  '07. Payment',
  '08. Production',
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
      {/* Karya Hero — 60% Paper Ivory / 30% Obsidian / 10% Maroon */}
      <section className="border border-[#141414] bg-[#F7F5F0] grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-center space-y-6">
          <div className="flex flex-wrap items-center gap-4 pb-4 border-b border-[#D8D2C8]">
            <LimenaLogo variant="karya-horizontal" width={144} />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5855]">
              IMPRINT 02 · LAYANAN PROFESIONAL
            </span>
          </div>
          <h1 className="font-editorial text-4xl sm:text-5xl font-normal text-[#141414] leading-tight">
            Pendampingan editorial dan produksi buku terstandar industri.
          </h1>
          <p className="font-editorial text-lg text-[#5C5855] leading-relaxed">
            Limena Karya melayani penulis perorangan, peneliti, akademisi,
            serta institusi melalui Paket Penerbitan terstandar (Narasi, Aksara,
            Terbit, Maestro), layanan penulisan Narakarya, dan paket Kombinasi
            berikut kalkulator estimasi yang transparan.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              variant="default"
              size="lg"
              onClick={() => navigate('/pelanggan')}
            >
              Ajukan Permintaan Layanan
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link to="/layanan">Detail Lengkap Layanan</Link>
            </Button>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[280px] border-t lg:border-t-0 lg:border-l border-[#141414] bg-[#E8E3DA]">
          <img
            src="/src/assets/images/karya_craft_studio_1797762634061.jpg"
            alt="Studio produksi Limena Karya dengan sampel penjilidan buku"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>
      </section>

      {/* 8-Step Transparent Workflow */}
      <section className="space-y-6">
        <div className="space-y-2 max-w-2xl">
          <p className="type-eyebrow">Alur Layanan Resmi</p>
          <h2 className="type-section-heading">
            Prosedur Transparan dari Request hingga Production
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-px bg-[#D8D2C8] border border-[#D8D2C8]">
          {WORKFLOW_STEPS.map((step) => (
            <div
              key={step}
              className="bg-[#FFFFFF] p-4 font-mono text-[11px] font-medium text-[#141414] leading-snug"
            >
              {step}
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
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em]">
                    <span className="text-[#6B1D2A]">
                      {formatKaryaCategoryLabel(svc.category)}
                    </span>
                    <span className="text-[#5C5855]">{svc.code}</span>
                  </div>
                  <h3 className="font-editorial text-2xl font-normal text-[#141414]">
                    {svc.name}
                  </h3>
                  <p className="font-editorial text-sm text-[#5C5855] leading-relaxed">
                    {svc.summary}
                  </p>
                  <div className="pt-3 border-t border-[#D8D2C8] flex items-start gap-2.5 text-xs text-[#5C5855]">
                    <FileCheck2 className="h-4 w-4 text-[#6B1D2A] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#141414]">Keluaran:</strong>{' '}
                      {svc.deliverables}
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
