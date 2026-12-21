import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  Clock,
  FileText,
  Sparkles,
  X,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input, Label } from '../components/ui/primitives';
import { formatIdr } from '../lib/domain';
import { calculateOrderTotal, SERVICE_PACKAGE_CHECKLISTS } from '../lib/karyaScheme';
import { SeoHead } from '../components/SeoHead';
import {
  ServiceRequestForm,
  type KaryaServiceOption,
  type ServiceRequestPrefill,
} from '../components/karya/ServiceRequestForm';

type ServiceTab = 'penerbitan' | 'ghostwriting' | 'bundel';

interface DisplayPackage {
  id: string;
  svcCode: string;
  pkgCode: string;
  tab: ServiceTab;
  name: string;
  subtitle: string;
  priceIdr: number;
  estimatedDays: string;
  featured?: boolean;
  badge?: string;
  features: string[];
}

const NARASI_FEATURES = SERVICE_PACKAGE_CHECKLISTS.narasi;
const AKSARA_FEATURES = SERVICE_PACKAGE_CHECKLISTS.aksara;
const TERBIT_FEATURES = SERVICE_PACKAGE_CHECKLISTS.terbit;
const MAESTRO_FEATURES = SERVICE_PACKAGE_CHECKLISTS.maestro;

const DISPLAY_PACKAGES: DisplayPackage[] = [
  // Penerbitan (4 packages)
  {
    id: 'LK-PKG-NAR',
    svcCode: 'LK-PKG',
    pkgCode: 'NAR',
    tab: 'penerbitan',
    name: 'Narasi',
    subtitle: 'Rilis digital praktis',
    priceIdr: 149000,
    estimatedDays: '±10 hari kerja',
    features: NARASI_FEATURES,
  },
  {
    id: 'LK-PKG-AKS',
    svcCode: 'LK-PKG',
    pkgCode: 'AKS',
    tab: 'penerbitan',
    name: 'Aksara',
    subtitle: 'Mulai cetak buku pertama',
    priceIdr: 199000,
    estimatedDays: '±14 hari kerja',
    features: AKSARA_FEATURES,
  },
  {
    id: 'LK-PKG-TER',
    svcCode: 'LK-PKG',
    pkgCode: 'TER',
    tab: 'penerbitan',
    name: 'Terbit',
    subtitle: 'Terbit & distribusi lengkap',
    priceIdr: 449000,
    estimatedDays: '±14 hari kerja',
    featured: true,
    badge: 'Paling diminati',
    features: TERBIT_FEATURES,
  },
  {
    id: 'LK-PKG-MAE',
    svcCode: 'LK-PKG',
    pkgCode: 'MAE',
    tab: 'penerbitan',
    name: 'Maestro',
    subtitle: 'Layanan menyeluruh & promosi',
    priceIdr: 749000,
    estimatedDays: '±18 hari kerja',
    features: MAESTRO_FEATURES,
  },
  // Ghostwriting (1 writing service)
  {
    id: 'LK-SRV-NRK',
    svcCode: 'LK-NRK',
    pkgCode: 'NRK',
    tab: 'ghostwriting',
    name: 'Ghostwriting',
    subtitle: 'Jasa penulisan naskah & buku',
    priceIdr: 529000,
    estimatedDays: '±21 hari kerja',
    featured: true,
    badge: 'Jasa penulisan',
    features: SERVICE_PACKAGE_CHECKLISTS.ghostwriting,
  },
  // Bundel (4 full expanded bundles)
  {
    id: 'LK-CMB-NRK-NAR',
    svcCode: 'LK-CMB',
    pkgCode: 'CMB-NAR',
    tab: 'bundel',
    name: 'Ghostwriting + Narasi',
    subtitle: 'Penulisan & rilis digital',
    priceIdr: 678000,
    estimatedDays: '±28 hari kerja',
    features: ['Penulisan naskah Ghostwriting hingga 100 halaman', ...NARASI_FEATURES],
  },
  {
    id: 'LK-CMB-NRK-AKS',
    svcCode: 'LK-CMB',
    pkgCode: 'CMB-AKS',
    tab: 'bundel',
    name: 'Ghostwriting + Aksara',
    subtitle: 'Penulisan & cetak perdana',
    priceIdr: 728000,
    estimatedDays: '±30 hari kerja',
    features: ['Penulisan naskah Ghostwriting hingga 100 halaman', ...AKSARA_FEATURES],
  },
  {
    id: 'LK-CMB-NRK-TER',
    svcCode: 'LK-CMB',
    pkgCode: 'CMB-TER',
    tab: 'bundel',
    name: 'Ghostwriting + Terbit',
    subtitle: 'Penulisan & distribusi lengkap',
    priceIdr: 978000,
    estimatedDays: '±30 hari kerja',
    featured: true,
    badge: 'Paling diminati',
    features: ['Penulisan naskah Ghostwriting hingga 100 halaman', ...TERBIT_FEATURES],
  },
  {
    id: 'LK-CMB-NRK-MAE',
    svcCode: 'LK-CMB',
    pkgCode: 'CMB-MAE',
    tab: 'bundel',
    name: 'Ghostwriting + Maestro',
    subtitle: 'Penulisan & promosi menyeluruh',
    priceIdr: 1278000,
    estimatedDays: '±35 hari kerja',
    features: ['Penulisan naskah Ghostwriting hingga 100 halaman', ...MAESTRO_FEATURES],
  },
];

