import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileCheck2,
  Layers,
  ListChecks,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input, Label, SelectInput } from '../components/ui/primitives';
import { ErrorState, LoadingState } from '../components/StateViews';
import { LimenaLogo } from '../components/LimenaLogo';
import { formatIdr } from '../lib/domain';
import {
  calculateOrderTotal,
  formatKaryaCategoryLabel,
  LIMENA_V5_PRODUCTS,
} from '../lib/karyaScheme';
import { SeoHead } from '../components/SeoHead';
import { buildServiceJsonLd } from '../lib/seo';
import {
  ServiceRequestForm,
  type ServiceRequestPrefill,
} from '../components/karya/ServiceRequestForm';

interface ServicePackage {
  id: string;
  code: string;
  name: string;
  tier: string;
  priceIdr: number;
  turnaroundDays: number;
  featuresSummary: string;
}

interface ServiceAddon {
  id: string;
  code?: string;
  name: string;
  description: string;
  priceIdr: number;
  estimatedDays: number;
}

interface ServiceDetail {
  id: number;
  slug: string;
  code: string;
  name: string;
  category: string;
  summary: string;
  deliverables: string;
  scopeItems?: string[] | null;
  processSteps?: Array<{ step: string; detail: string }> | null;
  requirementsList?: string[] | null;
  faqs?: Array<{ question: string; answer: string }> | null;
  basePriceIdr: number;
  estimatedDays: number;
  isGhostwriting?: boolean;
  packages?: ServicePackage[];
  addons?: ServiceAddon[];
}

