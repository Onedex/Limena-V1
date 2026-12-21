import type { NextFunction, Response } from 'express';
import { resolveAccountType, type AccountType } from '../../lib/authDomain.ts';
import {
  type AuthRequest,
  extractAuthToken,
  resolveDbUserFromToken,
} from '../../middleware/auth.ts';
import { resolveEffectivePermissionsForUser } from '../services/auth.service.ts';
import { verifyReauthToken } from '../utils/token.ts';

export interface V1AuthRequest extends AuthRequest {
  permissions?: string[];
  rawToken?: string;
}

export async function requireV1Auth(
  req: V1AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const token = extractAuthToken(req);
  if (!token) {
    res.status(401).json({
      error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.',
      code: 'UNAUTHORIZED',
    });
    return;
  }
  req.rawToken = token;

  try {
    const resolved = await resolveDbUserFromToken(token);
    if (!resolved) {
      res.status(401).json({
        error: 'Sesi tidak valid, dicabut, atau akun belum aktif.',
        code: 'UNAUTHORIZED',
      });
      return;
    }

    req.dbUser = resolved.dbUser;
    req.accountType = resolved.accountType;
    req.sessionJti = resolved.sessionJti;
    req.user = resolved.firebaseDecoded;
    req.permissions = await resolveEffectivePermissionsForUser(resolved.dbUser);
    next();
  } catch (err) {
    console.error('V1 auth error:', err);
    res.status(401).json({
      error: 'Sesi tidak valid atau kedaluwarsa. Silakan masuk kembali.',
      code: 'UNAUTHORIZED',
    });
  }
}

export function requireV1AccountType(allowedTypes: AccountType[]) {
  return (req: V1AuthRequest, res: Response, next: NextFunction): void => {
    const current = req.accountType ?? resolveAccountType(req.dbUser ?? {});
    if (!allowedTypes.includes(current)) {
      res.status(403).json({
        error: `Akses ditolak: akun ${current} tidak memiliki izin untuk resource ini.`,
        code: 'FORBIDDEN_ACCOUNT_TYPE',
      });
      return;
    }
    next();
  };
}

export function requireV1Role(allowedRoles: string[]) {
  return (req: V1AuthRequest, res: Response, next: NextFunction): void => {
    const accountType = req.accountType ?? resolveAccountType(req.dbUser ?? {});
    if (accountType === 'SUPERADMIN' && allowedRoles.includes('ADMIN')) {
      next();
      return;
    }
    const role = req.dbUser?.role ?? 'CUSTOMER';
    if (!allowedRoles.includes(role) && !allowedRoles.includes(accountType)) {
      res.status(403).json({
        error: 'Akses ditolak: peran Anda tidak memiliki izin untuk tindakan ini.',
        code: 'FORBIDDEN',
      });
      return;
    }
    next();
  };
}

export function requirePermission(permissionCode: string) {
  return (req: V1AuthRequest, res: Response, next: NextFunction): void => {
    const accountType = req.accountType ?? resolveAccountType(req.dbUser ?? {});
    if (accountType === 'SUPERADMIN') {
      next();
      return;
    }
    const perms = req.permissions ?? [];
    if (!perms.includes(permissionCode)) {
      res.status(403).json({
        error: `Akses ditolak: akun "${accountType}" tidak memiliki hak akses "${permissionCode}".`,
        code: 'FORBIDDEN',
        requiredPermission: permissionCode,
      });
      return;
    }
    next();
  };
}

export function requireV1Reauth() {
  return (req: V1AuthRequest, res: Response, next: NextFunction): void => {
    const headerVal = req.headers['x-reauth-token'];
    const token = Array.isArray(headerVal) ? headerVal[0] : headerVal;
    if (!token || !req.dbUser?.id || !verifyReauthToken(token, req.dbUser.id)) {
      res.status(403).json({
        error: 'Verifikasi ulang kata sandi diperlukan untuk melakukan aksi ini.',
        code: 'REAUTH_REQUIRED',
      });
      return;
    }
    next();
  };
}
