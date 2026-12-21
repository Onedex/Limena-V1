import crypto from 'node:crypto';
import type { Request } from 'express';
import { and, count, desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  adminProfiles,
  adminUserPermissions,
  authTokens,
  customerProfiles,
  loginSessions,
  permissions,
  rolePermissions,
  roles,
  superadminProfiles,
  users,
} from '../../db/schema.ts';
import { ensureSeeded } from '../../db/seed.ts';
import {
  expandGranularPermissionsWithLegacy,
  normalizeEmail,
  resolveAccountType,
  resolvePortalRedirectForAccountType,
  validatePasswordStrength,
  type AccountType,
} from '../../lib/authDomain.ts';
import { AppError, ForbiddenError, UnauthorizedError } from '../../lib/errors.ts';
import {
  buildOtpAuthUri,
  generateTotpSecret,
  verifyTotpCode,
} from '../../lib/totp.ts';
import { recordAuditLog } from '../middleware/security.ts';
import { hashPassword, verifyPassword } from '../utils/password.ts';
import {
  generateOneTimeToken,
  hashOneTimeToken,
  revokeAccessToken,
  signAccessToken,
  signReauthToken,
  signTwoFactorChallengeToken,
  verifyAccessToken,
  verifyTwoFactorChallengeToken,
} from '../utils/token.ts';

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
const SESSION_TTL_SECONDS = 24 * 60 * 60;

