import { eq, inArray, notInArray } from 'drizzle-orm';
import { db } from './index.ts';
import { serviceAddons, servicePackages, servicesCatalog } from './schema.ts';

let ensuredPromise: Promise<void> | null = null;

export async function ensureLimenaKaryaCatalogSeeded(): Promise<void> {
  if (!ensuredPromise) {
    ensuredPromise = runSeed().catch((err) => {
      ensuredPromise = null;
      throw err;
    });
  }
  return ensuredPromise;
}

const V5_SERVICE_DEFS = [
  {
    slug: 'paket-penerbitan',
    code: 'LK-PKG',
    name: 'Paket Penerbitan',
    category: 'Paket Penerbitan',
    summary:
      'Paket penerbitan buku terstandar (Narasi, Aksara, Terbit, hingga Maestro) mencakup layout standar 100 halaman, desain sampul, e-book & PDF, pengurusan e-ISBN/ISBN, fasilitasi HKI, serta eksemplar cetak.',
    deliverables:
      'File e-book & PDF final siap distribusi, e-ISBN / ISBN cetak sesuai paket, fasilitasi HKI, Sertifikat Penerbitan Limena digital, serta 0–3 eksemplar cetak.',
    scopeItems: [
      'Layout standar maksimal 100 halaman & pemeriksaan akhir hasil layout',
      'Desain sampul standar dan 2 kali revisi minor',
      'Pembuatan file e-book & file PDF final siap distribusi',
      'Pendampingan dokumen & pengurusan e-ISBN hingga terbit (plus ISBN cetak untuk Aksara/Terbit/Maestro)',
      'Fasilitasi pengajuan HKI tanpa biaya jasa Limena & Sertifikat Penerbitan Limena digital',
      'Halaman katalog penerbit, persiapan kanal penjualan, materi promosi & mockup (paket Terbit/Maestro)',
    ],
    processSteps: [
      {
        step: '01. Pengajuan & Pilihan Paket',
        detail: 'Pilih paket Narasi, Aksara, Terbit, atau Maestro beserta estimasi halaman dan add-on sertifikat fisik.',
      },
      {
        step: '02. Review & Quotation Resmi',
        detail: 'Tim Limena Karya meninjau naskah dan menghitung add-on blok 100 halaman serta tambahan eksemplar.',
      },
      {
        step: '03. Layout, Sampul & Soft-Proof',
        detail: 'Penataan halaman standar 100 hal, desain sampul, 2 kali revisi minor, dan verifikasi PDF soft-proof.',
      },
      {
        step: '04. ISBN, HKI & Cetak',
        detail: 'Pengurusan e-ISBN/ISBN cetak, fasilitasi HKI, sertifikat digital/fisik, dan pengiriman eksemplar.',
      },
    ],
    requirementsList: [
      'Naskah lengkap dalam format Microsoft Word (.docx) atau dokumen siap tata letak',
      'Identitas penulis dan surat pernyataan keaslian karya untuk pengurusan e-ISBN / ISBN',
      'Informasi jumlah halaman final dan kebutuhan tambahan eksemplar cetak (jika ada)',
    ],
    faqs: [
      {
        question: 'Bagaimana perhitungan halaman jika naskah melebihi 100 halaman?',
        answer:
          'Batas standar seluruh paket adalah 100 halaman. Kelebihan halaman dihitung per blok 100 halaman (pembulatan ke atas / ceil): Narasi +Rp5.000/blok, Aksara +Rp14.000/blok, Terbit +Rp23.000/blok, dan Maestro +Rp32.000/blok.',
      },
      {
        question: 'Apakah saya dapat menambah eksemplar cetak di luar bawaan paket?',
        answer:
          'Ya. Penambahan eksemplar buku cetak dikenakan tarif dasar Rp49.000/eksemplar (hingga 100 halaman), ditambah Rp10.000/eksemplar untuk setiap blok 100 halaman berikutnya.',
      },
      {
        question: 'Apakah Sertifikat Penerbitan sudah termasuk?',
        answer:
          'Sertifikat Penerbitan Limena dalam format digital sudah termasuk pada seluruh paket. Versi cetak fisik tersedia sebagai add-on opsional (Rp15.000 untuk Sertifikat Penerbitan, Rp10.000 untuk Sertifikat HKI).',
      },
    ],
    basePriceIdr: 149000,
    estimatedDays: 14,
  },
  {
    slug: 'narakarya',
    code: 'LK-NRK',
    name: 'Narakarya',
    category: 'Layanan Penulisan',
    summary:
      'Layanan ghostwriting dan penulisan buku profesional bersama tim ahli Limena Karya, meliputi pengembangan gagasan, struktur bab, dan penyesuaian gaya bahasa (standar 100 halaman).',
    deliverables:
      'Peta struktur bab, draf naskah standar 100 halaman hasil pengembangan gagasan & wawancara/riset, serta penyesuaian gaya bahasa dengan kontrak hak cipta tertulis.',
    scopeItems: [
      'Pengembangan gagasan utama dan penyusunan struktur bab bersama penulis',
      'Penyesuaian gaya bahasa sesuai profil narasumber dan target pembaca',
      'Penulisan naskah standar hingga 100 halaman',
      'Kelebihan halaman di atas 100 halaman dihitung proporsional Rp1.000/halaman',
      'Perlindungan hak cipta & kerahasiaan melalui kontrak tertulis (bukan paket penerbitan, dapat dikombinasikan)',
    ],
    processSteps: [
      {
        step: '01. Pemetaan Gagasan',
        detail: 'Diskusi premis buku, target pembaca, tujuan penulisan, dan penyusunan outline bab.',
      },
      {
        step: '02. Wawancara & Riset',
        detail: 'Penggalian materi dari narasumber serta dokumen referensi pendukung.',
      },
      {
        step: '03. Penulisan Naskah',
        detail: 'Penyusunan naskah standar 100 halaman secara bertahap dengan penyelarasan gaya bahasa.',
      },
      {
        step: '04. Finalisasi & Hak Cipta',
        detail: 'Revisi minor naskah dan serah terima berkas sesuai klausul hak cipta tertulis.',
      },
    ],
    requirementsList: [
      'Ringkasan ide buku utama, target pembaca, dan tujuan penulisan buku',
      'Materi referensi, catatan awal, atau jadwal ketersediaan narasumber',
      'Estimasi target jumlah halaman (standar 100 halaman; kelebihan Rp1.000/halaman)',
    ],
    faqs: [
      {
        question: 'Apakah Narakarya sudah termasuk pengurusan ISBN, layout, dan cetak?',
        answer:
          'Narakarya merupakan layanan penulisan naskah (bukan paket penerbitan). Jika membutuhkan layout, ISBN, dan cetak sekaligus, pilih layanan Kombinasi / Bundel (Narakarya + Narasi/Aksara/Terbit/Maestro).',
      },
      {
        question: 'Bagaimana biaya jika naskah Narakarya lebih dari 100 halaman?',
        answer:
          'Tarif kelebihan halaman Narakarya di atas 100 halaman ditetapkan sebesar Rp1.000 per halaman.',
      },
    ],
    basePriceIdr: 529000,
    estimatedDays: 30,
  },
  {
    slug: 'kombinasi-narakarya-paket',
    code: 'LK-CMB',
    name: 'Kombinasi / Bundel',
    category: 'Kombinasi / Bundel',
    summary:
      'Paket terpadu penulisan naskah Narakarya (100 halaman) yang dikombinasikan langsung dengan paket penerbitan Narasi, Aksara, Terbit, atau Maestro dari hulu hingga siap terbit.',
    deliverables:
      'Naskah lengkap hasil penulisan Narakarya ditambah seluruh fasilitas paket penerbitan pilihan (layout, sampul, e-book, PDF, e-ISBN/ISBN cetak, HKI, dan 0–3 eks cetak).',
    scopeItems: [
      'Pengembangan gagasan, struktur bab, penyesuaian gaya bahasa, dan penulisan 100 halaman (Narakarya)',
      'Layout standar 100 halaman, desain sampul standar, dan 2 kali revisi minor',
      'Pembuatan file e-book & PDF final, pengurusan e-ISBN/ISBN cetak, dan fasilitasi HKI',
      'Sertifikat Penerbitan Limena digital (opsi cetak fisik Sertifikat Penerbitan & HKI tersedia)',
      'Fasilitas cetak 0–3 eksemplar serta katalog/promosi sesuai paket penerbitan pilihan',
    ],
    processSteps: [
      {
        step: '01. Konsolidasi Brief & Paket',
        detail: 'Memilih bundel Narakarya + Narasi, Aksara, Terbit, atau Maestro beserta target halaman.',
      },
      {
        step: '02. Kontrak Tertulis & Penulisan',
        detail: 'Penandatanganan klausul hak cipta tertulis dilanjutkan wawancara dan penulisan naskah Narakarya.',
      },
      {
        step: '03. Editorial, Layout & Sampul',
        detail: 'Setelah naskah selesai, tim langsung memproses tata letak, sampul, dan PDF soft-proof.',
      },
      {
        step: '04. ISBN, HKI & Pengiriman',
        detail: 'Pengurusan e-ISBN/ISBN, fasilitasi HKI, distribusi file digital, dan cetak eksemplar paket.',
      },
    ],
    requirementsList: [
      'Brief ide buku utama, target pembaca, dan tujuan penulisan untuk tahap Narakarya',
      'Pilihan bundel penerbitan (Narasi, Aksara, Terbit, atau Maestro) dan estimasi halaman final',
      'Identitas penulis untuk pengurusan e-ISBN / ISBN cetak',
    ],
    faqs: [
      {
        question: 'Apa keuntungan memilih Kombinasi / Bundel dibanding memesan terpisah?',
        answer:
          'Alur penulisan hingga penerbitan ditangani dalam satu proyek terpadu, termasuk harga bundel khusus mulai Rp678.000 (Narakarya + Narasi) hingga Rp1.278.000 (Narakarya + Maestro).',
      },
      {
        question: 'Bagaimana perhitungan halaman >100 pada paket Kombinasi?',
        answer:
          'Kelebihan halaman di atas 100 halaman menghitung tarif penulisan Narakarya (Rp1.000/halaman berlebih) ditambah add-on blok 100 halaman sesuai paket penerbitan pendampingnya.',
      },
    ],
    basePriceIdr: 678000,
    estimatedDays: 35,
  },
];

