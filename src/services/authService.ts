import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import type { AuthUser, UserRole } from '../types/items.ts';
import { sanitizeText, validateAuthCredentials } from '../utils/security.ts';

const DEMO_SESSION_KEY = 'lfd_auth_session_v1';

export interface FirebaseEnvConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  appId?: string;
}

function readFirebaseEnvConfig(): FirebaseEnvConfig {
  const env =
    typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ? (import.meta as unknown as { env: Record<string, string | undefined> })
          .env
      : {};

  return {
    apiKey: env.VITE_FIREBASE_API_KEY?.trim(),
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
    projectId: env.VITE_FIREBASE_PROJECT_ID?.trim(),
    appId: env.VITE_FIREBASE_APP_ID?.trim(),
  };
}

export function isFirebaseConfigured(
  config: FirebaseEnvConfig = readFirebaseEnvConfig()
): boolean {
  return Boolean(
    config.apiKey && config.authDomain && config.projectId && config.appId
  );
}

let cachedAuth: Auth | null = null;

function getFirebaseAuthInstance(): Auth | null {
  const config = readFirebaseEnvConfig();
  if (!isFirebaseConfigured(config)) {
    return null;
  }
  if (cachedAuth) return cachedAuth;

  try {
    const app: FirebaseApp =
      getApps().length > 0
        ? getApps()[0]
        : initializeApp({
            apiKey: config.apiKey,
            authDomain: config.authDomain,
            projectId: config.projectId,
            appId: config.appId,
          });
    cachedAuth = getAuth(app);
    return cachedAuth;
  } catch {
    return null;
  }
}

export function mapFirebaseUser(firebaseUser: User): AuthUser {
  const email = firebaseUser.email || 'member@campus.edu';
  const displayName =
    firebaseUser.displayName || email.split('@')[0] || 'Campus Member';
  const providerId = firebaseUser.providerData?.[0]?.providerId;

  return {
    uid: firebaseUser.uid,
    email,
    displayName,
    role: 'Campus Member',
    provider: providerId === 'google.com' ? 'google' : 'password',
    isDemo: false,
    photoURL: firebaseUser.photoURL ?? undefined,
  };
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please verify your credentials or try Quick Demo Sign-In.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 6 characters).';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing. You can retry or use Quick Demo Sign-In.';
    case 'auth/popup-blocked':
    case 'auth/unauthorized-domain':
      return 'Google popup sign-in was blocked in this preview environment. Switched to Demo Session.';
    case 'auth/network-request-failed':
      return 'Network error contacting authentication service. Please check your connection.';
    default:
      return 'Authentication could not be completed. You can use Quick Demo Sign-In to continue.';
  }
}

export function createDemoUser(
  role: UserRole = 'Demo Reviewer',
  customProfile?: { email?: string; displayName?: string }
): AuthUser {
  const cleanName = sanitizeText(customProfile?.displayName ?? '', 80);
  const cleanEmail = sanitizeText(customProfile?.email ?? '', 160).toLowerCase();

  if (cleanEmail) {
    const derivedName =
      cleanName ||
      cleanEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
    return {
      uid: `demo-${cleanEmail.replace(/[^a-z0-9]/g, '').slice(0, 20)}`,
      email: cleanEmail,
      displayName: derivedName || 'Campus Member',
      role: 'Campus Member',
      provider: 'demo',
      isDemo: true,
    };
  }

  if (role === 'Campus Member') {
    return {
      uid: 'demo-student-jordan',
      email: 'jtaylor@campus.edu',
      displayName: 'Jordan Taylor',
      role: 'Campus Member',
      provider: 'demo',
      isDemo: true,
    };
  }

  return {
    uid: 'demo-reviewer-alex',
    email: 'reviewer@campus.edu',
    displayName: 'Alex Rivera',
    role: 'Demo Reviewer',
    provider: 'demo',
    isDemo: true,
  };
}

export function loadStoredDemoSession(): AuthUser | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (!parsed.uid || !parsed.email || !parsed.displayName) return null;
    return {
      uid: String(parsed.uid),
      email: String(parsed.email),
      displayName: String(parsed.displayName),
      role:
        parsed.role === 'Demo Reviewer' ? 'Demo Reviewer' : 'Campus Member',
      provider: 'demo',
      isDemo: true,
    };
  } catch {
    return null;
  }
}

