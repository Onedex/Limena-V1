import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const logOut = () => signOut(auth);

const LOCAL_TOKEN_KEY = 'limena_access_token';
let inMemoryToken: string | null = null;

export function getLocalAuthToken(): string | null {
  if (inMemoryToken) return inMemoryToken;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const stored = window.sessionStorage.getItem(LOCAL_TOKEN_KEY);
      if (stored) {
        inMemoryToken = stored;
        return stored;
      }
    }
  } catch {
    // ignore storage access issues in sandboxed frames
  }
  return null;
}

export function setLocalAuthToken(token: string | null): void {
  inMemoryToken = token;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (token) {
        window.sessionStorage.setItem(LOCAL_TOKEN_KEY, token);
      } else {
        window.sessionStorage.removeItem(LOCAL_TOKEN_KEY);
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function clearLocalAuthToken(): void {
  setLocalAuthToken(null);
}

export async function authFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  const localToken = getLocalAuthToken();

  if (localToken) {
    if (!headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${localToken}`);
    }
  } else {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (user && !headers.has('Authorization')) {
      const token = await user.getIdToken();
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(input, {
    ...init,
    credentials: 'include',
    headers,
  });
}
