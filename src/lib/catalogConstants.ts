export interface CanonicalCategory {
  slug: string;
  name: string;
  description: string;
}

/**
 * Delapan kategori buku resmi platform LIMENA.
 * Tidak mencakup kategori buku anak-anak maupun buku keagamaan.
 */
export const CANONICAL_BOOK_CATEGORIES: readonly CanonicalCategory[] = [
  {
    slug: 'pengembangan-diri',
    name: 'Pengembangan Diri',
    description:
      'Buku refleksi, kebiasaan produktif, komunikasi, dan pertumbuhan pribadi berbasis riset.',
  },
  {
    slug: 'bisnis-dan-ekonomi',
    name: 'Bisnis dan Ekonomi',
    description:
      'Strategi organisasi, kepemimpinan, kewirausahaan, dan analisis ekonomi kontemporer.',
  },
  {
    slug: 'psikologi-dan-kehidupan',
    name: 'Psikologi dan Kehidupan',
    description:
      'Pemahaman perilaku manusia, ketahanan emosional, relasi, dan keseharian modern.',
  },
  {
    slug: 'pendidikan-dan-akademik',
    name: 'Pendidikan dan Akademik',
    description:
      'Pedagogi, literasi ilmiah, metodologi penelitian, dan buku ajar perguruan tinggi.',
  },
  {
    slug: 'teknologi-dan-keterampilan',
    name: 'Teknologi dan Keterampilan',
    description:
      'Rekayasa digital, literasi data, kecerdasan buatan terapan, dan kecakapan teknis.',
  },
  {
    slug: 'novel-dan-fiksi',
    name: 'Novel dan Fiksi',
    description:
      'Prosa sastra Indonesia, novel kontemporer, serta antologi cerita pendek pilihan.',
  },
  {
    slug: 'sosial-budaya-dan-humaniora',
    name: 'Sosial Budaya dan Humaniora',
    description:
      'Sejarah Nusantara, arsitektur kota, filsafat, sosiologi, dan esai kebudayaan.',
  },
  {
    slug: 'gaya-hidup-dan-keterampilan-praktis',
    name: 'Gaya Hidup dan Keterampilan Praktis',
    description:
      'Kriya, desain hidup berkelanjutan, penulisan kreatif, dan kecakapan sehari-hari.',
  },
] as const;

export const CANONICAL_CATEGORY_NAMES: readonly string[] =
  CANONICAL_BOOK_CATEGORIES.map((c) => c.name);

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}