export function sanitizePublicUser(
  user: typeof users.$inferSelect,
  extras?: { departmentCode?: string | null },
) {
  const accountType = resolveAccountType(user);
  return {
    id: user.id,
    uuid: user.uuid,
    uid: user.uid,
    email: user.email,
    name: user.name,
    role: user.role,
    accountType,
    accountStatus: user.accountStatus || (user.isActive ? 'ACTIVE' : 'INACTIVE'),
    emailVerifiedAt: user.emailVerifiedAt,
    lastLoginAt: user.lastLoginAt,
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
    requiresReview: Boolean(user.requiresReview),
    departmentCode: extras?.departmentCode ?? null,
    phone: user.phone,
    bio: user.bio,
    bankAccount: user.bankAccount,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function resolveUserDepartmentCode(userId: number): Promise<string | null> {
  const [ap] = await db
    .select({ departmentCode: adminProfiles.departmentCode })
    .from(adminProfiles)
    .where(eq(adminProfiles.userId, userId))
    .limit(1);
  return ap?.departmentCode ?? null;
}

export async function resolveEffectivePermissionsForUser(user: {
  id: number;
  role: string;
  accountType?: string | null;
}): Promise<string[]> {
  const accountType = resolveAccountType(user);
  if (accountType === 'CUSTOMER' || accountType === 'WRITER') {
    return [];
  }
  if (accountType === 'SUPERADMIN') {
    return expandGranularPermissionsWithLegacy([], true);
  }

  // ADMIN: combine explicit per-user granular permissions + legacy role permissions if present
  const userGranularRows = await db
    .select({ code: adminUserPermissions.permissionCode })
    .from(adminUserPermissions)
    .where(eq(adminUserPermissions.userId, user.id));

  if (userGranularRows.length > 0) {
    return expandGranularPermissionsWithLegacy(
      userGranularRows.map((r) => r.code),
      false,
    );
  }

  // Fallback to legacy role permissions table only for legacy ADMIN/EDITOR accounts
  const roleRows = await db
    .select({ code: permissions.code })
    .from(rolePermissions)
    .innerJoin(roles, eq(rolePermissions.roleId, roles.id))
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(eq(roles.code, user.role));

  return roleRows.map((r) => r.code);
}

function getClientMeta(req?: Request) {
  const ipAddress =
    req?.ip ||
    req?.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() ||
    null;
  const userAgent = req?.headers['user-agent']?.slice(0, 240) || null;
  return { ipAddress, userAgent };
}

async function createLoginSessionAndToken(
  user: typeof users.$inferSelect,
  req?: Request,
) {
  const jti = crypto.randomUUID();
  const accountType = resolveAccountType(user);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  const { ipAddress, userAgent } = getClientMeta(req);

  await db.insert(loginSessions).values({
    jti,
    userId: user.id,
    accountType,
    ipAddress,
    userAgent,
    expiresAt,
  });

  const token = signAccessToken(
    {
      id: user.id,
      uid: user.uid,
      email: user.email,
      role: user.role,
      accountType,
    },
    SESSION_TTL_SECONDS,
    jti,
  );

  return { token, jti, expiresAt, accountType };
}

export async function isLoginSessionValid(jti: string, userId: number): Promise<boolean> {
  const [sess] = await db
    .select()
    .from(loginSessions)
    .where(and(eq(loginSessions.jti, jti), eq(loginSessions.userId, userId)))
    .limit(1);
  if (!sess) return false;
  if (sess.revokedAt) return false;
  if (new Date(sess.expiresAt).getTime() <= Date.now()) return false;
  return true;
}

export async function getSuperadminSetupStatus() {
  await ensureSeeded();
  const existingSuperadmins = await db
    .select({ value: count() })
    .from(users)
    .where(and(eq(users.accountType, 'SUPERADMIN'), isNull(users.deletedAt)));
  const total = Number(existingSuperadmins[0]?.value ?? 0);
  return {
    initialized: total > 0,
    superadminCount: total,
  };
}

export async function initializeFirstSuperadmin(
  input: {
    name: string;
    email: string;
    password: string;
    phone?: string | null;
    enableTwoFactor?: boolean;
  },
  req?: Request,
) {
  await ensureSeeded();
  const status = await getSuperadminSetupStatus();
  if (status.initialized) {
    throw new ForbiddenError(
      'Setup awal Superadmin sudah terkunci karena akun Superadmin utama telah terdaftar.',
    );
  }

  const strength = validatePasswordStrength(input.password);
  if (!strength.valid) {
    throw new AppError(strength.error!, 400, 'WEAK_PASSWORD');
  }

  const normalizedEmail = normalizeEmail(input.email);
  const [existingEmail] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existingEmail) {
    throw new AppError(
      'Email ini sudah digunakan oleh akun lain. Gunakan email khusus untuk Superadmin.',
      409,
      'EMAIL_ALREADY_EXISTS',
    );
  }

  const passwordHash = await hashPassword(input.password);
  const uid = `super-${crypto.randomUUID()}`;
  const twoFactorSecret = input.enableTwoFactor ? generateTotpSecret() : null;

  const created = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        name: input.name.trim(),
        phone: input.phone?.trim() || null,
        passwordHash,
        role: 'ADMIN',
        accountType: 'SUPERADMIN',
        accountStatus: 'ACTIVE',
        emailVerifiedAt: new Date(),
        passwordUpdatedAt: new Date(),
        twoFactorEnabled: false,
        twoFactorSecret,
        isActive: true,
      })
      .returning();

    await tx.insert(superadminProfiles).values({
      userId: user.id,
      superadminCode: `SUP-${String(user.id).padStart(4, '0')}`,
      title: 'Principal System Authority',
      isInitialSetup: true,
    });

    return user;
  });

  const { token, accountType } = await createLoginSessionAndToken(created, req);
  const perms = await resolveEffectivePermissionsForUser(created);

  await recordAuditLog({
    actorUserId: created.id,
    action: 'SUPERADMIN_INITIAL_SETUP',
    entityType: 'USER',
    entityId: created.id,
    req,
    metadata: { email: created.email, accountType: 'SUPERADMIN' },
  });

  return {
    token,
    tokenType: 'Bearer',
    redirectTo: resolvePortalRedirectForAccountType(accountType),
    user: sanitizePublicUser(created),
    permissions: perms,
    totpSetup: twoFactorSecret
      ? {
          secret: twoFactorSecret,
          otpauthUri: buildOtpAuthUri({ secret: twoFactorSecret, email: created.email }),
        }
      : null,
  };
}

