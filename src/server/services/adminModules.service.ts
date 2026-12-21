import crypto from 'node:crypto';
import {
  and,
  desc,
  eq,
  inArray,
  isNull,
  ne,
  sql,
} from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  articleCategories,
  articles,
  auditLogs,
  authorProfiles,
  bookCategories,
  bookChannelListings,
  bookFormats,
  books,
  categories,
  certificates,
  clientProjects,
  cmsBanners,
  cmsFaqs,
  contactInquiries,
  contracts,
  editorialDecisions,
  editorialReviews,
  fileAssets,
  imprints,
  inventoryMovements,
  invoices,
  manuscripts,
  manuscriptStatusHistory,
  marketplaceOrders,
  newsletterSubscribers,
  notifications,
  orderItems,
  orders,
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
  siteMenus,
  siteSettings,
  submissions,
  users,
  writerAssignments,
  writerScouting,
} from '../../db/schema.ts';
import {
  calculateRoyaltyAmount,
  evaluateManuscriptTransition,
  getProductionProgress,
  type ManuscriptGrade,
  type ProductionStage,
} from '../../lib/domain.ts';
import { aggregateMonthlyRevenueSeries } from '../../lib/adminDomain.ts';
import {
  calculateContractRoyalty,
  computeWorkflowProgress,
  deriveActiveWorkflowStage,
  ensureStageWorkflow,
  isSafeExternalUrl,
  type ProductionStageState,
  type ProductionWorkflowStageKey,
  type WorkflowStageStatus,
} from '../../lib/productionDomain.ts';
import { listMarketplaceAdapterStatuses } from './marketplaceAdapter.ts';
import { sanitizePublicUser } from './auth.service.ts';
import { hashPassword } from '../utils/password.ts';

function makeCode(prefix: string): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}

function slugifyText(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return base || 'item';
}

function futureDateIso(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 86400000).toISOString().slice(0, 10);
}

function lastSixMonthsKeys(): string[] {
  const now = new Date();
  const keys: string[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    keys.push(`${y}-${m}`);
  }
  return keys;
}

// ============================================================
// 1. OVERVIEW METRICS & CHARTS
// ============================================================
export async function getAdminOverviewData() {
  const [
    allBooks,
    allAuthors,
    allManuscripts,
    allProduction,
    allServiceRequests,
    allQuotations,
    allOrders,
    allInvoices,
    allMarketplaceOrders,
    allServices,
    allUsers,
    allClientProjects,
    allScouting,
    allAssignments,
    allCertificates,
    recentAudits,
  ] = await Promise.all([
    db.select().from(books).where(isNull(books.deletedAt)),
    db.select().from(authorProfiles).where(isNull(authorProfiles.deletedAt)),
    db.select().from(manuscripts).where(isNull(manuscripts.deletedAt)),
    db.select().from(productionJobs).where(isNull(productionJobs.deletedAt)),
    db.select().from(serviceRequests).where(isNull(serviceRequests.deletedAt)),
    db.select().from(quotations),
    db.select().from(orders).where(isNull(orders.deletedAt)),
    db.select().from(invoices).where(isNull(invoices.deletedAt)),
    db.select().from(marketplaceOrders),
    db.select().from(servicesCatalog),
    db.select().from(users).where(isNull(users.deletedAt)),
    db.select().from(clientProjects),
    db.select().from(writerScouting),
    db.select().from(writerAssignments),
    db.select().from(certificates),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(8),
  ]);

  const totalBooks = allBooks.length;
  const totalAuthors = allAuthors.length;
  const incomingManuscripts = allManuscripts.length;
  const pendingReviewManuscripts = allManuscripts.filter(
    (m) => m.status === 'SUBMITTED' || m.status === 'IN_REVIEW',
  ).length;
  const acceptedManuscripts = allManuscripts.filter((m) =>
    ['GRADED_A', 'GRADED_B_ACCEPTED', 'PUBLISHED'].includes(m.status),
  ).length;
  const activeProductionProjects = allProduction.filter(
    (p) => p.stage !== 'DISTRIBUTION_READY',
  ).length;
  const serviceRequestsTotal = allServiceRequests.length;
  const pendingQuotations = allQuotations.filter(
    (q) => q.status === 'SENT',
  ).length;
  const bookOrdersTotal = allOrders.length;

  const paidInvoices = allInvoices.filter((i) => i.status === 'PAID');
  const pendingInvoices = allInvoices.filter(
    (i) => i.status === 'UNPAID' || i.status === 'AWAITING_VERIFICATION',
  );

  const invoiceRevenueIdr = paidInvoices.reduce(
    (sum, i) => sum + Number(i.amountIdr || 0),
    0,
  );
  const marketplaceRevenueIdr = allMarketplaceOrders
    .filter((o) => o.status === 'SETTLED')
    .reduce((sum, o) => sum + Number(o.grossAmountIdr || 0), 0);
  const totalRevenueIdr = invoiceRevenueIdr + marketplaceRevenueIdr;

  const pendingPaymentsCount = pendingInvoices.length;
  const pendingPaymentsAmountIdr = pendingInvoices.reduce(
    (sum, i) => sum + Number(i.amountIdr || 0),
    0,
  );

  // Chart 1: Penjualan buku (top 6 buku berdasarkan unit terjual)
  const bookSales = [...allBooks]
    .sort((a, b) => Number(b.salesCount || 0) - Number(a.salesCount || 0))
    .slice(0, 6)
    .map((b) => ({
      title: b.title,
      shortTitle: b.title.length > 24 ? `${b.title.slice(0, 22)}…` : b.title,
      imprint: b.imprint,
      units: Number(b.salesCount || 0),
      revenueIdr: Number(b.salesCount || 0) * Number(b.priceIdr || 0),
    }));

  // Chart 2: Pengajuan naskah berdasarkan status/grade
  const submissionGroups = [
    {
      label: 'Diajukan',
      count: allManuscripts.filter((m) => m.status === 'SUBMITTED').length,
      tone: '#2E90FA',
    },
    {
      label: 'Dalam Review',
      count: allManuscripts.filter((m) => m.status === 'IN_REVIEW').length,
      tone: '#E8A317',
    },
    {
      label: 'Grade A (Diterima)',
      count: allManuscripts.filter(
        (m) => m.status === 'GRADED_A' || m.status === 'PUBLISHED',
      ).length,
      tone: '#1D4ED8',
    },
    {
      label: 'Grade B (Karya)',
      count: allManuscripts.filter((m) =>
        ['GRADED_B_OFFERED', 'GRADED_B_ACCEPTED', 'GRADED_B_DECLINED'].includes(
          m.status,
        ),
      ).length,
      tone: '#0D8A6A',
    },
    {
      label: 'Revisi / Ditolak',
      count: allManuscripts.filter(
        (m) => m.status === 'REVISION_REQUESTED' || m.status === 'REJECTED',
      ).length,
      tone: '#E85D4A',
    },
  ];

  // Chart 3: Aktivitas layanan Limena Karya per layanan
  const serviceActivity = allServices.slice(0, 8).map((svc) => {
    const reqs = allServiceRequests.filter((r) => r.serviceId === svc.id);
    return {
      name: svc.name,
      shortName: svc.name.length > 20 ? `${svc.name.slice(0, 18)}…` : svc.name,
      total: reqs.length,
      active: reqs.filter((r) =>
        ['REQUESTED', 'UNDER_REVIEW', 'QUOTED', 'QUOTATION_APPROVED', 'INVOICED', 'PAID', 'IN_PROGRESS'].includes(
          r.status,
        ),
      ).length,
      completed: reqs.filter((r) => r.status === 'COMPLETED').length,
    };
  });

  // Chart 4: Pendapatan bulanan (6 bulan terakhir)
  const monthsOrder = lastSixMonthsKeys();
  const revenueEntries = [
    ...paidInvoices.map((inv) => {
      const dt = inv.paidAt ?? inv.createdAt;
      const month = new Date(dt).toISOString().slice(0, 7);
      return {
        month,
        sourceType: inv.sourceType,
        amountIdr: Number(inv.amountIdr || 0),
      };
    }),
    ...allMarketplaceOrders
      .filter((m) => m.status === 'SETTLED')
      .map((m) => ({
        month: m.orderDate.slice(0, 7),
        sourceType: 'BOOK_ORDER',
        amountIdr: Number(m.grossAmountIdr || 0),
      })),
  ];

  const monthlyRevenue = aggregateMonthlyRevenueSeries(revenueEntries, monthsOrder);

  const totalCustomers = allUsers.filter(
    (u) => (u.accountType || '').toUpperCase() === 'CUSTOMER',
  ).length;
  const activeWritersCount = allUsers.filter(
    (u) => (u.accountType || '').toUpperCase() === 'WRITER' && u.isActive,
  ).length;
  const completedProjectsCount = allClientProjects.filter(
    (p) => p.status === 'COMPLETED',
  ).length;
  const activeClientProjectsCount = allClientProjects.filter(
    (p) => p.status !== 'COMPLETED',
  ).length;

  return {
    metrics: {
      totalBooks,
      totalAuthors,
      totalCustomers,
      activeWritersCount,
      incomingManuscripts,
      pendingReviewManuscripts,
      acceptedManuscripts,
      activeProductionProjects,
      activeClientProjectsCount,
      completedProjectsCount,
      serviceRequestsTotal,
      pendingQuotations,
      bookOrdersTotal,
      totalRevenueIdr,
      pendingPaymentsCount,
      pendingPaymentsAmountIdr,
      scoutingCandidatesCount: allScouting.length,
      writerAssignmentsActiveCount: allAssignments.filter((a) =>
        ['ASSIGNED', 'IN_PROGRESS', 'SUBMITTED', 'REVISION_REQUESTED'].includes(a.status),
      ).length,
      certificatesIssuedCount: allCertificates.length,
    },
    charts: {
      bookSales,
      manuscriptSubmissions: submissionGroups,
      serviceActivity,
      monthlyRevenue,
    },
    recentActivities: recentAudits,
    // Backward-compatible summary fields
    manuscriptsTotal: incomingManuscripts,
    serviceRequestsTotal,
    pendingPaymentVerifications: allInvoices.filter(
      (i) => i.status === 'AWAITING_VERIFICATION',
    ).length,
    activeProductionJobs: activeProductionProjects,
  };
}