async function runSeed(): Promise<void> {
  // Deactivate all legacy services
  const legacyServiceCodes = ['LK-ED', 'LK-DS', 'LK-LY', 'LK-PR', 'LK-IS', 'LK-KN', 'LK-GW', 'LK-PK', 'LK-BK'];
  await db
    .update(servicesCatalog)
    .set({ isActive: false, updatedAt: new Date() })
    .where(inArray(servicesCatalog.code, legacyServiceCodes));

  const existingServices = await db.select().from(servicesCatalog);
  const byCode = new Map(existingServices.map((s) => [s.code, s]));

  const idByCode = new Map<string, number>();

  for (const def of V5_SERVICE_DEFS) {
    const existing = byCode.get(def.code);
    if (!existing) {
      const [created] = await db
        .insert(servicesCatalog)
        .values({
          slug: def.slug,
          code: def.code,
          name: def.name,
          category: def.category,
          summary: def.summary,
          deliverables: def.deliverables,
          scopeItems: def.scopeItems,
          processSteps: def.processSteps,
          requirementsList: def.requirementsList,
          faqs: def.faqs,
          basePriceIdr: def.basePriceIdr,
          estimatedDays: def.estimatedDays,
          isActive: true,
        })
        .returning();
      idByCode.set(def.code, created.id);
    } else {
      await db
        .update(servicesCatalog)
        .set({
          slug: def.slug,
          name: def.name,
          category: def.category,
          summary: def.summary,
          deliverables: def.deliverables,
          scopeItems: def.scopeItems,
          processSteps: def.processSteps,
          requirementsList: def.requirementsList,
          faqs: def.faqs,
          basePriceIdr: def.basePriceIdr,
          estimatedDays: def.estimatedDays,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(servicesCatalog.id, existing.id));
      idByCode.set(def.code, existing.id);
    }
  }

  const pkgId = idByCode.get('LK-PKG')!;
  const nrkId = idByCode.get('LK-NRK')!;
  const cmbId = idByCode.get('LK-CMB')!;

  // Deactivate all old packages first
  await db
    .update(servicePackages)
    .set({ isActive: false, updatedAt: new Date() });

  // Upsert the exact 9 products from v5 catalog
  const officialProducts = [
    {
      code: 'NAR',
      serviceId: pkgId,
      name: 'Narasi',
      tier: 'Digital Starter',
      priceIdr: 149000,
      turnaroundDays: 14,
      features: [
        '0 eksemplar cetak (digital only)',
        'Layout standar maks. 100 hal & desain sampul standar',
        'File e-book & PDF final siap distribusi',
        'e-ISBN, fasilitasi HKI & 2x revisi minor',
        'Sertifikat Penerbitan Limena digital',
      ],
    },
    {
      code: 'AKS',
      serviceId: pkgId,
      name: 'Aksara',
      tier: 'Print Starter',
      priceIdr: 269000,
      turnaroundDays: 18,
      features: [
        '1 eksemplar buku cetak',
        'Seluruh fasilitas Narasi + PDF soft-proof',
        'Pengurusan ISBN cetak sesuai skema berlaku',
        'Add-on >100 hal: Rp14.000 / blok 100 hal',
      ],
    },
    {
      code: 'TER',
      serviceId: pkgId,
      name: 'Terbit',
      tier: 'Terbit & Distribusi',
      priceIdr: 449000,
      turnaroundDays: 21,
      features: [
        '2 eksemplar buku cetak',
        'Seluruh fasilitas Aksara',
        'Halaman tampilan buku di katalog penerbit',
        'Persiapan pencantuman pada kanal penjualan',
      ],
    },
    {
      code: 'MAE',
      serviceId: pkgId,
      name: 'Maestro',
      tier: 'Premium Complete',
      priceIdr: 749000,
      turnaroundDays: 21,
      features: [
        '3 eksemplar buku cetak',
        'Seluruh fasilitas Terbit + materi promosi & mockup buku',
        'Deskripsi pemasaran buku',
        'Prioritas antrean pengerjaan layout',
      ],
    },
    {
      code: 'NRK',
      serviceId: nrkId,
      name: 'Narakarya',
      tier: 'Ghostwriting & Penulisan',
      priceIdr: 529000,
      turnaroundDays: 30,
      features: [
        'Pengembangan gagasan & struktur bab',
        'Penyesuaian gaya bahasa',
        'Naskah standar 100 halaman',
        'Kelebihan halaman: Rp1.000/halaman',
      ],
    },
    {
      code: 'CMB-NAR',
      serviceId: cmbId,
      name: 'Narakarya + Narasi',
      tier: 'Kombinasi Digital',
      priceIdr: 678000,
      turnaroundDays: 35,
      features: [
        'Penulisan naskah Narakarya (maks. 100 hal)',
        'Seluruh fasilitas paket Narasi (e-book, PDF, e-ISBN, HKI)',
        '0 eksemplar cetak',
      ],
    },
    {
      code: 'CMB-AKS',
      serviceId: cmbId,
      name: 'Narakarya + Aksara',
      tier: 'Kombinasi Print 1 Eks',
      priceIdr: 798000,
      turnaroundDays: 35,
      features: [
        'Penulisan naskah Narakarya (maks. 100 hal)',
        'Seluruh fasilitas paket Aksara (soft-proof, ISBN cetak)',
        '1 eksemplar buku cetak',
      ],
    },
    {
      code: 'CMB-TER',
      serviceId: cmbId,
      name: 'Narakarya + Terbit',
      tier: 'Kombinasi Distribusi',
      priceIdr: 978000,
      turnaroundDays: 40,
      features: [
        'Penulisan naskah Narakarya (maks. 100 hal)',
        'Seluruh fasilitas paket Terbit (katalog & kanal penjualan)',
        '2 eksemplar buku cetak',
      ],
    },
    {
      code: 'CMB-MAE',
      serviceId: cmbId,
      name: 'Narakarya + Maestro',
      tier: 'Kombinasi Premium',
      priceIdr: 1278000,
      turnaroundDays: 40,
      features: [
        'Penulisan naskah Narakarya (maks. 100 hal)',
        'Seluruh fasilitas paket Maestro (promosi, mockup, prioritas)',
        '3 eksemplar buku cetak',
      ],
    },
  ];

  for (const prod of officialProducts) {
    const [existing] = await db
      .select()
      .from(servicePackages)
      .where(eq(servicePackages.code, prod.code))
      .limit(1);
    const featuresSummary = prod.features.join(' • ');
    if (!existing) {
      await db.insert(servicePackages).values({
        serviceId: prod.serviceId,
        code: prod.code,
        name: prod.name,
        tier: prod.tier,
        priceIdr: prod.priceIdr,
        turnaroundDays: prod.turnaroundDays,
        featuresSummary,
        isActive: true,
      });
    } else {
      await db
        .update(servicePackages)
        .set({
          serviceId: prod.serviceId,
          priceIdr: prod.priceIdr,
          name: prod.name,
          tier: prod.tier,
          turnaroundDays: prod.turnaroundDays,
          featuresSummary,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(servicePackages.code, prod.code));
    }
  }

  // Deactivate any non-v5 add-ons and upsert the 2 official v5 physical certificate add-ons
  const v5AddonCodes = ['ADD-CERT-PUB', 'ADD-CERT-HKI'];
  await db
    .update(serviceAddons)
    .set({ isActive: false })
    .where(notInArray(serviceAddons.code, v5AddonCodes));

  const officialAddons = [
    {
      code: 'ADD-CERT-PUB',
      name: 'Cetak fisik Sertifikat Penerbitan Limena',
      description: 'Versi cetak fisik resmi (format digital sudah termasuk dalam paket)',
      priceIdr: 15000,
      estimatedDays: 3,
    },
    {
      code: 'ADD-CERT-HKI',
      name: 'Cetak fisik Sertifikat HKI',
      description: 'Pencetakan fisik sertifikat HKI (fasilitasi pengajuan tanpa biaya jasa Limena)',
      priceIdr: 10000,
      estimatedDays: 3,
    },
  ];

  for (const addon of officialAddons) {
    const [existing] = await db
      .select()
      .from(serviceAddons)
      .where(eq(serviceAddons.code, addon.code))
      .limit(1);
    if (!existing) {
      await db.insert(serviceAddons).values({
        serviceId: null,
        code: addon.code,
        name: addon.name,
        description: addon.description,
        priceIdr: addon.priceIdr,
        estimatedDays: addon.estimatedDays,
        isActive: true,
      });
    } else {
      await db
        .update(serviceAddons)
        .set({
          serviceId: null,
          name: addon.name,
          description: addon.description,
          priceIdr: addon.priceIdr,
          estimatedDays: addon.estimatedDays,
          isActive: true,
        })
        .where(eq(serviceAddons.code, addon.code));
    }
  }
}
