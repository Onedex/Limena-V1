/**
 * Model Kalkulasi v5 — Limena Karya Katalog & Kalkulator Pemesanan
 * Sumber Acuan: limena_karya_katalog-v5_c54c1ce8.html
 */

export interface KaryaV5Product {
  id: string;
  sku: string;
  type: 'publishing_package' | 'writing_service' | 'bundle';
  name: string;
  subtitle: string;
  price: number;
  copies: number;
  addonRatePerBlock: number | null;
  addonEligible: boolean;
  pricingModel?: 'standard' | 'per_extra_page';
  features: string[];
}

export const LIMENA_V5_PRODUCTS: KaryaV5Product[] = [
  {
    id: 'LK-PKG-NAR',
    sku: 'LIM-NAR-100',
    type: 'publishing_package',
    name: 'Narasi',
    subtitle: 'Digital Starter',
    price: 149000,
    copies: 0,
    addonRatePerBlock: 5000,
    addonEligible: true,
    features: [
      'Layout standar maksimal 100 halaman',
      'Desain sampul standar',
      'Pembuatan file e-book siap distribusi',
      'File PDF final siap distribusi',
      'Pengurusan e-ISBN hingga terbit',
      'Pendampingan dan persiapan dokumen e-ISBN',
      'Fasilitasi pengajuan HKI tanpa biaya jasa Limena',
      'Dua kali revisi minor',
      'Pemeriksaan akhir hasil layout',
      'Sertifikat Penerbitan Limena dalam format digital',
    ],
  },
  {
    id: 'LK-PKG-AKS',
    sku: 'LIM-AKS-100',
    type: 'publishing_package',
    name: 'Aksara',
    subtitle: 'Print Starter',
    price: 269000,
    copies: 1,
    addonRatePerBlock: 14000,
    addonEligible: true,
    features: [
      'Layout standar maksimal 100 halaman',
      'Desain sampul standar',
      'Pembuatan file e-book siap distribusi',
      'File PDF final siap distribusi',
      'Pengurusan e-ISBN hingga terbit',
      'Pendampingan dan persiapan dokumen e-ISBN',
      'Fasilitasi pengajuan HKI tanpa biaya jasa Limena',
      'Dua kali revisi minor',
      'Pemeriksaan akhir hasil layout',
      'PDF soft-proof sebelum proses cetak',
      'Pengurusan ISBN cetak sesuai skema yang berlaku',
      'Sertifikat Penerbitan Limena dalam format digital',
      '1 eksemplar buku cetak',
    ],
  },
  {
    id: 'LK-PKG-TER',
    sku: 'LIM-TER-100',
    type: 'publishing_package',
    name: 'Terbit',
    subtitle: 'Terbit & Distribusi',
    price: 449000,
    copies: 2,
    addonRatePerBlock: 23000,
    addonEligible: true,
    features: [
      'Layout standar maksimal 100 halaman',
      'Desain sampul standar',
      'Pembuatan file e-book siap distribusi',
      'File PDF final siap distribusi',
      'Pengurusan e-ISBN hingga terbit',
      'Pendampingan dan persiapan dokumen e-ISBN',
      'Fasilitasi pengajuan HKI tanpa biaya jasa Limena',
      'Dua kali revisi minor',
      'Pemeriksaan akhir hasil layout',
      'PDF soft-proof sebelum proses cetak',
      'Pengurusan ISBN cetak sesuai skema yang berlaku',
      'Sertifikat Penerbitan Limena dalam format digital',
      'Halaman tampilan buku di katalog penerbit',
      'Persiapan pencantuman buku pada kanal penjualan',
      '2 eksemplar buku cetak',
    ],
  },
  {
    id: 'LK-PKG-MAE',
    sku: 'LIM-MAE-100',
    type: 'publishing_package',
    name: 'Maestro',
    subtitle: 'Premium Complete',
    price: 749000,
    copies: 3,
    addonRatePerBlock: 32000,
    addonEligible: true,
    features: [
      'Layout standar maksimal 100 halaman',
      'Desain sampul standar',
      'Pembuatan file e-book siap distribusi',
      'File PDF final siap distribusi',
      'Pengurusan e-ISBN hingga terbit',
      'Pendampingan dan persiapan dokumen e-ISBN',
      'Fasilitasi pengajuan HKI tanpa biaya jasa Limena',
      'Dua kali revisi minor',
      'Pemeriksaan akhir hasil layout',
      'PDF soft-proof sebelum proses cetak',
      'Pengurusan ISBN cetak sesuai skema yang berlaku',
      'Sertifikat Penerbitan Limena dalam format digital',
      'Halaman tampilan buku di katalog penerbit',
      'Persiapan pencantuman buku pada kanal penjualan',
      'Materi promosi singkat',
      'Mockup buku',
      'Deskripsi pemasaran buku',
      'Prioritas antrean pengerjaan layout',
      '3 eksemplar buku cetak',
    ],
  },
  {
    id: 'LK-SRV-NRK',
    sku: 'LIM-NRK-100',
    type: 'writing_service',
    name: 'Ghostwriting',
    subtitle: 'Jasa penulisan naskah & buku',
    price: 529000,
    copies: 0,
    addonRatePerBlock: null,
    addonEligible: true,
    pricingModel: 'per_extra_page',
    features: [
      'Pengembangan gagasan & struktur bab',
      'Penyesuaian gaya bahasa',
      'Naskah standar 100 halaman',
      'Kelebihan halaman: Rp1.000/halaman',
      'Bukan paket penerbitan (dapat dikombinasikan)',
    ],
  },
  {
    id: 'LK-CMB-NRK-NAR',
    sku: 'LIM-CMB-NRK-NAR',
    type: 'bundle',
    name: 'Ghostwriting + Narasi',
    subtitle: 'Kombinasi Penulisan & Digital',
    price: 678000,
    copies: 0,
    addonRatePerBlock: 5000,
    addonEligible: true,
    features: [
      'Penulisan naskah Ghostwriting (maks. 100 hal)',
      'Layout standar maksimal 100 halaman',
      'Desain sampul standar',
      'Pembuatan file e-book & PDF siap distribusi',
      'Pengurusan e-ISBN hingga terbit',
      'Fasilitasi pendaftaran HKI',
      'Dua kali revisi minor & pemeriksaan akhir layout',
      'Sertifikat Penerbitan Limena digital',
    ],
  },
  {
    id: 'LK-CMB-NRK-AKS',
    sku: 'LIM-CMB-NRK-AKS',
    type: 'bundle',
    name: 'Ghostwriting + Aksara',
    subtitle: 'Kombinasi Penulisan & Print 1 Eks',
    price: 798000,
    copies: 1,
    addonRatePerBlock: 14000,
    addonEligible: true,
    features: [
      'Penulisan naskah Ghostwriting (maks. 100 hal)',
      'Layout standar maksimal 100 halaman',
      'Desain sampul standar',
      'PDF soft-proof sebelum proses cetak',
      'Pengurusan e-ISBN & ISBN cetak sesuai ketentuan',
      '1 eksemplar buku cetak',
    ],
  },
  {
    id: 'LK-CMB-NRK-TER',
    sku: 'LIM-CMB-NRK-TER',
    type: 'bundle',
    name: 'Ghostwriting + Terbit',
    subtitle: 'Kombinasi Penulisan & Distribusi',
    price: 978000,
    copies: 2,
    addonRatePerBlock: 23000,
    addonEligible: true,
    features: [
      'Penulisan naskah Ghostwriting (maks. 100 hal)',
      'Layout standar maksimal 100 halaman & desain sampul',
      'Halaman tampilan buku di katalog penerbit',
      'Persiapan pencantuman buku pada kanal penjualan',
      '2 eksemplar buku cetak',
    ],
  },
  {
    id: 'LK-CMB-NRK-MAE',
    sku: 'LIM-CMB-NRK-MAE',
    type: 'bundle',
    name: 'Ghostwriting + Maestro',
    subtitle: 'Kombinasi Penulisan & Premium',
    price: 1278000,
    copies: 3,
    addonRatePerBlock: 32000,
    addonEligible: true,
    features: [
      'Penulisan naskah Ghostwriting (maks. 100 hal)',
      'Layout standar maksimal 100 halaman & desain sampul',
      'Materi promosi singkat & mockup buku',
      'Deskripsi pemasaran buku',
      'Prioritas antrean pengerjaan layout',
      '3 eksemplar buku cetak',
    ],
  },
];