// ============================================================
// 2. BOOKS, FORMATS, CHANNELS, IMPRINTS, CATEGORIES & AUTHORS
// ============================================================
export async function listAdminBooksData() {
  const [bookRows, formatRows, listingRows, imprintRows, categoryRows, channelRows, authorRows] =
    await Promise.all([
      db.select().from(books).orderBy(desc(books.createdAt)),
      db.select().from(bookFormats),
      db.select().from(bookChannelListings),
      db.select().from(imprints).where(isNull(imprints.deletedAt)),
      db.select().from(categories).where(isNull(categories.deletedAt)),
      db.select().from(salesChannels),
      db
        .select({
          profile: authorProfiles,
          userName: users.name,
          userEmail: users.email,
        })
        .from(authorProfiles)
        .innerJoin(users, eq(authorProfiles.userId, users.id))
        .where(isNull(authorProfiles.deletedAt)),
    ]);

  return {
    books: bookRows.map((b) => ({
      ...b,
      formats: formatRows.filter((f) => f.bookId === b.id),
      channelListings: listingRows.filter((l) => l.bookId === b.id),
    })),
    imprints: imprintRows,
    categories: categoryRows,
    channels: channelRows,
    authors: authorRows.map((a) => ({
      id: a.profile.id,
      userId: a.profile.userId,
      penName: a.profile.penName,
      userName: a.userName,
      userEmail: a.userEmail,
    })),
  };
}

export async function createAdminBook(input: {
  title: string;
  subtitle?: string | null;
  imprint: 'PUSTAKA' | 'KARYA';
  authorName: string;
  authorUserId?: number | null;
  category: string;
  isbn?: string | null;
  priceIdr: number;
  stock: number;
  pages: number;
  dimensions?: string | null;
  publishYear?: number;
  coverUrl?: string | null;
  ebookAssetId?: number | null;
  ebookUrl?: string | null;
  synopsis: string;
  tableOfContents?: string | null;
  previewExcerpt?: string | null;
  royaltyRatePct: number;
  isFeatured: boolean;
  isPublished: boolean;
}) {
  const slug = `${slugifyText(input.title)}-${crypto.randomBytes(2).toString('hex')}`;
  const [created] = await db
    .insert(books)
    .values({
      slug,
      title: input.title,
      subtitle: input.subtitle ?? null,
      imprint: input.imprint,
      authorName: input.authorName,
      authorUserId: input.authorUserId ?? null,
      category: input.category,
      isbn: input.isbn ?? null,
      priceIdr: input.priceIdr,
      stock: input.stock,
      pages: input.pages,
      dimensions: input.dimensions ?? '14 x 21 cm',
      publishYear: input.publishYear ?? new Date().getFullYear(),
      coverUrl: input.coverUrl ?? null,
      ebookAssetId: input.ebookAssetId ?? null,
      ebookUrl: input.ebookUrl ?? null,
      synopsis: input.synopsis,
      tableOfContents: input.tableOfContents ?? null,
      previewExcerpt: input.previewExcerpt ?? null,
      royaltyRatePct: input.royaltyRatePct,
      isFeatured: input.isFeatured,
      isPublished: input.isPublished,
    })
    .returning();

  // Create default PAPERBACK format + category link if matched
  await db.insert(bookFormats).values({
    bookId: created.id,
    formatType: 'PAPERBACK',
    isbn: created.isbn,
    priceIdr: created.priceIdr,
    dimensions: created.dimensions ?? '14 x 21 cm',
    isAvailable: true,
  });

  const [matchedCat] = await db
    .select()
    .from(categories)
    .where(eq(categories.name, input.category))
    .limit(1);
  if (matchedCat) {
    await db
      .insert(bookCategories)
      .values({ bookId: created.id, categoryId: matchedCat.id })
      .onConflictDoNothing();
  }

  return created;
}

export async function updateAdminBook(
  id: number,
  input: Partial<{
    title: string;
    subtitle: string | null;
    imprint: 'PUSTAKA' | 'KARYA';
    authorName: string;
    authorUserId: number | null;
    category: string;
    isbn: string | null;
    priceIdr: number;
    stock: number;
    pages: number;
    dimensions: string | null;
    publishYear: number;
    coverUrl: string | null;
    ebookAssetId: number | null;
    ebookUrl: string | null;
    synopsis: string;
    tableOfContents: string | null;
    previewExcerpt: string | null;
    royaltyRatePct: number;
    isFeatured: boolean;
    isPublished: boolean;
    deletedAt: Date | null;
  }>,
) {
  const [updated] = await db
    .update(books)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(books.id, id))
    .returning();
  return updated ?? null;
}

export async function archiveAdminBook(id: number) {
  const [updated] = await db
    .update(books)
    .set({
      deletedAt: new Date(),
      isPublished: false,
      updatedAt: new Date(),
    })
    .where(eq(books.id, id))
    .returning();
  return updated ?? null;
}

export async function replaceBookFormats(
  bookId: number,
  formats: Array<{
    formatType: string;
    isbn?: string | null;
    priceIdr: number;
    weightGrams?: number;
    dimensions?: string | null;
    isAvailable: boolean;
  }>,
) {
  return db.transaction(async (tx) => {
    await tx.delete(bookFormats).where(eq(bookFormats.bookId, bookId));
    if (formats.length === 0) return [];
    return tx
      .insert(bookFormats)
      .values(
        formats.map((f) => ({
          bookId,
          formatType: f.formatType,
          isbn: f.isbn ?? null,
          priceIdr: f.priceIdr,
          weightGrams: f.weightGrams ?? 350,
          dimensions: f.dimensions ?? '14 x 21 cm',
          isAvailable: f.isAvailable,
        })),
      )
      .returning();
  });
}

export async function replaceBookChannels(
  bookId: number,
  listings: Array<{
    channelId: string;
    externalUrl?: string | null;
    channelPriceIdr?: number | null;
    isListed: boolean;
  }>,
) {
  return db.transaction(async (tx) => {
    await tx
      .delete(bookChannelListings)
      .where(eq(bookChannelListings.bookId, bookId));
    if (listings.length === 0) return [];
    return tx
      .insert(bookChannelListings)
      .values(
        listings.map((l) => ({
          bookId,
          channelId: l.channelId,
          externalUrl: l.externalUrl ?? null,
          channelPriceIdr: l.channelPriceIdr ?? null,
          isListed: l.isListed,
        })),
      )
      .returning();
  });
}

export async function listImprints() {
  return db.select().from(imprints).orderBy(imprints.code);
}

export async function upsertImprint(
  input: {
    id?: string;
    code: string;
    name: string;
    tagline?: string | null;
    description: string;
    accentHex: string;
    isActive: boolean;
  },
) {
  if (input.id) {
    const [updated] = await db
      .update(imprints)
      .set({
        code: input.code.toUpperCase(),
        name: input.name,
        tagline: input.tagline ?? null,
        description: input.description,
        accentHex: input.accentHex,
        isActive: input.isActive,
        updatedAt: new Date(),
      })
      .where(eq(imprints.id, input.id))
      .returning();
    return updated ?? null;
  }
  const [created] = await db
    .insert(imprints)
    .values({
      code: input.code.toUpperCase(),
      name: input.name,
      tagline: input.tagline ?? null,
      description: input.description,
      accentHex: input.accentHex,
      isActive: input.isActive,
    })
    .returning();
  return created;
}

export async function archiveImprint(id: string) {
  const [updated] = await db
    .update(imprints)
    .set({ deletedAt: new Date(), isActive: false, updatedAt: new Date() })
    .where(eq(imprints.id, id))
    .returning();
  return updated ?? null;
}

export async function listBookCategories() {
  const [catRows, bookRows] = await Promise.all([
    db.select().from(categories).where(isNull(categories.deletedAt)).orderBy(categories.name),
    db.select({ category: books.category }).from(books).where(isNull(books.deletedAt)),
  ]);
  return catRows.map((c) => ({
    ...c,
    bookCount: bookRows.filter((b) => b.category === c.name).length,
  }));
}

export async function createOrUpdateCategory(input: {
  id?: string;
  name: string;
  slug?: string;
  description?: string | null;
}) {
  const slug = input.slug?.trim() ? slugifyText(input.slug) : slugifyText(input.name);
  if (input.id) {
    const [updated] = await db
      .update(categories)
      .set({
        name: input.name,
        slug,
        description: input.description ?? null,
        updatedAt: new Date(),
      })
      .where(eq(categories.id, input.id))
      .returning();
    return updated ?? null;
  }
  const [created] = await db
    .insert(categories)
    .values({
      name: input.name,
      slug,
      description: input.description ?? null,
    })
    .returning();
  return created;
}

export async function archiveCategory(id: string) {
  const [updated] = await db
    .update(categories)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(eq(categories.id, id))
    .returning();
  return updated ?? null;
}

export async function listAdminAuthors() {
  const [profiles, allBooks, allUsers] = await Promise.all([
    db
      .select({
        profile: authorProfiles,
        user: users,
      })
      .from(authorProfiles)
      .innerJoin(users, eq(authorProfiles.userId, users.id))
      .orderBy(desc(authorProfiles.createdAt)),
    db.select().from(books).where(isNull(books.deletedAt)),
    db
      .select({ id: users.id, name: users.name, email: users.email, role: users.role })
      .from(users)
      .where(isNull(users.deletedAt)),
  ]);

  return {
    authors: profiles.map((p) => ({
      ...p.profile,
      userName: p.user.name,
      userEmail: p.user.email,
      userRole: p.user.role,
      userIsActive: p.user.isActive,
      booksCount: allBooks.filter(
        (b) => b.authorUserId === p.user.id || b.authorName === p.profile.penName,
      ).length,
    })),
    candidateUsers: allUsers,
  };
}

export async function upsertAdminAuthor(input: {
  id?: string;
  userId?: number;
  penName: string;
  expertise?: string | null;
  biography?: string | null;
  affiliation?: string | null;
  avatarUrl?: string | null;
  royaltyBankName?: string | null;
  royaltyAccountNumber?: string | null;
  npwp?: string | null;
}) {
  const slug = slugifyText(input.penName);
  if (input.id) {
    const [updated] = await db
      .update(authorProfiles)
      .set({
        penName: input.penName,
        slug,
        expertise: input.expertise ?? null,
        biography: input.biography ?? null,
        affiliation: input.affiliation ?? null,
        avatarUrl: input.avatarUrl ?? null,
        royaltyBankName: input.royaltyBankName ?? null,
        royaltyAccountNumber: input.royaltyAccountNumber ?? null,
        npwp: input.npwp ?? null,
        updatedAt: new Date(),
      })
      .where(eq(authorProfiles.id, input.id))
      .returning();
    return updated ?? null;
  }

  if (!input.userId) {
    throw new Error('Pilih akun pengguna untuk profil penulis baru.');
  }

  const [created] = await db
    .insert(authorProfiles)
    .values({
      userId: input.userId,
      penName: input.penName,
      slug,
      expertise: input.expertise ?? null,
      biography: input.biography ?? null,
      affiliation: input.affiliation ?? null,
      avatarUrl: input.avatarUrl ?? null,
      royaltyBankName: input.royaltyBankName ?? null,
      royaltyAccountNumber: input.royaltyAccountNumber ?? null,
      npwp: input.npwp ?? null,
    })
    .returning();
  return created;
}

export async function archiveAdminAuthor(id: string) {
  const [updated] = await db
    .update(authorProfiles)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(eq(authorProfiles.id, id))
    .returning();
  return updated ?? null;
}

