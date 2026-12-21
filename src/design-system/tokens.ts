/**
 * Design Tokens Resmi LIMENA — Edisi 01 · 2026
 * Arah Visual: Swiss-Editorial Monograf
 * Acuan: Pedoman Identitas Merek Limena — PT Lintas Menara Nalar
 */

export const LIMENA_BRAND = {
  name: 'LIMENA',
  legalEntity: 'PT Lintas Menara Nalar',
  tagline: 'Setiap gagasan punya ruang untuk tumbuh.',
  edition: 'Edisi 01 · 2026',
  styleDirection: 'Swiss-Editorial Monograf',
  city: 'Surabaya, Jawa Timur, Indonesia',
  imprints: ['Limena Pustaka', 'Limena Karya'] as const,
} as const;

export const LIMENA_HEX = {
  obsidian: '#141414',
  maroon: '#6B1D2A',
  burgundy: '#4A121C',
  ivory: '#F7F5F0',
  stone: '#E8E3DA',
  slate: '#5C5855',
  plate: '#FFFFFF',
  rule: '#D8D2C8',
  ok: '#1E4D3B',
} as const;

export const LIMENA_COLORS = [
  {
    token: '--obsidian',
    name: 'Limena Obsidian',
    hex: '#141414',
    rgb: '20, 20, 20',
    cmyk: '0, 0, 0, 92',
    role: 'Tinta utama, wordmark, sampul gelap Limena Pustaka (60% Pustaka / 30% Karya)',
  },
  {
    token: '--maroon',
    name: 'Limena Maroon',
    hex: '#6B1D2A',
    rgb: '107, 29, 42',
    cmyk: '0, 73, 61, 58',
    role: 'Aksen identitas utama, titik nalar, nomor bab & garis aksen (10%)',
  },
  {
    token: '--burgundy',
    name: 'Deep Burgundy',
    hex: '#4A121C',
    rgb: '74, 18, 28',
    cmyk: '0, 76, 62, 71',
    role: 'Aksen sekunder kedalaman & state hover/active Maroon',
  },
  {
    token: '--ivory',
    name: 'Paper Ivory',
    hex: '#F7F5F0',
    rgb: '247, 245, 240',
    cmyk: '0, 1, 3, 3',
    role: 'Latar baca utama & sampul dasar Limena Karya (60% Karya / 30% Pustaka)',
  },
  {
    token: '--stone',
    name: 'Warm Stone',
    hex: '#E8E3DA',
    rgb: '232, 227, 218',
    cmyk: '0, 2, 6, 9',
    role: 'Permukaan sekunder, blok sorotan halus & header tabel',
  },
  {
    token: '--slate',
    name: 'Warm Slate',
    hex: '#5C5855',
    rgb: '92, 88, 85',
    cmyk: '0, 4, 8, 64',
    role: 'Teks sekunder, caption, label & metadata cetak',
  },
  {
    token: '--plate',
    name: 'Plate White',
    hex: '#FFFFFF',
    rgb: '255, 255, 255',
    cmyk: '0, 0, 0, 0',
    role: 'Permukaan kartu, pelat diagram, form & panel bersih',
  },
  {
    token: '--rule',
    name: 'Rule',
    hex: '#D8D2C8',
    rgb: '216, 210, 200',
    cmyk: '0, 3, 7, 15',
    role: 'Garis batas tipis 1px, pemisah tabel & bingkai kartu',
  },
] as const;

export const LIMENA_IMPRINT_RATIOS = {
  pustaka: {
    label: 'Limena Pustaka (Internal · Kurasi Ketat)',
    dominant: { hex: '#141414', label: 'Obsidian', pct: 60 },
    secondary: { hex: '#F7F5F0', label: 'Paper Ivory', pct: 30 },
    accent: { hex: '#6B1D2A', label: 'Maroon', pct: 10 },
    markMode: 'solid' as const,
  },
  karya: {
    label: 'Limena Karya (Eksternal · Layanan Penulis)',
    dominant: { hex: '#F7F5F0', label: 'Paper Ivory', pct: 60 },
    secondary: { hex: '#141414', label: 'Obsidian', pct: 30 },
    accent: { hex: '#6B1D2A', label: 'Maroon', pct: 10 },
    markMode: 'outline' as const,
  },
} as const;

export const LIMENA_FONT_STACKS = {
  serif: 'Georgia, "Palatino Linotype", "Book Antiqua", Palatino, serif',
  sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
  mono: 'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace',
} as const;

export const LIMENA_SURFACES = {
  canvas: { bg: '#F7F5F0', text: '#141414', border: '#D8D2C8', label: 'Paper Ivory (Latar Utama)' },
  plate: { bg: '#FFFFFF', text: '#141414', border: '#D8D2C8', label: 'Plate White (Kartu & Form)' },
  stone: { bg: '#E8E3DA', text: '#141414', border: '#D8D2C8', label: 'Warm Stone (Sorotan Sekunder)' },
  dark: { bg: '#141414', text: '#F7F5F0', border: 'rgba(247,245,240,0.16)', label: 'Obsidian (Footer, Hero Editorial, Identitas)' },
  maroon: { bg: '#6B1D2A', text: '#F7F5F0', border: '#4A121C', label: 'Maroon (Aksen Primer & Aksi Tegas)' },
} as const;

