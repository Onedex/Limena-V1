import { desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  bookChannelListings,
  books,
  marketplaceOrders,
  orderItems,
  orders,
  productionJobs,
  royaltyLedger,
  salesChannels,
  shipments,
} from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import {
  PRODUCTION_WORKFLOW_STAGE_KEYS,
  normalizeToWorkflowStageKey,
  type ProductionWorkflowStageKey,
} from '../../lib/productionDomain.ts';

const PAID_ORDER_STATUSES = new Set([
  'PAID',
  'SHIPPED',
  'DELIVERED',
  'COMPLETED',
]);

export async function getComprehensiveReports() {
  await ensureSeeded();

  const [
    allOrders,
    allItems,
    allProductionJobs,
    allRoyaltyEntries,
    allMarketplaceOrders,
    allShipments,
    allListings,
  ] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(isNull(orders.deletedAt))
      .orderBy(desc(orders.createdAt)),
    db
      .select({
        item: orderItems,
        bookTitle: books.title,
        imprint: books.imprint,
        category: books.category,
      })
      .from(orderItems)
      .innerJoin(books, eq(orderItems.bookId, books.id)),
    db
      .select()
      .from(productionJobs)
      .where(isNull(productionJobs.deletedAt))
      .orderBy(desc(productionJobs.updatedAt)),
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
        order: marketplaceOrders,
        channelName: salesChannels.name,
        bookTitle: books.title,
        imprint: books.imprint,
      })
      .from(marketplaceOrders)
      .innerJoin(salesChannels, eq(marketplaceOrders.channelId, salesChannels.id))
      .innerJoin(books, eq(marketplaceOrders.bookId, books.id))
      .orderBy(desc(marketplaceOrders.createdAt)),
    db.select().from(shipments),
    db
      .select({
        listing: bookChannelListings,
        channelActive: salesChannels.isActive,
      })
      .from(bookChannelListings)
      .innerJoin(salesChannels, eq(bookChannelListings.channelId, salesChannels.id)),
  ]);

  // 1. Production Report (aligned with 11-stage canonical workflow)
  const stages = {} as Record<ProductionWorkflowStageKey, number>;
  for (const stage of PRODUCTION_WORKFLOW_STAGE_KEYS) {
    stages[stage] = 0;
  }
  for (const job of allProductionJobs) {
    const normalized = normalizeToWorkflowStageKey(job.stage);
    stages[normalized] += 1;
  }
  const productionSummary = {
    totalJobs: allProductionJobs.length,
    stages,
    jobs: allProductionJobs,
  };

  // 2. Sales Report
  const paidOrders = allOrders.filter((o) => PAID_ORDER_STATUSES.has(o.status));
  const paidOrderIds = new Set(paidOrders.map((o) => o.id));
  const totalSalesRevenueIdr = paidOrders.reduce((sum, o) => sum + o.totalIdr, 0);
  const salesSummary = {
    totalOrders: allOrders.length,
    paidOrders: paidOrders.length,
    totalSalesRevenueIdr,
    recentOrders: allOrders.slice(0, 15),
  };

  // 3. Royalty Report
  const enrichedRoyaltyEntries = allRoyaltyEntries.map((r) => ({
    ...r.entry,
    bookTitle: r.bookTitle,
    bookImprint: r.bookImprint,
    authorName: r.authorName,
  }));
  const totalAccruedRoyaltyIdr = enrichedRoyaltyEntries.reduce(
    (sum, r) => sum + r.royaltyAmountIdr,
    0,
  );
  const royaltySummary = {
    totalEntries: enrichedRoyaltyEntries.length,
    totalAccruedRoyaltyIdr,
    entries: enrichedRoyaltyEntries.slice(0, 50),
  };

  // 4. Revenue & Distribution Report
  const directRevenue = totalSalesRevenueIdr;
  const marketplaceRevenue = allMarketplaceOrders.reduce(
    (sum, m) => sum + m.order.grossAmountIdr,
    0,
  );
  const revenueDistributionSummary = {
    directStoreRevenueIdr: directRevenue,
    marketplaceRevenueIdr: marketplaceRevenue,
    totalCombinedRevenueIdr: directRevenue + marketplaceRevenue,
  };

  // Only aggregate paid/fulfilled order items for book & imprint performance
  const paidItems = allItems.filter((it) => paidOrderIds.has(it.item.orderId));

  // 5. Book Performance (Top Selling Books)
  const bookSalesMap: Record<
    number,
    { title: string; imprint: string; units: number; revenueIdr: number }
  > = {};
  for (const it of paidItems) {
    if (!bookSalesMap[it.item.bookId]) {
      bookSalesMap[it.item.bookId] = {
        title: it.bookTitle,
        imprint: it.imprint || 'PUSTAKA',
        units: 0,
        revenueIdr: 0,
      };
    }
    bookSalesMap[it.item.bookId].units += it.item.quantity;
    bookSalesMap[it.item.bookId].revenueIdr += it.item.subtotalIdr;
  }
  const bookPerformance = Object.entries(bookSalesMap)
    .map(([bookId, data]) => ({ bookId: Number(bookId), ...data }))
    .sort((a, b) => b.units - a.units || b.revenueIdr - a.revenueIdr);

  // 6. Imprint Performance
  const imprintMap: Record<string, { units: number; revenueIdr: number }> = {
    PUSTAKA: { units: 0, revenueIdr: 0 },
    KARYA: { units: 0, revenueIdr: 0 },
  };
  for (const it of paidItems) {
    const imp = it.imprint || 'PUSTAKA';
    if (!imprintMap[imp]) imprintMap[imp] = { units: 0, revenueIdr: 0 };
    imprintMap[imp].units += it.item.quantity;
    imprintMap[imp].revenueIdr += it.item.subtotalIdr;
  }
  const imprintPerformance = Object.entries(imprintMap).map(([imprint, data]) => ({
    imprint,
    ...data,
  }));

  // 7. Marketplace Performance
  const channelMap: Record<string, { ordersCount: number; grossIdr: number }> = {};
  for (const m of allMarketplaceOrders) {
    const name = m.channelName;
    if (!channelMap[name]) channelMap[name] = { ordersCount: 0, grossIdr: 0 };
    channelMap[name].ordersCount += 1;
    channelMap[name].grossIdr += m.order.grossAmountIdr;
  }
  const marketplacePerformance = Object.entries(channelMap).map(([channel, data]) => ({
    channel,
    ...data,
  }));

  // 8. Distribution Report (Shipments & External Channel Listings)
  const shipmentsByStatus = {
    PREPARING: 0,
    SHIPPED: 0,
    DELIVERED: 0,
  };
  for (const sh of allShipments) {
    if (sh.status === 'PREPARING') shipmentsByStatus.PREPARING += 1;
    else if (sh.status === 'SHIPPED') shipmentsByStatus.SHIPPED += 1;
    else if (sh.status === 'DELIVERED') shipmentsByStatus.DELIVERED += 1;
  }
  const activeListings = allListings.filter(
    (l) => l.listing.isListed && l.channelActive,
  );
  const listedBooksSet = new Set(activeListings.map((l) => l.listing.bookId));
  const distributionSummary = {
    totalShipments: allShipments.length,
    shipmentsByStatus,
    totalChannelListings: allListings.length,
    activeChannelListings: activeListings.length,
    listedBooksCount: listedBooksSet.size,
  };

  return {
    productionSummary,
    salesSummary,
    royaltySummary,
    revenueDistributionSummary,
    distributionSummary,
    bookPerformance,
    imprintPerformance,
    marketplacePerformance,
  };
}
