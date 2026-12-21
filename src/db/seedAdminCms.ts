import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  articleCategories,
  bookChannelListings,
  books,
  cmsBanners,
  cmsFaqs,
  marketplaceOrders,
  permissions,
  rolePermissions,
  roles,
  salesChannels,
  siteMenus,
  siteSettings,
} from './schema.ts';
import { ADMIN_PERMISSION_DEFINITIONS } from '../lib/adminDomain.ts';

export async function syncPrompt5AdminAndCmsData(): Promise<void> {
  // 1. Ensure all 21 granular permissions exist in DB
  for (const def of ADMIN_PERMISSION_DEFINITIONS) {
    await db
      .insert(permissions)
      .values(def)
      .onConflictDoNothing({ target: permissions.code });
  }

  // Ensure default roles exist
  await db
    .insert(roles)
    .values([
      { code: 'ADMIN', name: 'Administrator', description: 'Pengelola operasional ekosistem LIMENA.' },
      { code: 'EDITOR', name: 'Kurator & Editor', description: 'Evaluasi naskah, scouting editorial, dan manajemen produksi.' },
      { code: 'AUTHOR', name: 'Mitra Penulis', description: 'Manajemen proyek penerbitan Limena Karya dan pantauan royalti.' },
      { code: 'CUSTOMER', name: 'Pelanggan', description: 'Pemesan layanan Limena Karya dan pembeli buku.' },
      { code: 'USER', name: 'Pengguna Terdaftar', description: 'Akun pembaca dan pengguna publik.' },
    ])
    .onConflictDoNothing({ target: roles.code });

  // Grant full permission matrix on first Prompt-5 bootstrap ONLY (so later admin revocations stay persisted!)
  const [rbacMarker] = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, 'rbac_matrix_v2_initialized'))
    .limit(1);

  if (!rbacMarker) {
    const allPerms = await db.select().from(permissions);
    const allRoles = await db.select().from(roles);
    const adminRole = allRoles.find((r) => r.code === 'ADMIN');
    const editorRole = allRoles.find((r) => r.code === 'EDITOR');

    if (adminRole) {
      for (const perm of allPerms) {
        await db
          .insert(rolePermissions)
          .values({ roleId: adminRole.id, permissionId: perm.id })
          .onConflictDoNothing();
      }
    }

    if (editorRole) {
      const editorCodes = new Set([
        'dashboard:read',
        'books:read',
        'books:write',
        'authors:manage',
        'submissions:read',
        'submissions:evaluate',
        'production:manage',
        'cms:read',
        'cms:publish',
        'reports:read',
      ]);
      for (const perm of allPerms.filter((p) => editorCodes.has(p.code))) {
        await db
          .insert(rolePermissions)
          .values({ roleId: editorRole.id, permissionId: perm.id })
          .onConflictDoNothing();
      }
    }

    await db
      .insert(siteSettings)
      .values({
        key: 'rbac_matrix_v2_initialized',
        value: { initializedAt: new Date().toISOString() },
      })
      .onConflictDoNothing();
  }

  // 2. Article categories
  const existingArtCats = await db.select({ value: count() }).from(articleCategories);
  if (Number(existingArtCats[0]?.value ?? 0) === 0) {
    await db
      .insert(articleCategories)
      .values([
        {
          slug: 'esai-redaksi',
          name: 'Esai Redaksi',
          description: 'Pemikiran seputar kurasi buku, literasi, dan dunia perbukuan.',
        },
        {
          slug: 'kerajinan-buku',
          name: 'Kerajinan Buku',
          description: 'Pembahasan tipografi, desain sampul, dan standar produksi cetak.',
        },
        {
          slug: 'panduan-penulis',
          name: 'Panduan Penulis',
          description: 'Panduan praktis penyiapan naskah, sinopsis, dan alur kurasi.',
        },
      ])
      .onConflictDoNothing();
  }

  // 3. CMS Banners
  const existingBanners = await db.select({ value: count() }).from(cmsBanners);
  if (Number(existingBanners[0]?.value ?? 0) === 0) {
    await db.insert(cmsBanners).values([
      {
        title: 'Terbitkan Buku Bersama Limena Karya 2026',
        subtitle: 'Pilih paket Narasi, Aksara, Terbit, Maestro, atau jasa Ghostwriting dan jelajahi koleksi pilihan redaksi Limena Pustaka.',
        placement: 'HOMEPAGE_TOP',
        imageUrl: '/src/assets/images/hero_limena_atelier_1797762632483.jpg',
        ctaLabel: 'Lihat Paket Layanan',
        ctaTo: '/layanan',
        sortOrder: 1,
        isActive: true,
      },
      {
        title: 'Paket Penerbitan Institusi & Buku Korporasi',
        subtitle: 'Pendampingan penulisan, tata letak, ISBN resmi, dan cetak offset oleh Limena Karya.',
        placement: 'CATALOG',
        imageUrl: '/src/assets/images/karya_craft_studio_1797762634061.jpg',
        ctaLabel: 'Jelajahi Layanan Karya',
        ctaTo: '/layanan',
        sortOrder: 2,
        isActive: true,
      },
    ]);
  }

  // 4. CMS FAQs
  const existingFaqs = await db.select({ value: count() }).from(cmsFaqs);
  if (Number(existingFaqs[0]?.value ?? 0) === 0) {
    await db.insert(cmsFaqs).values([
      {
        category: 'Limena Pustaka',
        question: 'Apakah Limena Pustaka membuka jalur pengajuan terpisah?',
        answer: 'Lini unggulan untuk karya-karya pilihan redaksi. Limena Pustaka tidak membuka jalur pengajuan terpisah—penempatan di lini ini ditentukan melalui kurasi internal terhadap naskah di ekosistem penerbitan Limena.',
        sortOrder: 1,
        isPublished: true,
      },
      {
        category: 'Layanan Karya',
        question: 'Bagaimana alur pemilihan imprint antara Limena Pustaka dan Limena Karya?',
        answer: 'Naskah yang masuk dalam layanan penerbitan Limena ditinjau oleh redaksi; karya yang memenuhi standar kurasi unggulan ditempatkan di Limena Pustaka, sedangkan karya lainnya diterbitkan secara profesional di bawah Limena Karya. Penulis dengan karya yang dinilai potensial secara komersial berkesempatan dihubungi tim scouting untuk kerja sama penerbitan lanjutan.',
        sortOrder: 2,
        isPublished: true,
      },
      {
        category: 'Toko Buku & Royalti',
        question: 'Bagaimana skema laporan penjualan dan pencairan royalti mitra?',
        answer: 'Mitra dapat memantau unit terjual dan nominal royalti langsung di Portal Mitra dengan pencairan berkala setiap triwulan.',
        sortOrder: 3,
        isPublished: true,
      },
    ]);
  }

  // 5. Website Menus
  const existingMenus = await db.select({ value: count() }).from(siteMenus);
  if (Number(existingMenus[0]?.value ?? 0) === 0) {
    await db.insert(siteMenus).values([
      { location: 'HEADER', label: 'Buku', url: '/buku', sortOrder: 1, isActive: true },
      { location: 'HEADER', label: 'Layanan', url: '/layanan', sortOrder: 2, isActive: true },
      { location: 'HEADER', label: 'Artikel', url: '/artikel', sortOrder: 3, isActive: true },
      { location: 'HEADER', label: 'Tentang Kami', url: '/tentang-kami', sortOrder: 4, isActive: true },
      { location: 'FOOTER', label: 'Katalog Buku', url: '/buku', sortOrder: 1, isActive: true },
      { location: 'FOOTER', label: 'Layanan Penerbitan', url: '/layanan', sortOrder: 2, isActive: true },
      { location: 'FOOTER', label: 'Hubungi Kami', url: '/kontak', sortOrder: 3, isActive: true },
    ]);
  }

  // 6. Site Settings: Homepage, Company Info, System Settings
  await db
    .insert(siteSettings)
    .values([
      {
        key: 'homepage',
        value: {
          heroEyebrow: 'PT Lintas Menara Nalar · Ekosistem Penerbitan Buku',
          heroTitle: 'Setiap gagasan punya ruang untuk tumbuh.',
          heroDescription:
            'LIMENA memadukan penerbitan kurasi bermutu melalui Limena Pustaka dan layanan pengembangan naskah serta produksi profesional melalui Limena Karya dalam satu ekosistem terpadu.',
          primaryCtaLabel: 'Jelajahi Buku',
          primaryCtaTo: '/buku',
          secondaryCtaLabel: 'Terbitkan Buku',
          secondaryCtaTo: '/layanan',
          newsletterHeading: 'Kabar terbitan baru & catatan redaksi.',
        },
      },
      {
        key: 'company_info',
        value: {
          companyName: 'PT Lintas Menara Nalar',
          brandName: 'LIMENA',
          tagline: 'Setiap gagasan punya ruang untuk tumbuh.',
          address: 'Jl. Kemang Selatan VIII No. 18, Jakarta Selatan 12730, Indonesia',
          editorialEmail: 'redaksi@limena.id',
          servicesEmail: 'karya@limena.id',
          phone: '+62 21 719 4480',
          operatingHours: 'Senin – Jumat, 09.00 – 17.00 WIB',
        },
      },
      {
        key: 'system_settings',
        value: {
          defaultRoyaltyPct: 15,
          flatShippingIdr: 22000,
          taxPct: 0,
          allowPublicRegistration: true,
          allowManuscriptSubmissions: true,
          maintenanceMode: false,
        },
      },
    ])
    .onConflictDoNothing({ target: siteSettings.key });

  // 7. Book Channel Listings & Marketplace Orders
  const allChannels = await db.select().from(salesChannels);
  const allBooks = await db.select().from(books);
  const existingListings = await db.select({ value: count() }).from(bookChannelListings);
  if (Number(existingListings[0]?.value ?? 0) === 0 && allChannels.length > 0 && allBooks.length > 0) {
    const webChannel = allChannels.find((c) => c.code === 'LIMENA_WEB') ?? allChannels[0];
    const tpChannel = allChannels.find((c) => c.code === 'TOKOPEDIA');
    for (const book of allBooks.slice(0, 6)) {
      await db
        .insert(bookChannelListings)
        .values({
          bookId: book.id,
          channelId: webChannel.id,
          channelPriceIdr: book.priceIdr,
          externalUrl: `/buku/${book.slug}`,
          isListed: true,
        })
        .onConflictDoNothing();
      if (tpChannel) {
        await db
          .insert(bookChannelListings)
          .values({
            bookId: book.id,
            channelId: tpChannel.id,
            channelPriceIdr: book.priceIdr,
            externalUrl: `https://tokopedia.com/limena-pustaka/${book.slug}`,
            isListed: true,
          })
          .onConflictDoNothing();
      }
    }
  }

  const existingMarketplaceOrders = await db.select({ value: count() }).from(marketplaceOrders);
  if (Number(existingMarketplaceOrders[0]?.value ?? 0) === 0 && allChannels.length > 0 && allBooks.length > 0) {
    const tpChannel = allChannels.find((c) => c.code === 'TOKOPEDIA') ?? allChannels[0];
    const b2bChannel = allChannels.find((c) => c.code === 'B2B_INSTITUTION') ?? allChannels[0];
    await db.insert(marketplaceOrders).values([
      {
        channelId: tpChannel.id,
        externalOrderRef: 'TP-202604-8821',
        bookId: allBooks[0].id,
        quantity: 4,
        grossAmountIdr: allBooks[0].priceIdr * 4,
        orderDate: '2026-04-12',
        status: 'SETTLED',
      },
      {
        channelId: b2bChannel.id,
        externalOrderRef: 'B2B-PERPUS-2026-09',
        bookId: allBooks[Math.min(1, allBooks.length - 1)].id,
        quantity: 12,
        grossAmountIdr: allBooks[Math.min(1, allBooks.length - 1)].priceIdr * 12,
        orderDate: '2026-04-18',
        status: 'SETTLED',
      },
    ]);
  }
}