export const LIMENA_TYPOGRAPHY = [
  {
    name: 'Display Heading',
    family: 'Georgia (Serif)',
    className: 'type-display text-[#141414]',
    spec: 'Serif · clamp(40px, 5vw, 64px) · Line-height 1.08 · Tracking -0.02em',
    sample: 'Monograf Pengetahuan Nusantara',
  },
  {
    name: 'Page Title',
    family: 'Georgia (Serif)',
    className: 'type-page-title text-[#141414]',
    spec: 'Serif · clamp(32px, 3.5vw, 48px) · Line-height 1.12 · Tracking -0.015em',
    sample: 'Ruang Ambang Kesadaran',
  },
  {
    name: 'Section Heading',
    family: 'Georgia (Serif)',
    className: 'type-section-heading text-[#141414]',
    spec: 'Serif · clamp(24px, 2.5vw, 34px) · Line-height 1.2 · Tracking -0.01em',
    sample: 'Katalog Pilihan Redaksi',
  },
  {
    name: 'Subheading',
    family: 'System Sans',
    className: 'type-subheading text-[#141414]',
    spec: 'Sans · 15px · Semi-bold · Kapital · Tracking +0.06em',
    sample: 'Bagian Pertama · Metodologi Editorial',
  },
  {
    name: 'Body Text',
    family: 'System Sans',
    className: 'type-body text-[#141414]',
    spec: 'Sans · 15px · Line-height 1.65 · Measure 68ch',
    sample:
      'Kejernihan bahasa membantu pembaca memahami gagasan inti dengan tenang, terstruktur, dan tanpa ornamen berlebihan.',
  },
  {
    name: 'Caption',
    family: 'System Sans',
    className: 'type-caption',
    spec: 'Sans · 13px · Line-height 1.5 · Warm Slate #5C5855',
    sample: 'Catatan ilustrasi: Pelat tipografi cetak ukuran 140 × 210 mm pada kertas Book Paper 72 gsm.',
  },
  {
    name: 'Metadata',
    family: 'ui-monospace',
    className: 'type-metadata',
    spec: 'Mono · 11px · Tabular numerals · Tracking +0.08em · Warm Slate #5C5855',
    sample: 'Surabaya · 2026 · 140 × 210 mm · Rp 148.000',
  },
  {
    name: 'Eyebrow',
    family: 'ui-monospace',
    className: 'type-eyebrow text-[#6B1D2A]',
    spec: 'Mono · 11px · Semi-bold · Kapital · Tracking +0.16em',
    sample: 'EDISI 01 · LIMENA PUSTAKA',
  },
  {
    name: 'Label Teknis',
    family: 'ui-monospace',
    className: 'type-tech-label text-[#141414]',
    spec: 'Mono · 11px · Semi-bold · Tabular numerals · Tracking +0.12em',
    sample: 'ISBN 978-623-0000-01-4 · MS-2026-014',
  },
] as const;

export const LIMENA_ADDRESS_TIERS = {
  tier1: {
    label: 'Tingkat 1 · Ringkas (Sampul & Punggung)',
    value: 'Surabaya',
  },
  tier2: {
    label: 'Tingkat 2 · Nasional (Kolofon & Footer Ringkas)',
    value: 'Surabaya, Jawa Timur, Indonesia',
  },
  tier3: {
    label: 'Tingkat 3 · Administratif (Domisili Publik & Email)',
    value: 'Kedurus, Kec. Karangpilang, Surabaya 60223',
  },
  tier4: {
    label: 'Tingkat 4 · Lengkap (Kontrak, Legal, NPWP, ISBN & Pengiriman)',
    value:
      'Perumahan Gunung Sari Indah Blok. J No.9, Kedurus, Kec. Karangpilang, Surabaya, Jawa Timur 60223, Indonesia',
  },
} as const;

export const LIMENA_SPACING = [
  { token: 'space-2', px: '8px', rem: '0.5rem', usage: 'Jarak ikon & label kontrol' },
  { token: 'space-4', px: '16px', rem: '1rem', usage: 'Padding minimum container mobile' },
  { token: 'space-6', px: '24px', rem: '1.5rem', usage: 'Padding internal kartu & gap grid' },
  { token: 'space-8', px: '32px', rem: '2rem', usage: 'Jarak antar blok konten' },
  { token: 'space-12', px: '48px', rem: '3rem', usage: 'Jarak antar sub-seksi halaman' },
  { token: 'space-20', px: '80px', rem: '5rem', usage: 'Ritme lapang antar bab editorial' },
] as const;

export const LIMENA_RADII = [
  { token: 'radius-sm', value: '0px', usage: 'Badge, label & kontrol segmen (sudut tegas Swiss)' },
  { token: 'radius-md', value: '0px', usage: 'Button, input form & item dropdown' },
  { token: 'radius-lg', value: '0px', usage: 'Card, DataTable & dialog monograf datar' },
  { token: 'radius-xl', value: '0px', usage: 'Pelat hero & panel sorotan editorial' },
] as const;

export const LIMENA_BREAKPOINTS = [
  { name: 'Mobile', key: 'base / sm', range: '< 768px (390px baseline)', layout: '1 kolom, navigasi laci mobile, tabel menjadi kartu tumpuk' },
  { name: 'Tablet', key: 'md', range: '768px – 1023px', layout: 'Grid 2 kolom proporsional, filter bar fleksibel' },
  { name: 'Desktop', key: 'lg / xl', range: '>= 1024px (1440px baseline)', layout: 'Grid 3–4 kolom, container max-w-7xl, sidebar 264px' },
] as const;