// ============================================================
// 3. SUBMISSIONS, CURATION, EDITORIAL & PRODUCTION
// ============================================================
export async function listSubmissionsAndEditorial() {
  const [msRows, subRows, revRows, decRows, assetRows] = await Promise.all([
    db
      .select({
        manuscript: manuscripts,
        authorName: users.name,
        authorEmail: users.email,
      })
      .from(manuscripts)
      .innerJoin(users, eq(manuscripts.authorUserId, users.id))
      .where(isNull(manuscripts.deletedAt))
      .orderBy(desc(manuscripts.createdAt)),
    db.select().from(submissions),
    db
      .select({
        review: editorialReviews,
        reviewerName: users.name,
      })
      .from(editorialReviews)
      .innerJoin(users, eq(editorialReviews.reviewerUserId, users.id))
      .orderBy(desc(editorialReviews.createdAt)),
    db
      .select({
        decision: editorialDecisions,
        deciderName: users.name,
      })
      .from(editorialDecisions)
      .innerJoin(users, eq(editorialDecisions.decidedByUserId, users.id))
      .orderBy(desc(editorialDecisions.decidedAt)),
    db.select().from(fileAssets).where(eq(fileAssets.entityType, 'MANUSCRIPT')),
  ]);

  return {
    submissions: msRows.map((row) => ({
      ...row.manuscript,
      authorName: row.authorName,
      authorEmail: row.authorEmail,
      submission:
        subRows.find((s) => s.manuscriptId === row.manuscript.id) ?? null,
      reviews: revRows
        .filter((r) => r.review.manuscriptId === row.manuscript.id)
        .map((r) => ({ ...r.review, reviewerName: r.reviewerName })),
      decisions: decRows
        .filter((d) => d.decision.manuscriptId === row.manuscript.id)
        .map((d) => ({ ...d.decision, deciderName: d.deciderName })),
      attachments: assetRows.filter((a) => a.entityId === row.manuscript.id),
    })),
  };
}

export async function addEditorialReview(
  manuscriptId: number,
  reviewerUserId: number,
  input: {
    originalityScore: number;
    structureScore: number;
    marketScore: number;
    reviewNotes: string;
  },
) {
  const overallScore = Math.round(
    (input.originalityScore + input.structureScore + input.marketScore) / 3,
  );
  return db.transaction(async (tx) => {
    const [ms] = await tx
      .select()
      .from(manuscripts)
      .where(eq(manuscripts.id, manuscriptId))
      .limit(1);
    if (!ms) return null;

    const [review] = await tx
      .insert(editorialReviews)
      .values({
        manuscriptId,
        reviewerUserId,
        originalityScore: input.originalityScore,
        structureScore: input.structureScore,
        marketScore: input.marketScore,
        overallScore,
        reviewNotes: input.reviewNotes,
      })
      .returning();

    if (ms.status === 'SUBMITTED') {
      await tx
        .update(manuscripts)
        .set({ status: 'IN_REVIEW', updatedAt: new Date() })
        .where(eq(manuscripts.id, manuscriptId));
      await tx
        .update(submissions)
        .set({ currentStage: 'IN_REVIEW', updatedAt: new Date() })
        .where(eq(submissions.manuscriptId, manuscriptId));
    }

    return review;
  });
}

export async function evaluateAdminManuscript(
  manuscriptId: number,
  actorUserId: number,
  input: {
    grade: ManuscriptGrade;
    editorialScore: number;
    editorialNotes: string;
    createPublishingContract: boolean;
  },
) {
  const transition = evaluateManuscriptTransition(input.grade);
  return db.transaction(async (tx) => {
    const [ms] = await tx
      .select()
      .from(manuscripts)
      .where(eq(manuscripts.id, manuscriptId))
      .limit(1);
    if (!ms) return null;

    const [updated] = await tx
      .update(manuscripts)
      .set({
        grade: input.grade,
        status: transition.status,
        authorConsentStatus: transition.authorConsentStatus,
        editorialScore: input.editorialScore,
        editorialNotes: input.editorialNotes,
        publicEditorNotes: input.editorialNotes,
        evaluatedByUserId: actorUserId,
        evaluatedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(manuscripts.id, manuscriptId))
      .returning();

    await tx
      .update(submissions)
      .set({ currentStage: transition.status, updatedAt: new Date() })
      .where(eq(submissions.manuscriptId, manuscriptId));

    await tx.insert(manuscriptStatusHistory).values({
      manuscriptId,
      fromStatus: ms.status,
      toStatus: transition.status,
      actorUserId,
      actorLabel: 'Dewan Editorial',
      note: input.editorialNotes,
    });

    await tx.insert(editorialDecisions).values({
      manuscriptId,
      decidedByUserId: actorUserId,
      grade: input.grade,
      decisionSummary: input.editorialNotes,
      requiresAuthorConsent: input.grade === 'B',
      authorConsentStatus: transition.authorConsentStatus,
    });

    if (input.grade === 'A' && input.createPublishingContract) {
      await tx.insert(contracts).values({
        code: makeCode('CTR-PST'),
        type: 'PUBLISHING_PUSTAKA',
        userId: ms.authorUserId,
        manuscriptId: ms.id,
        title: `Kontrak Penerbitan Limena Pustaka: ${ms.title}`,
        termsSummary:
          'Penerbitan penuh oleh Limena Pustaka dengan royalti 15% dari harga jual bersih.',
        royaltyPct: 15,
        status: 'ACTIVE',
        signedAt: new Date(),
      });

      await tx.insert(productionJobs).values({
        code: makeCode('PRD'),
        title: ms.title,
        imprint: 'PUSTAKA',
        manuscriptId: ms.id,
        ownerUserId: ms.authorUserId,
        stage: 'EDITING',
        progressPct: getProductionProgress('EDITING'),
        notes: 'Masuk jalur produksi resmi Limena Pustaka.',
      });
    }

    await tx.insert(notifications).values({
      userId: ms.authorUserId,
      title: `Hasil Kurasi Naskah: Grade ${input.grade}`,
      message:
        input.grade === 'B'
          ? `Naskah "${ms.title}" memperoleh Grade B. Silakan tinjau penawaran pengembangan di Portal Penulis.`
          : `Naskah "${ms.title}" telah dievaluasi dengan hasil Grade ${input.grade}.`,
      linkPath: '/portal-penulis',
    });

    return updated;
  });
}

export async function archiveManuscript(id: number) {
  const [updated] = await db
    .update(manuscripts)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(eq(manuscripts.id, id))
    .returning();
  return updated ?? null;
}

export async function listProductionAndTasks() {
  const [jobs, tasks, allUsers] = await Promise.all([
    db
      .select({
        job: productionJobs,
        ownerName: users.name,
        ownerEmail: users.email,
      })
      .from(productionJobs)
      .innerJoin(users, eq(productionJobs.ownerUserId, users.id))
      .where(isNull(productionJobs.deletedAt))
      .orderBy(desc(productionJobs.updatedAt)),
    db.select().from(productionTasks).orderBy(productionTasks.createdAt),
    db
      .select({ id: users.id, name: users.name, role: users.role })
      .from(users)
      .where(isNull(users.deletedAt)),
  ]);

  const userNameMap = new Map(allUsers.map((u) => [u.id, u.name]));

  return {
    jobs: jobs.map((j) => {
      const stageWorkflow = ensureStageWorkflow(
        j.job.stageWorkflow as ProductionStageState[] | null,
        j.job.stage,
        j.job.ownerUserId,
        j.ownerName,
      );
      return {
        ...j.job,
        ownerName: j.ownerName,
        ownerEmail: j.ownerEmail,
        stageWorkflow,
        tasks: tasks
          .filter((t) => t.productionJobId === j.job.id)
          .map((t) => ({
            ...t,
            assigneeName: t.assigneeUserId
              ? userNameMap.get(t.assigneeUserId) ?? null
              : null,
            comments: Array.isArray(t.comments) ? t.comments : [],
          })),
      };
    }),
    staffOptions: allUsers.filter(
      (u) => u.role === 'ADMIN' || u.role === 'EDITOR',
    ),
  };
}

export async function createProductionJob(input: {
  title: string;
  imprint: 'PUSTAKA' | 'KARYA';
  ownerUserId: number;
  stage: ProductionStage | ProductionWorkflowStageKey;
  isbnAssigned?: string | null;
  printRun?: number | null;
  notes?: string | null;
  actorName?: string;
}) {
  const [owner] = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.id, input.ownerUserId))
    .limit(1);

  const stageWorkflow = ensureStageWorkflow(
    null,
    input.stage,
    input.ownerUserId,
    owner?.name ?? null,
  );
  const progressPct = computeWorkflowProgress(stageWorkflow);
  const activeStage = deriveActiveWorkflowStage(stageWorkflow);

  if (stageWorkflow[0]) {
    stageWorkflow[0].activityHistory = [
      {
        id: crypto.randomUUID(),
        action: 'PROJECT_CREATED',
        actorName: input.actorName || owner?.name || 'Admin',
        detail: `Proyek produksi dibuat pada tahap awal ${activeStage}.`,
        createdAt: new Date().toISOString(),
      },
    ];
  }

  const [created] = await db
    .insert(productionJobs)
    .values({
      code: makeCode('PRD'),
      title: input.title,
      imprint: input.imprint,
      ownerUserId: input.ownerUserId,
      stage: activeStage,
      progressPct,
      stageWorkflow,
      isbnAssigned: input.isbnAssigned ?? null,
      printRun: input.printRun ?? null,
      notes: input.notes ?? null,
    })
    .returning();
  return created;
}

export async function updateProductionJob(
  id: number,
  input: Partial<{
    stage: ProductionStage | ProductionWorkflowStageKey;
    isbnAssigned: string | null;
    printRun: number | null;
    targetPublishDate: string | null;
    notes: string | null;
  }>,
) {
  const payload: Record<string, unknown> = { ...input, updatedAt: new Date() };
  if (input.stage) {
    payload.progressPct = getProductionProgress(input.stage as ProductionStage);
  }
  const [updated] = await db
    .update(productionJobs)
    .set(payload)
    .where(eq(productionJobs.id, id))
    .returning();
  return updated ?? null;
}

