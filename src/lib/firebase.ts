import { initializeApp, getApps, deleteApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  browserLocalPersistence,
  setPersistence,
  type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyD5i5GkrvYL_mkW1FVDWhBiOkVOdA_uwV8',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'mbaa-359c2.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'mbaa-359c2',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    'mbaa-359c2.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1029407968924',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:1029407968924:web:cb8ffebfd8d1e6dda1a759',
  measurementId:
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-MW4VGMC7J3',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

export const SUPER_ADMIN_EMAIL = (
  import.meta.env.VITE_SUPER_ADMIN_EMAIL || 'lindeveloper1@gmail.com'
).toLowerCase();

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
const googleProvider = new GoogleAuthProvider();
// Keep login seamless for returning users without forcing re-consent every time
googleProvider.setCustomParameters({ prompt: 'select_account' });

if (isFirebaseConfigured) {
  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  // Persist login across tabs, refreshes, and mobile browser restarts
  setPersistence(auth, browserLocalPersistence).catch(() => {
    // fallback to default persistence silently
  });
  db = getFirestore(app);
}

/**
 * Provisions a Firebase Auth Email/Password login for a newly appointed Admin
 * using an isolated secondary app instance so the Super Admin stays signed in.
 * Returns true if created, false if the email already exists in Firebase Auth.
 */
export async function provisionAdminEmailPasswordAuth(
  email: string,
  password: string
): Promise<boolean> {
  if (!isFirebaseConfigured) return false;
  const secondaryName = `mba_admin_provision_${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryName);
  try {
    const secondaryAuth = getAuth(secondaryApp);
    await createUserWithEmailAndPassword(
      secondaryAuth,
      email.trim().toLowerCase(),
      password
    );
    return true;
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') {
      return false;
    }
    return false;
  } finally {
    await deleteApp(secondaryApp).catch(() => {});
  }
}

export { app, auth, db, googleProvider };