export async function registerLocalUser(
  input: {
    email: string;
    password: string;
    name: string;
    phone?: string | null;
    organizationName?: string | null;
  },
  req?: Request,
) {
  await ensureSeeded();
  const normalizedEmail = normalizeEmail(input.email);
  const strength = validatePasswordStrength(input.password);
  if (!strength.valid) {
    throw new AppError(strength.error!, 400, 'WEAK_PASSWORD');
  }

  const existing = await db
    .select()
    .from(users)
    .where(and(eq(users.email, normalizedEmail), isNull(users.deletedAt)))
    .limit(1);

  if (existing[0]) {
    throw new AppError(
      'Alamat email ini sudah terdaftar pada sistem LIMENA. Gunakan email lain atau masuk ke akun Anda.',
      409,
      'EMAIL_ALREADY_EXISTS',
    );
  }

  const passwordHash = await hashPassword(input.password);
  const uid = `cust-${crypto.randomUUID()}`;
  const { rawToken, tokenHash } = generateOneTimeToken();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const { ipAddress } = getClientMeta(req);

  const created = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        name: input.name.trim(),
        phone: input.phone?.trim() || null,
        passwordHash,
        // Strictly CUSTOMER only — self-registration never creates Writer, Admin, or Superadmin
        role: 'CUSTOMER',
        accountType: 'CUSTOMER',
        accountStatus: 'PENDING_VERIFICATION',
        emailVerifiedAt: null,
        passwordUpdatedAt: new Date(),
        isActive: true,
      })
      .returning();

    await tx.insert(customerProfiles).values({
      userId: user.id,
      customerCode: `CUST-${String(user.id).padStart(4, '0')}`,
      organizationName: input.organizationName?.trim() || null,
    });

    await tx.insert(authTokens).values({
      userId: user.id,
      tokenType: 'EMAIL_VERIFY',
      tokenHash,
      expiresAt,
      ipAddress,
    });

    return user;
  });

  await recordAuditLog({
    actorUserId: created.id,
    action: 'AUTH_REGISTER_CUSTOMER',
    entityType: 'USER',
    entityId: created.id,
    req,
    metadata: { email: created.email, accountType: 'CUSTOMER', status: 'PENDING_VERIFICATION' },
  });

  return {
    requiresVerification: true,
    message:
      'Pendaftaran Customer berhasil. Silakan verifikasi alamat email Anda sebelum masuk.',
    verificationUrlPreview: `/verifikasi-email?token=${rawToken}`,
    verificationToken: rawToken,
    user: sanitizePublicUser(created),
  };
}

export async function verifyEmailToken(rawToken: string, req?: Request) {
  await ensureSeeded();
  const tokenHash = hashOneTimeToken(rawToken);
  const [record] = await db
    .select()
    .from(authTokens)
    .where(
      and(
        eq(authTokens.tokenHash, tokenHash),
        eq(authTokens.tokenType, 'EMAIL_VERIFY'),
      ),
    )
    .limit(1);

  if (!record || record.usedAt) {
    throw new AppError(
      'Token verifikasi email tidak valid atau sudah pernah digunakan.',
      400,
      'INVALID_VERIFICATION_TOKEN',
    );
  }
  if (new Date(record.expiresAt).getTime() <= Date.now()) {
    throw new AppError(
      'Token verifikasi email sudah kedaluwarsa. Silakan minta tautan verifikasi baru.',
      400,
      'EXPIRED_VERIFICATION_TOKEN',
    );
  }

  const updatedUser = await db.transaction(async (tx) => {
    await tx
      .update(authTokens)
      .set({ usedAt: new Date() })
      .where(eq(authTokens.id, record.id));

    const [user] = await tx
      .update(users)
      .set({
        accountStatus: 'ACTIVE',
        emailVerifiedAt: new Date(),
        isActive: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, record.userId))
      .returning();

    return user;
  });

  if (!updatedUser) {
    throw new AppError('Akun pengguna tidak ditemukan.', 404, 'USER_NOT_FOUND');
  }

  await recordAuditLog({
    actorUserId: updatedUser.id,
    action: 'AUTH_EMAIL_VERIFIED',
    entityType: 'USER',
    entityId: updatedUser.id,
    req,
    metadata: { email: updatedUser.email },
  });

  return {
    verified: true,
    message: 'Email berhasil diverifikasi. Silakan masuk menggunakan akun Anda.',
    user: sanitizePublicUser(updatedUser),
  };
}