export async function updateProductionStage(
  jobId: number,
  stageKey: ProductionWorkflowStageKey,
  input: {
    picUserId?: number | null;
    deadline?: string | null;
    status?: WorkflowStageStatus;
    notes?: string;
    approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
    approvalNote?: string | null;
    commentBody?: string | null;
    attachFile?: {
      fileAssetId?: number | null;
      name: string;
      url: string;
    } | null;
    actorName: string;
  },
) {
  const [job] = await db
    .select()
    .from(productionJobs)
    .where(and(eq(productionJobs.id, jobId), isNull(productionJobs.deletedAt)))
    .limit(1);
  if (!job) return null;

  const [owner] = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.id, job.ownerUserId))
    .limit(1);

  const workflow = ensureStageWorkflow(
    job.stageWorkflow as ProductionStageState[] | null,
    job.stage,
    job.ownerUserId,
    owner?.name ?? null,
  );
  const target = workflow.find((s) => s.key === stageKey);
  if (!target) return null;

  const nowIso = new Date().toISOString();
  const changes: string[] = [];

  if (input.picUserId !== undefined) {
    if (input.picUserId === null) {
      target.picUserId = null;
      target.picName = null;
      changes.push('PIC dikosongkan');
    } else {
      const [pic] = await db
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(eq(users.id, input.picUserId))
        .limit(1);
      target.picUserId = pic?.id ?? input.picUserId;
      target.picName = pic?.name ?? null;
      changes.push(`PIC diubah ke ${pic?.name ?? `#${input.picUserId}`}`);
    }
  }

  if (input.deadline !== undefined) {
    target.deadline = input.deadline || null;
    changes.push(
      target.deadline ? `Deadline ditetapkan: ${target.deadline}` : 'Deadline dihapus',
    );
  }

  if (input.status !== undefined) {
    target.status = input.status;
    changes.push(`Status diubah ke ${input.status}`);
  }

  if (input.notes !== undefined) {
    target.notes = input.notes;
    changes.push('Catatan diperbarui');
  }

  if (input.approvalStatus !== undefined) {
    target.approval = {
      status: input.approvalStatus,
      approvedBy: input.actorName,
      note: input.approvalNote ?? null,
      decidedAt: nowIso,
    };
    if (input.approvalStatus === 'APPROVED' && target.status !== 'COMPLETED') {
      target.status = 'APPROVED';
    } else if (input.approvalStatus === 'REJECTED') {
      target.status = 'REVISION';
    }
    changes.push(`Persetujuan: ${input.approvalStatus}`);
  }

  if (input.commentBody && input.commentBody.trim()) {
    target.comments.push({
      id: crypto.randomUUID(),
      authorName: input.actorName,
      body: input.commentBody.trim(),
      createdAt: nowIso,
    });
    changes.push('Menambahkan komentar');
  }

  if (input.attachFile && input.attachFile.name && input.attachFile.url) {
    target.files.push({
      id: crypto.randomUUID(),
      fileAssetId: input.attachFile.fileAssetId ?? null,
      name: input.attachFile.name,
      url: input.attachFile.url,
      uploadedBy: input.actorName,
      uploadedAt: nowIso,
    });
    changes.push(`Mengunggah file: ${input.attachFile.name}`);
  }

  if (changes.length > 0) {
    target.activityHistory.unshift({
      id: crypto.randomUUID(),
      action: 'STAGE_UPDATED',
      actorName: input.actorName,
      detail: changes.join('; '),
      createdAt: nowIso,
    });
  }

  const nextProgress = computeWorkflowProgress(workflow);
  const nextStage = deriveActiveWorkflowStage(workflow);

  const [updated] = await db
    .update(productionJobs)
    .set({
      stage: nextStage,
      progressPct: nextProgress,
      stageWorkflow: workflow,
      publicationStatus:
        nextStage === 'DISTRIBUTION' && target.status === 'COMPLETED'
          ? 'PUBLISHED'
          : job.publicationStatus,
      updatedAt: new Date(),
    })
    .where(eq(productionJobs.id, jobId))
    .returning();

  return updated ?? null;
}

export async function addProductionTask(
  productionJobId: number,
  input: {
    stage: string;
    title: string;
    assigneeUserId?: number | null;
    dueDate?: string | null;
    description?: string | null;
    fileAssetId?: number | null;
    fileName?: string | null;
    fileUrl?: string | null;
  },
) {
  const [task] = await db
    .insert(productionTasks)
    .values({
      productionJobId,
      stage: input.stage,
      title: input.title,
      assigneeUserId: input.assigneeUserId ?? null,
      dueDate: input.dueDate ?? null,
      description: input.description ?? null,
      fileAssetId: input.fileAssetId ?? null,
      fileName: input.fileName ?? null,
      fileUrl: input.fileUrl ?? null,
      comments: [],
      status: 'TODO',
    })
    .returning();
  return task;
}

export async function updateProductionTask(
  taskId: string,
  input: {
    status?: 'TODO' | 'IN_PROGRESS' | 'DONE';
    title?: string;
    assigneeUserId?: number | null;
    dueDate?: string | null;
    description?: string | null;
    fileAssetId?: number | null;
    fileName?: string | null;
    fileUrl?: string | null;
  },
) {
  const [updated] = await db
    .update(productionTasks)
    .set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.assigneeUserId !== undefined
        ? { assigneeUserId: input.assigneeUserId }
        : {}),
      ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
      ...(input.description !== undefined
        ? { description: input.description }
        : {}),
      ...(input.fileAssetId !== undefined
        ? { fileAssetId: input.fileAssetId }
        : {}),
      ...(input.fileName !== undefined ? { fileName: input.fileName } : {}),
      ...(input.fileUrl !== undefined ? { fileUrl: input.fileUrl } : {}),
      ...(input.status
        ? {
            status: input.status,
            completedAt: input.status === 'DONE' ? new Date() : null,
          }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(productionTasks.id, taskId))
    .returning();
  return updated ?? null;
}

export async function addProductionTaskComment(
  taskId: string,
  input: { authorName: string; body: string },
) {
  const [existing] = await db
    .select()
    .from(productionTasks)
    .where(eq(productionTasks.id, taskId))
    .limit(1);
  if (!existing) return null;

  const comments = Array.isArray(existing.comments) ? [...existing.comments] : [];
  comments.push({
    id: crypto.randomUUID(),
    authorName: input.authorName,
    body: input.body.trim(),
    createdAt: new Date().toISOString(),
  });

  const [updated] = await db
    .update(productionTasks)
    .set({ comments, updatedAt: new Date() })
    .where(eq(productionTasks.id, taskId))
    .returning();
  return updated ?? null;
}

export async function deleteProductionTask(taskId: string) {
  const [deleted] = await db
    .delete(productionTasks)
    .where(eq(productionTasks.id, taskId))
    .returning();
  return deleted ?? null;
}

// ============================================================
// 4. SERVICES, QUOTATIONS, CLIENT PROJECTS & CONTRACTS
// ============================================================
export async function listServicesAndPackages() {
  const [services, packages] = await Promise.all([
    db.select().from(servicesCatalog).orderBy(servicesCatalog.id),
    db.select().from(servicePackages).orderBy(servicePackages.priceIdr),
  ]);
  return {
    services: services.map((s) => ({
      ...s,
      packages: packages.filter((p) => p.serviceId === s.id),
    })),
  };
}

export async function upsertService(input: {
  id?: number;
  code: string;
  name: string;
  category: string;
  summary: string;
  deliverables: string;
  basePriceIdr: number;
  estimatedDays: number;
  isActive: boolean;
}) {
  if (input.id) {
    const [updated] = await db
      .update(servicesCatalog)
      .set({
        code: input.code.toUpperCase(),
        name: input.name,
        category: input.category,
        summary: input.summary,
        deliverables: input.deliverables,
        basePriceIdr: input.basePriceIdr,
        estimatedDays: input.estimatedDays,
        isActive: input.isActive,
        updatedAt: new Date(),
      })
      .where(eq(servicesCatalog.id, input.id))
      .returning();
    return updated ?? null;
  }

  const slug = `${slugifyText(input.name)}-${crypto.randomBytes(2).toString('hex')}`;
  const [created] = await db
    .insert(servicesCatalog)
    .values({
      slug,
      code: input.code.toUpperCase(),
      name: input.name,
      category: input.category,
      summary: input.summary,
      deliverables: input.deliverables,
      basePriceIdr: input.basePriceIdr,
      estimatedDays: input.estimatedDays,
      isActive: input.isActive,
    })
    .returning();
  return created;
}

export async function upsertServicePackage(input: {
  id?: string;
  serviceId: number;
  code: string;
  name: string;
  tier: string;
  priceIdr: number;
  turnaroundDays: number;
  featuresSummary: string;
  isActive: boolean;
}) {
  if (input.id) {
    const [updated] = await db
      .update(servicePackages)
      .set({
        code: input.code.toUpperCase(),
        name: input.name,
        tier: input.tier,
        priceIdr: input.priceIdr,
        turnaroundDays: input.turnaroundDays,
        featuresSummary: input.featuresSummary,
        isActive: input.isActive,
        updatedAt: new Date(),
      })
      .where(eq(servicePackages.id, input.id))
      .returning();
    return updated ?? null;
  }
  const [created] = await db
    .insert(servicePackages)
    .values({
      serviceId: input.serviceId,
      code: input.code.toUpperCase(),
      name: input.name,
      tier: input.tier,
      priceIdr: input.priceIdr,
      turnaroundDays: input.turnaroundDays,
      featuresSummary: input.featuresSummary,
      isActive: input.isActive,
    })
    .returning();
  return created;
}

export async function deleteServicePackage(id: string) {
  const [deleted] = await db
    .delete(servicePackages)
    .where(eq(servicePackages.id, id))
    .returning();
  return deleted ?? null;
}

export async function listQuotationsAndRequests() {
  const [requests, quoRows, itemRows] = await Promise.all([
    db
      .select({
        request: serviceRequests,
        serviceName: servicesCatalog.name,
        basePriceIdr: servicesCatalog.basePriceIdr,
        customerName: users.name,
        customerEmail: users.email,
      })
      .from(serviceRequests)
      .innerJoin(servicesCatalog, eq(serviceRequests.serviceId, servicesCatalog.id))
      .innerJoin(users, eq(serviceRequests.customerUserId, users.id))
      .where(isNull(serviceRequests.deletedAt))
      .orderBy(desc(serviceRequests.createdAt)),
    db.select().from(quotations).orderBy(desc(quotations.createdAt)),
    db.select().from(quotationItems),
  ]);

  return {
    serviceRequests: requests.map((r) => {
      const requestQuotations = quoRows
        .filter((q) => q.serviceRequestId === r.request.id)
        .map((q) => ({
          ...q,
          items: itemRows.filter((it) => it.quotationId === q.id),
        }));
      return {
        ...r.request,
        serviceName: r.serviceName,
        basePriceIdr: r.basePriceIdr,
        customerName: r.customerName,
        customerEmail: r.customerEmail,
        quotations: requestQuotations,
      };
    }),
    quotations: quoRows.map((q) => {
      const reqMatch = requests.find((r) => r.request.id === q.serviceRequestId);
      return {
        ...q,
        projectTitle: reqMatch?.request.projectTitle ?? '-',
        requestCode: reqMatch?.request.code ?? '-',
        customerName: reqMatch?.customerName ?? '-',
        items: itemRows.filter((it) => it.quotationId === q.id),
      };
    }),
  };
}

