import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updatePassword,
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
  findAdminByEmailOrUsername,
  getAdminByVerifiedEmail,
  getEmailByAdminUsername,
  getSuperAdminProfile,
  getUserProfile,
  subscribeAdminEmailAccess,
  updateAdminAccount,
  updateOwnAdminEmailProfile,
  updateSuperAdminProfile,
  upsertUserProfile,
  verifyAdminCredentials,
} from '../lib/store';
import { hashPassword } from '../lib/crypto';
import { toSafeErrorMessage } from '../lib/errors';
import { clearAdminGoogleToken, saveAdminGoogleToken } from '../lib/r2';
import { requestDirectGoogleAccessToken } from '../lib/googleDirectAuth';
import type { AdminPermission, AdminSession, UserProfile } from '../types';

export const ALL_SUPER_ADMIN_PERMISSIONS: AdminPermission[] = [
  'view_applications',
  'accept_cv',
  'manage_interviews',
  'manage_hiring',
  'grade_applicants',
  'edit_users',
  'ban_users',
  'delete_users',
  'manage_form_fields',
  'manage_logo',
  'view_analytics',
  'manage_admins',
];

const ADMIN_SESSION_KEY = 'mba_admin_session_v2';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  adminSession: AdminSession | null;
  signInWithGoogle: () => Promise<UserProfile>;
  signInWithEmailPassword: (email: string, password: string) => Promise<UserProfile>;
  logoutUser: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;
  changeUserPassword: (newPassword: string) => Promise<void>;
  requestUserPasswordReset: (email: string) => Promise<void>;
  loginAdminWithCredentials: (username: string, password: string) => Promise<AdminSession>;
  loginSuperAdminWithGoogle: () => Promise<AdminSession>;
  connectAdminGmail: () => Promise<string>;
  updateCurrentAdminProfile: (params: {
    displayName?: string;
    photoUrl?: string;
    email?: string;
    newPassword?: string;
  }) => Promise<void>;
  logoutAdmin: () => void;
  hasPermission: (perm: AdminPermission) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(() => {
    try {
      const raw =
        localStorage.getItem(ADMIN_SESSION_KEY) ||
        sessionStorage.getItem(ADMIN_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AdminSession;
      // Migrate any legacy sessionStorage session into localStorage so refreshes & new tabs stay signed in
      localStorage.setItem(ADMIN_SESSION_KEY, raw);
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
      return parsed;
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
      displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Applicant',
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
          try {
            const profile = await syncFirebaseUser(fbUser);
            setUser(profile);
          } catch {
            setUser({
              uid: fbUser.uid,
              email: (fbUser.email || '').toLowerCase(),
              displayName: fbUser.displayName || 'Applicant',
              photoUrl: fbUser.photoURL || '',
              updatedAt: new Date().toISOString(),
            });
          }
        } else {
          setUser(null);
        }
        setLoading(false);
      });
      return unsub;
    }
    setLoading(false);
  }, []);

  const signInWithGoogle = async (): Promise<UserProfile> => {
    if (!auth) throw new Error('Connection error. Please try again later.');
    try {
      let fbUser: User;
      try {
        const accessToken = await requestDirectGoogleAccessToken({
          scopes: ['openid', 'email', 'profile'],
          prompt: 'select_account',
        });
        const credential = GoogleAuthProvider.credential(null, accessToken);
        const cred = await signInWithCredential(auth, credential);
        fbUser = cred.user;
      } catch (gisErr) {
        if (gisErr instanceof Error && gisErr.message === 'GIS_UNAVAILABLE') {
          const cred = await signInWithPopup(auth, googleProvider);
          fbUser = cred.user;
        } else {
          throw gisErr;
        }
      }

      const profile = await syncFirebaseUser(fbUser);
      // Clear any previous admin session when signing in as an applicant user
      persistAdminSession(null);
      clearAdminGoogleToken();
      setUser(profile);
      return profile;
    } catch (err) {
      throw new Error(toSafeErrorMessage(err, 'Connection error. Unable to sign in.'));
    }
  };

  const signInWithEmailPassword = async (
    email: string,
    password: string
  ): Promise<UserProfile> => {
    if (!auth) throw new Error('Connection error. Please try again later.');
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const profile = await syncFirebaseUser(cred.user);
      persistAdminSession(null);
      clearAdminGoogleToken();
      setUser(profile);
      return profile;
    } catch (err) {
      throw new Error(toSafeErrorMessage(err, 'Invalid email or password.'));
    }
  };

  const logoutUser = async (): Promise<void> => {
    try {
      if (auth) await signOut(auth);
      persistAdminSession(null);
      clearAdminGoogleToken();
      setUser(null);
    } catch (err) {
      throw new Error(toSafeErrorMessage(err, 'Connection error while signing out.'));
    }
  };

  const refreshUserProfile = async (): Promise<void> => {
    if (!user) return;
    const latest = await getUserProfile(user.uid);
    if (latest) setUser(latest);
  };

  const changeUserPassword = async (newPassword: string): Promise<void> => {
    if (!auth || !auth.currentUser) {
      throw new Error('Please sign in again to update your password.');
    }
    if (newPassword.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }
    try {
      await updatePassword(auth.currentUser, newPassword);
    } catch (err) {
      throw new Error(toSafeErrorMessage(err, 'Could not update password. Please try again.'));
    }
  };

  const requestUserPasswordReset = async (email: string): Promise<void> => {
    if (!auth) throw new Error('Connection error. Please try again.');
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(toSafeErrorMessage(err, 'Unable to send password reset email.'));
    }
  };

  const persistAdminSession = (session: AdminSession | null) => {
    setAdminSession(session);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
      if (session) {
        localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(ADMIN_SESSION_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  // Real-time permission sync for Common Admins:
  // Wait until Auth finishes restoring on page refresh before verifying access,
  // so a refresh NEVER falsely logs out a signed-in Admin.
  useEffect(() => {
    if (
      loading ||
      !adminSession ||
      adminSession.role === 'super_admin' ||
      !adminSession.email ||
      !auth?.currentUser
    ) {
      return;
    }
    const unsub = subscribeAdminEmailAccess(adminSession.email, (latest) => {
      if (!latest || !latest.active) {
        clearAdminGoogleToken();
        persistAdminSession(null);
        return;
      }
      const nextPerms =
        latest.role === 'super_admin'
          ? ALL_SUPER_ADMIN_PERMISSIONS
          : latest.permissions;
      const samePerms =
        nextPerms.length === adminSession.permissions.length &&
        nextPerms.every((p) => adminSession.permissions.includes(p));
      if (
        !samePerms ||
        latest.displayName !== adminSession.displayName ||
        (latest.photoUrl || '') !== (adminSession.photoUrl || '')
      ) {
        persistAdminSession({
          ...adminSession,
          displayName: latest.displayName,
          photoUrl: latest.photoUrl || adminSession.photoUrl || '',
          permissions: nextPerms,
        });
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user?.uid, adminSession?.role, adminSession?.email]);

  const loginAdminWithCredentials = async (
    username: string,
    password: string
  ): Promise<AdminSession> => {
    try {
      const cleanUser = username.trim().toLowerCase();
      const inputHash = await hashPassword(password);

      // 1. Check Super Admin profile
      const superProfile = await getSuperAdminProfile();
      if (
        (cleanUser === SUPER_ADMIN_EMAIL ||
          cleanUser === superProfile.email.toLowerCase() ||
          cleanUser === 'superadmin') &&
        inputHash === superProfile.passwordHash
      ) {
        const session: AdminSession = {
          id: 'super_admin_primary',
          username: superProfile.email,
          displayName: superProfile.displayName || 'Super Admin',
          photoUrl: superProfile.photoUrl || '',
          email: superProfile.email,
          role: 'super_admin',
          permissions: ALL_SUPER_ADMIN_PERMISSIONS,
        };
        persistAdminSession(session);
        return session;
      }

      // 2. Appointed Common Admin: authenticate securely via Firebase Auth Email/Password
      if (auth) {
        let targetEmail = cleanUser;
        if (!targetEmail.includes('@')) {
          const resolved = await getEmailByAdminUsername(cleanUser);
          if (resolved) targetEmail = resolved;
        }

        if (targetEmail.includes('@')) {
          try {
            const cred = await signInWithEmailAndPassword(auth, targetEmail, password);
            const verifiedEmail = (cred.user.email || targetEmail).toLowerCase();
            const indexedAdmin = await getAdminByVerifiedEmail(verifiedEmail);
            if (!indexedAdmin || !indexedAdmin.active) {
              await signOut(auth).catch(() => {});
              throw new Error('This account is not an active Admin.');
            }
            const session: AdminSession = {
              id: indexedAdmin.id,
              username: indexedAdmin.username,
              displayName: indexedAdmin.displayName,
              photoUrl: indexedAdmin.photoUrl || cred.user.photoURL || '',
              email: verifiedEmail,
              role: indexedAdmin.role,
              permissions:
                indexedAdmin.role === 'super_admin'
                  ? ALL_SUPER_ADMIN_PERMISSIONS
                  : indexedAdmin.permissions,
            };
            persistAdminSession(session);
            return session;
          } catch (fbErr) {
            const code = (fbErr as { code?: string })?.code || '';
            if (
              code === 'auth/wrong-password' ||
              code === 'auth/invalid-credential' ||
              code === 'auth/user-not-found'
            ) {
              throw new Error(
                'Invalid username/email or password. If you joined via Google, sign in with Gmail once and set your password inside My Profile & Password.'
              );
            }
            throw fbErr;
          }
        }
      }

      // Legacy fallback check (for local preview mode)
      const account = await verifyAdminCredentials(username, password).catch(() => null);
      if (!account) {
        throw new Error(
          'Invalid username or password. If you joined via Google, sign in with Gmail once and set your password inside My Profile & Password.'
        );
      }

      const session: AdminSession = {
        id: account.id,
        username: account.username,
        displayName: account.displayName,
        photoUrl: account.photoUrl || '',
        email: account.email,
        role: account.role,
        permissions:
          account.role === 'super_admin'
            ? ALL_SUPER_ADMIN_PERMISSIONS
            : account.permissions,
      };
      persistAdminSession(session);
      return session;
    } catch (err) {
      throw new Error(toSafeErrorMessage(err, 'Connection error. Unable to sign in.'));
    }
  };

  const loginSuperAdminWithGoogle = async (): Promise<AdminSession> => {
    if (!auth) throw new Error('Connection error. Please try again.');
    try {
      let fbUser: User;
      let accessToken: string | undefined;

      try {
        accessToken = await requestDirectGoogleAccessToken({
          scopes: [
            'openid',
            'email',
            'profile',
            'https://www.googleapis.com/auth/gmail.send',
            'https://www.googleapis.com/auth/drive.file',
          ],
          prompt: 'select_account',
        });
        const credential = GoogleAuthProvider.credential(null, accessToken);
        const cred = await signInWithCredential(auth, credential);
        fbUser = cred.user;
      } catch (gisErr) {
        if (gisErr instanceof Error && gisErr.message === 'GIS_UNAVAILABLE') {
          const adminProvider = new GoogleAuthProvider();
          adminProvider.addScope('https://www.googleapis.com/auth/gmail.send');
          adminProvider.addScope('https://www.googleapis.com/auth/drive.file');
          adminProvider.setCustomParameters({ prompt: 'select_account' });
          const cred = await signInWithPopup(auth, adminProvider);
          fbUser = cred.user;
          accessToken = GoogleAuthProvider.credentialFromResult(cred)?.accessToken;
        } else {
          throw gisErr;
        }
      }

      const email = (fbUser.email || '').toLowerCase();
      if (accessToken && email) {
        saveAdminGoogleToken(accessToken, email);
      }

      const superProfile = await getSuperAdminProfile();

      // 1. Super Admin Gmail match
      if (
        email === SUPER_ADMIN_EMAIL ||
        email === superProfile.email.toLowerCase()
      ) {
        const session: AdminSession = {
          id: 'super_admin_primary',
          username: email,
          displayName: superProfile.displayName || fbUser.displayName || 'Super Admin',
          photoUrl: superProfile.photoUrl || fbUser.photoURL || '',
          email,
          role: 'super_admin',
          permissions: ALL_SUPER_ADMIN_PERMISSIONS,
        };
        persistAdminSession(session);
        return session;
      }

      // 2. Common Admin connected Gmail match (direct doc lookup via adminEmails/{email})
      const indexedAdmin = await getAdminByVerifiedEmail(email);
      const matchedAdmin =
        indexedAdmin || (await findAdminByEmailOrUsername(email).catch(() => null));
      if (matchedAdmin && matchedAdmin.active) {
        const session: AdminSession = {
          id: matchedAdmin.id,
          username: matchedAdmin.username,
          displayName: matchedAdmin.displayName,
          photoUrl: matchedAdmin.photoUrl || fbUser.photoURL || '',
          email,
          role: matchedAdmin.role,
          permissions:
            matchedAdmin.role === 'super_admin'
              ? ALL_SUPER_ADMIN_PERMISSIONS
              : matchedAdmin.permissions,
        };
        persistAdminSession(session);
        return session;
      }

      throw new Error('This Gmail account is not connected to an active Admin account.');
    } catch (err) {
      throw new Error(toSafeErrorMessage(err, 'Connection error. Unable to sign in.'));
    }
  };

  const connectAdminGmail = async (): Promise<string> => {
    if (!auth || !adminSession) {
      throw new Error('Connection error. Please try again.');
    }
    try {
      let fbUser: User;
      let accessToken: string | undefined;

      try {
        accessToken = await requestDirectGoogleAccessToken({
          scopes: [
            'openid',
            'email',
            'profile',
            'https://www.googleapis.com/auth/gmail.send',
            'https://www.googleapis.com/auth/drive.file',
          ],
          prompt: 'consent',
        });
        const credential = GoogleAuthProvider.credential(null, accessToken);
        const cred = await signInWithCredential(auth, credential);
        fbUser = cred.user;
      } catch (gisErr) {
        if (gisErr instanceof Error && gisErr.message === 'GIS_UNAVAILABLE') {
          const adminProvider = new GoogleAuthProvider();
          adminProvider.addScope('https://www.googleapis.com/auth/gmail.send');
          adminProvider.addScope('https://www.googleapis.com/auth/drive.file');
          adminProvider.setCustomParameters({ prompt: 'consent' });
          const cred = await signInWithPopup(auth, adminProvider);
          fbUser = cred.user;
          accessToken = GoogleAuthProvider.credentialFromResult(cred)?.accessToken;
        } else {
          throw gisErr;
        }
      }

      const email = (fbUser.email || '').toLowerCase();
      if (!email) throw new Error('Could not read Gmail address.');

      if (accessToken) {
        saveAdminGoogleToken(accessToken, email);
      }

      if (adminSession.role === 'super_admin') {
        const updated = await updateSuperAdminProfile({ email });
        persistAdminSession({ ...adminSession, email: updated.email });
      } else {
        await updateAdminAccount(adminSession.id, { email });
        persistAdminSession({ ...adminSession, email });
      }
      return email;
    } catch (err) {
      throw new Error(toSafeErrorMessage(err, 'Connection error while connecting Gmail.'));
    }
  };

  const updateCurrentAdminProfile = async (params: {
    displayName?: string;
    photoUrl?: string;
    email?: string;
    newPassword?: string;
  }): Promise<void> => {
    if (!adminSession) return;
    try {
      if (adminSession.role === 'super_admin') {
        const updated = await updateSuperAdminProfile(
          {
            ...(params.displayName ? { displayName: params.displayName.trim() } : {}),
            ...(params.photoUrl !== undefined ? { photoUrl: params.photoUrl } : {}),
            ...(params.email !== undefined ? { email: params.email.trim().toLowerCase() } : {}),
          },
          params.newPassword
        );
        persistAdminSession({
          ...adminSession,
          displayName: updated.displayName,
          photoUrl: updated.photoUrl,
          email: updated.email,
        });
      } else {
        // 1. Update real Firebase Auth password (works whether signed in via Email/Password OR Google!)
        if (params.newPassword?.trim() && auth?.currentUser) {
          const newPwd = params.newPassword.trim();
          const hasPasswordProvider = auth.currentUser.providerData.some(
            (p) => p.providerId === 'password'
          );
          try {
            if (hasPasswordProvider) {
              await updatePassword(auth.currentUser, newPwd);
            } else if (auth.currentUser.email) {
              const emailCred = EmailAuthProvider.credential(
                auth.currentUser.email,
                newPwd
              );
              await linkWithCredential(auth.currentUser, emailCred);
            }
          } catch (pwdErr) {
            const code = (pwdErr as { code?: string })?.code || '';
            if (code === 'auth/requires-recent-login') {
              throw new Error(
                'For security, please sign out and sign in once, then try changing your password again.'
              );
            }
            throw pwdErr;
          }
        }

        // 2. Update own displayName / photoUrl on adminEmails/{email} index (permitted by rules!)
        if (
          adminSession.email &&
          (params.displayName || params.photoUrl !== undefined)
        ) {
          await updateOwnAdminEmailProfile(adminSession.email, {
            ...(params.displayName ? { displayName: params.displayName.trim() } : {}),
            ...(params.photoUrl !== undefined ? { photoUrl: params.photoUrl } : {}),
          }).catch(() => {});
        }

        // 3. Also best-effort sync to admins/{id} if caller has write access
        await updateAdminAccount(
          adminSession.id,
          {
            ...(params.displayName ? { displayName: params.displayName.trim() } : {}),
            ...(params.photoUrl !== undefined ? { photoUrl: params.photoUrl } : {}),
          },
          params.newPassword
        ).catch(() => {});

        persistAdminSession({
          ...adminSession,
          ...(params.displayName ? { displayName: params.displayName.trim() } : {}),
          ...(params.photoUrl !== undefined ? { photoUrl: params.photoUrl } : {}),
        });
      }
    } catch (err) {
      throw new Error(toSafeErrorMessage(err, 'Connection error while saving profile.'));
    }
  };

  const logoutAdmin = () => {
    clearAdminGoogleToken();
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
        signInWithEmailPassword,
        logoutUser,
        refreshUserProfile,
        changeUserPassword,
        requestUserPasswordReset,
        loginAdminWithCredentials,
        loginSuperAdminWithGoogle,
        connectAdminGmail,
        updateCurrentAdminProfile,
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
