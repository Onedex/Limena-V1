import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  authFetch,
  clearLocalAuthToken,
  logOut,
  setLocalAuthToken,
  signInWithGoogle,
} from '../lib/firebase';
import {
  resolveAccountType,
  resolvePortalRedirectForAccountType,
  type AccountStatus,
  type AccountType,
} from '../lib/authDomain';

export interface LimenaUser {
  id: number;
  uuid?: string;
  uid: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'EDITOR' | 'AUTHOR' | 'CUSTOMER' | 'USER';
  accountType: AccountType;
  accountStatus: AccountStatus;
  emailVerifiedAt?: string | null;
  lastLoginAt?: string | null;
  twoFactorEnabled: boolean;
  requiresReview?: boolean;
  departmentCode?: string | null;
  phone: string | null;
  bio: string | null;
  bankAccount: string | null;
}

export type LoginResult =
  | {
      requiresTwoFactor: true;
      challengeToken: string;
      accountType: AccountType;
      message: string;
    }
  | {
      requiresTwoFactor: false;
      redirectTo: string;
      user: LimenaUser;
    };

export interface RegisterCustomerResult {
  requiresVerification: boolean;
  message: string;
  verificationUrlPreview?: string | null;
  verificationToken?: string;
  user: LimenaUser;
}

export interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  dbUser: LimenaUser | null;
  accountType: AccountType | null;
  redirectTo: string | null;
  permissions: string[];
  hasPermission: (permissionCode: string) => boolean;
  isAuthenticated: boolean;
  loading: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  loginWithEmail: (
    email: string,
    password: string,
    totpCode?: string,
  ) => Promise<LoginResult>;
  completeTwoFactorLogin: (
    challengeToken: string,
    totpCode: string,
  ) => Promise<{ redirectTo: string; user: LimenaUser }>;
  registerCustomer: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    organizationName?: string;
  }) => Promise<RegisterCustomerResult>;
  applyAuthenticatedSession: (token: string) => Promise<LimenaUser | null>;
  reauthenticate: (password: string, totpCode?: string) => Promise<string>;
  signOut: () => Promise<void>;
  logoutAllDevices: () => Promise<number>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [dbUser, setDbUser] = useState<LimenaUser | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncUserProfile = async (silentOnUnauthorized = false): Promise<LimenaUser | null> => {
    try {
      setAuthError(null);
      const res = await authFetch('/api/auth/session');
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        if (res.status === 401 || res.status === 403) {
          clearLocalAuthToken();
          setDbUser(null);
          setPermissions([]);
          return null;
        }
        throw new Error(body.error || 'Gagal menyinkronkan profil pengguna.');
      }
      const data = await res.json();
      const userObj = (data.user ?? null) as LimenaUser | null;
      if (userObj && !userObj.accountType) {
        userObj.accountType = resolveAccountType(userObj);
      }
      setDbUser(userObj);
      setPermissions(Array.isArray(data.permissions) ? data.permissions : []);
      return userObj;
    } catch (err) {
      console.error(err);
      setDbUser(null);
      setPermissions([]);
      if (!silentOnUnauthorized) {
        setAuthError(
          err instanceof Error ? err.message : 'Gagal memuat profil akun.',
        );
      }
      return null;
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await syncUserProfile(false);
      } else {
        await syncUserProfile(true);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const signIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      setAuthError(msg);
      throw err;
    }
  };

  const applyAuthenticatedSession = async (token: string): Promise<LimenaUser | null> => {
    setLocalAuthToken(token);
    return syncUserProfile(false);
  };

  const loginWithEmail = async (
    email: string,
    password: string,
    totpCode?: string,
  ): Promise<LoginResult> => {
    setAuthError(null);
    const res = await fetch('/api/v1/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, ...(totpCode ? { totpCode } : {}) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message = data.error || 'Email atau kata sandi tidak sesuai.';
      setAuthError(message);
      throw new Error(message);
    }

    if (data.requiresTwoFactor && data.challengeToken) {
      return {
        requiresTwoFactor: true,
        challengeToken: data.challengeToken,
        accountType: data.accountType,
        message: data.message || 'Masukkan kode autentikasi 2FA 6 digit.',
      };
    }

    if (data.token) {
      setLocalAuthToken(data.token);
    }
    const synced = (await syncUserProfile(true)) || (data.user as LimenaUser);
    const acctType = synced?.accountType ?? resolveAccountType(data.user);
    return {
      requiresTwoFactor: false,
      redirectTo: data.redirectTo || resolvePortalRedirectForAccountType(acctType),
      user: synced,
    };
  };

  const completeTwoFactorLogin = async (
    challengeToken: string,
    totpCode: string,
  ): Promise<{ redirectTo: string; user: LimenaUser }> => {
    setAuthError(null);
    const res = await fetch('/api/v1/auth/login/2fa', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengeToken, totpCode }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message = data.error || 'Kode 2FA tidak sesuai.';
      setAuthError(message);
      throw new Error(message);
    }
    if (data.token) {
      setLocalAuthToken(data.token);
    }
    const synced = (await syncUserProfile(true)) || (data.user as LimenaUser);
    const acctType = synced?.accountType ?? resolveAccountType(data.user);
    return {
      redirectTo: data.redirectTo || resolvePortalRedirectForAccountType(acctType),
      user: synced,
    };
  };

  const registerCustomer = async (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    organizationName?: string;
  }): Promise<RegisterCustomerResult> => {
    setAuthError(null);
    const res = await fetch('/api/v1/auth/register', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message = data.error || 'Pendaftaran akun gagal diproses.';
      setAuthError(message);
      throw new Error(message);
    }
    return data as RegisterCustomerResult;
  };

  const reauthenticate = async (password: string, totpCode?: string): Promise<string> => {
    const res = await authFetch('/api/v1/auth/reauthenticate', {
      method: 'POST',
      body: JSON.stringify({ password, ...(totpCode ? { totpCode } : {}) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.reauthToken) {
      throw new Error(data.error || 'Verifikasi ulang kata sandi gagal.');
    }
    return data.reauthToken as string;
  };

  const signOut = async () => {
    try {
      await authFetch('/api/v1/auth/logout', {
        method: 'POST',
      }).catch(() => undefined);
    } finally {
      clearLocalAuthToken();
      await logOut().catch(() => undefined);
      setDbUser(null);
      setPermissions([]);
      setFirebaseUser(null);
    }
  };

  const logoutAllDevices = async (): Promise<number> => {
    const res = await authFetch('/api/v1/auth/logout-all', {
      method: 'POST',
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Gagal mengakhiri seluruh sesi perangkat.');
    }
    clearLocalAuthToken();
    await logOut().catch(() => undefined);
    setDbUser(null);
    setPermissions([]);
    setFirebaseUser(null);
    return Number(data.revokedCount ?? 0);
  };

  const hasPermission = (permissionCode: string) =>
    permissions.includes(permissionCode);

  const accountType = dbUser ? resolveAccountType(dbUser) : null;
  const redirectTo = accountType
    ? resolvePortalRedirectForAccountType(accountType)
    : null;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        dbUser,
        accountType,
        redirectTo,
        permissions,
        hasPermission,
        isAuthenticated: Boolean(dbUser),
        loading,
        authError,
        signIn,
        loginWithEmail,
        completeTwoFactorLogin,
        registerCustomer,
        applyAuthenticatedSession,
        reauthenticate,
        signOut,
        logoutAllDevices,
        refreshProfile: async () => {
          await syncUserProfile(false);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