export async function resendVerificationEmail(email: string, req?: Request) {
  await ensureSeeded();
  const normalizedEmail = normalizeEmail(email);
  const [found] = await db
    .select()
    .from(users)
    .where(and(eq(users.email, normalizedEmail), isNull(users.deletedAt)))
    .limit(1);

  if (!found || found.accountStatus === 'ACTIVE') {
    return {
      sent: true,
      message:
        'Jika akun belum terverifikasi, tautan verifikasi baru telah disiapkan.',
      verificationUrlPreview: null as string | null,
    };
  }

  const { rawToken, tokenHash } = generateOneTimeToken();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const { ipAddress } = getClientMeta(req);

  await db.insert(authTokens).values({
    userId: found.id,
    tokenType: 'EMAIL_VERIFY',
    tokenHash,
    expiresAt,
    ipAddress,
  });

  await recordAuditLog({
    actorUserId: found.id,
    action: 'AUTH_VERIFICATION_RESENT',
    entityType: 'USER',
    entityId: found.id,
    req,
    metadata: { email: found.email },
  });

  return {
    sent: true,
    message: 'Tautan verifikasi email baru telah diterbitkan.',
    verificationUrlPreview: `/verifikasi-email?token=${rawToken}`,
    verificationToken: rawToken,
  };
}