const SERVICE_TABS: Array<{ id: ServiceTab; label: string }> = [
  { id: 'penerbitan', label: 'Penerbitan' },
  { id: 'ghostwriting', label: 'Ghostwriting' },
  { id: 'bundel', label: 'Bundel' },
];

const PROCESS_TIMELINE = [
  {
    step: '01',
    title: 'Pilih paket & kirim naskah',
    desc: 'Tentukan layanan yang paling sesuai, lalu lengkapi detail singkat kebutuhan buku Anda.',
  },
  {
    step: '02',
    title: 'Peninjauan & penyuntingan',
    desc: 'Tim redaksi meninjau naskah, menyusun tata letak, dan merancang sampul sesuai standar terbit.',
  },
  {
    step: '03',
    title: 'Bukti cetak & legalitas',
    desc: 'Periksa pratinjau akhir sebelum pengurusan ISBN dan proses cetak buku dimulai.',
  },
  {
    step: '04',
    title: 'Terbit & distribusi',
    desc: 'Buku rilis resmi dengan laporan penjualan serta royalti yang transparan.',
  },
];

export function ServicesPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTabParam = searchParams.get('tab');
  const initialTab: ServiceTab =
    initialTabParam === 'ghostwriting' || initialTabParam === 'bundel'
      ? initialTabParam
      : 'penerbitan';

  const [activeTab, setActiveTab] = useState<ServiceTab>(initialTab);
  const [openAccordion, setOpenAccordion] = useState<string | null>(null);
  const [selectedPkg, setSelectedPkg] = useState<DisplayPackage | null>(null);
  const [calcPages, setCalcPages] = useState('100');
  const [calcExtraCopies, setCalcExtraCopies] = useState('0');
  const [calcCertPub, setCalcCertPub] = useState(false);
  const [calcCertHki, setCalcCertHki] = useState(false);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'penerbitan' || tabParam === 'ghostwriting' || tabParam === 'bundel') {
      setActiveTab(tabParam);
    }
    const pkgParam = searchParams.get('paket')?.toUpperCase();
    if (pkgParam) {
      const matched = DISPLAY_PACKAGES.find(
        (p) => p.pkgCode.toUpperCase() === pkgParam || p.id.toUpperCase() === pkgParam,
      );
      if (matched) {
        setActiveTab(matched.tab);
        setSelectedPkg(matched);
        setCalcPages('100');
        setCalcExtraCopies('0');
        setCalcCertPub(false);
        setCalcCertHki(false);
      }
    }
  }, [searchParams]);

  const { data } = useQuery<{
    services: KaryaServiceOption[];
  }>({
    queryKey: ['services-catalog-full'],
    queryFn: async () => {
      const res = await fetch('/api/services');
      if (!res.ok) throw new Error('Gagal memuat katalog layanan.');
      return res.json();
    },
  });

  const services = data?.services ?? [];
  const visiblePackages = useMemo(
    () => DISPLAY_PACKAGES.filter((p) => p.tab === activeTab),
    [activeTab],
  );

  const calcResult = useMemo(
    () =>
      calculateOrderTotal({
        productId: selectedPkg?.id ?? 'LK-PKG-TER',
        pages: Math.max(1, Number(calcPages) || 100),
        extraCopies: Math.max(0, Number(calcExtraCopies) || 0),
        certPubPhysical: calcCertPub,
        certHkiPhysical: calcCertHki,
      }),
    [selectedPkg, calcPages, calcExtraCopies, calcCertPub, calcCertHki],
  );

  const modalPrefill = useMemo<ServiceRequestPrefill | null>(() => {
    if (!selectedPkg) return null;
    const targetSvc =
      services.find((s) => s.code === selectedPkg.svcCode) ?? services[0];
    const targetPkg = targetSvc?.packages?.find(
      (p) => p.code === selectedPkg.pkgCode,
    );
    const addonIds: string[] = [];
    for (const addon of targetSvc?.addons ?? []) {
      const lower = addon.name.toLowerCase();
      if (calcCertPub && (addon.code === 'ADD-CERT-PUB' || lower.includes('penerbitan'))) {
        addonIds.push(addon.id);
      }
      if (calcCertHki && (addon.code === 'ADD-CERT-HKI' || lower.includes('hki'))) {
        addonIds.push(addon.id);
      }
    }
    return {
      serviceId: targetSvc?.id,
      packageId: targetPkg?.id ?? '',
      pageCountEstimate: calcPages,
      extraCopies: Math.max(0, Number(calcExtraCopies) || 0),
      selectedAddonIds: addonIds,
    };
  }, [selectedPkg, services, calcPages, calcExtraCopies, calcCertPub, calcCertHki]);

  const handleOpenPackage = (pkg: DisplayPackage) => {
    setSelectedPkg(pkg);
    setCalcPages('100');
    setCalcExtraCopies('0');
    setCalcCertPub(false);
    setCalcCertHki(false);
  };

  const toggleAccordion = (id: string) => {
    setOpenAccordion((prev) => (prev === id ? null : id));
  };

  return (
    <div className="bg-[#F7F5F0] text-[#141414]">
      <SeoHead
        title="Layanan Penerbitan & Penulisan — LIMENA"
        description="Pilih paket yang sesuai dengan kebutuhan naskah Anda—dari rilis digital hingga cetak lengkap dan layanan penulisan."
        canonicalPath="/layanan"
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 pb-16 sm:pt-12 sm:pb-20 space-y-12 sm:space-y-14">
        {/* 1. Header Intro Ringkas — langsung di atas kanvas #F7F5F0 */}
        <header className="max-w-2xl mx-auto text-center space-y-3">
          <h1 className="font-display text-3xl sm:text-5xl font-medium leading-[1.12] tracking-[-0.02em] text-[#141414]">
            Layanan Penerbitan &amp; Penulisan
          </h1>
          <p className="text-[15px] sm:text-base text-[#5C5855] leading-relaxed">
            Pilih paket yang sesuai dengan kebutuhan naskah Anda—dari rilis
            digital hingga cetak lengkap dan layanan penulisan.
          </p>
          <p className="pt-1 text-xs sm:text-[13px] text-[#5C5855]">
            Sudah memiliki pesanan?{' '}
            <Link
              to="/pelanggan"
              className="font-semibold text-[#6B1D2A] hover:underline underline-offset-4"
            >
              Buka Portal Pelanggan
            </Link>
          </p>
        </header>

        {/* 2. Tab Kategori Layanan — Segmented Control Pill */}
        <section className="space-y-8">
          <div className="flex justify-center">
            <div
              role="tablist"
              aria-label="Kategori layanan penerbitan"
              className="inline-flex items-center gap-1 rounded-full bg-[#ECE8E0] p-1"
            >
              {SERVICE_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-full px-5 sm:px-7 py-2 text-sm font-medium whitespace-nowrap transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-[#141414] text-[#F7F5F0] shadow-sm'
                        : 'text-[#5C5855] hover:text-[#141414]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Kartu Paket Langsung Muncul Tepat di Bawah Tab */}
          <div
            className={
              activeTab === 'ghostwriting'
                ? 'mx-auto max-w-lg'
                : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch'
            }
          >
            {visiblePackages.map((pkg) => {
              const isFeatured = Boolean(pkg.featured);
              const categoryLabel =
                pkg.tab === 'penerbitan'
                  ? 'Paket Penerbitan'
                  : pkg.tab === 'ghostwriting'
                  ? 'Jasa Penulisan'
                  : 'Penerbitan + Ghostwriting';

              return (
                <article
                  key={pkg.id}
                  className={`relative flex flex-col h-full rounded-3xl bg-gradient-to-b from-[#FFFFFF] to-[#FCFAF6] p-7 transition-all duration-300 overflow-hidden ${
                    isFeatured
                      ? 'border-2 border-[#6B1D2A] shadow-[0_16px_48px_rgba(107,29,42,0.14)] hover:shadow-[0_22px_60px_rgba(107,29,42,0.18)]'
                      : 'border border-black/[0.06] shadow-[0_8px_32px_rgba(20,20,20,0.05)] hover:shadow-[0_16px_44px_rgba(20,20,20,0.08)]'
                  }`}
                >
                  {/* Faint delicate line-art watermark in top-right corner */}
                  <div className="absolute top-4 right-4 pointer-events-none text-[#6B1D2A] opacity-[0.05] transform rotate-12 scale-125">
                    <BookOpen className="h-28 w-28" strokeWidth={1} />
                  </div>

                  {/* Top Bar: Category Pill Badge & Optional Badge */}
                  <div className="flex items-center justify-between gap-2 mb-4 relative z-10">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#6B1D2A] px-3.5 py-1 text-xs font-semibold text-[#F7F5F0] shadow-2xs">
                      <Sparkles className="h-3 w-3" />
                      {categoryLabel}
                    </span>
                    {pkg.badge && (
                      <span className="inline-flex items-center rounded-full bg-[#6B1D2A]/10 text-[#6B1D2A] px-3 py-0.5 text-xs font-semibold whitespace-nowrap">
                        {pkg.badge}
                      </span>
                    )}
                  </div>

                  {/* Title & Description */}
                  <div className="space-y-2 pb-4 border-b border-[#EFEAE1] relative z-10">
                    <h2 className="font-display text-2xl sm:text-[1.65rem] font-medium text-[#141414] leading-tight tracking-[-0.01em]">
                      {pkg.name}
                    </h2>
                    <p className="text-sm text-[#5C5855] leading-relaxed">
                      {pkg.subtitle}
                    </p>
                  </div>

                  {/* "Keluaran" Section (Soft warm-tinted nested box #FBF5F0) */}
                  <div className="flex-1 py-5 relative z-10 space-y-3">
                    <div className="rounded-2xl bg-[#FBF5F0] border border-[#EFEAE1] p-4 shadow-2xs space-y-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#6B1D2A] uppercase tracking-wider">
                        <div className="h-7 w-7 rounded-full bg-[#6B1D2A]/10 text-[#6B1D2A] flex items-center justify-center shrink-0">
                          <FileText className="h-3.5 w-3.5" />
                        </div>
                        <span>Keluaran &amp; Fasilitas</span>
                      </div>
                      <ul className="space-y-2.5">
                        {pkg.features.map((feat) => (
                          <li
                            key={feat}
                            className="flex items-start gap-2.5 text-sm text-[#141414]/90 leading-snug"
                          >
                            <Check
                              className="h-4 w-4 text-[#6B1D2A] shrink-0 mt-0.5"
                              strokeWidth={2.5}
                            />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Footer: Price & CTA Button */}
                  <div className="pt-4 border-t border-[#EFEAE1] mt-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10">
                    <div>
                      <span className="text-xs text-[#5C5855] block font-medium">Estimasi Mulai Dari</span>
                      <span className="text-2xl sm:text-[1.75rem] font-bold text-[#141414] tabular-nums tracking-[-0.02em]">
                        {formatIdr(pkg.priceIdr)}
                      </span>
                      <div className="flex items-center gap-1.5 text-xs text-[#5C5855] mt-1">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#6B1D2A]" />
                        <span>Estimasi {pkg.estimatedDays}</span>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="lg"
                      onClick={() => handleOpenPackage(pkg)}
                      className="w-full sm:w-auto rounded-full bg-[#6B1D2A] text-[#F7F5F0] hover:bg-[#521420] font-semibold px-6 py-3 shadow-[0_6px_20px_rgba(107,29,42,0.2)] hover:shadow-[0_10px_24px_rgba(107,29,42,0.3)] hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex items-center justify-center gap-2"
                    >
                      <span>Pesan Layanan</span>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 4. Satu Alur Pengerjaan Ringkas — Vertical Timeline Tanpa Kotak Berlapis */}
        <section className="mx-auto max-w-2xl space-y-6 pt-2">
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#141414] text-center">
            Alur pengerjaan
          </h2>

          <ol className="relative space-y-0">
            {PROCESS_TIMELINE.map((item, idx) => {
              const isLast = idx === PROCESS_TIMELINE.length - 1;
              return (
                <li key={item.step} className="relative flex gap-5 pb-7 last:pb-0">
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className="absolute left-[15px] top-8 bottom-0 w-px bg-[#D8D2C8]"
                    />
                  )}
                  <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F7F5F0] font-display text-base font-medium text-[#6B1D2A] tabular-nums ring-1 ring-[#6B1D2A]/25">
                    {item.step}
                  </span>
                  <div className="space-y-1 pt-0.5">
                    <h3 className="text-[15px] font-semibold text-[#141414]">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#5C5855] leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* 5. Accordion Informasi Tambahan — Tertutup secara Default */}
        <section className="mx-auto max-w-3xl space-y-4">
          <h2 className="font-display text-xl sm:text-2xl font-medium text-[#141414] text-center">
            Informasi tambahan
          </h2>

          <div className="rounded-2xl bg-[#FFFFFF] shadow-[0_4px_24px_rgba(20,20,20,0.05)] divide-y divide-[#EFEAE1] overflow-hidden">
            {/* Accordion 1 */}
            <div>
              <button
                type="button"
                aria-expanded={openAccordion === 'requirements'}
                onClick={() => toggleAccordion('requirements')}
                className="w-full px-5 sm:px-6 py-4 sm:py-5 text-left flex items-center justify-between gap-4 hover:bg-[#F7F5F0]/50 transition-colors cursor-pointer"
              >
                <span className="text-[15px] font-semibold text-[#141414]">
                  Persyaratan Naskah &amp; Dokumen
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-[#5C5855] shrink-0 transition-transform duration-200 ${
                    openAccordion === 'requirements' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openAccordion === 'requirements' && (
                <div className="px-5 sm:px-6 pb-5 text-sm text-[#5C5855] leading-relaxed space-y-2">
                  <ul className="space-y-2 list-disc pl-5">
                    <li>
                      Naskah dalam format dokumen yang dapat disunting (DOCX) atau ringkasan gagasan bagi jasa Ghostwriting.
                    </li>
                    <li>
                      Judul buku, sinopsis singkat, serta profil penulis untuk keperluan katalog dan sampul belakang.
                    </li>
                    <li>
                      Salinan identitas penulis untuk keperluan administrasi pendaftaran ISBN dan HKI.
                    </li>
                    <li>
                      Referensi visual atau catatan khusus terkait konsep sampul jika sudah dimiliki.
                    </li>
                  </ul>
                </div>
              )}
            </div>

            {/* Accordion 2 */}
            <div>
              <button
                type="button"
                aria-expanded={openAccordion === 'addons'}
                onClick={() => toggleAccordion('addons')}
                className="w-full px-5 sm:px-6 py-4 sm:py-5 text-left flex items-center justify-between gap-4 hover:bg-[#F7F5F0]/50 transition-colors cursor-pointer"
              >
                <span className="text-[15px] font-semibold text-[#141414]">
                  Ketentuan Penambahan Halaman &amp; Eksemplar Cetak
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-[#5C5855] shrink-0 transition-transform duration-200 ${
                    openAccordion === 'addons' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openAccordion === 'addons' && (
                <div className="px-5 sm:px-6 pb-5 text-sm text-[#5C5855] leading-relaxed space-y-4">
                  <p>
                    Setiap paket mencakup standar hingga 100 halaman. Apabila naskah melebihi batas tersebut, penyesuaian biaya dihitung per kelipatan 100 halaman berikutnya (khusus Ghostwriting dihitung Rp1.000 per halaman tambahan).
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#E2DDD3] text-xs font-semibold text-[#141414]">
                          <th className="py-2 pr-4">Paket</th>
                          <th className="py-2 text-right">Penyesuaian per 100 halaman</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEAE1] tabular-nums">
                        <tr>
                          <td className="py-2 pr-4">Narasi</td>
                          <td className="py-2 text-right">Rp5.000</td>
                        </tr>
                        <tr>
                          <td className="py-2 pr-4">Aksara</td>
                          <td className="py-2 text-right">Rp14.000</td>
                        </tr>
                        <tr>
                          <td className="py-2 pr-4">Terbit</td>
                          <td className="py-2 text-right">Rp23.000</td>
                        </tr>
                        <tr>
                          <td className="py-2 pr-4">Maestro</td>
                          <td className="py-2 text-right">Rp32.000</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <p className="text-xs text-[#5C5855]">
                    Eksemplar cetak tambahan tersedia mulai Rp49.000 per eksemplar (menyesuaikan ketebalan buku). Sertifikat fisik penerbitan (Rp15.000) dan sertifikat fisik HKI (Rp10.000) juga dapat ditambahkan saat pemesanan.
                  </p>
                </div>
              )}
            </div>

            {/* Accordion 3 */}
            <div>
              <button
                type="button"
                aria-expanded={openAccordion === 'imprint'}
                onClick={() => toggleAccordion('imprint')}
                className="w-full px-5 sm:px-6 py-4 sm:py-5 text-left flex items-center justify-between gap-4 hover:bg-[#F7F5F0]/50 transition-colors cursor-pointer"
              >
                <span className="text-[15px] font-semibold text-[#141414]">
                  Penempatan Imprint (Limena Pustaka &amp; Limena Karya) &amp; Pertanyaan Umum
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-[#5C5855] shrink-0 transition-transform duration-200 ${
                    openAccordion === 'imprint' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openAccordion === 'imprint' && (
                <div className="px-5 sm:px-6 pb-5 text-sm text-[#5C5855] leading-relaxed space-y-4">
                  <div className="space-y-1">
                    <p className="font-semibold text-[#141414]">
                      Bagaimana penempatan antara Limena Pustaka dan Limena Karya ditentukan?
                    </p>
                    <p>
                      Naskah yang masuk dalam layanan penerbitan Limena ditinjau oleh redaksi; karya yang memenuhi standar kurasi unggulan ditempatkan di Limena Pustaka, sedangkan karya lainnya diterbitkan secara profesional di bawah Limena Karya. Penulis dengan karya yang dinilai potensial secara komersial berkesempatan dihubungi tim scouting untuk kerja sama penerbitan lanjutan.
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-[#141414]">
                      Apakah Limena Pustaka membuka jalur pengajuan terpisah?
                    </p>
                    <p>
                      Limena Pustaka adalah lini unggulan untuk karya-karya pilihan redaksi. Limena Pustaka tidak membuka jalur pengajuan terpisah—penempatan di lini ini ditentukan melalui kurasi internal terhadap naskah di ekosistem penerbitan Limena.
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-[#141414]">
                      Apakah buku dapat dipasarkan melalui katalog resmi LIMENA?
                    </p>
                    <p>
                      Ya, mulai dari paket Terbit dan Maestro buku Anda akan ditampilkan di katalog penerbit serta dipersiapkan untuk kanal penjualan resmi dengan laporan transaksi dan royalti yang transparan melalui Portal Mitra.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Modal Pemesanan & Simulasi Ringkas saat klik Pilih Paket */}
      {selectedPkg && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Pesan ${selectedPkg.name}`}
        >
          <button
            type="button"
            aria-label="Tutup form pemesanan"
            onClick={() => setSelectedPkg(null)}
            className="absolute inset-0 bg-[#141414]/50 backdrop-blur-[2px] cursor-pointer"
          />
          <div className="relative z-10 w-full sm:max-w-2xl max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-[#FFFFFF] shadow-[0_24px_60px_rgba(20,20,20,0.28)]">
            <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#EFEAE1] px-5 sm:px-6 py-4">
              <div>
                <h2 className="font-display text-xl font-medium text-[#141414]">
                  {selectedPkg.name}
                </h2>
                <p className="text-xs text-[#5C5855] tabular-nums">
                  Mulai {formatIdr(selectedPkg.priceIdr)} · Estimasi {selectedPkg.estimatedDays}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setSelectedPkg(null)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F7F5F0] text-[#141414] hover:bg-[#ECE8E0] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              {/* Mini Estimator */}
              <div className="rounded-2xl bg-[#F7F5F0] p-4 sm:p-5 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#141414]">
                  <Calculator className="h-4 w-4 text-[#6B1D2A]" />
                  <span>Simulasi estimasi biaya</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="modal-pages" className="text-xs">
                      Jumlah halaman
                    </Label>
                    <Input
                      id="modal-pages"
                      type="number"
                      min={1}
                      max={2000}
                      value={calcPages}
                      onChange={(e) => setCalcPages(e.target.value)}
                      className="rounded-xl bg-[#FFFFFF] mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="modal-copies" className="text-xs">
                      Eksemplar tambahan
                    </Label>
                    <Input
                      id="modal-copies"
                      type="number"
                      min={0}
                      max={500}
                      value={calcExtraCopies}
                      onChange={(e) => setCalcExtraCopies(e.target.value)}
                      className="rounded-xl bg-[#FFFFFF] mt-1"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 text-xs text-[#141414]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={calcCertPub}
                      onChange={(e) => setCalcCertPub(e.target.checked)}
                      className="accent-[#6B1D2A]"
                    />
                    <span>Sertifikat penerbitan fisik (+Rp15.000)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={calcCertHki}
                      onChange={(e) => setCalcCertHki(e.target.checked)}
                      className="accent-[#6B1D2A]"
                    />
                    <span>Sertifikat HKI fisik (+Rp10.000)</span>
                  </label>
                </div>
                <div className="flex items-baseline justify-between pt-3 border-t border-[#E2DDD3]">
                  <span className="text-xs text-[#5C5855]">
                    Total estimasi ({calcResult.totalCopies} eks cetak)
                  </span>
                  <span className="text-xl font-semibold text-[#6B1D2A] tabular-nums">
                    {formatIdr(calcResult.total)}
                  </span>
                </div>
              </div>

              {/* Form Permintaan Layanan */}
              {services.length > 0 ? (
                <ServiceRequestForm
                  services={services}
                  selectedServiceId={modalPrefill?.serviceId}
                  prefill={modalPrefill}
                  compact
                  onSuccess={() => {
                    setSelectedPkg(null);
                    navigate('/pelanggan');
                  }}
                />
              ) : (
                <div className="text-center py-4 space-y-3">
                  <p className="text-sm text-[#5C5855]">
                    Silakan lanjutkan pemesanan melalui Portal Pelanggan.
                  </p>
                  <Button
                    className="rounded-full"
                    onClick={() => navigate('/pelanggan')}
                  >
                    Buka Portal Pelanggan
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