export async function createQuotationForRequest(input: {
  serviceRequestId: number;
  amountIdr: number;
  estimatedDays: number;
  scopeSummary: string;
  validDays?: number;
  items?: Array<{ description: string; quantity: number; unitPriceIdr: number }>;
}) {
  return db.transaction(async (tx) => {
    const [sr] = await tx
      .select()
      .from(serviceRequests)
      .where(eq(serviceRequests.id, input.serviceRequestId))
      .limit(1);
    if (!sr) return null;

    const computedAmount =
      input.items && input.items.length > 0
        ? input.items.reduce(
            (sum, it) => sum + it.quantity * it.unitPriceIdr,
            0,
          )
        : input.amountIdr;

    const [quo] = await tx
      .insert(quotations)
      .values({
        code: makeCode('QUO'),
        serviceRequestId: sr.id,
        amountIdr: computedAmount,
        estimatedDays: input.estimatedDays,
        scopeSummary: input.scopeSummary,
        validUntil: futureDateIso(input.validDays ?? 14),
        status: 'SENT',
      })
      .returning();

    if (input.items && input.items.length > 0) {
      await tx.insert(quotationItems).values(
        input.items.map((it) => ({
          quotationId: quo.id,
          description: it.description,
          quantity: it.quantity,
          unitPriceIdr: it.unitPriceIdr,
          subtotalIdr: it.quantity * it.unitPriceIdr,
        })),
      );
    }

    await tx
      .update(serviceRequests)
      .set({ status: 'QUOTED', updatedAt: new Date() })
      .where(eq(serviceRequests.id, sr.id));

    await tx.insert(notifications).values({
      userId: sr.customerUserId,
      title: `Quotation Baru: ${quo.code}`,
      message: `Penawaran biaya sebesar Rp ${computedAmount.toLocaleString('id-ID')} untuk "${sr.projectTitle}" siap ditinjau.`,
      linkPath: '/portal-pelanggan',
    });

    return quo;
  });
}

export async function issueContractAndInvoiceForRequest(serviceRequestId: number) {
  return db.transaction(async (tx) => {
    const [sr] = await tx
      .select()
      .from(serviceRequests)
      .where(eq(serviceRequests.id, serviceRequestId))
      .limit(1);
    if (!sr) return null;

    const [approvedQuo] = await tx
      .select()
      .from(quotations)
      .where(
        and(
          eq(quotations.serviceRequestId, sr.id),
          eq(quotations.status, 'APPROVED'),
        ),
      )
      .orderBy(desc(quotations.createdAt))
      .limit(1);

    const amountIdr = approvedQuo?.amountIdr ?? 5000000;

    const [contract] = await tx
      .insert(contracts)
      .values({
        code: makeCode('CTR-KRY'),
        type: 'SERVICE_KARYA',
        userId: sr.customerUserId,
        serviceRequestId: sr.id,
        title: `Kontrak Layanan Limena Karya: ${sr.projectTitle}`,
        termsSummary:
          approvedQuo?.scopeSummary ??
          'Lingkup layanan pengembangan dan penerbitan profesional Limena Karya.',
        totalValueIdr: amountIdr,
        status: 'ACTIVE',
        signedAt: new Date(),
      })
      .returning();

    const [invoice] = await tx
      .insert(invoices)
      .values({
        code: makeCode('INV'),
        userId: sr.customerUserId,
        sourceType: 'KARYA_SERVICE',
        serviceRequestId: sr.id,
        amountIdr,
        status: 'UNPAID',
        dueDate: futureDateIso(7),
      })
      .returning();

    await tx
      .insert(clientProjects)
      .values({
        code: makeCode('PRJ'),
        serviceRequestId: sr.id,
        customerUserId: sr.customerUserId,
        title: sr.projectTitle,
        status: 'ACTIVE',
        startedAt: new Date(),
      })
      .onConflictDoNothing();

    await tx
      .update(serviceRequests)
      .set({ status: 'INVOICED', updatedAt: new Date() })
      .where(eq(serviceRequests.id, sr.id));

    return { contract, invoice };
  });
}

export async function listClientProjectsAndContracts() {
  const [projects, contractRows] = await Promise.all([
    db
      .select({
        project: clientProjects,
        customerName: users.name,
        customerEmail: users.email,
        requestCode: serviceRequests.code,
        requestStatus: serviceRequests.status,
      })
      .from(clientProjects)
      .innerJoin(users, eq(clientProjects.customerUserId, users.id))
      .innerJoin(
        serviceRequests,
        eq(clientProjects.serviceRequestId, serviceRequests.id),
      )
      .orderBy(desc(clientProjects.createdAt)),
    db
      .select({
        contract: contracts,
        partyName: users.name,
        partyEmail: users.email,
      })
      .from(contracts)
      .innerJoin(users, eq(contracts.userId, users.id))
      .where(isNull(contracts.deletedAt))
      .orderBy(desc(contracts.createdAt)),
  ]);

  return {
    projects: projects.map((p) => ({
      ...p.project,
      customerName: p.customerName,
      customerEmail: p.customerEmail,
      requestCode: p.requestCode,
      requestStatus: p.requestStatus,
    })),
    contracts: contractRows.map((c) => ({
      ...c.contract,
      partyName: c.partyName,
      partyEmail: c.partyEmail,
    })),
  };
}

export async function updateClientProjectStatus(id: string, status: string) {
  const [updated] = await db
    .update(clientProjects)
    .set({
      status,
      ...(status === 'COMPLETED' ? { completedAt: new Date() } : {}),
      updatedAt: new Date(),
    })
    .where(eq(clientProjects.id, id))
    .returning();
  return updated ?? null;
}

export async function updateContractStatus(id: number, status: string) {
  const [updated] = await db
    .update(contracts)
    .set({ status, updatedAt: new Date() })
    .where(eq(contracts.id, id))
    .returning();
  return updated ?? null;
}

// ============================================================
// 5. ORDERS, SHIPMENTS, PAYMENTS, SALES, MARKETPLACE & ROYALTIES
// ============================================================
export async function listOrdersAndShipments() {
  const [orderRows, itemRows, shipmentRows, invRows] = await Promise.all([
    db
      .select({
        order: orders,
        customerName: users.name,
        customerEmail: users.email,
      })
      .from(orders)
      .innerJoin(users, eq(orders.userId, users.id))
      .where(isNull(orders.deletedAt))
      .orderBy(desc(orders.createdAt)),
    db
      .select({
        item: orderItems,
        bookTitle: books.title,
      })
      .from(orderItems)
      .innerJoin(books, eq(orderItems.bookId, books.id)),
    db.select().from(shipments),
    db.select().from(invoices).where(isNull(invoices.deletedAt)),
  ]);

  return {
    orders: orderRows.map((o) => ({
      ...o.order,
      customerName: o.customerName,
      customerEmail: o.customerEmail,
      items: itemRows
        .filter((it) => it.item.orderId === o.order.id)
        .map((it) => ({ ...it.item, bookTitle: it.bookTitle })),
      shipment: shipmentRows.find((s) => s.orderId === o.order.id) ?? null,
      invoice: invRows.find((i) => i.orderId === o.order.id) ?? null,
    })),
  };
}

export async function upsertOrderShipment(
  orderId: number,
  input: {
    courier: string;
    trackingNumber?: string | null;
    status: 'PREPARING' | 'SHIPPED' | 'DELIVERED';
  },
) {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(shipments)
      .where(eq(shipments.orderId, orderId))
      .limit(1);

    let shipment;
    if (existing) {
      const [updated] = await tx
        .update(shipments)
        .set({
          courier: input.courier,
          trackingNumber: input.trackingNumber ?? existing.trackingNumber,
          status: input.status,
          ...(input.status === 'SHIPPED' && !existing.shippedAt
            ? { shippedAt: new Date() }
            : {}),
          ...(input.status === 'DELIVERED' && !existing.deliveredAt
            ? { deliveredAt: new Date() }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(shipments.id, existing.id))
        .returning();
      shipment = updated;
    } else {
      const [created] = await tx
        .insert(shipments)
        .values({
          orderId,
          courier: input.courier,
          trackingNumber: input.trackingNumber ?? null,
          status: input.status,
          shippedAt: input.status === 'SHIPPED' ? new Date() : null,
          deliveredAt: input.status === 'DELIVERED' ? new Date() : null,
        })
        .returning();
      shipment = created;
    }

    const orderStatus =
      input.status === 'DELIVERED'
        ? 'DELIVERED'
        : input.status === 'SHIPPED'
          ? 'SHIPPED'
          : 'PAID';
    await tx
      .update(orders)
      .set({ status: orderStatus, updatedAt: new Date() })
      .where(eq(orders.id, orderId));

    return shipment;
  });
}

export async function listPaymentsAndInvoices() {
  const [invRows, payRows, eventRows] = await Promise.all([
    db
      .select({
        invoice: invoices,
        customerName: users.name,
        customerEmail: users.email,
      })
      .from(invoices)
      .innerJoin(users, eq(invoices.userId, users.id))
      .where(isNull(invoices.deletedAt))
      .orderBy(desc(invoices.createdAt)),
    db.select().from(payments).orderBy(desc(payments.createdAt)),
    db.select().from(paymentEvents).orderBy(desc(paymentEvents.createdAt)),
  ]);

  return {
    invoices: invRows.map((row) => {
      const relatedPayments = payRows
        .filter((p) => p.invoiceId === row.invoice.id)
        .map((p) => ({
          ...p,
          events: eventRows.filter((e) => e.paymentId === p.id),
        }));
      return {
        ...row.invoice,
        customerName: row.customerName,
        customerEmail: row.customerEmail,
        payments: relatedPayments,
      };
    }),
  };
}