export async function loginLocalUser(
  input: { email: string; password: string; totpCode?: string },
  req?: Request,
) {
  await ensureSeeded();
  const normalizedEmail = normalizeEmail(input.email);
  const [found] = await db
    .select()
    .from(users)
    .where(and(eq(users.email, normalizedEmail), isNull(users.deletedAt)))
    .limit(1);

  if (!found) {
    throw new UnauthorizedError('Email atau kata sandi tidak sesuai.');
  }

  if (found.lockedUntil && new Date(found.lockedUntil).getTime() > Date.now()) {
    const minutesLeft = Math.ceil(
      (new Date(found.lockedUntil).getTime() - Date.now()) / 60000,
    );
    throw new AppError(
      `Akun terkunci sementara karena terlalu banyak percobaan login gagal. Coba lagi dalam ${minutesLeft} menit.`,
      429,
      'ACCOUNT_LOCKED',
    );
  }

  if (found.accountStatus === 'PENDING_VERIFICATION') {
    throw new AppError(
      'Email akun Anda belum diverifikasi. Silakan klik tautan verifikasi email sebelum masuk.',
      403,
      'EMAIL_UNVERIFIED',
    );
  }

  if (
    found.accountStatus === 'PENDING_INVITATION' ||
    found.accountStatus === 'INVITATION_SENT'
  ) {
    throw new AppError(
      'Akun belum diaktivasi. Gunakan tautan aktivasi undangan untuk mengatur kata sandi terlebih dahulu.',
      403,
      'ACCOUNT_NOT_ACTIVATED',
    );
  }

  if (found.accountStatus === 'SUSPENDED') {
    throw new AppError(
      'Akun ini sedang ditangguhkan oleh administrator.',
      403,
      'ACCOUNT_SUSPENDED',
    );
  }

  if (!found.isActive || found.accountStatus === 'INACTIVE') {
    throw new AppError('Akun pengguna dinonaktifkan.', 403, 'ACCOUNT_INACTIVE');
  }

  if (!found.passwordHash) {
    throw new AppError(
      'Akun ini belum memiliki kata sandi lokal. Silakan gunakan fitur Reset Kata Sandi atau aktivasi undangan.',
      401,
      'PASSWORD_NOT_SET',
    );
  }

  const valid = await verifyPassword(input.password, found.passwordHash);
  if (!valid) {
    const nextFailed = (found.failedLoginAttempts ?? 0) + 1;
    const shouldLock = nextFailed >= MAX_FAILED_LOGIN_ATTEMPTS;
    const lockedUntil = shouldLock ? new Date(Date.now() + LOCKOUT_DURATION_MS) : null;

    await db
      .update(users)
      .set({
        failedLoginAttempts: nextFailed,
        lockedUntil,
        updatedAt: new Date(),
      })
      .where(eq(users.id, found.id));

    await recordAuditLog({
      actorUserId: found.id,
      action: shouldLock ? 'AUTH_ACCOUNT_LOCKED' : 'AUTH_LOGIN_FAILED',
      entityType: 'USER',
      entityId: found.id,
      req,
      metadata: { email: found.email, failedAttempts: nextFailed },
    });

    throw new UnauthorizedError(
      shouldLock
        ? 'Terlalu banyak percobaan gagal. Akun dikunci selama 15 menit.'
        : 'Email atau kata sandi tidak sesuai.',
    );
  }

  // Enforce 2FA challenge if enabled on account
  if (found.twoFactorEnabled && found.twoFactorSecret) {
    if (!input.totpCode) {
      const challengeToken = signTwoFactorChallengeToken({
        id: found.id,
        email: found.email,
      });
      return {
        requiresTwoFactor: true,
        challengeToken,
        accountType: resolveAccountType(found),
        message: 'Masukkan kode 2FA 6 digit dari aplikasi autentikator Anda.',
      };
    }

    const okTotp = verifyTotpCode(found.twoFactorSecret, input.totpCode);
    if (!okTotp) {
      const nextFailed = (found.failedLoginAttempts ?? 0) + 1;
      await db
        .update(users)
        .set({ failedLoginAttempts: nextFailed, updatedAt: new Date() })
        .where(eq(users.id, found.id));
      await recordAuditLog({
        actorUserId: found.id,
        action: 'AUTH_2FA_FAILED',
        entityType: 'USER',
        entityId: found.id,
        req,
      });
      throw new UnauthorizedError('Kode autentikasi dua faktor (2FA) tidak valid.');
    }
  }

  await db
    .update(users)
    .set({
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(users.id, found.id));

  const { token, accountType } = await createLoginSessionAndToken(found, req);
  const perms = await resolveEffectivePermissionsForUser(found);
  const departmentCode =
    accountType === 'ADMIN' ? await resolveUserDepartmentCode(found.id) : null;

  await recordAuditLog({
    actorUserId: found.id,
    action: 'AUTH_LOGIN',
    entityType: 'USER',
    entityId: found.id,
    req,
    metadata: {
      email: found.email,
      accountType,
      twoFactorUsed: Boolean(found.twoFactorEnabled),
    },
  });

  return {
    requiresTwoFactor: false,
    token,
    tokenType: 'Bearer',
    redirectTo: resolvePortalRedirectForAccountType(accountType),
    user: sanitizePublicUser(found, { departmentCode }),
    permissions: perms,
  };
}

export async function verifyTwoFactorLogin(
  input: { challengeToken: string; totpCode: string },
  req?: Request,
) {
  await ensureSeeded();
  const payload = verifyTwoFactorChallengeToken(input.challengeToken);
  if (!payload) {
    throw new UnauthorizedError(
      'Sesi tantangan 2FA tidak valid atau sudah kedaluwarsa. Silakan masuk ulang.',
    );
  }

  const [found] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, payload.sub), isNull(users.deletedAt)))
    .limit(1);

  if (!found || !found.isActive || found.accountStatus !== 'ACTIVE' || !found.twoFactorSecret) {
    throw new UnauthorizedError('Akun tidak memenuhi syarat verifikasi 2FA.');
  }

  if (!verifyTotpCode(found.twoFactorSecret, input.totpCode)) {
    await recordAuditLog({
      actorUserId: found.id,
      action: 'AUTH_2FA_FAILED',
      entityType: 'USER',
      entityId: found.id,
      req,
    });
    throw new UnauthorizedError('Kode 2FA 6 digit tidak sesuai.');
  }

  await db
    .update(users)
    .set({
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(users.id, found.id));

  const { token, accountType } = await createLoginSessionAndToken(found, req);
  const perms = await resolveEffectivePermissionsForUser(found);
  const departmentCode =
    accountType === 'ADMIN' ? await resolveUserDepartmentCode(found.id) : null;

  await recordAuditLog({
    actorUserId: found.id,
    action: 'AUTH_LOGIN_2FA_VERIFIED',
    entityType: 'USER',
    entityId: found.id,
    req,
    metadata: { email: found.email, accountType },
  });

  return {
    token,
    tokenType: 'Bearer',
    redirectTo: resolvePortalRedirectForAccountType(accountType),
    user: sanitizePublicUser(found, { departmentCode }),
    permissions: perms,
  };
}