export function humanizeServiceCopy(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .replace(/Kombinasi\s*\/\s*Bundel/gi, 'Penerbitan + Ghostwriting')
    .replace(/layanan\s+penulisan\s+Narakarya/gi, 'jasa Ghostwriting')
    .replace(/Narakarya/g, 'Ghostwriting')
    .replace(/narakarya/g, 'Ghostwriting')
    .replace(/LK-NRK/gi, '')
    .trim();
}

export function formatKaryaCategoryLabel(category: string | null | undefined): string {
  switch (category) {
    case 'publishing_package':
      return 'Paket Penerbitan';
    case 'writing_service':
      return 'Jasa Penulisan';
    case 'bundle':
      return 'Penerbitan + Ghostwriting';
    default:
      return humanizeServiceCopy(category) || 'Layanan Karya';
  }
}

export function mapDbPackageCodeToV5Id(code: string | null | undefined): string | null {
  switch (code) {
    case 'NAR':
      return 'LK-PKG-NAR';
    case 'AKS':
      return 'LK-PKG-AKS';
    case 'TER':
      return 'LK-PKG-TER';
    case 'MAE':
      return 'LK-PKG-MAE';
    case 'NRK':
      return 'LK-SRV-NRK';
    case 'CMB-NAR':
      return 'LK-CMB-NRK-NAR';
    case 'CMB-AKS':
      return 'LK-CMB-NRK-AKS';
    case 'CMB-TER':
      return 'LK-CMB-NRK-TER';
    case 'CMB-MAE':
      return 'LK-CMB-NRK-MAE';
    default:
      return null;
  }
}

export interface OrderCalculationInput {
  productId: string;
  pages: number;
  extraCopies?: number;
  certPubPhysical?: boolean;
  certHkiPhysical?: boolean;
}