export function saveStoredDemoSession(user: AuthUser | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (!user) {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
    } else {
      window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user));
    }
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export interface AuthActionResult {
  ok: boolean;
  user?: AuthUser;
  notice?: string;
  error?: string;
}

export function subscribeToAuthChanges(
  callback: (user: AuthUser | null) => void
): () => void {
  const auth = getFirebaseAuthInstance();
  if (!auth) {
    callback(loadStoredDemoSession());
    return () => {};
  }

  return onAuthStateChanged(auth, (firebaseUser) => {
    if (firebaseUser) {
      callback(mapFirebaseUser(firebaseUser));
    } else {
      callback(loadStoredDemoSession());
    }
  });
}

export async function signInWithGoogleAccount(): Promise<AuthActionResult> {
  const auth = getFirebaseAuthInstance();
  if (!auth) {
    const demoUser = createDemoUser('Campus Member');
    saveStoredDemoSession(demoUser);
    return {
      ok: true,
      user: demoUser,
      notice:
        'Firebase Auth is not configured in this preview environment; signed in via Demo Session.',
    };
  }

  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const credential = await signInWithPopup(auth, provider);
    saveStoredDemoSession(null);
    return {
      ok: true,
      user: mapFirebaseUser(credential.user),
    };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/unauthorized-domain'
    ) {
      const demoUser = createDemoUser('Campus Member');
      saveStoredDemoSession(demoUser);
      return {
        ok: true,
        user: demoUser,
        notice: mapFirebaseAuthError(err),
      };
    }
    return {
      ok: false,
      error: mapFirebaseAuthError(err),
    };
  }
}

export async function signInWithEmailAccount(
  email: string,
  password: string
): Promise<AuthActionResult> {
  const validation = validateAuthCredentials({
    email,
    password,
    mode: 'signin',
  });
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const auth = getFirebaseAuthInstance();
  if (!auth) {
    const demoUser = createDemoUser('Campus Member', {
      email: validation.email,
    });
    saveStoredDemoSession(demoUser);
    return {
      ok: true,
      user: demoUser,
      notice:
        'Signed in with local preview session (Firebase Auth env keys are not configured).',
    };
  }

  try {
    const credential = await signInWithEmailAndPassword(
      auth,
      validation.email,
      validation.password
    );
    saveStoredDemoSession(null);
    return {
      ok: true,
      user: mapFirebaseUser(credential.user),
    };
  } catch (err) {
    return {
      ok: false,
      error: mapFirebaseAuthError(err),
    };
  }
}

export async function registerWithEmailAccount(
  email: string,
  password: string,
  displayName: string
): Promise<AuthActionResult> {
  const validation = validateAuthCredentials({
    email,
    password,
    mode: 'signup',
    displayName,
  });
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const auth = getFirebaseAuthInstance();
  if (!auth) {
    const demoUser = createDemoUser('Campus Member', {
      email: validation.email,
      displayName: validation.displayName,
    });
    saveStoredDemoSession(demoUser);
    return {
      ok: true,
      user: demoUser,
      notice:
        'Account created in local preview session (Firebase Auth env keys are not configured).',
    };
  }

  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      validation.email,
      validation.password
    );
    if (validation.displayName) {
      await updateProfile(credential.user, {
        displayName: validation.displayName,
      });
    }
    saveStoredDemoSession(null);
    return {
      ok: true,
      user: {
        ...mapFirebaseUser(credential.user),
        displayName: validation.displayName || credential.user.email || 'Campus Member',
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: mapFirebaseAuthError(err),
    };
  }
}

export function signInAsDemoUser(role: UserRole = 'Demo Reviewer'): AuthUser {
  const demoUser = createDemoUser(role);
  saveStoredDemoSession(demoUser);
  return demoUser;
}

export async function signOutAccount(): Promise<void> {
  saveStoredDemoSession(null);
  const auth = getFirebaseAuthInstance();
  if (auth && auth.currentUser) {
    try {
      await signOut(auth);
    } catch {
      // Ignore signOut errors after clearing local state
    }
  }
}
