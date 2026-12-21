import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { db } from '../../db/index.ts';
import { fileAssets } from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import { AppError } from '../../lib/errors.ts';
import { adminRouter } from '../routes/admin.ts';
import { authorPortalRouter } from '../routes/authorPortal.ts';
import {
  customerAdminRouter,
  customerPortalRouter,
} from '../routes/customerPortal.ts';
import { v1Router } from '../routes/v1.ts';

function buildOpsTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', v1Router);
  app.use('/api/author-portal', authorPortalRouter);
  app.use('/api/customer', customerPortalRouter);
  app.use('/api/admin/customer-projects', customerAdminRouter);
  app.use('/api/admin', adminRouter);
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ error: err.message, code: err.code });
        return;
      }
      console.error('Ops Test Express Error:', err);
      res.status(500).json({ error: 'Internal server error in test' });
    },
  );
  return app;
}

async function startServer() {
  await ensureSeeded();
  const app = buildOpsTestApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as { port: number };
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

async function api(
  baseUrl: string,
  path: string,
  opts: {
    method?: string;
    token?: string;
    headers?: Record<string, string>;
    body?: unknown;
  } = {},
) {
  const headers: Record<string, string> = {
    ...(opts.headers ?? {}),
  };
  if (opts.token) {
    headers['Authorization'] = `Bearer ${opts.token}`;
  }
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

test('Master Prompt 2: End-to-end 4-Portal Operations, Scouting Separation, 10-Stage Pipeline, Assignments, Ledger, Certificates & Superadmin Governance', async () => {
  const srv = await startServer();
  try {
    // 1. Bootstrap Superadmin & create a scoped Editorial Admin + verified Customer
    const superSetup = await api(srv.baseUrl, '/api/v1/auth/superadmin-setup', {
      method: 'POST',
      body: {
        name: 'Superadmin Utama',
        email: 'super.ops@limena.test',
        password: 'SuperOpsPassword123',
      },
    });
    assert.equal(superSetup.status, 201);
    const superToken: string = superSetup.json.token;

    // Create a Finance+Catalog scoped Admin (without authors:manage) to test RBAC
    const createOpsAdmin = await api(srv.baseUrl, '/api/v1/superadmin/admins', {
      method: 'POST',
      token: superToken,
      body: {
        name: 'Raka Keuangan',
        email: 'raka.finance@limena.test',
        departmentCode: 'ADMIN_KEUANGAN',
        permissionCodes: ['dashboard:view', 'payments:verify', 'invoices:read', 'finance:view'],
      },
    });
    assert.equal(createOpsAdmin.status, 201);
    const opsAdminInvite: string = createOpsAdmin.json.invitation.activationToken;
    const activateOpsAdmin = await api(srv.baseUrl, '/api/v1/auth/invitations/accept', {
      method: 'POST',
      body: { token: opsAdminInvite, password: 'AdminFinancePass123' },
    });
    assert.equal(activateOpsAdmin.status, 200);
    const financeAdminLogin = await api(srv.baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'raka.finance@limena.test', password: 'AdminFinancePass123' },
    });
    assert.equal(financeAdminLogin.status, 200);
    const financeAdminToken: string = financeAdminLogin.json.token;

    // Register & verify Customer
    const regCust = await api(srv.baseUrl, '/api/v1/auth/register', {
      method: 'POST',
      body: {
        name: 'Nadia Pelanggan',
        email: 'nadia@customer.test',
        password: 'CustomerOpsPass123',
      },
    });
    assert.equal(regCust.status, 201);
    const custId: number = regCust.json.user.id;
    const verifyCust = await api(srv.baseUrl, '/api/v1/auth/verify-email', {
      method: 'POST',
      body: { token: regCust.json.verificationToken },
    });
    assert.equal(verifyCust.status, 200);

    const custLogin = await api(srv.baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'nadia@customer.test', password: 'CustomerOpsPass123' },
    });
    assert.equal(custLogin.status, 200);
    const custToken: string = custLogin.json.token;

    // 2. Customer profile update, consultation, and support message + Admin replies + Notifications
    const profPatch = await api(srv.baseUrl, '/api/customer/profile', {
      method: 'PATCH',
      token: custToken,
      body: {
        name: 'Nadia Lestari',
        phone: '+6281122334455',
        organizationName: 'Yayasan Aksara Nusantara',
        city: 'Yogyakarta',
      },
    });
    assert.equal(profPatch.status, 200);
    assert.equal(profPatch.json.user.name, 'Nadia Lestari');
    assert.equal(profPatch.json.profile.city, 'Yogyakarta');

    const consultRes = await api(srv.baseUrl, '/api/customer/consultations', {
      method: 'POST',
      token: custToken,
      body: {
        manuscriptType: 'Non-Fiksi Sejarah',
        publishingNeed: 'Paket Terbit Penuh P4 + Ghostwriting',
        pageCountEstimate: 220,
        message: 'Mohon konsultasi mengenai penyuntingan substansial dan pengurusan ISBN.',
      },
    });
    assert.equal(consultRes.status, 201);
    const consultationId: string = consultRes.json.consultation.id;

    const supportRes = await api(srv.baseUrl, '/api/customer/support', {
      method: 'POST',
      token: custToken,
      body: {
        category: 'PAYMENT',
        subject: 'Jadwal Termin Pembayaran P4',
        message: 'Apakah invoice bisa dicicil sesuai progres cetak?',
      },
    });
    assert.equal(supportRes.status, 201);
    const supportId: string = supportRes.json.message.id;

    // Finance-only admin CANNOT access /api/admin/customers (lacks users:manage)
    const finOnCust = await api(srv.baseUrl, '/api/admin/customers', {
      token: financeAdminToken,
    });
    assert.equal(finOnCust.status, 403);

    // Superadmin views customer list/detail and replies to consultation & support
    const adminCustDetail = await api(srv.baseUrl, `/api/admin/customers/${custId}`, {
      token: superToken,
    });
    assert.equal(adminCustDetail.status, 200);
    assert.equal(adminCustDetail.json.consultations.length, 1);
    assert.equal(adminCustDetail.json.supportMessages.length, 1);

    const replyConsult = await api(
      srv.baseUrl,
      `/api/admin/consultations/${consultationId}/reply`,
      {
        method: 'POST',
        token: superToken,
        body: {
          adminReply: 'Kami siap mendampingi paket P4 beserta pendampingan ISBN resmi.',
          status: 'REPLIED',
        },
      },
    );
    assert.equal(replyConsult.status, 200);
    assert.equal(replyConsult.json.consultation.status, 'REPLIED');

    const replySupport = await api(
      srv.baseUrl,
      `/api/admin/support-messages/${supportId}/reply`,
      {
        method: 'POST',
        token: superToken,
        body: {
          adminReply: 'Termin pembayaran dapat diatur setelah penandatanganan kontrak layanan.',
          status: 'REPLIED',
        },
      },
    );
    assert.equal(replySupport.status, 200);
    assert.equal(replySupport.json.message.status, 'REPLIED');

    const custNotifications = await api(srv.baseUrl, '/api/customer/notifications', {
      token: custToken,
    });
    assert.equal(custNotifications.status, 200);
    assert.ok(
      (custNotifications.json.notifications ?? []).filter((n: any) => !n.isRead).length >= 2,
    );

    // 3. Admin creates Manual Service Order -> ServiceRequest + Contract + Invoice + ClientProject (10-stage)
    const catalogRes = await api(srv.baseUrl, '/api/v1/services');
    assert.equal(catalogRes.status, 200);
    const firstService = catalogRes.json.services[0];
    assert.ok(firstService?.id);

    const manualOrderRes = await api(srv.baseUrl, '/api/admin/orders/manual', {
      method: 'POST',
      token: superToken,
      body: {
        customerUserId: custId,
        serviceId: firstService.id,
        projectTitle: 'Sejarah Jalur Rempah Jawa Tengah',
        requirements: 'Editing substansial, layout buku Cetak Terbatas, dan cetak awal.',
        pageCountEstimate: 210,
        agreedAmountIdr: 429000,
        targetDeadline: '2026-12-31',
        revisionLimit: 3,
      },
    });
    assert.equal(manualOrderRes.status, 201);
    const clientProjectId: string = manualOrderRes.json.clientProject.id;
    assert.equal(manualOrderRes.json.clientProject.progressStage, 'ORDER_RECEIVED');

    // Update project progress through 10-stage Limena Karya pipeline
    const stageUpdateRes = await api(
      srv.baseUrl,
      `/api/admin/customer-projects/${clientProjectId}/progress`,
      {
        method: 'PATCH',
        token: superToken,
        body: {
          progressStage: 'EDITING',
          note: 'Naskah masuk ke meja editor untuk penyuntingan tahap awal.',
        },
      },
    );
    assert.equal(stageUpdateRes.status, 200);
    assert.equal(stageUpdateRes.json.project.progressStage, 'EDITING');

    const custProjectDetail = await api(
      srv.baseUrl,
      `/api/customer/projects/${clientProjectId}`,
      { token: custToken },
    );
    assert.equal(custProjectDetail.status, 200);
    assert.equal(custProjectDetail.json.project.progressStage, 'EDITING');
    assert.ok(custProjectDetail.json.project.progressStageMeta?.label);

    // 4. Writer Scouting & Strict Separate Account Provisioning
    const scoutCreate = await api(srv.baseUrl, '/api/admin/scouting', {
      method: 'POST',
      token: superToken,
      body: {
        customerUserId: custId,
        serviceRequestId: manualOrderRes.json.serviceRequest.id,
        sourceProjectTitle: 'Sejarah Jalur Rempah Jawa Tengah',
        writingSampleNotes: 'Gaya penulisan historiografis yang kuat dan rapi.',
      },
    });
    assert.equal(scoutCreate.status, 201);
    const scoutingId: string = scoutCreate.json.candidate.id;

    // Advance scouting stages: IDENTIFIED -> EVALUATED -> OFFERED -> ACCEPTED
    const scoutEval = await api(
      srv.baseUrl,
      `/api/admin/scouting/${scoutingId}/stage`,
      {
        method: 'PATCH',
        token: superToken,
        body: {
          status: 'EVALUATED',
          evaluationScore: 91,
          evaluationNotes: 'Memenuhi standar kurasi Limena Pustaka & Karya.',
        },
      },
    );
    assert.equal(scoutEval.status, 200);
    assert.equal(scoutEval.json.candidate.status, 'EVALUATED');

    const scoutOffer = await api(
      srv.baseUrl,
      `/api/admin/scouting/${scoutingId}/stage`,
      {
        method: 'PATCH',
        token: superToken,
        body: {
          status: 'OFFERED',
          offerTitle: 'Penawaran Penulis Mitra Sejarah',
          offeredCompensationIdr: 350000,
        },
      },
    );
    assert.equal(scoutOffer.status, 200);
    assert.equal(scoutOffer.json.candidate.status, 'OFFERED');

    const scoutAccept = await api(
      srv.baseUrl,
      `/api/admin/scouting/${scoutingId}/stage`,
      {
        method: 'PATCH',
        token: superToken,
        body: {
          status: 'ACCEPTED',
          customerResponseNote: 'Pelanggan menyetujui penawaran penulis mitra.',
        },
      },
    );
    assert.equal(scoutAccept.status, 200);

    // MUST reject provisioning a Writer using the Customer's own email (no auto-merge)
    const sameEmailProvision = await api(
      srv.baseUrl,
      `/api/admin/scouting/${scoutingId}/provision-writer`,
      {
        method: 'POST',
        token: superToken,
        body: {
          name: 'Nadia Lestari Penulis',
          writerEmail: 'nadia@customer.test',
          penName: 'Nadia Aksara',
        },
      },
    );
    assert.equal(sameEmailProvision.status, 409);
    assert.equal(sameEmailProvision.json.code, 'EMAIL_BELONGS_TO_CUSTOMER');

    // Provision brand-new separate WRITER account with distinct email
    const distinctProvision = await api(
      srv.baseUrl,
      `/api/admin/scouting/${scoutingId}/provision-writer`,
      {
        method: 'POST',
        token: superToken,
        body: {
          name: 'Nadia Lestari',
          writerEmail: 'nadia.aksara@writer.test',
          penName: 'Nadia Aksara',
          expertise: 'Historiografi Nusantara',
          genreFocus: 'Sejarah & Budaya',
        },
      },
    );
    assert.equal(distinctProvision.status, 201);
    assert.equal(distinctProvision.json.writerAccount.user.accountType, 'WRITER');
    assert.equal(distinctProvision.json.scouting.status, 'ACTIVE_WRITER');
    const writerUserId: number = distinctProvision.json.writerAccount.user.id;
    assert.notEqual(writerUserId, custId);

    // Activate Writer account & login
    const writerInviteToken: string =
      distinctProvision.json.writerAccount.invitation.activationToken;
    const activateWriter = await api(srv.baseUrl, '/api/v1/auth/invitations/accept', {
      method: 'POST',
      body: { token: writerInviteToken, password: 'WriterOpsPass123' },
    });
    assert.equal(activateWriter.status, 200);

    const writerLogin = await api(srv.baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'nadia.aksara@writer.test', password: 'WriterOpsPass123' },
    });
    assert.equal(writerLogin.status, 200);
    assert.equal(writerLogin.json.user.accountType, 'WRITER');
    const writerToken: string = writerLogin.json.token;

    // Cross-portal isolation: Writer CANNOT read customer projects or consultations
    const writerOnCustProjects = await api(srv.baseUrl, '/api/customer/projects', {
      token: writerToken,
    });
    assert.equal(writerOnCustProjects.status, 403);

    const custOnWriterAssignments = await api(
      srv.baseUrl,
      '/api/author-portal/assignments',
      { token: custToken },
    );
    assert.equal(custOnWriterAssignments.status, 403);

    // 5. Admin creates Writer Assignment -> Writer accepts -> uploads draft -> Admin requests revision -> Writer uploads v2 -> Admin approves -> Finance Admin pays honorarium -> Ledger EXPENSE created
    const assignCreate = await api(srv.baseUrl, '/api/admin/writer-assignments', {
      method: 'POST',
      token: superToken,
      body: {
        writerUserId,
        serviceRequestId: manualOrderRes.json.serviceRequest.id,
        title: 'Penyusunan Bab Pengantar Rempah Jawa',
        projectCategory: 'GHOSTWRITING',
        brief: 'Susun naskah bab pengantar 5.000 kata dengan sitasi arsip primer.',
        targetWordCount: 5000,
        targetPageCount: 24,
        deadline: '2026-12-28',
        honorariumIdr: 300000,
        commissionPct: 10,
        commissionAmountIdr: 30000,
      },
    });
    assert.equal(assignCreate.status, 201);
    const assignmentId: string = assignCreate.json.assignment.id;

    // Finance Admin cannot create/review writer assignments (lacks authors:manage)
    const finOnAssign = await api(srv.baseUrl, '/api/admin/writer-assignments', {
      token: financeAdminToken,
    });
    assert.equal(finOnAssign.status, 403);

    // Writer sees assignment & accepts it
    const writerListAsg = await api(srv.baseUrl, '/api/author-portal/assignments', {
      token: writerToken,
    });
    assert.equal(writerListAsg.status, 200);
    assert.equal(writerListAsg.json.assignments.length, 1);

    const writerAcceptAsg = await api(
      srv.baseUrl,
      `/api/author-portal/assignments/${assignmentId}/respond`,
      {
        method: 'POST',
        token: writerToken,
        body: { decision: 'ACCEPT', notes: 'Siap dikerjakan sesuai brief.' },
      },
    );
    assert.equal(writerAcceptAsg.status, 200);
    assert.equal(writerAcceptAsg.json.assignment.status, 'IN_PROGRESS');

    // Create owned and unowned fileAssets to verify ownership check
    const [custFile] = await db
      .insert(fileAssets)
      .values({
        storageProvider: 'local-object-store',
        bucket: 'limena-uploads',
        storageKey: `test/cust-${crypto.randomUUID()}.pdf`,
        originalName: 'cust-only.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 2048,
        uploadedByUserId: custId,
        entityType: 'PROJECT_DOC',
      })
      .returning();

    const [writerFileV1] = await db
      .insert(fileAssets)
      .values({
        storageProvider: 'local-object-store',
        bucket: 'limena-uploads',
        storageKey: `test/writer-v1-${crypto.randomUUID()}.pdf`,
        originalName: 'draf-rempah-v1.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 4096,
        uploadedByUserId: writerUserId,
        entityType: 'WRITER_SUBMISSION',
      })
      .returning();

    // Writer CANNOT attach customer's fileAssetId (403)
    const hijackAttempt = await api(
      srv.baseUrl,
      `/api/author-portal/assignments/${assignmentId}/submissions`,
      {
        method: 'POST',
        token: writerToken,
        body: {
          title: 'Draf Bajakan',
          fileAssetId: custFile.id,
        },
      },
    );
    assert.equal(hijackAttempt.status, 403);

    // Writer submits v1 legitimately
    const submitV1 = await api(
      srv.baseUrl,
      `/api/author-portal/assignments/${assignmentId}/submissions`,
      {
        method: 'POST',
        token: writerToken,
        body: {
          title: 'Draf Bab Pengantar v1',
          fileAssetId: writerFileV1.id,
          writerNote: 'Mohon tinjauan alur bab awal.',
        },
      },
    );
    assert.equal(submitV1.status, 201);
    const subV1Id: string = submitV1.json.submission.id;

    // Editor/Admin requests revision
    const revFeedback = await api(
      srv.baseUrl,
      `/api/admin/writer-assignments/${assignmentId}/submissions/${subV1Id}/review`,
      {
        method: 'POST',
        token: superToken,
        body: {
          decision: 'REQUEST_REVISION',
          feedback: 'Perlu penambahan catatan kaki sumber arsip abad ke-17.',
        },
      },
    );
    assert.equal(revFeedback.status, 200);
    assert.equal(revFeedback.json.assignment.status, 'REVISION_REQUESTED');

    // Writer submits v2 and Editor approves
    const [writerFileV2] = await db
      .insert(fileAssets)
      .values({
        storageProvider: 'local-object-store',
        bucket: 'limena-uploads',
        storageKey: `test/writer-v2-${crypto.randomUUID()}.docx`,
        originalName: 'draf-rempah-v2.docx',
        mimeType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        sizeBytes: 6144,
        uploadedByUserId: writerUserId,
        entityType: 'WRITER_SUBMISSION',
      })
      .returning();

    const submitV2 = await api(
      srv.baseUrl,
      `/api/author-portal/assignments/${assignmentId}/submissions`,
      {
        method: 'POST',
        token: writerToken,
        body: {
          title: 'Draf Bab Pengantar v2 Final',
          fileAssetId: writerFileV2.id,
          writerNote: 'Catatan kaki sudah dilengkapi.',
        },
      },
    );
    assert.equal(submitV2.status, 201);
    const subV2Id: string = submitV2.json.submission.id;

    const approveV2 = await api(
      srv.baseUrl,
      `/api/admin/writer-assignments/${assignmentId}/submissions/${subV2Id}/review`,
      {
        method: 'POST',
        token: superToken,
        body: {
          decision: 'APPROVE',
          feedback: 'Naskah disetujui dan siap masuk tahap produksi.',
        },
      },
    );
    assert.equal(approveV2.status, 200);
    assert.equal(approveV2.json.submission.status, 'APPROVED');
    assert.equal(approveV2.json.assignment.status, 'COMPLETED');

    // Finance Admin pays writer honorarium -> records EXPENSE in financial_transactions
    const payHonorarium = await api(
      srv.baseUrl,
      `/api/admin/writer-assignments/${assignmentId}/pay`,
      {
        method: 'POST',
        token: financeAdminToken,
        body: {
          paymentMethod: 'Transfer Bank BCA',
          paymentReference: 'TRX-HON-2026-001',
          notes: 'Pelunasan honorarium & komisi penugasan.',
        },
      },
    );
    assert.equal(payHonorarium.status, 200);
    assert.equal(payHonorarium.json.assignment.honorariumStatus, 'PAID');
    assert.equal(payHonorarium.json.financialTransaction.direction, 'EXPENSE');
    assert.equal(payHonorarium.json.financialTransaction.amountIdr, 330000);

    // Writer sees paid honorarium & portfolio
    const writerFinance = await api(srv.baseUrl, '/api/author-portal/finance', {
      token: writerToken,
    });
    assert.equal(writerFinance.status, 200);
    assert.equal(writerFinance.json.summary.paidHonorariumIdr, 330000);

    // 6. Finance Ledger manual INCOME entry + summary verification
    const createIncome = await api(srv.baseUrl, '/api/admin/finance-ledger', {
      method: 'POST',
      token: financeAdminToken,
      body: {
        direction: 'INCOME',
        category: 'SERVICE_PAYMENT',
        title: 'Pelunasan Paket P4 Sejarah Rempah',
        amountIdr: 429000,
        status: 'PAID',
      },
    });
    assert.equal(createIncome.status, 201);

    const ledgerRes = await api(srv.baseUrl, '/api/admin/finance-ledger', {
      token: financeAdminToken,
    });
    assert.equal(ledgerRes.status, 200);
    assert.ok(ledgerRes.json.summary.totalIncomeIdr >= 429000);
    assert.ok(ledgerRes.json.summary.totalExpenseIdr >= 330000);

    // 7. Certificates issuance & Customer/Writer visibility
    const issueCustCert = await api(srv.baseUrl, '/api/admin/certificates', {
      method: 'POST',
      token: superToken,
      body: {
        recipientUserId: custId,
        certificateType: 'PUBLICATION_PHYSICAL',
        title: 'Sertifikat Terbit Resmi — Sejarah Jalur Rempah',
        imprint: 'KARYA',
        isbnOrHkiNumber: '978-623-0000-01-9',
        clientProjectId,
        shippingAddress: 'Jl. Malioboro No. 12, Yogyakarta',
      },
    });
    assert.equal(issueCustCert.status, 201);
    const certId: string = issueCustCert.json.certificate.id;

    const shipCert = await api(srv.baseUrl, `/api/admin/certificates/${certId}`, {
      method: 'PATCH',
      token: superToken,
      body: {
        status: 'SHIPPED',
        shippingTracking: 'JNE-LMN-99887766',
      },
    });
    assert.equal(shipCert.status, 200);
    assert.equal(shipCert.json.certificate.status, 'SHIPPED');

    const custCerts = await api(srv.baseUrl, '/api/customer/certificates', {
      token: custToken,
    });
    assert.equal(custCerts.status, 200);
    assert.equal(custCerts.json.certificates.length, 1);
    assert.equal(custCerts.json.certificates[0].shippingTracking, 'JNE-LMN-99887766');

    const issueWriterCert = await api(srv.baseUrl, '/api/admin/certificates', {
      method: 'POST',
      token: superToken,
      body: {
        recipientUserId: writerUserId,
        certificateType: 'WRITER_APPRECIATION',
        title: 'Sertifikat Kontributor Penulis Mitra Limena',
        imprint: 'KARYA',
      },
    });
    assert.equal(issueWriterCert.status, 201);

    const writerCerts = await api(srv.baseUrl, '/api/author-portal/certificates', {
      token: writerToken,
    });
    assert.equal(writerCerts.status, 200);
    assert.equal(writerCerts.json.certificates.length, 1);

    // 8. Superadmin Executive Overview, System Config (requires re-auth), Monitoring & Backup
    const overviewRes = await api(srv.baseUrl, '/api/v1/superadmin/overview', {
      token: superToken,
    });
    assert.equal(overviewRes.status, 200);
    assert.ok(overviewRes.json.accounts.CUSTOMER >= 1);
    assert.ok(overviewRes.json.accounts.WRITER >= 1);
    assert.ok(overviewRes.json.certificatesIssuedCount >= 2);

    const monitoringRes = await api(srv.baseUrl, '/api/v1/superadmin/monitoring', {
      token: superToken,
    });
    assert.equal(monitoringRes.status, 200);
    assert.equal(monitoringRes.json.health.databaseConnected, true);
    assert.ok(Array.isArray(monitoringRes.json.sessions));
    assert.ok(Array.isArray(monitoringRes.json.securityEvents));

    // Config PATCH & Backup require Re-auth
    const configNoReauth = await api(srv.baseUrl, '/api/v1/superadmin/config', {
      method: 'PATCH',
      token: superToken,
      body: { defaultKaryaRevisionLimit: 4 },
    });
    assert.equal(configNoReauth.status, 403);
    assert.equal(configNoReauth.json.code, 'REAUTH_REQUIRED');

    const reauthRes = await api(srv.baseUrl, '/api/v1/auth/reauthenticate', {
      method: 'POST',
      token: superToken,
      body: { password: 'SuperOpsPassword123' },
    });
    assert.equal(reauthRes.status, 200);
    const reauthToken: string = reauthRes.json.reauthToken;

    const configWithReauth = await api(srv.baseUrl, '/api/v1/superadmin/config', {
      method: 'PATCH',
      token: superToken,
      headers: { 'X-Reauth-Token': reauthToken },
      body: {
        defaultKaryaRevisionLimit: 4,
        announcementBanner: 'Pemeliharaan terjadwal akhir pekan pukul 23:00 WIB.',
      },
    });
    assert.equal(configWithReauth.status, 200);
    assert.equal(configWithReauth.json.config.defaultKaryaRevisionLimit, 4);

    const backupRes = await api(srv.baseUrl, '/api/v1/superadmin/backup', {
      token: superToken,
      headers: { 'X-Reauth-Token': reauthToken },
    });
    assert.equal(backupRes.status, 200);
    assert.ok(backupRes.json.exportedAt);
    assert.ok(backupRes.json.data.users.length >= 3);
    assert.ok(Array.isArray(backupRes.json.data.certificates));
  } finally {
    await srv.close();
  }
});