export function calculateOrderTotal(input: OrderCalculationInput) {
  const product = LIMENA_V5_PRODUCTS.find((p) => p.id === input.productId) ?? LIMENA_V5_PRODUCTS[0];
  const pages = Math.max(1, Number(input.pages) || 100);
  const extraPages = Math.max(0, pages - 100);
  const blocks = Math.ceil(extraPages / 100);
  const billedPages = 100 + blocks * 100;

  let addonPagesCost = 0;
  let narakaryaPagesCost = 0;

  if (product.pricingModel === 'per_extra_page') {
    narakaryaPagesCost = extraPages * 1000;
  } else {
    if (product.type === 'bundle' && extraPages > 0) {
      narakaryaPagesCost = extraPages * 1000;
    }
    if (blocks > 0 && product.addonEligible) {
      addonPagesCost = blocks * (product.addonRatePerBlock || 0);
    }
  }

  const extraCopies = Math.max(0, Number(input.extraCopies) || 0);
  const extraCopyUnitPrice = 49000 + blocks * 10000;
  const extraCopiesCost = extraCopies * extraCopyUnitPrice;
  const totalCopies = product.copies + extraCopies;

  const certPub = input.certPubPhysical ? 15000 : 0;
  const certHki = input.certHkiPhysical ? 10000 : 0;
  const certsCost = certPub + certHki;

  const total = product.price + addonPagesCost + narakaryaPagesCost + extraCopiesCost + certsCost;

  return {
    product,
    pages,
    extraPages,
    billedPages,
    blocks,
    addonPagesCost,
    narakaryaPagesCost,
    extraCopies,
    totalCopies,
    extraCopyUnitPrice,
    extraCopiesCost,
    certPub,
    certHki,
    certsCost,
    total,
  };
}

// ---------------------------------------------------------
// Compatibility exports for Admin Scheme & Simulator API
// ---------------------------------------------------------
export interface KaryaSchemeParams {
  operationalFee: number;
  royaltyCatalogPct: number;
  dividendHimaPct: number;
  dividendYudhaPct: number;
}

export const DEFAULT_KARYA_PARAMS: KaryaSchemeParams = {
  operationalFee: 5000,
  royaltyCatalogPct: 10,
  dividendHimaPct: 50,
  dividendYudhaPct: 50,
};

export interface BaseProductScheme {
  code: string;
  name: string;
  category: string;
  price: number;
  copies: number;
  hppUnit: number;
  feePenulis: number;
}

export function getBaseKaryaProducts(params: KaryaSchemeParams): BaseProductScheme[] {
  const royaltyRate = Math.max(0, Number(params.royaltyCatalogPct) || 0) / 100;
  return LIMENA_V5_PRODUCTS.map((p) => {
    let category = 'Paket Penerbitan';
    if (p.type === 'writing_service') category = 'Layanan Penulisan';
    if (p.type === 'bundle') category = 'Paket Bundel';
    return {
      code: p.id,
      name: p.name,
      category,
      price: p.price,
      copies: p.copies,
      hppUnit: p.copies > 0 ? 35000 : 0,
      feePenulis: Math.round(p.price * royaltyRate),
    };
  });
}

export function calculateProductEconomics(product: BaseProductScheme, params: KaryaSchemeParams) {
  const hppTotal = product.hppUnit * product.copies;
  const operationalFee = Math.max(0, Number(params.operationalFee) || 0);
  const poolPt = Math.max(0, product.price - hppTotal - product.feePenulis - operationalFee);
  const marginPct = product.price > 0 ? (poolPt / product.price) * 100 : 0;
  const bepUnits = poolPt > 0 && hppTotal > 0 ? Math.ceil(hppTotal / poolPt) : 1;
  return {
    ...product,
    hppTotal,
    poolPt,
    marginPct,
    bepUnits,
    operationalFee,
  };
}

export interface SimulationInput {
  volumes: Record<string, number>;
  params: KaryaSchemeParams;
}

export function runMonthlySimulation(input: SimulationInput) {
  const baseProducts = getBaseKaryaProducts(input.params);
  const results = baseProducts.map((p) => {
    const monthlyQty = input.volumes[p.code] ?? input.volumes[p.name] ?? 1;
    const economics = calculateProductEconomics(p, input.params);
    const grossRevenue = p.price * monthlyQty;
    const totalPoolPt = economics.poolPt * monthlyQty;
    return {
      ...economics,
      monthlyQty,
      grossRevenue,
      totalPoolPt,
    };
  });

  const totalGrossRevenue = results.reduce((sum, r) => sum + r.grossRevenue, 0);
  const totalPoolPt = results.reduce((sum, r) => sum + r.totalPoolPt, 0);
  const dividendHima = (totalPoolPt * input.params.dividendHimaPct) / 100;
  const dividendYudha = (totalPoolPt * input.params.dividendYudhaPct) / 100;

  return {
    params: input.params,
    results,
    summary: {
      totalGrossRevenue,
      totalPoolPt,
      dividendHima,
      dividendYudha,
    },
  };
}