export function ServicesPage() {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Interactive v5 Order Calculator State
  const [calcProductId, setCalcProductId] = useState<string>('LK-PKG-TER');
  const [calcPages, setCalcPages] = useState<string>('100');
  const [calcExtraCopies, setCalcExtraCopies] = useState<string>('0');
  const [calcCertPub, setCalcCertPub] = useState<boolean>(false);
  const [calcCertHki, setCalcCertHki] = useState<boolean>(false);
  const [formPrefill, setFormPrefill] = useState<ServiceRequestPrefill | null>(null);

  const calcResult = calculateOrderTotal({
    productId: calcProductId,
    pages: Math.max(1, Number(calcPages) || 100),
    extraCopies: Math.max(0, Number(calcExtraCopies) || 0),
    certPubPhysical: calcCertPub,
    certHkiPhysical: calcCertHki,
  });

  const { data, isLoading, isError, error, refetch } = useQuery<{
    services: ServiceDetail[];
  }>({
    queryKey: ['services-catalog-full'],
    queryFn: async () => {
      const res = await fetch('/api/services');
      if (!res.ok) throw new Error('Gagal memuat katalog layanan.');
      return res.json();
    },
  });

  const services = data?.services ?? [];
  const activeService =
    services.find((s) => s.slug === slug) ?? services[0] ?? null;

  const applyCalculatorToForm = () => {
    const pkgCodeMap: Record<string, { svcCode: string; pkgCode: string }> = {
      'LK-PKG-NAR': { svcCode: 'LK-PKG', pkgCode: 'NAR' },
      'LK-PKG-AKS': { svcCode: 'LK-PKG', pkgCode: 'AKS' },
      'LK-PKG-TER': { svcCode: 'LK-PKG', pkgCode: 'TER' },
      'LK-PKG-MAE': { svcCode: 'LK-PKG', pkgCode: 'MAE' },
      'LK-SRV-NRK': { svcCode: 'LK-NRK', pkgCode: 'NRK' },
      'LK-CMB-NRK-NAR': { svcCode: 'LK-CMB', pkgCode: 'CMB-NAR' },
      'LK-CMB-NRK-AKS': { svcCode: 'LK-CMB', pkgCode: 'CMB-AKS' },
      'LK-CMB-NRK-TER': { svcCode: 'LK-CMB', pkgCode: 'CMB-TER' },
      'LK-CMB-NRK-MAE': { svcCode: 'LK-CMB', pkgCode: 'CMB-MAE' },
    };
    const match = pkgCodeMap[calcProductId];
    const targetSvc = services.find((s) => s.code === match?.svcCode) ?? activeService;
    const targetPkg = targetSvc?.packages?.find((p) => p.code === match?.pkgCode);
    const addonIds: string[] = [];
    for (const addon of targetSvc?.addons ?? []) {
      if (calcCertPub && (addon.code === 'ADD-CERT-PUB' || addon.name.toLowerCase().includes('penerbitan'))) {
        addonIds.push(addon.id);
      }
      if (calcCertHki && (addon.code === 'ADD-CERT-HKI' || addon.name.toLowerCase().includes('hki'))) {
        addonIds.push(addon.id);
      }
    }
    setFormPrefill({
      serviceId: targetSvc?.id,
      packageId: targetPkg?.id ?? '',
      pageCountEstimate: calcPages,
      extraCopies: Math.max(0, Number(calcExtraCopies) || 0),
      selectedAddonIds: addonIds,
    });
    if (targetSvc && targetSvc.slug !== activeService?.slug) {
      navigate(`/layanan/${targetSvc.slug}`);
    }
    setTimeout(() => {
      document.getElementById('form-pengajuan-layanan')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <SeoHead
        title={
          activeService && slug
            ? `${activeService.name} — Layanan Limena Karya`
            : 'Layanan Penerbitan & Pengembangan Naskah — Limena Karya'
        }
        description={
          activeService?.summary ||
          'Layanan profesional Limena Karya meliputi ghostwriting, editing & proofreading, desain sampul, layout buku, paket penerbitan, percetakan, ISBN, dan konsultasi.'
        }
        canonicalPath={slug ? `/layanan/${slug}` : '/layanan'}
        jsonLd={
          activeService
            ? buildServiceJsonLd(window.location.origin, activeService)
            : undefined
        }
      />

      {/* Header — Limena Karya Editorial */}
      <section className="border border-[#141414] bg-[#FFFFFF] p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center gap-4 pb-3 border-b border-[#D8D2C8]">
            <LimenaLogo variant="karya-horizontal" width={132} />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5855]">
              PT LINTAS MENARA NALAR
            </span>
          </div>
          <h1 className="type-page-title leading-tight">
            Layanan Penerbitan Profesional &amp; Pengembangan Naskah
          </h1>
          <p className="font-editorial text-base sm:text-lg text-[#5C5855] leading-relaxed">
            Layanan terstruktur untuk penulis perorangan, akademisi, dan
            institusi mengikuti alur Request → Review → Quotation → Approval →
            Contract → Invoice → Payment → Production.
          </p>
        </div>
        <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3 lg:items-stretch lg:justify-self-end lg:w-64">
          <Button
            variant="default"
            size="lg"
            onClick={() => {
              const el = document.getElementById('form-pengajuan-layanan');
              if (el) {
                el.scrollIntoView({ behavior: 'smooth' });
              } else {
                navigate(
                  activeService
                    ? `/pelanggan?serviceId=${activeService.id}`
                    : '/pelanggan',
                );
              }
            }}
          >
            Ajukan Layanan Sekarang
            <ArrowRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="lg" asChild>
            <Link to="/pelanggan">Buka Portal Pelanggan</Link>
          </Button>
        </div>
      </section>

      {isLoading && <LoadingState label="Memuat layanan Limena Karya..." rows={5} />}
      {isError && (
        <ErrorState
          message={
            error instanceof Error ? error.message : 'Gagal memuat layanan.'
          }
          onRetry={() => refetch()}
        />
      )}

      {!isLoading && services.length > 0 && activeService && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Navigator */}
          <aside className="lg:col-span-4 space-y-3">
            <p className="type-tech-label px-1">
              Daftar Layanan ({String(services.length).padStart(2, '0')})
            </p>
            <nav
              aria-label="Daftar layanan Limena Karya"
              className="border border-[#D8D2C8] divide-y divide-[#D8D2C8] bg-[#FFFFFF]"
            >
              {services.map((svc, idx) => {
                const isSelected = svc.id === activeService.id;
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => {
                      setOpenFaqIdx(0);
                      navigate(`/layanan/${svc.slug}`);
                    }}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#141414] text-[#F7F5F0]'
                        : 'bg-[#FFFFFF] text-[#141414] hover:bg-[#F7F5F0]'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between font-mono text-[10px] tracking-[0.1em] ${
                        isSelected ? 'text-[#F7F5F0]/70' : 'text-[#5C5855]'
                      }`}
                    >
                      <span>
                        {String(idx + 1).padStart(2, '0')} · {svc.code}
                      </span>
                      <span className="tabular-nums font-semibold">
                        {formatIdr(svc.basePriceIdr)}
                      </span>
                    </div>
                    <p className="font-editorial text-lg font-normal mt-1">
                      {svc.name}
                    </p>
                    <p
                      className={`text-xs mt-0.5 ${
                        isSelected ? 'text-[#F7F5F0]/75' : 'text-[#5C5855]'
                      }`}
                    >
                      {formatKaryaCategoryLabel(svc.category)}
                    </p>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Panel: Complete 7-Part Breakdown */}
          <article className="lg:col-span-8 border border-[#D8D2C8] bg-[#FFFFFF] p-7 sm:p-10 space-y-10">
            {/* 1. Deskripsi & Pricing Overview */}
            <header className="space-y-4 pb-8 border-b border-[#141414]">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
                <span className="text-[#6B1D2A]">
                  {formatKaryaCategoryLabel(activeService.category)} · {activeService.code}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#5C5855] tabular-nums">
                  <Clock className="h-3.5 w-3.5" />
                  Estimasi ±{activeService.estimatedDays} hari kerja
                </span>
              </div>
              <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#141414]">
                {activeService.name}
              </h2>
              <p className="font-editorial text-base text-[#5C5855] leading-relaxed max-w-prose">
                {activeService.summary}
              </p>

              <div className="pt-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="type-tech-label">Investasi Mulai Dari</p>
                  <p className="font-mono text-2xl font-semibold text-[#141414] tabular-nums mt-1">
                    {formatIdr(activeService.basePriceIdr)}
                  </p>
                </div>
                <Button
                  variant="default"
                  size="lg"
                  onClick={() => {
                    const el = document.getElementById('form-pengajuan-layanan');
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth' });
                    } else {
                      navigate(`/pelanggan?serviceId=${activeService.id}`);
                    }
                  }}
                >
                  Ajukan Layanan {activeService.name}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </header>

            {/* 2. Cakupan Pekerjaan */}
            {(activeService.scopeItems?.length ?? 0) > 0 && (
              <section className="space-y-4">
                <div className="flex items-center gap-2 type-tech-label text-[#141414]">
                  <Layers className="h-4 w-4 text-[#6B1D2A]" />
                  <h3>Cakupan Pekerjaan</h3>
                </div>
                <ul className="space-y-2.5">
                  {activeService.scopeItems!.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm text-[#141414]/85 leading-relaxed"
                    >
                      <CheckCircle2 className="h-4 w-4 text-[#6B1D2A] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* 3. Hasil yang Diterima Pelanggan */}
            <section className="border border-[#D8D2C8] bg-[#F7F5F0] p-6 space-y-2.5">
              <div className="flex items-center gap-2 type-tech-label text-[#141414]">
                <FileCheck2 className="h-4 w-4 text-[#6B1D2A]" />
                <h3>Hasil yang Diterima Pelanggan (Deliverables)</h3>
              </div>
              <p className="font-editorial text-sm sm:text-base text-[#141414]/85 leading-relaxed">
                {activeService.deliverables}
              </p>
            </section>

            {/* 4. Proses Pengerjaan */}
            {(activeService.processSteps?.length ?? 0) > 0 && (
              <section className="space-y-4">
                <h3 className="type-tech-label text-[#141414]">
                  Proses Pengerjaan
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#D8D2C8] border border-[#D8D2C8]">
                  {activeService.processSteps!.map((p, idx) => (
                    <div key={idx} className="bg-[#FFFFFF] p-5 space-y-1.5">
                      <p className="font-editorial text-base font-normal text-[#141414]">
                        {p.step}
                      </p>
                      <p className="text-xs text-[#5C5855] leading-relaxed">
                        {p.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 5. Persyaratan */}
            {(activeService.requirementsList?.length ?? 0) > 0 && (
              <section className="space-y-3 pt-6 border-t border-[#D8D2C8]">
                <div className="flex items-center gap-2 type-tech-label text-[#141414]">
                  <ListChecks className="h-4 w-4 text-[#6B1D2A]" />
                  <h3>Persyaratan Dokumen &amp; Materi</h3>
                </div>
                <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#5C5855]">
                  {activeService.requirementsList!.map((req, idx) => (
                    <li key={idx}>{req}</li>
                  ))}
                </ul>
              </section>
            )}

            {/* Packages */}
            {activeService.packages && activeService.packages.length > 0 && (
              <section className="space-y-3 pt-6 border-t border-[#D8D2C8]">
                <h3 className="type-tech-label text-[#141414]">
                  Pilihan Paket Tersedia
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeService.packages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className="border border-[#D8D2C8] bg-[#F7F5F0] p-5 space-y-2"
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5855]">
                        <span>{pkg.tier}</span>
                        <span className="tabular-nums">
                          {pkg.turnaroundDays} hari
                        </span>
                      </div>
                      <p className="font-editorial text-lg font-normal text-[#141414]">
                        {pkg.name}
                      </p>
                      <p className="text-xs text-[#5C5855] leading-relaxed">
                        {pkg.featuresSummary}
                      </p>
                      <p className="font-mono text-sm font-semibold text-[#6B1D2A] tabular-nums pt-2 border-t border-[#D8D2C8]">
                        {formatIdr(pkg.priceIdr)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Add-ons */}
            {activeService.addons && activeService.addons.length > 0 && (
              <section className="space-y-3 pt-6 border-t border-[#D8D2C8]">
                <h3 className="type-tech-label text-[#141414]">
                  Layanan Tambahan (Add-on)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeService.addons.map((addon) => (
                    <div
                      key={addon.id}
                      className="border border-[#D8D2C8] bg-[#FFFFFF] p-4 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-[#141414]">
                          {addon.name}
                        </p>
                        <span className="font-mono text-xs font-semibold text-[#6B1D2A] whitespace-nowrap tabular-nums">
                          +{formatIdr(addon.priceIdr)}
                        </span>
                      </div>
                      <p className="text-xs text-[#5C5855]">
                        {addon.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 6. FAQ Accordion */}
            {(activeService.faqs?.length ?? 0) > 0 && (
              <section className="space-y-3 pt-6 border-t border-[#D8D2C8]">
                <h3 className="type-tech-label text-[#141414]">
                  Pertanyaan yang Sering Diajukan (FAQ)
                </h3>
                <div className="divide-y divide-[#D8D2C8] border border-[#D8D2C8]">
                  {activeService.faqs!.map((faq, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={idx} className="bg-[#FFFFFF]">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-sm font-medium text-[#141414] hover:bg-[#F7F5F0] cursor-pointer transition-colors"
                        >
                          <span>{faq.question}</span>
                          <ChevronDown
                            className={`h-4 w-4 text-[#5C5855] shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-5 pb-4 text-sm text-[#5C5855] leading-relaxed">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 7. Embedded Service Request Form */}
            <section
              id="form-pengajuan-layanan"
              className="scroll-mt-24 pt-8 border-t border-[#141414] space-y-5"
            >
              <div>
                <p className="type-eyebrow">Form Permintaan Penawaran</p>
                <h3 className="font-editorial text-2xl font-normal text-[#141414] mt-1">
                  Ajukan Proyek {activeService.name}
                </h3>
                <p className="text-xs text-[#5C5855] mt-1">
                  Harga final akan dirinci melalui quotation resmi setelah tim
                  Limena Karya meninjau kebutuhan proyek Anda.
                </p>
              </div>
              <ServiceRequestForm
                services={services}
                selectedServiceId={activeService.id}
                prefill={formPrefill}
                onSuccess={() => navigate('/pelanggan')}
              />
            </section>
          </article>
        </div>
      )}

      {/* Kalkulator Estimasi Pemesanan & Tabel Add-on Halaman v5 */}
      <section id="kalkulator-v5" className="border border-[#141414] bg-[#FFFFFF] p-7 sm:p-10 space-y-8">
        <div className="border-b border-[#D8D2C8] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="type-eyebrow flex items-center gap-2 text-[#6B1D2A]">
              <Calculator className="h-3.5 w-3.5" />
              Kalkulator Pemesanan Resmi
            </p>
            <h2 className="type-section-heading text-[#141414]">
              Simulasi Estimasi Paket, Halaman &amp; Add-on
            </h2>
            <p className="text-sm text-[#5C5855] max-w-2xl">
              Batas standar paket adalah 100 halaman. Kelebihan halaman dihitung per blok 100 halaman (pembulatan ke atas), ditambah tarif Rp1.000/halaman untuk layanan Narakarya.
            </p>
          </div>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#5C5855]">
            9 Produk Resmi · IDR
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div>
              <Label htmlFor="calc-v5-product">Pilih Paket / Layanan / Kombinasi</Label>
              <SelectInput
                id="calc-v5-product"
                value={calcProductId}
                onChange={(e) => setCalcProductId(e.target.value)}
              >
                {LIMENA_V5_PRODUCTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.subtitle}) — {formatIdr(p.price)} · {p.copies} eks
                  </option>
                ))}
              </SelectInput>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="calc-v5-pages">Jumlah Halaman Final Naskah</Label>
                <Input
                  id="calc-v5-pages"
                  type="number"
                  min={1}
                  max={2000}
                  value={calcPages}
                  onChange={(e) => setCalcPages(e.target.value)}
                />
                <p className="text-[11px] text-[#5C5855] mt-1 font-mono">
                  {calcResult.product.pricingModel === 'per_extra_page'
                    ? `Kelebihan: ${calcResult.extraPages} hal × Rp1.000`
                    : `Ditagihkan: ${calcResult.billedPages} hal (${calcResult.blocks} blok tambahan)`}
                </p>
              </div>
              <div>
                <Label htmlFor="calc-v5-copies">Tambah Eksemplar Cetak (Opsional)</Label>
                <Input
                  id="calc-v5-copies"
                  type="number"
                  min={0}
                  max={500}
                  value={calcExtraCopies}
                  onChange={(e) => setCalcExtraCopies(e.target.value)}
                />
                <p className="text-[11px] text-[#5C5855] mt-1 font-mono">
                  Tarif saat ini: {formatIdr(calcResult.extraCopyUnitPrice)}/eks
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <p className="type-tech-label text-[#141414]">Add-on Sertifikat Fisik (Opsional)</p>
              <label
                htmlFor="calc-cert-pub"
                className="flex items-center justify-between gap-3 border border-[#D8D2C8] bg-[#F7F5F0] p-3 text-xs cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    id="calc-cert-pub"
                    type="checkbox"
                    checked={calcCertPub}
                    onChange={(e) => setCalcCertPub(e.target.checked)}
                    className="accent-[#6B1D2A]"
                  />
                  <span>Cetak fisik Sertifikat Penerbitan Limena</span>
                </span>
                <span className="font-mono font-semibold text-[#6B1D2A]">+Rp 15.000</span>
              </label>
              <label
                htmlFor="calc-cert-hki"
                className="flex items-center justify-between gap-3 border border-[#D8D2C8] bg-[#F7F5F0] p-3 text-xs cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <input
                    id="calc-cert-hki"
                    type="checkbox"
                    checked={calcCertHki}
                    onChange={(e) => setCalcCertHki(e.target.checked)}
                    className="accent-[#6B1D2A]"
                  />
                  <span>Cetak fisik Sertifikat HKI</span>
                </span>
                <span className="font-mono font-semibold text-[#6B1D2A]">+Rp 10.000</span>
              </label>
            </div>
          </div>

          <div className="lg:col-span-5 border border-[#141414] bg-[#F7F5F0] p-6 space-y-3 text-sm">
            <div className="flex items-center justify-between pb-3 border-b border-[#141414]">
              <span className="font-editorial text-lg text-[#141414]">Ringkasan Estimasi</span>
              <span className="font-mono text-xs text-[#6B1D2A] font-semibold">{calcResult.product.sku}</span>
            </div>
            <div className="flex justify-between text-xs py-1 border-b border-[#D8D2C8]">
              <span className="text-[#5C5855]">Harga Dasar ({calcResult.product.name})</span>
              <span className="font-mono tabular-nums font-medium">{formatIdr(calcResult.product.price)}</span>
            </div>
            <div className="flex justify-between text-xs py-1 border-b border-[#D8D2C8]">
              <span className="text-[#5C5855]">Eksemplar Cetak</span>
              <span className="font-mono tabular-nums">
                {calcResult.product.copies} bawaan + {calcResult.extraCopies} tambahan ({calcResult.totalCopies} eks)
              </span>
            </div>
            <div className="flex justify-between text-xs py-1 border-b border-[#D8D2C8]">
              <span className="text-[#5C5855]">Biaya Tambahan Eksemplar</span>
              <span className="font-mono tabular-nums">{formatIdr(calcResult.extraCopiesCost)}</span>
            </div>
            <div className="flex justify-between text-xs py-1 border-b border-[#D8D2C8]">
              <span className="text-[#5C5855]">Add-on Halaman ({calcResult.blocks} blok)</span>
              <span className="font-mono tabular-nums">{formatIdr(calcResult.addonPagesCost)}</span>
            </div>
            <div className="flex justify-between text-xs py-1 border-b border-[#D8D2C8]">
              <span className="text-[#5C5855]">Halaman Narakarya (&gt;100 hal)</span>
              <span className="font-mono tabular-nums">{formatIdr(calcResult.narakaryaPagesCost)}</span>
            </div>
            <div className="flex justify-between text-xs py-1 border-b border-[#D8D2C8]">
              <span className="text-[#5C5855]">Add-on Sertifikat Fisik</span>
              <span className="font-mono tabular-nums">{formatIdr(calcResult.certsCost)}</span>
            </div>
            <div className="flex justify-between items-baseline pt-2">
              <span className="font-semibold text-[#141414]">Total Estimasi</span>
              <span className="font-mono text-2xl font-semibold text-[#6B1D2A] tabular-nums">
                {formatIdr(calcResult.total)}
              </span>
            </div>
            <Button
              type="button"
              variant="default"
              className="w-full mt-2"
              onClick={applyCalculatorToForm}
            >
              Terapkan ke Form Pengajuan
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Add-on Table */}
        <div className="pt-4 border-t border-[#D8D2C8] space-y-3">
          <p className="type-tech-label text-[#141414]">
            Tabel Tarif Add-on Halaman (Per Blok 100 Halaman · Sudah Termasuk Fee Operasional Rp5.000/Order)
          </p>
          <div className="overflow-x-auto border border-[#D8D2C8]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#141414] text-[#F7F5F0] font-mono text-[10px] uppercase tracking-[0.08em]">
                  <th className="py-2.5 px-3">Halaman Final</th>
                  <th className="py-2.5 px-3 text-right">Blok Tambahan</th>
                  <th className="py-2.5 px-3 text-right">Narasi (0 eks)</th>
                  <th className="py-2.5 px-3 text-right">Aksara (1 eks)</th>
                  <th className="py-2.5 px-3 text-right">Terbit (2 eks)</th>
                  <th className="py-2.5 px-3 text-right">Maestro (3 eks)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8D2C8]">
                {[
                  ['1–100', 0],
                  ['101–200', 1],
                  ['201–300', 2],
                  ['301–400', 3],
                  ['401–500', 4],
                ].map(([range, blk]) => {
                  const b = Number(blk);
                  return (
                    <tr key={String(range)} className="hover:bg-[#F7F5F0]">
                      <td className="py-2 px-3 font-mono font-medium">{range} hal</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{b} blok</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{formatIdr(b * 5000)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{formatIdr(b * 14000)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{formatIdr(b * 23000)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{formatIdr(b * 32000)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
