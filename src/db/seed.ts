import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  articles,
  authorProfiles,
  bookCategories,
  bookFormats,
  books,
  categories,
  clientProjects,
  contracts,
  customers,
  editorialDecisions,
  editorialReviews,
  imprints,
  inventoryMovements,
  invoices,
  manuscripts,
  notifications,
  orders,
  orderItems,
  paymentEvents,
  payments,
  permissions,
  productionJobs,
  productionTasks,
  quotationItems,
  quotations,
  rolePermissions,
  roles,
  royaltyLedger,
  royaltyStatements,
  salesChannels,
  servicePackages,
  serviceRequests,
  servicesCatalog,
  shipments,
  submissions,
  users,
} from './schema.ts';
import { syncPrompt4PublicData } from './seedPublicWebsite.ts';
import { syncPrompt5AdminAndCmsData } from './seedAdminCms.ts';
import { ensureLimenaKaryaCatalogSeeded } from './seedLimenaKarya.ts';
import { ensureAuthFoundationAndMigrate } from './authMigration.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existingServices = await db.select({ value: count() }).from(servicesCatalog);
  if (Number(existingServices[0]?.value ?? 0) === 0) {
    await seedCoreCatalogAndWorkflows();
  }
  await seedFoundationExtensions();
  await ensureAuthFoundationAndMigrate();
  await syncPrompt4PublicData();
  await syncPrompt5AdminAndCmsData();
  await ensureLimenaKaryaCatalogSeeded();
}

