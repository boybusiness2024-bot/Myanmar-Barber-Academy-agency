import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  auth,
  googleProvider,
  isFirebaseConfigured,
  SUPER_ADMIN_EMAIL,
} from '../lib/firebase';
import {
  getUserProfile,
  upsertUserProfile,
  verifyAdminCredentials,
} from '../lib/store';
import { hashPassword } from '../lib/crypto';
import type { AdminPermission, AdminSession, UserProfile } from '../types';

const SUPER_ADMIN_PASSWORD_HASH =
  '59c0e3db8f0a51a67a0f80a337a3e12301d8cc40e50d4a5a346b7f03abfb5b48';

const ALL_SUPER_ADMIN_PERMISSIONS: AdminPermission[] = [
  'manage_logo',
  'manage_form_fields',
  'view_applications',
  'approve_applications',
  'grade_applicants',
  'manage_interviews',
  'view_analytics',
  'manage_admins',
];

const ADMIN_SESSION_KEY = 'mba_admin_session';
const PREVIEW_USER_KEY = 'mba_preview_user';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  adminSession: AdminSession | null;
  signInWithGoogle: () => Promise<UserProfile>;
  signInPreviewUser: (email: string, name: string) => Promise<UserProfile>;
  logoutUser: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;
  loginAdminWithCredentials: (username: string, password: string) => Promise<AdminSession>;
  loginSuperAdminWithGoogle: () => Promise<AdminSession>;
  logoutAdmin: () => void;
  hasPermission: (perm: AdminPermission) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(() => {
    try {
      const raw = sessionStorage.getItem(ADMIN_SESSION_KEY);
      return raw ? (JSON.parse(raw) as AdminSession) : null;
    } catch {
      return null;
    }
  });

  const syncFirebaseUser = async (fbUser: User): Promise<UserProfile> => {
    const existing = await getUserProfile(fbUser.uid);
    if (existing) {
      return existing;
    }
    const created: UserProfile = {
      uid: fbUser.uid,
      email: (fbUser.email || '').toLowerCase(),
      displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
      photoUrl: fbUser.photoURL || '',
      updatedAt: new Date().toISOString(),
    };
    await upsertUserProfile(created);
    return created;
  };

  useEffect(() => {
    if (isFirebaseConfigured && auth) {
      const unsub = onAuthStateChanged(auth, async (fbUser) => {
        if (fbUser) {
          const profile = await syncFirebaseUser(fbUser);
          setUser(profile);
        } else {
          setUser(null);
        }
        setLoading(false);
      });
      return unsub;
    } else {
      try {
        const raw = localStorage.getItem(PREVIEW_USER_KEY);
        if (raw) {
          setUser(JSON.parse(raw) as UserProfile);
        }
      } catch {
        // ignore
      }
      setLoading(false);
    }
  }, []);

  const signInWithGoogle = async (): Promise<UserProfile> => {
    if (isFirebaseConfigured && auth) {
      const cred = await signInWithPopup(auth, googleProvider);
      const profile = await syncFirebaseUser(cred.user);
      setUser(profile);
      return profile;
    }
    throw new Error('FIREBASE_NOT_CONFIGURED');
  };

  const signInPreviewUser = async (
    email: string,
    name: string
  ): Promise<UserProfile> => {
    const normalized = email.trim().toLowerCase();
    const uid = `preview_${btoa(normalized).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`;
    const existing = await getUserProfile(uid);
    const profile: UserProfile = existing || {
      uid,
      email: normalized,
      displayName: name.trim() || normalized.split('@')[0],
      photoUrl: '',
      updatedAt: new Date().toISOString(),
    };
    await upsertUserProfile(profile);
    localStorage.setItem(PREVIEW_USER_KEY, JSON.stringify(profile));
    setUser(profile);
    return profile;
  };

  const logoutUser = async (): Promise<void> => {
    if (isFirebaseConfigured && auth) {
      await signOut(auth);
    }
    localStorage.removeItem(PREVIEW_USER_KEY);
    setUser(null);
  };

  const refreshUserProfile = async (): Promise<void> => {
    if (!user) return;
    const latest = await getUserProfile(user.uid);
    if (latest) {
      setUser(latest);
      if (!isFirebaseConfigured) {
        localStorage.setItem(PREVIEW_USER_KEY, JSON.stringify(latest));
      }
    }
  };

  const persistAdminSession = (session: AdminSession | null) => {
    setAdminSession(session);
    if (session) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    }
  };

  const loginAdminWithCredentials = async (
    username: string,
    password: string
  ): Promise<AdminSession> => {
    const cleanUser = username.trim().toLowerCase();
    const inputHash = await hashPassword(password);

    // Super Admin credentials login (Email or "superadmin" + Super Admin password)
    if (
      (cleanUser === SUPER_ADMIN_EMAIL || cleanUser === 'superadmin') &&
      inputHash === SUPER_ADMIN_PASSWORD_HASH
    ) {
      const session: AdminSession = {
        id: 'super_admin_primary',
        username: SUPER_ADMIN_EMAIL,
        displayName: 'Super Admin',
        email: SUPER_ADMIN_EMAIL,
        role: 'super_admin',
        permissions: ALL_SUPER_ADMIN_PERMISSIONS,
      };
      persistAdminSession(session);
      return session;
    }

    const account = await verifyAdminCredentials(username, password);
    if (!account) {
      throw new Error('Username သို့မဟုတ် Password မှားယွင်းနေပါသည်။');
    }
    const session: AdminSession = {
      id: account.id,
      username: account.username,
      displayName: account.displayName,
      email: account.email,
      role: account.role,
      permissions:
        account.role === 'super_admin'
          ? ALL_SUPER_ADMIN_PERMISSIONS
          : account.permissions,
    };
    persistAdminSession(session);
    return session;
  };

  const loginSuperAdminWithGoogle = async (): Promise<AdminSession> => {
    if (isFirebaseConfigured && auth) {
      const cred = await signInWithPopup(auth, googleProvider);
      const email = (cred.user.email || '').toLowerCase();
      if (email !== SUPER_ADMIN_EMAIL) {
        throw new Error(
          `ဤ Gmail (${email}) သည် Super Admin အကောင့် မဟုတ်ပါ။`
        );
      }
      const session: AdminSession = {
        id: cred.user.uid,
        username: 'superadmin',
        displayName: cred.user.displayName || 'Super Admin',
        email,
        role: 'super_admin',
        permissions: ALL_SUPER_ADMIN_PERMISSIONS,
      };
      persistAdminSession(session);
      return session;
    }

    // Local preview Super Admin login
    const session: AdminSession = {
      id: 'preview_super_admin',
      username: 'superadmin',
      displayName: 'Super Admin (Preview)',
      email: SUPER_ADMIN_EMAIL,
      role: 'super_admin',
      permissions: ALL_SUPER_ADMIN_PERMISSIONS,
    };
    persistAdminSession(session);
    return session;
  };

  const logoutAdmin = () => {
    persistAdminSession(null);
  };

  const hasPermission = (perm: AdminPermission): boolean => {
    if (!adminSession) return false;
    if (adminSession.role === 'super_admin') return true;
    return adminSession.permissions.includes(perm);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        adminSession,
        signInWithGoogle,
        signInPreviewUser,
        logoutUser,
        refreshUserProfile,
        loginAdminWithCredentials,
        loginSuperAdminWithGoogle,
        logoutAdmin,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
