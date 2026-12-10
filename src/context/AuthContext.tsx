import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { AuthUser, UserRole } from '../types/items.ts';
import {
  isFirebaseConfigured,
  registerWithEmailAccount,
  signInAsDemoUser,
  signInWithEmailAccount,
  signInWithGoogleAccount,
  signOutAccount,
  subscribeToAuthChanges,
  type AuthActionResult,
} from '../services/authService.ts';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isFirebaseLive: boolean;
  authNotice: string | null;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  clearAuthNotice: () => void;
  signInWithGoogle: () => Promise<AuthActionResult>;
  signInWithEmail: (
    email: string,
    password: string
  ) => Promise<AuthActionResult>;
  registerWithEmail: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<AuthActionResult>;
  signInDemo: (role?: UserRole) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const isFirebaseLive = useMemo(() => isFirebaseConfigured(), []);

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const openAuthModal = useCallback(() => setIsAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setIsAuthModalOpen(false), []);
  const clearAuthNotice = useCallback(() => setAuthNotice(null), []);

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    const res = await signInWithGoogleAccount();
    if (res.ok && res.user) {
      setUser(res.user);
      setAuthNotice(res.notice ?? null);
      setIsAuthModalOpen(false);
    }
    return res;
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const res = await signInWithEmailAccount(email, password);
      if (res.ok && res.user) {
        setUser(res.user);
        setAuthNotice(res.notice ?? null);
        setIsAuthModalOpen(false);
      }
      return res;
    },
    []
  );

  const registerWithEmail = useCallback(
    async (
      email: string,
      password: string,
      displayName: string
    ): Promise<AuthActionResult> => {
      const res = await registerWithEmailAccount(email, password, displayName);
      if (res.ok && res.user) {
        setUser(res.user);
        setAuthNotice(res.notice ?? null);
        setIsAuthModalOpen(false);
      }
      return res;
    },
    []
  );

  const signInDemo = useCallback((role: UserRole = 'Demo Reviewer') => {
    const demoUser = signInAsDemoUser(role);
    setUser(demoUser);
    setAuthNotice(`Signed in as ${demoUser.displayName} (${demoUser.role}).`);
    setIsAuthModalOpen(false);
  }, []);

  const signOut = useCallback(async () => {
    await signOutAccount();
    setUser(null);
    setAuthNotice(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isFirebaseLive,
      authNotice,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
      clearAuthNotice,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      signInDemo,
      signOut,
    }),
    [
      user,
      loading,
      isFirebaseLive,
      authNotice,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
      clearAuthNotice,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      signInDemo,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