export async function requestPasswordReset(email: string, req?: Request) {
  await ensureSeeded();
  const normalizedEmail = normalizeEmail(email);
  const [found] = await db
    .select()
    .from(users)
    .where(and(eq(users.email, normalizedEmail), isNull(users.deletedAt)))
    .limit(1);

  if (!found || found.accountStatus === 'INACTIVE' || found.accountStatus === 'SUSPENDED') {
    return {
      sent: true,
      message:
        'Jika alamat email terdaftar dan aktif, instruksi reset kata sandi telah dikirimkan.',
      resetUrlPreview: null as string | null,
    };
  }

  const { rawToken, tokenHash } = generateOneTimeToken();
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
  const { ipAddress } = getClientMeta(req);

  await db.insert(authTokens).values({
    userId: found.id,
    tokenType: 'PASSWORD_RESET',
    tokenHash,
    expiresAt,
    ipAddress,
  });

  await recordAuditLog({
    actorUserId: found.id,
    action: 'AUTH_PASSWORD_RESET_REQUESTED',
    entityType: 'USER',
    entityId: found.id,
    req,
    metadata: { email: found.email },
  });

  return {
    sent: true,
    message:
      'Instruksi pemulihan kata sandi telah diterbitkan. Gunakan tautan sebelum kedaluwarsa (1 jam).',
    resetUrlPreview: `/reset-password?token=${rawToken}`,
    resetToken: rawToken,
  };
}

export async function resetPasswordWithToken(
  input: { token: string; newPassword: string },
  req?: Request,
) {
  await ensureSeeded();
  const strength = validatePasswordStrength(input.newPassword);
  if (!strength.valid) {
    throw new AppError(strength.error!, 400, 'WEAK_PASSWORD');
  }

  const tokenHash = hashOneTimeToken(input.token);
  const [record] = await db
    .select()
    .from(authTokens)
    .where(
      and(
        eq(authTokens.tokenHash, tokenHash),
        eq(authTokens.tokenType, 'PASSWORD_RESET'),
      ),
    )
    .limit(1);

  if (!record || record.usedAt) {
    throw new AppError(
      'Token reset kata sandi tidak valid atau sudah pernah digunakan.',
      400,
      'INVALID_RESET_TOKEN',
    );
  }
  if (new Date(record.expiresAt).getTime() <= Date.now()) {
    throw new AppError(
      'Token reset kata sandi telah kedaluwarsa.',
      400,
      'EXPIRED_RESET_TOKEN',
    );
  }

  const passwordHash = await hashPassword(input.newPassword);

  await db.transaction(async (tx) => {
    await tx
      .update(authTokens)
      .set({ usedAt: new Date() })
      .where(eq(authTokens.id, record.id));

    await tx
      .update(users)
      .set({
        passwordHash,
        passwordUpdatedAt: new Date(),
        failedLoginAttempts: 0,
        lockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, record.userId));

    // Revoke all existing sessions on password reset
    await tx
      .update(loginSessions)
      .set({
        revokedAt: new Date(),
        revokeReason: 'PASSWORD_RESET',
      })
      .where(
        and(
          eq(loginSessions.userId, record.userId),
          isNull(loginSessions.revokedAt),
        ),
      );
  });

  await recordAuditLog({
    actorUserId: record.userId,
    action: 'AUTH_PASSWORD_RESET_COMPLETED',
    entityType: 'USER',
    entityId: record.userId,
    req,
  });

  return {
    ok: true,
    message: 'Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru Anda.',
  };
}