async function seedCoreCatalogAndWorkflows(): Promise<void> {
  const insertedServices = await db
    .insert(servicesCatalog)
    .values([
      {
        slug: 'ghostwriting-dasar',
        code: 'LK-GW',
        name: 'Ghostwriting Dasar',
        category: 'Pengembangan Naskah',
        summary:
          'Penulisan naskah dasar sesuai skema Limena Karya dengan pendampingan terstruktur dan standar BPP.',
        deliverables:
          'Outline bab, draf penulisan berbasis wawancara terstruktur, dan penyesuaian naskah.',
        basePriceIdr: 529000,
        estimatedDays: 30,
      },
      {
        slug: 'editing-dan-proofreading',
        code: 'LK-ED',
        name: 'Editing & Proofreading',
        category: 'Editorial',
        summary:
          'Penyuntingan menyeluruh meliputi struktur argumen, keterbacaan gaya bahasa, serta koreksi tata bahasa sesuai EYD V.',
        deliverables:
          'Catatan sunting substantif, naskah teredit lacak-perubahan, dan final proofreading siap tata letak.',
        basePriceIdr: 2200000,
        estimatedDays: 14,
      },
      {
        slug: 'desain-sampul-editorial',
        code: 'LK-DS',
        name: 'Desain Sampul Buku',
        category: 'Desain Visual',
        summary:
          'Perancangan sampul depan, punggung, dan sampul belakang berstandar toko buku dengan tiga eksplorasi konsep awal.',
        deliverables:
          '3 konsep desain awal, 2 kali revisi minor, file siap cetak CMYK + PDF/X, dan aset promosi digital.',
        basePriceIdr: 3200000,
        estimatedDays: 10,
      },
      {
        slug: 'layout-dan-typesetting',
        code: 'LK-LY',
        name: 'Layout & Typesetting',
        category: 'Tata Letak',
        summary:
          'Penataan tipografi halaman isi menggunakan grid editorial klasik, hierarki catatan kaki, dan proporsi margin nyaman baca.',
        deliverables:
          'Master layout Adobe InDesign/PDF siap cetak, penyesuaian hingga 300 halaman, serta versi EPUB reflowable.',
        basePriceIdr: 3800000,
        estimatedDays: 12,
      },
      {
        slug: 'paket-penerbitan-pbb',
        code: 'LK-PK',
        name: 'Paket Penerbitan PBB (P0–P5)',
        category: 'Paket Terpadu',
        summary:
          'Solusi penerbitan fleksibel A5 BPP Softcover dari Paket P0 (tanpa cetak) hingga P5 (20 eksemplar cetak).',
        deliverables:
          'Editing, tata letak, desain sampul, pengurusan ISBN, dan opsi cetak eksemplar sesuai paket (P0, P2, P3, P4, P5).',
        basePriceIdr: 429000,
        estimatedDays: 14,
      },
      {
        slug: 'percetakan-buku-berkualitas',
        code: 'LK-PR',
        name: 'Percetakan & Penjilidan',
        category: 'Produksi Cetak',
        summary:
          'Layanan cetak buku print-on-demand maupun offset skala besar dengan pilihan kertas bookpaper, art paper, dan jilid jahit benang.',
        deliverables:
          'Bukti cetak dummy fisik, kontrol kualitas warna, penjilidan lem panas/hardcover linen, dan pengiriman terkemas.',
        basePriceIdr: 6500000,
        estimatedDays: 14,
      },
      {
        slug: 'administrasi-isbn-legal',
        code: 'LK-IS',
        name: 'Bantuan Administrasi ISBN',
        category: 'Legal & Administrasi',
        summary:
          'Pendampingan lengkap pendaftaran ISBN Perpustakaan Nasional, pembuatan KDT, barcode resmi, dan kewajiban serah simpan.',
        deliverables:
          'Nomor ISBN & KDT resmi, file barcode vektor resolusi tinggi, dan pemenuhan administrasi deposit.',
        basePriceIdr: 1250000,
        estimatedDays: 10,
      },
      {
        slug: 'konsultasi-penerbitan',
        code: 'LK-KN',
        name: 'Konsultasi Penerbitan',
        category: 'Konsultasi',
        summary:
          'Sesi pendampingan strategis bersama editor senior untuk memetakan posisi pasar, struktur naskah, dan rencana distribusi buku.',
        deliverables:
          'Sesi konsultasi 90 menit, laporan evaluasi naskah tertulis, serta peta jalan penerbitan dan estimasi anggaran.',
        basePriceIdr: 950000,
        estimatedDays: 5,
      },
    ])
    .returning();

  const insertedUsers = await db
    .insert(users)
    .values([
      {
        uid: 'seed-author-nadira',
        email: 'nadira.pratama@limena-demo.id',
        name: 'Dr. Nadira Pratama',
        role: 'AUTHOR',
        bio: 'Peneliti sejarah arsitektur Nusantara dan esais kebudayaan.',
      },
      {
        uid: 'seed-author-bagas',
        email: 'bagas.wiratama@limena-demo.id',
        name: 'Bagas Wiratama',
        role: 'AUTHOR',
        bio: 'Arsitek lanskap kota dan pengajar filsafat ruang publik.',
      },
      {
        uid: 'seed-customer-raka',
        email: 'raka.mahendra@limena-demo.id',
        name: 'Raka Mahendra',
        role: 'CUSTOMER',
        bio: 'Praktisi ekonomi kreatif dan penulis memoar korporasi.',
      },
    ])
    .returning();

  const authorNadira = insertedUsers[0];
  const authorBagas = insertedUsers[1];
  const customerRaka = insertedUsers[2];

  const insertedBooks = await db
    .insert(books)
    .values([
      {
        slug: 'arsitektur-nalar-kota',
        title: 'Arsitektur Nalar Kota',
        subtitle: 'Membaca Ulang Ruang Publik Nusantara Abad ke-21',
        imprint: 'PUSTAKA',
        authorName: 'Bagas Wiratama',
        authorUserId: authorBagas.id,
        category: 'Arsitektur & Kota',
        isbn: '978-623-8910-01-4',
        priceIdr: 148000,
        stock: 42,
        pages: 284,
        publishYear: 2026,
        coverUrl: '/src/assets/images/cover_pustaka_1_1797762634146.jpg',
        synopsis:
          'Sebuah penjelajahan kritis mengenai bagaimana tata kota membentuk cara warga berdialog, mengingat sejarah, dan merawat ruang bersama di Indonesia kontemporer.',
        tableOfContents:
          'Bab 1: Alun-Alun dan Ingatan Kolektif\nBab 2: Trotoar sebagai Demokrasi Sehari-Hari\nBab 3: Kampung Kota dan Ketahanan Ekologis\nBab 4: Peta Masa Depan Ruang Publik',
        royaltyRatePct: 15,
        isFeatured: true,
        isPublished: true,
      },
      {
        slug: 'ekologi-aksara-tropis',
        title: 'Ekologi Aksara Tropis',
        subtitle: 'Sejarah Alam, Botani, dan Pengetahuan Lokal',
        imprint: 'PUSTAKA',
        authorName: 'Dr. Nadira Pratama',
        authorUserId: authorNadira.id,
        category: 'Sejarah & Budaya',
        isbn: '978-623-8910-02-1',
        priceIdr: 165000,
        stock: 28,
        pages: 336,
        publishYear: 2026,
        coverUrl: '/src/assets/images/cover_pustaka_2_1797762632909.jpg',
        synopsis:
          'Menelusuri hubungan erat antara naskah-naskah kuno Nusantara, pengetahuan botani masyarakat adat, dan arsip ekologi kolonial hingga masa kini.',
        tableOfContents:
          'Bab 1: Lontar, Dluwang, dan Hutan\nBab 2: Herbarium Nusantara Abad XIX\nBab 3: Bahasa Tumbuhan dalam Tradisi Lisan\nBab 4: Konservasi Pengetahuan di Era Digital',
        royaltyRatePct: 15,
        isFeatured: true,
        isPublished: true,
      },
      {
        slug: 'kota-yang-belum-tertulis',
        title: 'Kota yang Belum Tertulis',
        subtitle: 'Esai-Esai tentang Waktu, Sunyi, dan Peradaban',
        imprint: 'PUSTAKA',
        authorName: 'Bagas Wiratama',
        authorUserId: authorBagas.id,
        category: 'Filsafat & Esai',
        isbn: '978-623-8910-03-8',
        priceIdr: 132000,
        stock: 35,
        pages: 228,
        publishYear: 2026,
        coverUrl: '/src/assets/images/cover_pustaka_3_1797762634392.jpg',
        synopsis:
          'Kumpulan dua belas esai reflektif yang mempertanyakan ritme pembangunan modern dan mengajak pembaca merawat jeda di tengah bisingnya kota.',
        tableOfContents:
          'Bagian I: Geografi Keheningan\nBagian II: Perpustakaan di Sudut Jalan\nBagian III: Etika Memelihara Ingatan',
        royaltyRatePct: 15,
        isFeatured: true,
        isPublished: true,
      },
      {
        slug: 'panduan-kepemimpinan-berbasis-nalar',
        title: 'Kepemimpinan Berbasis Nalar',
        subtitle: 'Refleksi Praktis Membangun Organisasi Pembelajar',
        imprint: 'KARYA',
        authorName: 'Raka Mahendra',
        authorUserId: customerRaka.id,
        category: 'Bisnis & Manajemen',
        isbn: '978-623-8910-04-5',
        priceIdr: 125000,
        stock: 50,
        pages: 212,
        publishYear: 2026,
        coverUrl: '/src/assets/images/karya_craft_studio_1797762634061.jpg',
        synopsis:
          'Buku pendamping eksekutif yang disusun bersama tim editorial Limena Karya untuk membantu pemimpin tim merumuskan keputusan jernih di tengah ketidakpastian.',
        tableOfContents:
          'Bab 1: Disiplin Bertanya\nBab 2: Arsitektur Rapat yang Bermakna\nBab 3: Budaya Dokumentasi dan Umpan Balik',
        royaltyRatePct: 20,
        isFeatured: false,
        isPublished: true,
      },
    ])
    .returning();

  const insertedManuscripts = await db
    .insert(manuscripts)
    .values([
      {
        code: 'MS-2026-001',
        authorUserId: authorNadira.id,
        title: 'Jejak Maritim Rempah Timur',
        genre: 'Sejarah & Budaya',
        wordCount: 58000,
        synopsis:
          'Kajian naratif tentang jaringan pelabuhan niaga Maluku dan Sulawesi pada abad ke-16 hingga ke-18 berbasis arsip primer.',
        targetAudience: 'Pembaca umum terdidik, peneliti sejarah, dan mahasiswa humaniora.',
        status: 'GRADED_A',
        grade: 'A',
        editorialScore: 91,
        editorialNotes:
          'Riset arsip sangat kuat dengan gaya penceritaan jernih. Direkomendasikan terbit di bawah imprint Limena Pustaka.',
        evaluatedAt: new Date(),
        authorConsentStatus: 'NONE',
      },
      {
        code: 'MS-2026-002',
        authorUserId: authorBagas.id,
        title: 'Catatan Lapangan Desainer Produk',
        genre: 'Desain & Kreativitas',
        wordCount: 34000,
        synopsis:
          'Kumpulan studi kasus perancangan produk fisik di studio desain independen Jakarta dan Bandung.',
        targetAudience: 'Praktisi desain industri dan mahasiswa desain.',
        status: 'GRADED_B_OFFERED',
        grade: 'B',
        editorialScore: 76,
        editorialNotes:
          'Materi praktis sangat kaya, namun struktur bab masih perlu penyuntingan substantif. Ditawarkan opsi pengembangan bersama Limena Karya apabila penulis berkenan.',
        evaluatedAt: new Date(),
        authorConsentStatus: 'PENDING',
      },
      {
        code: 'MS-2026-003',
        authorUserId: authorNadira.id,
        title: 'Pengantar Literasi Data untuk Jurnalis',
        genre: 'Sains & Teknologi',
        wordCount: 29500,
        synopsis:
          'Panduan langkah demi langkah membaca data statistik publik untuk peliputan investigatif.',
        targetAudience: 'Jurnalis dan mahasiswa ilmu komunikasi.',
        status: 'SUBMITTED',
        authorConsentStatus: 'NONE',
      },
    ])
    .returning();

  const paketService = insertedServices.find((s) => s.code === 'LK-PK') ?? insertedServices[0];
  const insertedRequests = await db
    .insert(serviceRequests)
    .values([
      {
        code: 'LK-2026-001',
        customerUserId: customerRaka.id,
        serviceId: paketService.id,
        projectTitle: 'Edisi Kedua: Kepemimpinan Berbasis Nalar',
        requirements:
          'Membutuhkan penyuntingan pembaruan dua bab baru, penyesuaian layout 240 halaman, serta cetak ulang 150 eksemplar.',
        wordCountEstimate: 42000,
        targetDeadline: '2026-06-30',
        status: 'IN_PROGRESS',
        adminNotes: 'Pembayaran telah diverifikasi. Naskah masuk tahap layout.',
      },
    ])
    .returning();

  const sampleRequest = insertedRequests[0];

  await db.insert(quotations).values({
    code: 'QUO-2026-001',
    serviceRequestId: sampleRequest.id,
    amountIdr: 15250000,
    scopeSummary:
      'Editing 2 bab tambahan, pembaruan master layout 240 halaman, dan cetak offset 150 eksemplar kertas bookpaper 72gsm.',
    estimatedDays: 30,
    validUntil: '2026-05-15',
    status: 'APPROVED',
    customerNotes: 'Disetujui sesuai spesifikasi cetak.',
    respondedAt: new Date(),
  });

  await db.insert(contracts).values([
    {
      code: 'CTR-2026-001',
      type: 'PUSTAKA_PUBLISHING',
      userId: authorNadira.id,
      manuscriptId: insertedManuscripts[0].id,
      title: 'Perjanjian Penerbitan: Jejak Maritim Rempah Timur',
      termsSummary:
        'Royalti bersih 15% dari harga jual eceran, laporan penjualan triwulanan, hak cetak eksklusif Limena Pustaka selama 5 tahun.',
      royaltyPct: 15,
      status: 'SIGNED',
      signedAt: new Date(),
    },
    {
      code: 'CTR-2026-002',
      type: 'KARYA_SERVICE',
      userId: customerRaka.id,
      serviceRequestId: sampleRequest.id,
      title: 'Kontrak Layanan: Edisi Kedua Kepemimpinan Berbasis Nalar',
      termsSummary:
        'Lingkup kerja editorial, layout, dan cetak 150 eksemplar oleh Limena Karya sesuai Quotation QUO-2026-001.',
      totalValueIdr: 15250000,
      status: 'SIGNED',
      signedAt: new Date(),
    },
  ]);

  await db.insert(productionJobs).values([
    {
      code: 'PRD-2026-001',
      title: 'Jejak Maritim Rempah Timur',
      imprint: 'PUSTAKA',
      manuscriptId: insertedManuscripts[0].id,
      ownerUserId: authorNadira.id,
      stage: 'LAYOUT_TYPESETTING',
      progressPct: 35,
      isbnAssigned: '978-623-8910-09-0',
      printRun: 1000,
      notes: 'Penataan tipografi dan indeks peta pelayaran sedang dikerjakan.',
    },
    {
      code: 'PRD-2026-002',
      title: 'Edisi Kedua: Kepemimpinan Berbasis Nalar',
      imprint: 'KARYA',
      serviceRequestId: sampleRequest.id,
      ownerUserId: customerRaka.id,
      stage: 'COVER_DESIGN',
      progressPct: 55,
      isbnAssigned: '978-623-8910-04-5',
      printRun: 150,
      notes: 'Revisi punggung sampul dan verifikasi warna CMYK selesai.',
    },
  ]);

  const sampleOrders = await db
    .insert(orders)
    .values([
      {
        code: 'ORD-2026-001',
        userId: customerRaka.id,
        recipientName: 'Raka Mahendra',
        phone: '0812-8800-1122',
        shippingAddress: 'Jl. Kemang Raya No. 42, Jakarta Selatan',
        totalIdr: 461000,
        status: 'DELIVERED',
      },
    ])
    .returning();

  const sampleOrder = sampleOrders[0];

  await db.insert(orderItems).values([
    {
      orderId: sampleOrder.id,
      bookId: insertedBooks[0].id,
      quantity: 2,
      unitPriceIdr: 148000,
      subtotalIdr: 296000,
    },
    {
      orderId: sampleOrder.id,
      bookId: insertedBooks[1].id,
      quantity: 1,
      unitPriceIdr: 165000,
      subtotalIdr: 165000,
    },
  ]);

  await db.insert(invoices).values([
    {
      code: 'INV-2026-001',
      userId: customerRaka.id,
      sourceType: 'KARYA_SERVICE',
      serviceRequestId: sampleRequest.id,
      amountIdr: 15250000,
      status: 'PAID',
      paymentMethod: 'Transfer Bank BCA',
      paymentReference: 'TRX-BCA-992014',
      paidAt: new Date(),
      verifiedAt: new Date(),
      dueDate: '2026-05-20',
    },
    {
      code: 'INV-2026-002',
      userId: customerRaka.id,
      sourceType: 'BOOK_ORDER',
      orderId: sampleOrder.id,
      amountIdr: 461000,
      status: 'PAID',
      paymentMethod: 'Transfer Bank Mandiri',
      paymentReference: 'TRX-MDR-883102',
      paidAt: new Date(),
      verifiedAt: new Date(),
      dueDate: '2026-04-20',
    },
  ]);

  await db.insert(royaltyLedger).values([
    {
      bookId: insertedBooks[0].id,
      authorUserId: authorBagas.id,
      orderId: sampleOrder.id,
      periodMonth: '2026-04',
      unitsSold: 2,
      grossRevenueIdr: 296000,
      royaltyPct: 15,
      royaltyAmountIdr: 44400,
      payoutStatus: 'ACCRUED',
    },
    {
      bookId: insertedBooks[1].id,
      authorUserId: authorNadira.id,
      orderId: sampleOrder.id,
      periodMonth: '2026-04',
      unitsSold: 1,
      grossRevenueIdr: 165000,
      royaltyPct: 15,
      royaltyAmountIdr: 24750,
      payoutStatus: 'PAID',
    },
  ]);
}