export async function verifyAdminInvoicePayment(
  invoiceId: number,
  actorUserId: number,
  decision: 'APPROVE' | 'REJECT',
  notes?: string,
) {
  return db.transaction(async (tx) => {
    const [inv] = await tx
      .select()
      .from(invoices)
      .where(eq(invoices.id, invoiceId))
      .limit(1);
    if (!inv) return null;

    if (decision === 'REJECT') {
      const [updated] = await tx
        .update(invoices)
        .set({ status: 'REJECTED', updatedAt: new Date() })
        .where(eq(invoices.id, invoiceId))
        .returning();

      await tx
        .update(payments)
        .set({ status: 'REJECTED', updatedAt: new Date() })
        .where(eq(payments.invoiceId, invoiceId));

      return updated;
    }

    const [updated] = await tx
      .update(invoices)
      .set({
        status: 'PAID',
        paidAt: inv.paidAt ?? new Date(),
        verifiedByUserId: actorUserId,
        verifiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(invoices.id, invoiceId))
      .returning();

    const payList = await tx
      .update(payments)
      .set({
        status: 'VERIFIED',
        verifiedByUserId: actorUserId,
        verifiedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(payments.invoiceId, invoiceId))
      .returning();

    for (const p of payList) {
      await tx.insert(paymentEvents).values({
        paymentId: p.id,
        eventType: 'VERIFIED',
        actorUserId,
        notes: notes || 'Pembayaran diverifikasi lunas oleh Administrator.',
      });
    }

    if (inv.sourceType === 'KARYA_SERVICE' && inv.serviceRequestId) {
      const [sr] = await tx
        .select()
        .from(serviceRequests)
        .where(eq(serviceRequests.id, inv.serviceRequestId))
        .limit(1);
      if (sr) {
        await tx
          .update(serviceRequests)
          .set({ status: 'PAID', updatedAt: new Date() })
          .where(eq(serviceRequests.id, sr.id));

        const [existingJob] = await tx
          .select()
          .from(productionJobs)
          .where(eq(productionJobs.serviceRequestId, sr.id))
          .limit(1);

        if (!existingJob) {
          await tx.insert(productionJobs).values({
            code: makeCode('PRD-KRY'),
            title: sr.projectTitle,
            imprint: 'KARYA',
            serviceRequestId: sr.id,
            ownerUserId: sr.customerUserId,
            stage: 'EDITING',
            progressPct: getProductionProgress('EDITING'),
            notes: 'Produksi Limena Karya dimulai setelah pelunasan invoice.',
          });
        }
      }
    }

    if (inv.sourceType === 'BOOK_ORDER' && inv.orderId) {
      await tx
        .update(orders)
        .set({ status: 'PAID', updatedAt: new Date() })
        .where(eq(orders.id, inv.orderId));

      const items = await tx
        .select({ item: orderItems, book: books })
        .from(orderItems)
        .innerJoin(books, eq(orderItems.bookId, books.id))
        .where(eq(orderItems.orderId, inv.orderId));

      const existingRoyalty = await tx
        .select()
        .from(royaltyLedger)
        .where(eq(royaltyLedger.orderId, inv.orderId))
        .limit(1);

      if (existingRoyalty.length === 0) {
        const periodMonth = new Date().toISOString().slice(0, 7);
        for (const row of items) {
          await tx
            .update(books)
            .set({
              stock: Math.max(0, row.book.stock - row.item.quantity),
              salesCount: row.book.salesCount + row.item.quantity,
              updatedAt: new Date(),
            })
            .where(eq(books.id, row.book.id));

          await tx.insert(inventoryMovements).values({
            bookId: row.book.id,
            movementType: 'ORDER_OUT',
            quantityDelta: -row.item.quantity,
            referenceCode: inv.code,
          });

          const royaltyAmount = calculateRoyaltyAmount(
            row.item.subtotalIdr,
            row.book.royaltyRatePct,
          );
          await tx.insert(royaltyLedger).values({
            bookId: row.book.id,
            authorUserId: row.book.authorUserId ?? null,
            orderId: inv.orderId,
            periodMonth,
            unitsSold: row.item.quantity,
            grossRevenueIdr: row.item.subtotalIdr,
            royaltyPct: row.book.royaltyRatePct,
            royaltyAmountIdr: royaltyAmount,
            payoutStatus: 'ACCRUED',
          });
        }
      }
    }

    await tx.insert(notifications).values({
      userId: inv.userId,
      title: `Invoice ${inv.code} Lunas`,
      message: 'Pembayaran Anda telah diverifikasi oleh tim keuangan LIMENA.',
      linkPath:
        inv.sourceType === 'KARYA_SERVICE' ? '/portal-pelanggan' : '/buku',
    });

    return updated;
  });
}

export async function listSalesAndMarketplaceData() {
  const [channels, mpOrders, listings, allBooks, directOrders] = await Promise.all([
    db.select().from(salesChannels).orderBy(salesChannels.name),
    db
      .select({
        mpOrder: marketplaceOrders,
        channelName: salesChannels.name,
        channelCode: salesChannels.code,
        bookTitle: books.title,
      })
      .from(marketplaceOrders)
      .innerJoin(salesChannels, eq(marketplaceOrders.channelId, salesChannels.id))
      .innerJoin(books, eq(marketplaceOrders.bookId, books.id))
      .orderBy(desc(marketplaceOrders.createdAt)),
    db
      .select({
        listing: bookChannelListings,
        bookTitle: books.title,
        channelName: salesChannels.name,
      })
      .from(bookChannelListings)
      .innerJoin(books, eq(bookChannelListings.bookId, books.id))
      .innerJoin(salesChannels, eq(bookChannelListings.channelId, salesChannels.id)),
    db.select().from(books).where(isNull(books.deletedAt)),
    db.select().from(orders).where(isNull(orders.deletedAt)),
  ]);

  const directRevenueIdr = directOrders
    .filter((o) => ['PAID', 'SHIPPED', 'DELIVERED'].includes(o.status))
    .reduce((sum, o) => sum + o.totalIdr, 0);
  const marketplaceRevenueIdr = mpOrders.reduce(
    (sum, m) => sum + m.mpOrder.grossAmountIdr,
    0,
  );
  const totalUnitsSold = allBooks.reduce((sum, b) => sum + b.salesCount, 0);

  return {
    summary: {
      directRevenueIdr,
      marketplaceRevenueIdr,
      combinedBookSalesIdr: directRevenueIdr + marketplaceRevenueIdr,
      totalUnitsSold,
      activeChannelsCount: channels.filter((c) => c.isActive).length,
    },
    channels,
    marketplaceOrders: mpOrders.map((m) => ({
      ...m.mpOrder,
      channelName: m.channelName,
      channelCode: m.channelCode,
      bookTitle: m.bookTitle,
    })),
    listings: listings.map((l) => ({
      ...l.listing,
      bookTitle: l.bookTitle,
      channelName: l.channelName,
    })),
    books: allBooks.map((b) => ({
      id: b.id,
      title: b.title,
      imprint: b.imprint,
      priceIdr: b.priceIdr,
      salesCount: b.salesCount,
      stock: b.stock,
    })),
    adapters: listMarketplaceAdapterStatuses(),
  };
}

export async function upsertSalesChannel(input: {
  id?: string;
  code: string;
  name: string;
  channelType: string;
  commissionPct: number;
  isActive: boolean;
}) {
  if (input.id) {
    const [updated] = await db
      .update(salesChannels)
      .set({
        code: input.code.toUpperCase(),
        name: input.name,
        channelType: input.channelType,
        commissionPct: input.commissionPct,
        isActive: input.isActive,
        updatedAt: new Date(),
      })
      .where(eq(salesChannels.id, input.id))
      .returning();
    return updated ?? null;
  }
  const [created] = await db
    .insert(salesChannels)
    .values({
      code: input.code.toUpperCase(),
      name: input.name,
      channelType: input.channelType,
      commissionPct: input.commissionPct,
      isActive: input.isActive,
    })
    .returning();
  return created;
}

export async function upsertBookChannelListing(input: {
  id?: string;
  bookId: number;
  channelId: string;
  externalUrl?: string | null;
  channelPriceIdr?: number | null;
  isListed: boolean;
}) {
  const safeUrl =
    input.externalUrl && isSafeExternalUrl(input.externalUrl)
      ? input.externalUrl.trim()
      : null;

  if (input.id) {
    const [updated] = await db
      .update(bookChannelListings)
      .set({
        externalUrl: safeUrl,
        channelPriceIdr: input.channelPriceIdr ?? null,
        isListed: input.isListed,
        updatedAt: new Date(),
      })
      .where(eq(bookChannelListings.id, input.id))
      .returning();
    return updated ?? null;
  }

  const [saved] = await db
    .insert(bookChannelListings)
    .values({
      bookId: input.bookId,
      channelId: input.channelId,
      externalUrl: safeUrl,
      channelPriceIdr: input.channelPriceIdr ?? null,
      isListed: input.isListed,
    })
    .onConflictDoUpdate({
      target: [bookChannelListings.bookId, bookChannelListings.channelId],
      set: {
        externalUrl: safeUrl,
        channelPriceIdr: input.channelPriceIdr ?? null,
        isListed: input.isListed,
        updatedAt: new Date(),
      },
    })
    .returning();
  return saved;
}

export async function deleteBookChannelListing(id: string) {
  const [deleted] = await db
    .delete(bookChannelListings)
    .where(eq(bookChannelListings.id, id))
    .returning();
  return deleted ?? null;
}

export async function recordMarketplaceOrder(input: {
  channelId: string;
  externalOrderRef: string;
  bookId: number;
  quantity: number;
  grossAmountIdr: number;
  orderDate: string;
  status: string;
}) {
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(marketplaceOrders)
      .values(input)
      .returning();

    const [book] = await tx
      .select()
      .from(books)
      .where(eq(books.id, input.bookId))
      .limit(1);

    if (book && input.status === 'SETTLED') {
      await tx
        .update(books)
        .set({
          salesCount: book.salesCount + input.quantity,
          stock: Math.max(0, book.stock - input.quantity),
          updatedAt: new Date(),
        })
        .where(eq(books.id, book.id));

      // Follow active publishing contract royalty % if available for the author
      let contractId: number | null = null;
      let royaltyPct = book.royaltyRatePct;
      if (book.authorUserId) {
        const authorContracts = await tx
          .select()
          .from(contracts)
          .where(
            and(
              eq(contracts.userId, book.authorUserId),
              eq(contracts.type, 'PUSTAKA_PUBLISHING'),
              isNull(contracts.deletedAt),
            ),
          )
          .orderBy(desc(contracts.createdAt));
        const activeContract = authorContracts.find(
          (c) =>
            (c.status === 'SIGNED' || c.status === 'ACTIVE') &&
            typeof c.royaltyPct === 'number' &&
            c.royaltyPct > 0,
        );
        if (activeContract && activeContract.royaltyPct !== null) {
          contractId = activeContract.id;
          royaltyPct = activeContract.royaltyPct;
        }
      }

      const calc = calculateContractRoyalty({
        grossRevenueIdr: input.grossAmountIdr,
        royaltyPct,
      });

      await tx.insert(royaltyLedger).values({
        bookId: book.id,
        authorUserId: book.authorUserId ?? null,
        contractId,
        periodMonth: input.orderDate.slice(0, 7),
        bookFormat: 'PAPERBACK',
        calculationBasis: 'Harga Jual Bersih Marketplace',
        unitsSold: input.quantity,
        grossRevenueIdr: input.grossAmountIdr,
        royaltyPct: Math.round(calc.effectiveRoyaltyPct),
        grossRoyaltyIdr: calc.grossRoyaltyIdr,
        contractDeductionIdr: calc.deductionIdr,
        royaltyAmountIdr: calc.netRoyaltyIdr,
        payoutStatus: 'ACCRUED',
      });
    }

    return created;
  });
}