export async function setupTotpForUser(userId: number, req?: Request) {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);

  if (!user) {
    throw new AppError('Pengguna tidak ditemukan.', 404, 'NOT_FOUND');
  }
  const accountType = resolveAccountType(user);
  if (accountType !== 'ADMIN' && accountType !== 'SUPERADMIN') {
    throw new ForbiddenError('Autentikasi dua faktor (2FA) diperuntukkan bagi Admin dan Superadmin.');
  }

  const secret = generateTotpSecret();
  await db
    .update(users)
    .set({ twoFactorSecret: secret, updatedAt: new Date() })
    .where(eq(users.id, userId));

  await recordAuditLog({
    actorUserId: userId,
    action: 'AUTH_2FA_SETUP_INITIATED',
    entityType: 'USER',
    entityId: userId,
    req,
  });

  return {
    secret,
    otpauthUri: buildOtpAuthUri({ secret, email: user.email }),
  };
}

export async function enableTotpForUser(
  userId: number,
  totpCode: string,
  req?: Request,
) {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);

  if (!user || !user.twoFactorSecret) {
    throw new AppError('Inisialisasi secret 2FA belum dilakukan.', 400, 'TOTP_NOT_SETUP');
  }

  if (!verifyTotpCode(user.twoFactorSecret, totpCode)) {
    throw new AppError('Kode 2FA tidak cocok dengan secret autentikator Anda.', 400, 'INVALID_TOTP');
  }

  const [updated] = await db
    .update(users)
    .set({ twoFactorEnabled: true, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();

  await recordAuditLog({
    actorUserId: userId,
    action: 'AUTH_2FA_ENABLED',
    entityType: 'USER',
    entityId: userId,
    req,
  });

  return sanitizePublicUser(updated!);
}

export async function disableTotpForUser(
  userId: number,
  password: string,
  req?: Request,
) {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);

  if (!user || !user.passwordHash) {
    throw new UnauthorizedError('Verifikasi kata sandi gagal.');
  }
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    throw new UnauthorizedError('Kata sandi tidak sesuai.');
  }

  const [updated] = await db
    .update(users)
    .set({ twoFactorEnabled: false, twoFactorSecret: null, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();

  await recordAuditLog({
    actorUserId: userId,
    action: 'AUTH_2FA_DISABLED',
    entityType: 'USER',
    entityId: userId,
    req,
  });

  return sanitizePublicUser(updated!);
}

export async function reauthenticateUser(
  userId: number,
  input: { password: string; totpCode?: string },
  req?: Request,
) {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);

  if (!user || !user.passwordHash) {
    throw new UnauthorizedError('Gagal memverifikasi ulang identitas Anda.');
  }
  const okPassword = await verifyPassword(input.password, user.passwordHash);
  if (!okPassword) {
    await recordAuditLog({
      actorUserId: userId,
      action: 'AUTH_REAUTH_FAILED',
      entityType: 'USER',
      entityId: userId,
      req,
    });
    throw new UnauthorizedError('Kata sandi konfirmasi tidak sesuai.');
  }

  if (user.twoFactorEnabled && user.twoFactorSecret) {
    if (!input.totpCode || !verifyTotpCode(user.twoFactorSecret, input.totpCode)) {
      throw new UnauthorizedError('Kode 2FA diperlukan untuk tindakan sensitif ini.');
    }
  }

  const reauthToken = signReauthToken(userId, 600);
  await recordAuditLog({
    actorUserId: userId,
    action: 'AUTH_REAUTH_VERIFIED',
    entityType: 'USER',
    entityId: userId,
    req,
  });

  return {
    reauthToken,
    expiresInSeconds: 600,
  };
}