async function seedFoundationExtensions(): Promise<void> {
  // 1. Roles & Permissions
  const existingRoles = await db.select({ value: count() }).from(roles);
  if (Number(existingRoles[0]?.value ?? 0) === 0) {
    const insertedRoles = await db
      .insert(roles)
      .values([
        { code: 'ADMIN', name: 'Administrator', description: 'Akses penuh manajemen platform PT Lintas Menara Nalar.' },
        { code: 'EDITOR', name: 'Kurator & Editor', description: 'Evaluasi naskah, kurasi Grade A/B/C/D, dan manajemen produksi.' },
        { code: 'AUTHOR', name: 'Penulis', description: 'Pengajuan naskah Limena Pustaka, persetujuan Grade B, dan pantauan royalti.' },
        { code: 'CUSTOMER', name: 'Pelanggan', description: 'Pemesan layanan Limena Karya dan pembeli buku toko online.' },
        { code: 'USER', name: 'Pengguna Terdaftar', description: 'Akun dasar pembaca dan calon penulis atau pelanggan.' },
      ])
      .onConflictDoNothing()
      .returning();

    const insertedPerms = await db
      .insert(permissions)
      .values([
        { code: 'users:manage', resource: 'users', action: 'manage', description: 'Kelola pengguna dan peran akses.' },
        { code: 'books:write', resource: 'books', action: 'write', description: 'Tambah dan perbarui katalog buku.' },
        { code: 'submissions:evaluate', resource: 'submissions', action: 'evaluate', description: 'Berikan penilaian kurasi A/B/C/D.' },
        { code: 'quotations:issue', resource: 'quotations', action: 'issue', description: 'Terbitkan penawaran harga Limena Karya.' },
        { code: 'payments:verify', resource: 'payments', action: 'verify', description: 'Verifikasi pembayaran invoice.' },
        { code: 'cms:publish', resource: 'cms', action: 'publish', description: 'Terbitkan esai dan berita editorial.' },
        { code: 'audit:read', resource: 'audit_logs', action: 'read', description: 'Lihat jejak audit sistem.' },
      ])
      .onConflictDoNothing()
      .returning();

    const adminRole = insertedRoles.find((r) => r.code === 'ADMIN');
    const editorRole = insertedRoles.find((r) => r.code === 'EDITOR');
    if (adminRole) {
      for (const perm of insertedPerms) {
        await db
          .insert(rolePermissions)
          .values({ roleId: adminRole.id, permissionId: perm.id })
          .onConflictDoNothing();
      }
    }
    if (editorRole) {
      for (const perm of insertedPerms.filter((p) =>
        ['submissions:evaluate', 'books:write', 'cms:publish'].includes(p.code),
      )) {
        await db
          .insert(rolePermissions)
          .values({ roleId: editorRole.id, permissionId: perm.id })
          .onConflictDoNothing();
      }
    }
  }

  // 2. Imprints (Limena Pustaka & Limena Karya)
  const existingImprints = await db.select({ value: count() }).from(imprints);
  if (Number(existingImprints[0]?.value ?? 0) === 0) {
    await db
      .insert(imprints)
      .values([
        {
          code: 'PUSTAKA',
          name: 'Limena Pustaka',
          tagline: 'Setiap gagasan punya ruang untuk tumbuh.',
          description:
            'Penerbit kurasi utama PT Lintas Menara Nalar yang menerbitkan karya terpilih berdasarkan kualitas editorial, orisinalitas, dan potensi pasar.',
          accentHex: '#1D4ED8',
          isActive: true,
        },
        {
          code: 'KARYA',
          name: 'Limena Karya',
          tagline: 'Pendampingan profesional dari gagasan mentah hingga buku siap edar.',
          description:
            'Divisi layanan penerbitan profesional dan pengembangan naskah: ghostwriting, editing, desain sampul, tata letak, percetakan, dan administrasi ISBN.',
          accentHex: '#0D8A6A',
          isActive: true,
        },
      ])
      .onConflictDoNothing();
  }

  // 3. Categories, Book Categories, and Book Formats
  const existingCategories = await db.select({ value: count() }).from(categories);
  if (Number(existingCategories[0]?.value ?? 0) === 0) {
    const insertedCats = await db
      .insert(categories)
      .values([
        { slug: 'arsitektur-kota', name: 'Arsitektur & Kota', description: 'Kajian tata kota, lanskap, dan ruang publik.' },
        { slug: 'sejarah-budaya', name: 'Sejarah & Budaya', description: 'Historiografi Nusantara, arsip, dan kajian budaya.' },
        { slug: 'filsafat-esai', name: 'Filsafat & Esai', description: 'Pemikiran kritis, refleksi sosial, dan esai sastra.' },
        { slug: 'bisnis-manajemen', name: 'Bisnis & Manajemen', description: 'Kepemimpinan organisasi, strategi, dan ekonomi kreatif.' },
      ])
      .onConflictDoNothing()
      .returning();

    const allBooks = await db.select().from(books);
    for (const book of allBooks) {
      const cat = insertedCats.find((c) => c.name === book.category);
      if (cat) {
        await db
          .insert(bookCategories)
          .values({ bookId: book.id, categoryId: cat.id })
          .onConflictDoNothing();
      }
      await db.insert(bookFormats).values([
        {
          bookId: book.id,
          formatType: 'PAPERBACK',
          isbn: book.isbn,
          priceIdr: book.priceIdr,
          weightGrams: 340,
          dimensions: '14 x 21 cm',
          isAvailable: true,
        },
        {
          bookId: book.id,
          formatType: 'EPUB',
          isbn: book.isbn ? `${book.isbn}-E` : null,
          priceIdr: Math.round(book.priceIdr * 0.65),
          weightGrams: 0,
          dimensions: 'Reflowable Digital',
          isAvailable: true,
        },
      ]);
    }
  }

  // 4. Author Profiles & Customers
  const allUsers = await db.select().from(users);
  const existingAuthorProfiles = await db.select({ value: count() }).from(authorProfiles);
  if (Number(existingAuthorProfiles[0]?.value ?? 0) === 0) {
    for (const u of allUsers.filter((u) => u.role === 'AUTHOR')) {
      await db
        .insert(authorProfiles)
        .values({
          userId: u.id,
          penName: u.name,
          biography: u.bio,
          affiliation: 'Penulis Kontributor Limena Pustaka',
        })
        .onConflictDoNothing();
    }
  }

  const existingCustomers = await db.select({ value: count() }).from(customers);
  if (Number(existingCustomers[0]?.value ?? 0) === 0) {
    for (const u of allUsers.filter((u) => u.role === 'CUSTOMER')) {
      await db
        .insert(customers)
        .values({
          userId: u.id,
          organizationName: 'Mahendra Advisory Group',
          billingAddress: 'Jl. Kemang Raya No. 42, Jakarta Selatan',
        })
        .onConflictDoNothing();
    }
  }

  // 5. Service Packages
  const existingPkgs = await db.select({ value: count() }).from(servicePackages);
  if (Number(existingPkgs[0]?.value ?? 0) === 0) {
    const allServices = await db.select().from(servicesCatalog);
    const paketSvc = allServices.find((s) => s.code === 'LK-PK');
    const editingSvc = allServices.find((s) => s.code === 'LK-ED');
    if (paketSvc) {
      await db
        .insert(servicePackages)
        .values([
          {
            serviceId: paketSvc.id,
            code: 'PKG-PK-STD',
            name: 'Paket Penerbitan Esensial (50 Eks)',
            tier: 'STANDARD',
            priceIdr: 11500000,
            turnaroundDays: 30,
            featuresSummary: 'Editing ringan, desain sampul, tata letak, ISBN resmi, dan cetak 50 eksemplar.',
          },
          {
            serviceId: paketSvc.id,
            code: 'PKG-PK-PRO',
            name: 'Paket Penerbitan Profesional (100 Eks)',
            tier: 'PROFESSIONAL',
            priceIdr: 14500000,
            turnaroundDays: 35,
            featuresSummary: 'Editing substantif, 3 konsep sampul, layout + EPUB, ISBN resmi, dan cetak 100 eksemplar.',
          },
        ])
        .onConflictDoNothing();
    }
    if (editingSvc) {
      await db
        .insert(servicePackages)
        .values([
          {
            serviceId: editingSvc.id,
            code: 'PKG-ED-SUB',
            name: 'Paket Editing Substantif & Proofreading',
            tier: 'PROFESSIONAL',
            priceIdr: 4500000,
            turnaroundDays: 14,
            featuresSummary: 'Evaluasi struktur bab, penyuntingan alur argumen, dan final proofreading EYD V.',
          },
        ])
        .onConflictDoNothing();
    }
  }

  // 6. Submissions, Editorial Reviews & Decisions
  const existingSubs = await db.select({ value: count() }).from(submissions);
  if (Number(existingSubs[0]?.value ?? 0) === 0) {
    const allMs = await db.select().from(manuscripts);
    for (const ms of allMs) {
      await db
        .insert(submissions)
        .values({
          manuscriptId: ms.id,
          authorUserId: ms.authorUserId,
          imprintCode: 'PUSTAKA',
          trackingNumber: `TRK-${ms.code}`,
          submissionType: 'NEW',
          currentStage: ms.status,
          submittedAt: ms.createdAt,
        })
        .onConflictDoNothing();

      if (ms.grade && ms.editorialScore !== null) {
        const reviewer = allUsers[0];
        if (reviewer) {
          await db.insert(editorialReviews).values({
            manuscriptId: ms.id,
            reviewerUserId: reviewer.id,
            originalityScore: ms.editorialScore,
            structureScore: Math.max(60, ms.editorialScore - 4),
            marketScore: Math.max(65, ms.editorialScore - 2),
            overallScore: ms.editorialScore,
            reviewNotes: ms.editorialNotes ?? 'Evaluasi awal tim kurasi Limena Pustaka.',
          });
          await db.insert(editorialDecisions).values({
            manuscriptId: ms.id,
            decidedByUserId: reviewer.id,
            grade: ms.grade,
            decisionSummary: ms.editorialNotes ?? `Keputusan kurasi Grade ${ms.grade}`,
            requiresAuthorConsent: ms.grade === 'B',
            authorConsentStatus: ms.authorConsentStatus,
          });
        }
      }
    }
  }

  // 7. Quotation Items, Client Projects, Payments, Shipments, Inventory, Channels, Royalty Statements, Articles, Notifications
  const existingChannels = await db.select({ value: count() }).from(salesChannels);
  if (Number(existingChannels[0]?.value ?? 0) === 0) {
    await db
      .insert(salesChannels)
      .values([
        { code: 'LIMENA_WEB', name: 'Toko Buku Resmi LIMENA', channelType: 'DIRECT', commissionPct: 0 },
        { code: 'TOKOPEDIA', name: 'Tokopedia Official Store', channelType: 'MARKETPLACE', commissionPct: 7 },
        { code: 'B2B_INSTITUTION', name: 'Pengadaan Perpustakaan & Kampus', channelType: 'DISTRIBUTOR', commissionPct: 15 },
      ])
      .onConflictDoNothing();
  }

  const existingArticles = await db.select({ value: count() }).from(articles);
  if (Number(existingArticles[0]?.value ?? 0) === 0) {
    const author = allUsers[0];
    await db
      .insert(articles)
      .values([
        {
          slug: 'mengapa-kurasi-editorial-tetap-relevan',
          title: 'Mengapa Kurasi Editorial Tetap Relevan di Era Banjir Informasi',
          excerpt:
            'Di tengah kemudahan menerbitkan teks secara instan, proses penyuntingan berjenjang menjadi penentu daya tahan sebuah gagasan.',
          body: 'Setiap gagasan punya ruang untuk tumbuh, namun tidak semua draf mentah siap menemui pembacanya tanpa dialog editorial yang jujur. Di Limena Pustaka, kurasi bukanlah gerbang eksklusif yang dingin, melainkan proses merawat argumen agar jernih, terverifikasi, dan bertahan melampaui siklus tren sesaat.',
          category: 'Esai Redaksi',
          imprintCode: 'PUSTAKA',
          authorUserId: author?.id ?? null,
          isPublished: true,
          publishedAt: new Date(),
        },
        {
          slug: 'memilih-kertas-bookpaper-dan-tipografi-baca',
          title: 'Merancang Kenyamanan Baca: Dari Margin Halaman hingga Kertas Bookpaper',
          excerpt:
            'Bagaimana tim tata letak Limena Karya memadukan proporsi klasik dan keterbacaan modern pada buku cetak.',
          body: 'Buku yang baik menghormati mata pembaca. Pemilihan huruf serif dengan x-height proporsional, spasi antarbaris yang lega, serta kertas bookpaper 72gsm berwarna gading hangat mengurangi kelelahan membaca dalam sesi panjang.',
          category: 'Kerajinan Buku',
          imprintCode: 'KARYA',
          authorUserId: author?.id ?? null,
          isPublished: true,
          publishedAt: new Date(),
        },
      ])
      .onConflictDoNothing();
  }

  const existingQuoItems = await db.select({ value: count() }).from(quotationItems);
  if (Number(existingQuoItems[0]?.value ?? 0) === 0) {
    const [quo] = await db.select().from(quotations).limit(1);
    if (quo) {
      await db.insert(quotationItems).values([
        {
          quotationId: quo.id,
          description: 'Editing Substantif 2 Bab & Proofreading',
          quantity: 1,
          unitPriceIdr: 4500000,
          subtotalIdr: 4500000,
        },
        {
          quotationId: quo.id,
          description: 'Layout 240 Halaman & Cetak Offset 150 Eks',
          quantity: 1,
          unitPriceIdr: 10750000,
          subtotalIdr: 10750000,
        },
      ]);
    }
  }

  const existingProjects = await db.select({ value: count() }).from(clientProjects);
  if (Number(existingProjects[0]?.value ?? 0) === 0) {
    const [sr] = await db.select().from(serviceRequests).limit(1);
    if (sr) {
      await db
        .insert(clientProjects)
        .values({
          code: 'PRJ-2026-001',
          serviceRequestId: sr.id,
          customerUserId: sr.customerUserId,
          title: sr.projectTitle,
          status: 'ACTIVE',
          startedAt: new Date(),
        })
        .onConflictDoNothing();
    }
  }

  const existingPayments = await db.select({ value: count() }).from(payments);
  if (Number(existingPayments[0]?.value ?? 0) === 0) {
    const allInvoices = await db.select().from(invoices);
    for (const inv of allInvoices) {
      if (inv.status === 'PAID') {
        const [pmt] = await db
          .insert(payments)
          .values({
            code: `PMT-${inv.code}`,
            invoiceId: inv.id,
            userId: inv.userId,
            amountIdr: inv.amountIdr,
            method: inv.paymentMethod ?? 'Transfer Bank',
            referenceCode: inv.paymentReference,
            status: 'VERIFIED',
            verifiedAt: inv.verifiedAt ?? new Date(),
          })
          .onConflictDoNothing()
          .returning();

        if (pmt) {
          await db.insert(paymentEvents).values({
            paymentId: pmt.id,
            eventType: 'VERIFIED',
            notes: `Pembayaran ${inv.code} terverifikasi.`,
          });
        }
      }
    }
  }

  const existingShipments = await db.select({ value: count() }).from(shipments);
  if (Number(existingShipments[0]?.value ?? 0) === 0) {
    const [ord] = await db.select().from(orders).limit(1);
    if (ord) {
      await db.insert(shipments).values({
        orderId: ord.id,
        courier: 'JNE Reguler',
        trackingNumber: 'JNE-LMN-20260401',
        status: 'DELIVERED',
        shippedAt: new Date(),
        deliveredAt: new Date(),
      });
    }
  }

  const existingTasks = await db.select({ value: count() }).from(productionTasks);
  if (Number(existingTasks[0]?.value ?? 0) === 0) {
    const allJobs = await db.select().from(productionJobs);
    for (const job of allJobs) {
      await db.insert(productionTasks).values({
        productionJobId: job.id,
        stage: job.stage,
        title: `Penyelesaian tahap ${job.stage} untuk ${job.title}`,
        status: 'IN_PROGRESS',
      });
    }
  }

  const existingMovements = await db.select({ value: count() }).from(inventoryMovements);
  if (Number(existingMovements[0]?.value ?? 0) === 0) {
    const allBooks = await db.select().from(books);
    for (const b of allBooks) {
      await db.insert(inventoryMovements).values({
        bookId: b.id,
        movementType: 'PRINT_IN',
        quantityDelta: b.stock,
        referenceCode: `INIT-${b.slug.slice(0, 12).toUpperCase()}`,
      });
    }
  }

  const existingStatements = await db.select({ value: count() }).from(royaltyStatements);
  if (Number(existingStatements[0]?.value ?? 0) === 0) {
    const nadira = allUsers.find((u) => u.uid === 'seed-author-nadira');
    if (nadira) {
      await db
        .insert(royaltyStatements)
        .values({
          code: 'ROY-2026-04-NDR',
          authorUserId: nadira.id,
          periodLabel: '2026-04',
          totalUnits: 1,
          totalRoyaltyIdr: 24750,
          status: 'PAID',
          paidAt: new Date(),
        })
        .onConflictDoNothing();
    }
  }

  const existingNotifs = await db.select({ value: count() }).from(notifications);
  if (Number(existingNotifs[0]?.value ?? 0) === 0) {
    const bagas = allUsers.find((u) => u.uid === 'seed-author-bagas');
    if (bagas) {
      await db.insert(notifications).values({
        userId: bagas.id,
        title: 'Penawaran Pengembangan Naskah Grade B',
        message:
          'Naskah "Catatan Lapangan Desainer Produk" mendapat Grade B. Anda dapat meninjau penawaran Limena Karya di Portal Penulis.',
        linkPath: '/portal-penulis',
      });
    }
  }
}
