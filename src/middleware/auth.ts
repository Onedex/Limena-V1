import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { getOrCreateUser } from '../db/users.ts';
import { resolveAccountType, type AccountType } from '../lib/authDomain.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import {
  isLoginSessionValid,
  resolveEffectivePermissionsForUser,
} from '../server/services/auth.service.ts';
import { verifyAccessToken, verifyReauthToken } from '../server/utils/token.ts';

export interface DbUserRecord {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: string;
  accountType?: string | null;
  accountStatus?: string | null;
  twoFactorEnabled?: boolean | null;
  phone: string | null;
  bio: string | null;
  bankAccount: string | null;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: DbUserRecord;
  accountType?: AccountType;
  sessionJti?: string;
  permissions?: string[];
}

export async function resolveUserPermissionsByRole(
  userOrRole: string | { id: number; role: string; accountType?: string | null },
): Promise<string[]> {
  if (typeof userOrRole === 'string') {
    return resolveEffectivePermissionsForUser({
      id: 0,
      role: userOrRole,
      accountType: resolveAccountType({ role: userOrRole }),
    });
  }
  return resolveEffectivePermissionsForUser(userOrRole);
}

export function extractAuthToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) return bearer;
  }

  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const parts = cookieHeader.split(';');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const name = part.slice(0, idx).trim();
      if (name === 'limena_session') {
        try {
          return decodeURIComponent(part.slice(idx + 1).trim());
        } catch {
          return part.slice(idx + 1).trim();
        }
      }
    }
  }
  return null;
}

export async function resolveDbUserFromToken(token: string): Promise<{
  dbUser: DbUserRecord;
  accountType: AccountType;
  sessionJti?: string;
  firebaseDecoded?: DecodedIdToken;
} | null> {
  if (token.startsWith('lmn.')) {
    const payload = verifyAccessToken(token);
    if (!payload) return null;

    const validSession = await isLoginSessionValid(payload.jti, payload.sub);
    if (!validSession) return null;

    const [found] = await db
      .select()
      .from(users)
      .where(and(eq(users.id, payload.sub), isNull(users.deletedAt)))
      .limit(1);

    if (!found || !found.isActive || found.accountStatus !== 'ACTIVE') {
      return null;
    }

    return {
      dbUser: found,
      accountType: resolveAccountType(found),
      sessionJti: payload.jti,
    };
  }

  const decoded = await adminAuth.verifyIdToken(token);
  const displayName =
    typeof decoded.name === 'string' && decoded.name.trim()
      ? decoded.name.trim()
      : (decoded.email ?? 'Pelanggan LIMENA').split('@')[0];
  const dbUser = await getOrCreateUser(
    decoded.uid,
    decoded.email ?? '',
    displayName,
  );
  if (!dbUser || !dbUser.isActive || (dbUser.accountStatus && dbUser.accountStatus !== 'ACTIVE')) {
    return null;
  }
  return {
    dbUser,
    accountType: resolveAccountType(dbUser),
    firebaseDecoded: decoded,
  };
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const token = extractAuthToken(req);
  if (!token) {
    next();
    return;
  }
  try {
    const resolved = await resolveDbUserFromToken(token);
    if (resolved) {
      req.dbUser = resolved.dbUser;
      req.accountType = resolved.accountType;
      req.sessionJti = resolved.sessionJti;
      req.user = resolved.firebaseDecoded;
      req.permissions = await resolveEffectivePermissionsForUser(resolved.dbUser);
    }
  } catch {
    // Ignore invalid/expired token on optional session check
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const token = extractAuthToken(req);
  if (!token) {
    res.status(401).json({ error: 'Akses ditolak: Token autentikasi tidak ditemukan.' });
    return;
  }

  try {
    const resolved = await resolveDbUserFromToken(token);
    if (!resolved) {
      res.status(401).json({ error: 'Sesi tidak valid atau kedaluwarsa. Silakan masuk kembali.' });
      return;
    }
    req.dbUser = resolved.dbUser;
    req.accountType = resolved.accountType;
    req.sessionJti = resolved.sessionJti;
    req.user = resolved.firebaseDecoded;
    req.permissions = await resolveEffectivePermissionsForUser(resolved.dbUser);
    next();
  } catch (error) {
    console.error('Error verifying auth token:', error);
    res.status(401).json({ error: 'Sesi tidak valid atau kedaluwarsa. Silakan masuk kembali.' });
  }
};

export const requireAccountType = (allowedTypes: AccountType[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const currentType = req.accountType ?? resolveAccountType(req.dbUser ?? {});
    if (!allowedTypes.includes(currentType)) {
      res.status(403).json({
        error: `Akses ditolak: akun bertipe ${currentType} tidak diizinkan mengakses resource ini.`,
        code: 'FORBIDDEN_ACCOUNT_TYPE',
      });
      return;
    }
    next();
  };
};

export const requireRole = (allowedRoles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const accountType = req.accountType ?? resolveAccountType(req.dbUser ?? {});
    if (accountType === 'SUPERADMIN' && allowedRoles.includes('ADMIN')) {
      next();
      return;
    }
    const role = req.dbUser?.role ?? 'CUSTOMER';
    if (!allowedRoles.includes(role) && !allowedRoles.includes(accountType)) {
      res.status(403).json({
        error: 'Akses terbatas: Anda tidak memiliki hak akses untuk tindakan ini.',
      });
      return;
    }
    next();
  };
};

export const requirePermission = (permissionCode: string) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const accountType = req.accountType ?? resolveAccountType(req.dbUser ?? {});
    if (accountType === 'SUPERADMIN') {
      next();
      return;
    }
    const perms = req.permissions ?? [];
    if (!perms.includes(permissionCode)) {
      res.status(403).json({
        error: `Akses ditolak: akun "${accountType}" tidak memiliki izin "${permissionCode}".`,
        code: 'FORBIDDEN_PERMISSION',
        requiredPermission: permissionCode,
      });
      return;
    }
    next();
  };
};

export const requireAnyAdminPermission = () => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const accountType = req.accountType ?? resolveAccountType(req.dbUser ?? {});
    if (accountType === 'SUPERADMIN') {
      next();
      return;
    }
    if (accountType !== 'ADMIN') {
      res.status(403).json({
        error: 'Akses ditolak: Portal Admin hanya untuk akun Admin dan Superadmin.',
        code: 'FORBIDDEN_ADMIN',
      });
      return;
    }
    const perms = req.permissions ?? [];
    if (perms.length === 0) {
      res.status(403).json({
        error: 'Akses ditolak: akun Anda belum memiliki izin operasional admin.',
        code: 'FORBIDDEN_ADMIN',
      });
      return;
    }
    next();
  };
};

export const requireReauth = () => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const headerVal = req.headers['x-reauth-token'];
    const token = Array.isArray(headerVal) ? headerVal[0] : headerVal;
    if (!token || !req.dbUser?.id) {
      res.status(403).json({
        error: 'Verifikasi ulang kata sandi (re-authentication) diperlukan untuk tindakan sensitif ini.',
        code: 'REAUTH_REQUIRED',
      });
      return;
    }
    const payload = verifyReauthToken(token, req.dbUser.id);
    if (!payload) {
      res.status(403).json({
        error: 'Token verifikasi ulang tidak valid atau telah kedaluwarsa.',
        code: 'REAUTH_INVALID',
      });
      return;
    }
    next();
  };
};
