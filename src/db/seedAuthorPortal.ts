import { eq, isNull } from 'drizzle-orm';
import { db } from './index.ts';
import {
  contracts,
  manuscripts,
  manuscriptStatusHistory,
  manuscriptVersions,
  notifications,
  productionJobs,
  productionProofs,
  royaltyLedger,
  royaltyStatements,
} from './schema.ts';
import { buildDefaultMilestones } from '../lib/authorPortalDomain.ts';

let seedAuthorPortalDone = false;

export async function ensureAuthorPortalSeeded(): Promise<void> {
  if (seedAuthorPortalDone) return;

  // 1. Ensure existing manuscripts have at least one status history entry and v1 version
  const allMs = await db
    .select()
    .from(manuscripts)
    .where(isNull(manuscripts.deletedAt));

  for (const ms of allMs) {
    const existingHistory = await db
      .select({ id: manuscriptStatusHistory.id })
      .from(manuscriptStatusHistory)
      .where(eq(manuscriptStatusHistory.manuscriptId, ms.id))
      .limit(1);

    if (existingHistory.length === 0) {
      await db.insert(manuscriptStatusHistory).values({
        manuscriptId: ms.id,
        fromStatus: null,
        toStatus: 'SUBMITTED',
        actorLabel: 'Penulis',
        note: `Naskah ${ms.code} dikirim ke redaksi Limena Pustaka.`,
        createdAt: ms.createdAt,
      });

      if (ms.status !== 'SUBMITTED') {
        await db.insert(manuscriptStatusHistory).values({
          manuscriptId: ms.id,
          fromStatus: 'SUBMITTED',
          toStatus: ms.status,
          actorLabel: 'Dewan Editorial',
          note:
            ms.publicEditorNotes ||
            ms.editorialNotes ||
            `Status naskah diperbarui menjadi ${ms.status}.`,
          createdAt: ms.evaluatedAt || ms.updatedAt,
        });
      }
    }

    const existingVersions = await db
      .select({ id: manuscriptVersions.id })
      .from(manuscriptVersions)
      .where(eq(manuscriptVersions.manuscriptId, ms.id))
      .limit(1);

    if (existingVersions.length === 0) {
      await db.insert(manuscriptVersions).values({
        manuscriptId: ms.id,
        versionNumber: 1,
        wordCount: ms.wordCount,
        pageCount: ms.pageCount ?? Math.max(40, Math.round(ms.wordCount / 250)),
        changeSummary: 'Pengiriman naskah awal (versi 1).',
        revisionStatus:
          ms.status === 'REVISION_REQUESTED' ? 'NEEDS_REVISION' : 'SUBMITTED',
        createdAt: ms.createdAt,
      });
    }
  }

  // 2. Ensure contract #1 has publishingOfferSummary
  const [ctr1] = await db
    .select()
    .from(contracts)
    .where(eq(contracts.id, 1))
    .limit(1);
  if (ctr1 && !ctr1.publishingOfferSummary) {
    await db
      .update(contracts)
      .set({
        publishingOfferSummary:
          'Penerbitan penuh cetak & digital di bawah imprint Limena Pustaka (oplah cetak awal 1.000 eksemplar, distribusi nasional, royalti bersih 15% per eksemplar terjual).',
        approvalStatus: ctr1.status === 'SIGNED' ? 'SIGNED' : 'PENDING',
      })
      .where(eq(contracts.id, ctr1.id));
  }

  // 3. Ensure production jobs have default schedule milestones & target publish date, plus sample proof
  const allJobs = await db
    .select()
    .from(productionJobs)
    .where(isNull(productionJobs.deletedAt));

  for (const job of allJobs) {
    if (!job.scheduleMilestones || !job.targetPublishDate) {
      const milestones = buildDefaultMilestones(
        job.stage,
        job.createdAt.toISOString(),
      );
      await db
        .update(productionJobs)
        .set({
          scheduleMilestones: milestones,
          targetPublishDate:
            job.targetPublishDate ||
            milestones[milestones.length - 1]?.targetDate ||
            null,
          publicationStatus:
            job.stage === 'DISTRIBUTION_READY'
              ? 'PUBLISHED'
              : job.stage === 'PRINTING'
                ? 'PRINTING'
                : 'IN_PRODUCTION',
        })
        .where(eq(productionJobs.id, job.id));
    }

    const existingProofs = await db
      .select({ id: productionProofs.id })
      .from(productionProofs)
      .where(eq(productionProofs.productionJobId, job.id))
      .limit(1);

    if (existingProofs.length === 0 && job.imprint === 'PUSTAKA') {
      await db.insert(productionProofs).values({
        productionJobId: job.id,
        title: `Proof Tata Letak & Halaman Awal — ${job.title}`,
        versionLabel: 'v1.0',
        notes:
          'Mohon periksa kerapian ejaan nama, nomor bab, margin, dan halaman hak cipta sebelum naik cetak.',
        status: 'PENDING_APPROVAL',
      });
    }
  }

  // 4. Backfill grossRoyaltyIdr and contract deductions nicely if empty
  const ledgers = await db.select().from(royaltyLedger);
  for (const entry of ledgers) {
    if (entry.grossRoyaltyIdr === null) {
      await db
        .update(royaltyLedger)
        .set({
          grossRoyaltyIdr: entry.royaltyAmountIdr,
          contractDeductionIdr: 0,
          calculationBasis:
            entry.calculationBasis || 'Harga Jual Bersih (setelah diskon kanal)',
          bookFormat: entry.bookFormat || 'PAPERBACK',
        })
        .where(eq(royaltyLedger.id, entry.id));
    }
  }

  // 5. Ensure Dr. Nadira Pratama (user 1) has a formal royalty statement & welcome notification
  const existingStmt = await db
    .select({ id: royaltyStatements.id })
    .from(royaltyStatements)
    .where(eq(royaltyStatements.code, 'ROY-2026-001'))
    .limit(1);

  if (existingStmt.length === 0) {
    const user1Ledger = ledgers.filter((l) => l.authorUserId === 1);
    if (user1Ledger.length > 0) {
      const totalUnits = user1Ledger.reduce((s, r) => s + r.unitsSold, 0);
      const totalRoyalty = user1Ledger.reduce(
        (s, r) => s + r.royaltyAmountIdr,
        0,
      );
      await db
        .insert(royaltyStatements)
        .values({
          code: 'ROY-2026-001',
          authorUserId: 1,
          periodLabel: 'April 2026',
          totalUnits,
          totalDeductionIdr: 0,
          totalRoyaltyIdr: totalRoyalty,
          netRoyaltyIdr: totalRoyalty,
          status: 'PAID',
          paidAt: new Date(),
        })
        .onConflictDoNothing();
    }
  }

  const user1Notifs = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(eq(notifications.userId, 1))
    .limit(1);

  if (user1Notifs.length === 0 && allMs.some((m) => m.authorUserId === 1)) {
    await db.insert(notifications).values([
      {
        userId: 1,
        title: 'Proof Tata Letak Menunggu Persetujuan',
        message:
          'Proof tata letak v1.0 untuk "Jejak Maritim Rempah Timur" telah siap ditinjau pada menu Kontrak & Produksi.',
        linkPath: '/portal/penulis?tab=contracts',
      },
      {
        userId: 1,
        title: 'Laporan Royalti April 2026 Telah Dibayarkan',
        message:
          'Pembayaran royalti periode April 2026 (ROY-2026-001) telah ditransfer sesuai kontrak penerbitan Anda.',
        linkPath: '/portal/penulis?tab=royalties',
      },
    ]);
  }

  seedAuthorPortalDone = true;
}