export async function listUserSessions(userId: number, currentJti?: string) {
  const rows = await db
    .select()
    .from(loginSessions)
    .where(eq(loginSessions.userId, userId))
    .orderBy(desc(loginSessions.createdAt))
    .limit(25);

  const now = Date.now();
  return rows.map((s) => ({
    id: s.id,
    jti: s.jti,
    ipAddress: s.ipAddress,
    userAgent: s.userAgent,
    createdAt: s.createdAt,
    lastSeenAt: s.lastSeenAt,
    expiresAt: s.expiresAt,
    revokedAt: s.revokedAt,
    revokeReason: s.revokeReason,
    isCurrent: Boolean(currentJti && s.jti === currentJti),
    isActive: !s.revokedAt && new Date(s.expiresAt).getTime() > now,
  }));
}

export async function revokeSingleSession(
  userId: number,
  sessionId: string,
  req?: Request,
) {
  const [updated] = await db
    .update(loginSessions)
    .set({
      revokedAt: new Date(),
      revokeReason: 'USER_REVOKED_SESSION',
    })
    .where(and(eq(loginSessions.id, sessionId), eq(loginSessions.userId, userId)))
    .returning();

  if (!updated) {
    throw new AppError('Sesi tidak ditemukan.', 404, 'SESSION_NOT_FOUND');
  }

  await recordAuditLog({
    actorUserId: userId,
    action: 'AUTH_SESSION_REVOKED',
    entityType: 'LOGIN_SESSION',
    entityId: sessionId,
    req,
  });

  return updated;
}

export async function logoutLocalSession(
  rawToken: string | undefined,
  actorUserId: number,
  req?: Request,
): Promise<void> {
  if (rawToken?.startsWith('lmn.')) {
    const payload = verifyAccessToken(rawToken);
    if (payload?.jti) {
      await db
        .update(loginSessions)
        .set({ revokedAt: new Date(), revokeReason: 'LOGOUT' })
        .where(eq(loginSessions.jti, payload.jti));
    }
    revokeAccessToken(rawToken);
  }
  await recordAuditLog({
    actorUserId,
    action: 'AUTH_LOGOUT',
    entityType: 'USER',
    entityId: actorUserId,
    req,
  });
}

export async function logoutAllSessions(
  actorUserId: number,
  targetUserId: number,
  req?: Request,
) {
  const revoked = await db
    .update(loginSessions)
    .set({
      revokedAt: new Date(),
      revokeReason: 'LOGOUT_ALL_DEVICES',
    })
    .where(
      and(
        eq(loginSessions.userId, targetUserId),
        isNull(loginSessions.revokedAt),
      ),
    )
    .returning();

  await recordAuditLog({
    actorUserId,
    action: 'AUTH_LOGOUT_ALL_DEVICES',
    entityType: 'USER',
    entityId: targetUserId,
    req,
    metadata: { revokedCount: revoked.length },
  });

  return {
    revokedCount: revoked.length,
    message: `${revoked.length} sesi aktif berhasil dicabut dari semua perangkat.`,
  };
}

export async function changeOwnPassword(
  userId: number,
  input: { currentPassword: string; newPassword: string },
  req?: Request,
) {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);

  if (!user || !user.passwordHash) {
    throw new UnauthorizedError('Akun tidak memiliki kata sandi lokal aktif.');
  }

  const ok = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!ok) {
    await recordAuditLog({
      actorUserId: userId,
      action: 'AUTH_CHANGE_PASSWORD_FAILED',
      entityType: 'USER',
      entityId: userId,
      req,
    });
    throw new UnauthorizedError('Kata sandi saat ini tidak sesuai.');
  }

  const pwCheck = validatePasswordStrength(input.newPassword);
  if (!pwCheck.valid) {
    throw new AppError(pwCheck.error || 'Kata sandi baru terlalu lemah.', 400, 'WEAK_PASSWORD');
  }

  const nextHash = await hashPassword(input.newPassword);
  await db
    .update(users)
    .set({
      passwordHash: nextHash,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));

  await recordAuditLog({
    actorUserId: userId,
    action: 'AUTH_PASSWORD_CHANGED',
    entityType: 'USER',
    entityId: userId,
    req,
  });

  return { ok: true, message: 'Kata sandi berhasil diperbarui.' };
}