export async function listRoyaltiesAndStatements() {
  const [ledgerRows, statementRows, authorUsers, allBooks, allContracts] =
    await Promise.all([
      db
        .select({
          entry: royaltyLedger,
          bookTitle: books.title,
          bookImprint: books.imprint,
          authorName: books.authorName,
        })
        .from(royaltyLedger)
        .innerJoin(books, eq(royaltyLedger.bookId, books.id))
        .orderBy(desc(royaltyLedger.createdAt)),
      db
        .select({
          statement: royaltyStatements,
          authorName: users.name,
          authorEmail: users.email,
        })
        .from(royaltyStatements)
        .innerJoin(users, eq(royaltyStatements.authorUserId, users.id))
        .orderBy(desc(royaltyStatements.createdAt)),
      db
        .select({ id: users.id, name: users.name, email: users.email })
        .from(users)
        .where(isNull(users.deletedAt)),
      db
        .select({
          id: books.id,
          title: books.title,
          imprint: books.imprint,
          authorUserId: books.authorUserId,
          authorName: books.authorName,
          priceIdr: books.priceIdr,
          royaltyRatePct: books.royaltyRatePct,
        })
        .from(books)
        .where(isNull(books.deletedAt)),
      db
        .select({
          id: contracts.id,
          code: contracts.code,
          userId: contracts.userId,
          title: contracts.title,
          type: contracts.type,
          royaltyPct: contracts.royaltyPct,
          status: contracts.status,
        })
        .from(contracts)
        .where(isNull(contracts.deletedAt))
        .orderBy(desc(contracts.createdAt)),
    ]);

  const contractMap = new Map(allContracts.map((c) => [c.id, c]));

  return {
    entries: ledgerRows.map((r) => {
      const linkedContract = r.entry.contractId
        ? contractMap.get(r.entry.contractId)
        : null;
      return {
        ...r.entry,
        bookTitle: r.bookTitle,
        bookImprint: r.bookImprint,
        authorName: r.authorName,
        contractCode: linkedContract?.code ?? null,
      };
    }),
    statements: statementRows.map((s) => ({
      ...s.statement,
      authorName: s.authorName,
      authorEmail: s.authorEmail,
      paymentHistory: Array.isArray(s.statement.paymentHistory)
        ? s.statement.paymentHistory
        : [],
    })),
    authors: authorUsers,
    books: allBooks,
    contracts: allContracts,
  };
}

export async function createRoyaltyLedgerEntry(input: {
  bookId: number;
  authorUserId?: number | null;
  contractId?: number | null;
  periodMonth: string;
  bookFormat: 'PAPERBACK' | 'HARDCOVER' | 'EPUB' | 'PDF';
  calculationBasis: string;
  unitsSold: number;
  grossRevenueIdr: number;
  royaltyPctOverride?: number | null;
  contractDeductionIdr?: number;
  contractDeductionNote?: string | null;
}) {
  const [book] = await db
    .select()
    .from(books)
    .where(eq(books.id, input.bookId))
    .limit(1);
  if (!book) throw new Error('Buku tidak ditemukan.');

  let effectivePct = input.royaltyPctOverride ?? null;
  if (effectivePct === null && input.contractId) {
    const [contract] = await db
      .select()
      .from(contracts)
      .where(eq(contracts.id, input.contractId))
      .limit(1);
    if (contract && typeof contract.royaltyPct === 'number') {
      effectivePct = contract.royaltyPct;
    }
  }
  if (effectivePct === null) {
    effectivePct = book.royaltyRatePct;
  }

  const calc = calculateContractRoyalty({
    grossRevenueIdr: input.grossRevenueIdr,
    royaltyPct: effectivePct,
    deductionIdr: input.contractDeductionIdr ?? 0,
  });

  const [created] = await db
    .insert(royaltyLedger)
    .values({
      bookId: book.id,
      authorUserId: input.authorUserId ?? book.authorUserId ?? null,
      contractId: input.contractId ?? null,
      periodMonth: input.periodMonth,
      bookFormat: input.bookFormat,
      calculationBasis: input.calculationBasis,
      unitsSold: input.unitsSold,
      grossRevenueIdr: input.grossRevenueIdr,
      royaltyPct: Math.round(calc.effectiveRoyaltyPct),
      grossRoyaltyIdr: calc.grossRoyaltyIdr,
      contractDeductionIdr: calc.deductionIdr,
      contractDeductionNote: input.contractDeductionNote ?? null,
      royaltyAmountIdr: calc.netRoyaltyIdr,
      payoutStatus: 'ACCRUED',
    })
    .returning();

  return created;
}

export async function markRoyaltyPayoutPaid(
  id: number,
  input?: { payoutMethod?: string | null; payoutReference?: string | null },
) {
  const [updated] = await db
    .update(royaltyLedger)
    .set({
      payoutStatus: 'PAID',
      payoutMethod: input?.payoutMethod ?? 'Transfer Bank',
      payoutReference: input?.payoutReference ?? null,
      paidAt: new Date(),
    })
    .where(eq(royaltyLedger.id, id))
    .returning();
  return updated ?? null;
}

export async function createRoyaltyStatement(input: {
  authorUserId: number;
  periodLabel: string;
}) {
  const entries = await db
    .select()
    .from(royaltyLedger)
    .where(eq(royaltyLedger.authorUserId, input.authorUserId));

  const accrued = entries.filter((e) => e.payoutStatus === 'ACCRUED');
  const totalUnits = accrued.reduce((sum, e) => sum + e.unitsSold, 0);
  const totalDeductionIdr = accrued.reduce(
    (sum, e) => sum + (e.contractDeductionIdr ?? 0),
    0,
  );
  const totalGrossRoyaltyIdr = accrued.reduce(
    (sum, e) => sum + (e.grossRoyaltyIdr ?? e.royaltyAmountIdr),
    0,
  );
  const netRoyaltyIdr = accrued.reduce((sum, e) => sum + e.royaltyAmountIdr, 0);

  const [created] = await db
    .insert(royaltyStatements)
    .values({
      code: makeCode('RYL'),
      authorUserId: input.authorUserId,
      periodLabel: input.periodLabel,
      totalUnits,
      totalDeductionIdr,
      totalRoyaltyIdr: totalGrossRoyaltyIdr,
      netRoyaltyIdr,
      paymentHistory: [],
      status: 'ISSUED',
    })
    .returning();

  return created;
}

export async function markRoyaltyStatementPaid(
  id: string,
  input?: {
    paymentMethod?: string | null;
    paymentReference?: string | null;
    note?: string | null;
  },
) {
  const [existing] = await db
    .select()
    .from(royaltyStatements)
    .where(eq(royaltyStatements.id, id))
    .limit(1);
  if (!existing) return null;

  const now = new Date();
  const method = input?.paymentMethod?.trim() || 'Transfer Bank';
  const reference = input?.paymentReference?.trim() || null;
  const history = Array.isArray(existing.paymentHistory)
    ? [...existing.paymentHistory]
    : [];
  history.unshift({
    id: crypto.randomUUID(),
    amountIdr: existing.netRoyaltyIdr ?? existing.totalRoyaltyIdr,
    method,
    reference,
    note: input?.note ?? null,
    paidAt: now.toISOString(),
  });

  const [updated] = await db
    .update(royaltyStatements)
    .set({
      status: 'PAID',
      paymentMethod: method,
      paymentReference: reference,
      paymentHistory: history,
      paidAt: now,
      updatedAt: now,
    })
    .where(eq(royaltyStatements.id, id))
    .returning();
  return updated ?? null;
}

// ============================================================
// 6. CMS: ARTICLES, CATEGORIES, BANNERS, FAQS, MENUS, CONTACTS, NEWSLETTER, SETTINGS, MEDIA
// ============================================================
export async function listCmsBundle() {
  const [
    articleRows,
    catRows,
    bannerRows,
    faqRows,
    menuRows,
    contactRows,
    newsletterRows,
    settingRows,
    mediaRows,
  ] = await Promise.all([
    db
      .select({
        article: articles,
        authorName: users.name,
      })
      .from(articles)
      .leftJoin(users, eq(articles.authorUserId, users.id))
      .where(isNull(articles.deletedAt))
      .orderBy(desc(articles.createdAt)),
    db.select().from(articleCategories).orderBy(articleCategories.name),
    db.select().from(cmsBanners).orderBy(cmsBanners.sortOrder),
    db.select().from(cmsFaqs).orderBy(cmsFaqs.sortOrder),
    db.select().from(siteMenus).orderBy(siteMenus.location, siteMenus.sortOrder),
    db.select().from(contactInquiries).orderBy(desc(contactInquiries.createdAt)),
    db
      .select()
      .from(newsletterSubscribers)
      .orderBy(desc(newsletterSubscribers.createdAt)),
    db.select().from(siteSettings),
    db
      .select()
      .from(fileAssets)
      .where(isNull(fileAssets.deletedAt))
      .orderBy(desc(fileAssets.createdAt)),
  ]);

  const settingsMap: Record<string, Record<string, unknown>> = {};
  for (const row of settingRows) {
    settingsMap[row.key] = row.value;
  }

  return {
    articles: articleRows.map((r) => ({
      ...r.article,
      authorName: r.authorName ?? 'Redaksi LIMENA',
    })),
    articleCategories: catRows,
    banners: bannerRows,
    faqs: faqRows,
    menus: menuRows,
    contacts: contactRows,
    newsletter: newsletterRows,
    settings: {
      homepage: settingsMap['homepage'] ?? {},
      company_info: settingsMap['company_info'] ?? {},
      system_settings: settingsMap['system_settings'] ?? {},
    },
    media: mediaRows,
  };
}

