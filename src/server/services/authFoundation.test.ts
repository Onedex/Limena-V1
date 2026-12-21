import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import { AppError } from '../../lib/errors.ts';
import { generateTotpCode } from '../../lib/totp.ts';
import { v1Router } from '../routes/v1.ts';
import { authorPortalRouter } from '../routes/authorPortal.ts';
import { customerPortalRouter } from '../routes/customerPortal.ts';
import { adminRouter } from '../routes/admin.ts';

function buildTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/v1', v1Router);
  app.use('/api/author-portal', authorPortalRouter);
  app.use('/api/customer', customerPortalRouter);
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
      console.error('Test Express Error:', err);
      res.status(500).json({ error: 'Internal server error in test' });
    },
  );
  return app;
}

async function startServer() {
  const app = buildTestApp();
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

test('Master Prompt 1: All 16 auth, account separation, RBAC, 2FA, session, and security conditions', async () => {
  const srv = await startServer();
  try {
    // 1. Initial Superadmin bootstrap status & one-time setup + lock
    const initialStatus = await api(srv.baseUrl, '/api/v1/auth/superadmin-status');
    assert.equal(initialStatus.status, 200);
    assert.equal(initialStatus.json.initialized, false);

    const setupRes = await api(srv.baseUrl, '/api/v1/auth/superadmin-setup', {
      method: 'POST',
      body: {
        name: 'Principal Superadmin',
        email: 'superadmin@limena.test',
        password: 'SuperPassword123',
      },
    });
    assert.equal(setupRes.status, 201);
    assert.equal(setupRes.json.user.accountType, 'SUPERADMIN');
    assert.equal(setupRes.json.redirectTo, '/superadmin');
    const superToken: string = setupRes.json.token;
    assert.ok(superToken.startsWith('lmn.'));

    const lockedStatus = await api(srv.baseUrl, '/api/v1/auth/superadmin-status');
    assert.equal(lockedStatus.json.initialized, true);

    const secondSetup = await api(srv.baseUrl, '/api/v1/auth/superadmin-setup', {
      method: 'POST',
      body: {
        name: 'Rogue Superadmin',
        email: 'rogue@limena.test',
        password: 'RoguePassword123',
      },
    });
    assert.equal(secondSetup.status, 403);

    // 2 & 3. Customer self-registration strictly creates CUSTOMER & requires email verification
    const regCust = await api(srv.baseUrl, '/api/v1/auth/register', {
      method: 'POST',
      body: {
        name: 'Budi Pelanggan',
        email: 'budi@customer.test',
        password: 'CustomerPass123',
        // Attempting privilege escalation via extra fields must not affect accountType
        accountType: 'SUPERADMIN',
        role: 'ADMIN',
      },
    });
    assert.equal(regCust.status, 201);
    assert.equal(regCust.json.requiresVerification, true);
    assert.equal(regCust.json.user.accountType, 'CUSTOMER');
    assert.equal(regCust.json.user.accountStatus, 'PENDING_VERIFICATION');

    // Unverified login blocked
    const unverifiedLogin = await api(srv.baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'budi@customer.test', password: 'CustomerPass123' },
    });
    assert.equal(unverifiedLogin.status, 403);
    assert.equal(unverifiedLogin.json.code, 'EMAIL_UNVERIFIED');

    // Verify email -> ACTIVE
    const verifyRes = await api(srv.baseUrl, '/api/v1/auth/verify-email', {
      method: 'POST',
      body: { token: regCust.json.verificationToken },
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.json.user.accountStatus, 'ACTIVE');

    // Reusing email verify token fails
    const reuseVerify = await api(srv.baseUrl, '/api/v1/auth/verify-email', {
      method: 'POST',
      body: { token: regCust.json.verificationToken },
    });
    assert.equal(reuseVerify.status, 400);

    // 4 & 5. Unified login redirects Customer -> /pelanggan; Customer blocked from Writer/Admin/Superadmin
    const custLogin = await api(srv.baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'budi@customer.test', password: 'CustomerPass123' },
    });
    assert.equal(custLogin.status, 200);
    assert.equal(custLogin.json.user.accountType, 'CUSTOMER');
    assert.equal(custLogin.json.redirectTo, '/pelanggan');
    const custToken: string = custLogin.json.token;

    const custOnCustomerPortal = await api(srv.baseUrl, '/api/customer/dashboard', {
      token: custToken,
    });
    assert.equal(custOnCustomerPortal.status, 200);

    const custOnWriterPortal = await api(srv.baseUrl, '/api/author-portal/dashboard', {
      token: custToken,
    });
    assert.equal(custOnWriterPortal.status, 403);

    const custOnSubmissions = await api(srv.baseUrl, '/api/v1/submissions', {
      token: custToken,
    });
    assert.equal(custOnSubmissions.status, 403);

    const custOnAdmin = await api(srv.baseUrl, '/api/admin/overview', {
      token: custToken,
    });
    assert.equal(custOnAdmin.status, 403);

    // 6. Writer creation rejects Customer email collision with 409 EMAIL_BELONGS_TO_CUSTOMER
    const duplicateEmailWriter = await api(srv.baseUrl, '/api/v1/admin/writers', {
      method: 'POST',
      token: superToken,
      body: {
        name: 'Budi Penulis',
        email: 'budi@customer.test',
      },
    });
    assert.equal(duplicateEmailWriter.status, 409);
    assert.equal(duplicateEmailWriter.json.code, 'EMAIL_BELONGS_TO_CUSTOMER');

    // 7 & 8. Create Writer with distinct email -> INVITATION_SENT -> cannot login until activated
    const createWriter = await api(srv.baseUrl, '/api/v1/admin/writers', {
      method: 'POST',
      token: superToken,
      body: {
        name: 'Siti Penulis',
        email: 'siti@writer.test',
        penName: 'S. Aksara',
        expertise: 'Filsafat & Sejarah',
      },
    });
    assert.equal(createWriter.status, 201);
    assert.equal(createWriter.json.user.accountType, 'WRITER');
    assert.equal(createWriter.json.user.accountStatus, 'INVITATION_SENT');
    const writerInviteToken: string = createWriter.json.invitation.activationToken;

    const preActivationLogin = await api(srv.baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'siti@writer.test', password: 'WriterPass123' },
    });
    assert.equal(preActivationLogin.status, 403);
    assert.equal(preActivationLogin.json.code, 'ACCOUNT_NOT_ACTIVATED');

    const inspectInvite = await api(
      srv.baseUrl,
      `/api/v1/auth/invitations/${writerInviteToken}`,
    );
    assert.equal(inspectInvite.status, 200);
    assert.equal(inspectInvite.json.invitationType, 'WRITER');

    const activateWriter = await api(srv.baseUrl, '/api/v1/auth/invitations/accept', {
      method: 'POST',
      body: { token: writerInviteToken, password: 'WriterPass123' },
    });
    assert.equal(activateWriter.status, 200);
    assert.equal(activateWriter.json.accountType, 'WRITER');

    // One-time invitation token cannot be reused
    const reuseInvite = await api(srv.baseUrl, '/api/v1/auth/invitations/accept', {
      method: 'POST',
      body: { token: writerInviteToken, password: 'WriterPass456' },
    });
    assert.equal(reuseInvite.status, 400);

    // 9. Writer logs in -> /penulis; Writer blocked from Customer portal & Admin
    const writerLogin = await api(srv.baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'siti@writer.test', password: 'WriterPass123' },
    });
    assert.equal(writerLogin.status, 200);
    assert.equal(writerLogin.json.user.accountType, 'WRITER');
    assert.equal(writerLogin.json.redirectTo, '/penulis');
    const writerToken: string = writerLogin.json.token;

    const writerOnWriterPortal = await api(srv.baseUrl, '/api/author-portal/dashboard', {
      token: writerToken,
    });
    assert.equal(writerOnWriterPortal.status, 200);

    const writerOnCustomerPortal = await api(srv.baseUrl, '/api/customer/dashboard', {
      token: writerToken,
    });
    assert.equal(writerOnCustomerPortal.status, 403);

    const writerOnServiceReq = await api(srv.baseUrl, '/api/v1/services/requests', {
      method: 'POST',
      token: writerToken,
      body: { serviceId: 1, projectTitle: 'Blocked' },
    });
    assert.equal(writerOnServiceReq.status, 403);

    // 10 & 11. Superadmin creates Admin (ADMIN_EDITORIAL) -> Admin cannot manage Superadmin/Admins
    const createAdmin = await api(srv.baseUrl, '/api/v1/superadmin/admins', {
      method: 'POST',
      token: superToken,
      body: {
        name: 'Dewi Editorial',
        email: 'dewi@admin.test',
        departmentCode: 'ADMIN_EDITORIAL',
        permissionCodes: ['dashboard:view', 'manuscripts:view', 'manuscripts:approve'],
      },
    });
    assert.equal(createAdmin.status, 201);
    assert.equal(createAdmin.json.user.accountType, 'ADMIN');
    const adminId: number = createAdmin.json.user.id;
    const adminInviteToken: string = createAdmin.json.invitation.activationToken;

    const activateAdmin = await api(srv.baseUrl, '/api/v1/auth/invitations/accept', {
      method: 'POST',
      body: { token: adminInviteToken, password: 'AdminPass123' },
    });
    assert.equal(activateAdmin.status, 200);

    const adminLogin = await api(srv.baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'dewi@admin.test', password: 'AdminPass123' },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.json.user.accountType, 'ADMIN');
    assert.equal(adminLogin.json.redirectTo, '/admin');
    const adminToken: string = adminLogin.json.token;

    // Admin Editorial CAN read submissions (mapped from manuscripts:view -> submissions:read)
    const adminReadSubmissions = await api(srv.baseUrl, '/api/v1/submissions', {
      token: adminToken,
    });
    assert.equal(adminReadSubmissions.status, 200);

    // Admin Editorial CANNOT access Finance/Admin-payments or Superadmin routes or Writer-only POST
    const adminOnPayments = await api(srv.baseUrl, '/api/admin/payments', {
      token: adminToken,
    });
    assert.equal(adminOnPayments.status, 403);

    const adminOnSuperadminCreate = await api(srv.baseUrl, '/api/v1/superadmin/admins', {
      method: 'POST',
      token: adminToken,
      body: {
        name: 'Rogue Admin',
        email: 'rogueadmin@limena.test',
        departmentCode: 'ADMIN_OPERASIONAL',
      },
    });
    assert.equal(adminOnSuperadminCreate.status, 403);

    // 12. Superadmin updates Admin permissions -> REAUTH REQUIRED -> cannot modify without X-Reauth-Token
    const updateWithoutReauth = await api(
      srv.baseUrl,
      `/api/v1/superadmin/admins/${adminId}/permissions`,
      {
        method: 'PATCH',
        token: superToken,
        body: { permissionCodes: ['dashboard:view', 'writers:view', 'writers:create'] },
      },
    );
    assert.equal(updateWithoutReauth.status, 403);
    assert.equal(updateWithoutReauth.json.code, 'REAUTH_REQUIRED');

    const reauthRes = await api(srv.baseUrl, '/api/v1/auth/reauthenticate', {
      method: 'POST',
      token: superToken,
      body: { password: 'SuperPassword123' },
    });
    assert.equal(reauthRes.status, 200);
    const reauthToken: string = reauthRes.json.reauthToken;

    const updateWithReauth = await api(
      srv.baseUrl,
      `/api/v1/superadmin/admins/${adminId}/permissions`,
      {
        method: 'PATCH',
        token: superToken,
        headers: { 'X-Reauth-Token': reauthToken },
        body: { permissionCodes: ['dashboard:view', 'writers:view', 'writers:create'] },
      },
    );
    assert.equal(updateWithReauth.status, 200);

    // 13. 2FA TOTP flow for Superadmin
    const setup2fa = await api(srv.baseUrl, '/api/v1/auth/2fa/setup', {
      method: 'POST',
      token: superToken,
    });
    assert.equal(setup2fa.status, 200);
    const totpSecret: string = setup2fa.json.secret;
    const validTotp = generateTotpCode(totpSecret);

    const enable2fa = await api(srv.baseUrl, '/api/v1/auth/2fa/enable', {
      method: 'POST',
      token: superToken,
      body: { totpCode: validTotp },
    });
    assert.equal(enable2fa.status, 200);
    assert.equal(enable2fa.json.user.twoFactorEnabled, true);

    const login2faChallenge = await api(srv.baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'superadmin@limena.test', password: 'SuperPassword123' },
    });
    assert.equal(login2faChallenge.status, 200);
    assert.equal(login2faChallenge.json.requiresTwoFactor, true);
    assert.ok(login2faChallenge.json.challengeToken);

    const login2faDone = await api(srv.baseUrl, '/api/v1/auth/login/2fa', {
      method: 'POST',
      body: {
        challengeToken: login2faChallenge.json.challengeToken,
        totpCode: generateTotpCode(totpSecret),
      },
    });
    assert.equal(login2faDone.status, 200);
    assert.ok(login2faDone.json.token);

    // 14. Brute-force lockout after 5 wrong passwords on Customer account
    for (let i = 0; i < 4; i++) {
      const failRes = await api(srv.baseUrl, '/api/v1/auth/login', {
        method: 'POST',
        body: { email: 'budi@customer.test', password: 'WrongPassword9' },
      });
      assert.equal(failRes.status, 401);
    }
    const lockAttempt = await api(srv.baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'budi@customer.test', password: 'WrongPassword9' },
    });
    assert.equal(lockAttempt.status, 401);
    const blockedAfterLock = await api(srv.baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'budi@customer.test', password: 'CustomerPass123' },
    });
    assert.equal(blockedAfterLock.status, 429);
    assert.equal(blockedAfterLock.json.code, 'ACCOUNT_LOCKED');

    // 15. Forgot Password + Reset Password clears lockout & revokes previous sessions
    const forgotRes = await api(srv.baseUrl, '/api/v1/auth/forgot-password', {
      method: 'POST',
      body: { email: 'budi@customer.test' },
    });
    assert.equal(forgotRes.status, 200);
    const resetRes = await api(srv.baseUrl, '/api/v1/auth/reset-password', {
      method: 'POST',
      body: { token: forgotRes.json.resetToken, newPassword: 'CustomerNewPass99' },
    });
    assert.equal(resetRes.status, 200);

    // Old customer session token must now be invalid (401)
    const oldTokenCheck = await api(srv.baseUrl, '/api/v1/auth/me', {
      token: custToken,
    });
    assert.equal(oldTokenCheck.status, 401);

    const custNewLogin = await api(srv.baseUrl, '/api/v1/auth/login', {
      method: 'POST',
      body: { email: 'budi@customer.test', password: 'CustomerNewPass99' },
    });
    assert.equal(custNewLogin.status, 200);

    // 16. Logout All Devices & Last Superadmin Protection & Suspend lifecycle
    const logoutAll = await api(srv.baseUrl, '/api/v1/auth/logout-all', {
      method: 'POST',
      token: writerToken,
    });
    assert.equal(logoutAll.status, 200);
    const writerAfterLogoutAll = await api(srv.baseUrl, '/api/v1/auth/me', {
      token: writerToken,
    });
    assert.equal(writerAfterLogoutAll.status, 401);

    // Cannot suspend last active Superadmin or self
    const selfSuspend = await api(
      srv.baseUrl,
      `/api/v1/admin/users/${setupRes.json.user.id}/status`,
      {
        method: 'PATCH',
        token: login2faDone.json.token,
        body: { status: 'SUSPENDED' },
      },
    );
    assert.equal(selfSuspend.status, 400);

    // Suspend Admin and verify Admin token is revoked immediately
    const suspendAdmin = await api(srv.baseUrl, `/api/v1/admin/users/${adminId}/status`, {
      method: 'PATCH',
      token: login2faDone.json.token,
      body: { status: 'SUSPENDED' },
    });
    assert.equal(suspendAdmin.status, 200);
    const adminAfterSuspend = await api(srv.baseUrl, '/api/v1/auth/me', {
      token: adminToken,
    });
    assert.equal(adminAfterSuspend.status, 401);

    // Audit log recorded critical security actions
    const auditLogs = await api(srv.baseUrl, '/api/v1/audit-logs?limit=50', {
      token: login2faDone.json.token,
    });
    assert.equal(auditLogs.status, 200);
    const actions = (auditLogs.json.auditLogs ?? []).map((l: any) => l.action);
    assert.ok(actions.includes('SUPERADMIN_INITIAL_SETUP'));
    assert.ok(actions.includes('AUTH_REGISTER_CUSTOMER'));
    assert.ok(actions.includes('WRITER_ACCOUNT_CREATED'));
    assert.ok(actions.includes('ADMIN_ACCOUNT_CREATED'));
    assert.ok(actions.includes('ADMIN_PERMISSIONS_UPDATED'));
    assert.ok(actions.includes('AUTH_2FA_ENABLED'));
    assert.ok(actions.includes('AUTH_ACCOUNT_LOCKED'));
  } finally {
    await srv.close();
  }
});