export async function upsertArticle(
  actorUserId: number,
  input: {
    id?: string;
    title: string;
    slug?: string;
    excerpt: string;
    body: string;
    category: string;
    imprintCode: string;
    coverImageUrl?: string | null;
    readMinutes: number;
    isFeatured: boolean;
    isPublished: boolean;
  },
) {
  const slug = input.slug?.trim()
    ? slugifyText(input.slug)
    : `${slugifyText(input.title)}-${crypto.randomBytes(2).toString('hex')}`;

  if (input.id) {
    const [updated] = await db
      .update(articles)
      .set({
        title: input.title,
        excerpt: input.excerpt,
        body: input.body,
        category: input.category,
        imprintCode: input.imprintCode,
        coverImageUrl: input.coverImageUrl ?? null,
        readMinutes: input.readMinutes,
        isFeatured: input.isFeatured,
        isPublished: input.isPublished,
        publishedAt: input.isPublished ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(articles.id, input.id))
      .returning();
    return updated ?? null;
  }

  const [created] = await db
    .insert(articles)
    .values({
      slug,
      title: input.title,
      excerpt: input.excerpt,
      body: input.body,
      category: input.category,
      imprintCode: input.imprintCode,
      authorUserId: actorUserId,
      coverImageUrl: input.coverImageUrl ?? null,
      readMinutes: input.readMinutes,
      isFeatured: input.isFeatured,
      isPublished: input.isPublished,
      publishedAt: input.isPublished ? new Date() : null,
    })
    .returning();
  return created;
}

export async function archiveArticle(id: string) {
  const [updated] = await db
    .update(articles)
    .set({ deletedAt: new Date(), isPublished: false, updatedAt: new Date() })
    .where(eq(articles.id, id))
    .returning();
  return updated ?? null;
}

export async function upsertArticleCategory(input: {
  id?: string;
  name: string;
  description?: string | null;
}) {
  const slug = slugifyText(input.name);
  if (input.id) {
    const [updated] = await db
      .update(articleCategories)
      .set({ name: input.name, slug, description: input.description ?? null, updatedAt: new Date() })
      .where(eq(articleCategories.id, input.id))
      .returning();
    return updated ?? null;
  }
  const [created] = await db
    .insert(articleCategories)
    .values({ name: input.name, slug, description: input.description ?? null })
    .returning();
  return created;
}

export async function deleteArticleCategory(id: string) {
  const [deleted] = await db
    .delete(articleCategories)
    .where(eq(articleCategories.id, id))
    .returning();
  return deleted ?? null;
}

export async function upsertBanner(input: {
  id?: string;
  title: string;
  subtitle?: string | null;
  placement: string;
  imageUrl?: string | null;
  ctaLabel?: string | null;
  ctaTo?: string | null;
  sortOrder: number;
  isActive: boolean;
}) {
  if (input.id) {
    const [updated] = await db
      .update(cmsBanners)
      .set({
        title: input.title,
        subtitle: input.subtitle ?? null,
        placement: input.placement,
        imageUrl: input.imageUrl ?? null,
        ctaLabel: input.ctaLabel ?? null,
        ctaTo: input.ctaTo ?? null,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
        updatedAt: new Date(),
      })
      .where(eq(cmsBanners.id, input.id))
      .returning();
    return updated ?? null;
  }
  const [created] = await db
    .insert(cmsBanners)
    .values({
      title: input.title,
      subtitle: input.subtitle ?? null,
      placement: input.placement,
      imageUrl: input.imageUrl ?? null,
      ctaLabel: input.ctaLabel ?? null,
      ctaTo: input.ctaTo ?? null,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    })
    .returning();
  return created;
}

export async function deleteBanner(id: string) {
  const [deleted] = await db
    .delete(cmsBanners)
    .where(eq(cmsBanners.id, id))
    .returning();
  return deleted ?? null;
}

export async function upsertFaq(input: {
  id?: string;
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
  isPublished: boolean;
}) {
  if (input.id) {
    const [updated] = await db
      .update(cmsFaqs)
      .set({
        category: input.category,
        question: input.question,
        answer: input.answer,
        sortOrder: input.sortOrder,
        isPublished: input.isPublished,
        updatedAt: new Date(),
      })
      .where(eq(cmsFaqs.id, input.id))
      .returning();
    return updated ?? null;
  }
  const [created] = await db
    .insert(cmsFaqs)
    .values(input)
    .returning();
  return created;
}

export async function deleteFaq(id: string) {
  const [deleted] = await db
    .delete(cmsFaqs)
    .where(eq(cmsFaqs.id, id))
    .returning();
  return deleted ?? null;
}

export async function upsertSiteMenu(input: {
  id?: string;
  location: 'HEADER' | 'FOOTER';
  label: string;
  url: string;
  sortOrder: number;
  isActive: boolean;
}) {
  if (input.id) {
    const [updated] = await db
      .update(siteMenus)
      .set({
        location: input.location,
        label: input.label,
        url: input.url,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
        updatedAt: new Date(),
      })
      .where(eq(siteMenus.id, input.id))
      .returning();
    return updated ?? null;
  }
  const [created] = await db
    .insert(siteMenus)
    .values(input)
    .returning();
  return created;
}

export async function deleteSiteMenu(id: string) {
  const [deleted] = await db
    .delete(siteMenus)
    .where(eq(siteMenus.id, id))
    .returning();
  return deleted ?? null;
}

export async function updateContactStatus(id: string, status: string) {
  const [updated] = await db
    .update(contactInquiries)
    .set({ status, updatedAt: new Date() })
    .where(eq(contactInquiries.id, id))
    .returning();
  return updated ?? null;
}

export async function updateNewsletterSubscriber(id: string, status: string) {
  const [updated] = await db
    .update(newsletterSubscribers)
    .set({ status, updatedAt: new Date() })
    .where(eq(newsletterSubscribers.id, id))
    .returning();
  return updated ?? null;
}

export async function deleteNewsletterSubscriber(id: string) {
  const [deleted] = await db
    .delete(newsletterSubscribers)
    .where(eq(newsletterSubscribers.id, id))
    .returning();
  return deleted ?? null;
}

export async function saveSiteSetting(
  key: 'homepage' | 'company_info' | 'system_settings',
  value: Record<string, unknown>,
) {
  const [existing] = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, key))
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(siteSettings)
      .set({ value, updatedAt: new Date() })
      .where(eq(siteSettings.key, key))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(siteSettings)
    .values({ key, value })
    .returning();
  return created;
}

export async function archiveMediaFile(id: number) {
  const [updated] = await db
    .update(fileAssets)
    .set({ deletedAt: new Date() })
    .where(eq(fileAssets.id, id))
    .returning();
  return updated ?? null;
}

// ============================================================
// 7. USERS, ROLES & PERMISSIONS, REPORTS & AUDIT LOGS
// ============================================================
export async function listAdminUsers() {
  const rows = await db
    .select()
    .from(users)
    .where(isNull(users.deletedAt))
    .orderBy(desc(users.createdAt));

  return rows.map((u) => ({
    ...sanitizePublicUser(u),
    isActive: u.isActive,
    createdAt: u.createdAt,
  }));
}

export async function createAdminUser(input: {
  name: string;
  email: string;
  password: string;
  role: string;
  phone?: string | null;
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);
  if (existing) {
    throw new Error('Alamat email sudah terdaftar.');
  }

  const passwordHash = await hashPassword(input.password);
  const uid = `adm_${crypto.randomBytes(8).toString('hex')}`;

  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        name: input.name.trim(),
        passwordHash,
        role: input.role,
        phone: input.phone ?? null,
        isActive: true,
      })
      .returning();

    if (input.role === 'AUTHOR') {
      await tx
        .insert(authorProfiles)
        .values({
          userId: created.id,
          penName: created.name,
          slug: slugifyText(created.name),
        })
        .onConflictDoNothing();
    }

    return {
      ...sanitizePublicUser(created),
      isActive: created.isActive,
      createdAt: created.createdAt,
    };
  });
}

export async function updateAdminUserStatus(
  targetUserId: number,
  actorUserId: number,
  isActive: boolean,
) {
  if (targetUserId === actorUserId && !isActive) {
    throw new Error('Anda tidak dapat menonaktifkan akun yang sedang digunakan.');
  }
  const [updated] = await db
    .update(users)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(users.id, targetUserId))
    .returning();
  if (!updated) return null;
  return {
    ...sanitizePublicUser(updated),
    isActive: updated.isActive,
    createdAt: updated.createdAt,
  };
}

export async function updateAdminUserRole(
  targetUserId: number,
  roleCode: string,
) {
  const [roleRow] = await db
    .select()
    .from(roles)
    .where(eq(roles.code, roleCode))
    .limit(1);
  if (!roleRow) {
    throw new Error(`Role "${roleCode}" tidak ditemukan.`);
  }

  const [updated] = await db
    .update(users)
    .set({ role: roleCode, updatedAt: new Date() })
    .where(eq(users.id, targetUserId))
    .returning();
  if (!updated) return null;
  return {
    ...sanitizePublicUser(updated),
    isActive: updated.isActive,
    createdAt: updated.createdAt,
  };
}

export async function listUserActivityLogs(userId: number) {
  return db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.actorUserId, userId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(40);
}

export async function listRolesAndPermissionsMatrix() {
  const [roleRows, permRows, rpRows] = await Promise.all([
    db.select().from(roles).orderBy(roles.code),
    db.select().from(permissions).orderBy(permissions.resource, permissions.action),
    db.select().from(rolePermissions),
  ]);

  return {
    roles: roleRows.map((r) => ({
      ...r,
      permissionCodes: rpRows
        .filter((rp) => rp.roleId === r.id)
        .map((rp) => permRows.find((p) => p.id === rp.permissionId)?.code)
        .filter((code): code is string => Boolean(code)),
    })),
    permissions: permRows,
  };
}

export async function createRole(input: {
  code: string;
  name: string;
  description?: string | null;
}) {
  const normalizedCode = input.code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  const [created] = await db
    .insert(roles)
    .values({
      code: normalizedCode,
      name: input.name.trim(),
      description: input.description ?? null,
    })
    .returning();
  return created;
}

export async function updateRolePermissions(
  roleId: string,
  permissionCodes: string[],
  actorRoleCode: string,
) {
  return db.transaction(async (tx) => {
    const [targetRole] = await tx
      .select()
      .from(roles)
      .where(eq(roles.id, roleId))
      .limit(1);
    if (!targetRole) return null;

    if (
      targetRole.code === actorRoleCode &&
      !permissionCodes.includes('roles:manage')
    ) {
      throw new Error(
        'Tidak dapat mencabut izin "roles:manage" dari role yang sedang Anda gunakan sendiri.',
      );
    }

    const matchedPerms =
      permissionCodes.length > 0
        ? await tx
            .select()
            .from(permissions)
            .where(inArray(permissions.code, permissionCodes))
        : [];

    await tx
      .delete(rolePermissions)
      .where(eq(rolePermissions.roleId, roleId));

    if (matchedPerms.length > 0) {
      await tx.insert(rolePermissions).values(
        matchedPerms.map((p) => ({
          roleId,
          permissionId: p.id,
        })),
      );
    }

    return {
      ...targetRole,
      permissionCodes: matchedPerms.map((p) => p.code),
    };
  });
}

export async function listAuditLogsWithActors() {
  const rows = await db
    .select({
      log: auditLogs,
      actorName: users.name,
      actorEmail: users.email,
      actorRole: users.role,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.actorUserId, users.id))
    .orderBy(desc(auditLogs.createdAt))
    .limit(200);

  return rows.map((r) => ({
    ...r.log,
    actorName: r.actorName ?? 'Sistem',
    actorEmail: r.actorEmail ?? '-',
    actorRole: r.actorRole ?? '-',
  }));
}

export async function getExecutiveReportBundle() {
  const [overview, royalties, sales] = await Promise.all([
    getAdminOverviewData(),
    listRoyaltiesAndStatements(),
    listSalesAndMarketplaceData(),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    metrics: overview.metrics,
    monthlyRevenue: overview.charts.monthlyRevenue,
    salesSummary: sales.summary,
    royaltyEntries: royalties.entries,
    statements: royalties.statements,
  };
}
