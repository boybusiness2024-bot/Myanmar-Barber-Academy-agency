import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  where,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase';
import { hashPassword } from './crypto';
import type {
  AdminAccount,
  ApplicantGrade,
  ApplicationRecord,
  ApplicationStatus,
  FormField,
  InterviewInfo,
  SiteSettings,
  UserProfile,
} from '../types';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  logoUrl: '', // Blank by default; Admin uploads custom Logo to Cloudflare R2
  brandTitle: 'မြန်မာ ဘာဘာ အကယ်ဒမီ',
  brandSubtitle: 'Myanmar Barber Academy — Barber Agency',
};

export const DEFAULT_FORM_FIELDS: FormField[] = [
  {
    id: 'field_full_name',
    label: 'အမည်အပြည့်အစုံ',
    type: 'text',
    required: true,
    placeholder: 'ဥပမာ - မောင်ကျော်ကျော်',
    order: 0,
    systemKey: 'fullName',
  },
  {
    id: 'field_phone',
    label: 'ဖုန်းနံပါတ်',
    type: 'tel',
    required: true,
    placeholder: 'ဥပမာ - 09-xxxxxxxxx',
    order: 1,
    systemKey: 'phone',
  },
  {
    id: 'field_age',
    label: 'အသက်',
    type: 'number',
    required: true,
    placeholder: 'ဥပမာ - 24',
    order: 2,
  },
  {
    id: 'field_address',
    label: 'နေရပ်လိပ်စာ (မြို့နယ် / မြို့)',
    type: 'text',
    required: true,
    placeholder: 'ဥပမာ - လှိုင်မြို့နယ်၊ ရန်ကုန်',
    order: 3,
  },
  {
    id: 'field_experience',
    label: 'ဘာဘာ (Barber) လုပ်သက်အတွေ့အကြုံ',
    type: 'select',
    required: true,
    options: [
      'အတွေ့အကြုံမရှိသေး (သင်တန်းဆင်း)',
      '၆ လ - ၁ နှစ်',
      '၁ နှစ် - ၃ နှစ်',
      '၃ နှစ် နှင့် အထက်',
    ],
    order: 4,
  },
  {
    id: 'field_skills',
    label: 'ကျွမ်းကျင်သော ဆံပင်ညှပ်ပညာရပ်များ',
    type: 'textarea',
    required: true,
    placeholder: 'ဥပမာ - Fade, Taper, Scissor Cut, Beard Trim, Hair Styling...',
    order: 5,
  },
  {
    id: 'field_expected_salary',
    label: 'မျှော်မှန်းလစာ',
    type: 'text',
    required: false,
    placeholder: 'ဥပမာ - ၄၀၀,၀၀၀ ကျပ် (သို့) ညှိနှိုင်း',
    order: 6,
  },
  {
    id: 'field_cv_file',
    label: 'သင်တန်းဆင်းလက်မှတ် / လက်ရာပုံ (ရှိပါက)',
    type: 'file',
    required: false,
    order: 7,
  },
];

// ---- Local Preview Storage Helpers (used ONLY when Firebase .env is not configured yet) ----
const LS_KEYS = {
  settings: 'mba_preview_settings',
  fields: 'mba_preview_form_fields',
  users: 'mba_preview_users',
  applications: 'mba_preview_applications',
  admins: 'mba_preview_admins',
};

const localListeners = new Map<string, Set<() => void>>();

function notifyLocal(key: string) {
  localListeners.get(key)?.forEach((cb) => cb());
}

function subscribeLocal(key: string, cb: () => void): () => void {
  if (!localListeners.has(key)) localListeners.set(key, new Set());
  localListeners.get(key)!.add(cb);
  return () => {
    localListeners.get(key)?.delete(cb);
  };
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
  notifyLocal(key);
}

// ============================================================================
// SITE SETTINGS (Logo, Title)
// ============================================================================

export function subscribeSiteSettings(
  callback: (settings: SiteSettings) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const ref = doc(db, 'settings', 'site');
    return onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          callback({ ...DEFAULT_SITE_SETTINGS, ...(snap.data() as SiteSettings) });
        } else {
          callback(DEFAULT_SITE_SETTINGS);
        }
      },
      () => callback(DEFAULT_SITE_SETTINGS)
    );
  }

  const emit = () => callback(readLocal<SiteSettings>(LS_KEYS.settings, DEFAULT_SITE_SETTINGS));
  emit();
  return subscribeLocal(LS_KEYS.settings, emit);
}

export async function updateSiteSettings(partial: Partial<SiteSettings>): Promise<void> {
  const updated = { ...partial, updatedAt: new Date().toISOString() };
  if (isFirebaseConfigured && db) {
    const ref = doc(db, 'settings', 'site');
    await setDoc(ref, updated, { merge: true });
    return;
  }
  const current = readLocal<SiteSettings>(LS_KEYS.settings, DEFAULT_SITE_SETTINGS);
  writeLocal(LS_KEYS.settings, { ...current, ...updated });
}

// ============================================================================
// DYNAMIC FORM FIELDS (Admin Managed)
// ============================================================================

export function subscribeFormFields(
  callback: (fields: FormField[]) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const ref = doc(db, 'settings', 'formSchema');
    return onSnapshot(
      ref,
      (snap) => {
        if (snap.exists() && Array.isArray(snap.data().fields)) {
          const fields = [...(snap.data().fields as FormField[])].sort(
            (a, b) => a.order - b.order
          );
          callback(fields);
        } else {
          callback(DEFAULT_FORM_FIELDS);
        }
      },
      () => callback(DEFAULT_FORM_FIELDS)
    );
  }

  const emit = () => {
    const fields = readLocal<FormField[]>(LS_KEYS.fields, DEFAULT_FORM_FIELDS);
    callback([...fields].sort((a, b) => a.order - b.order));
  };
  emit();
  return subscribeLocal(LS_KEYS.fields, emit);
}

export async function saveFormFields(fields: FormField[]): Promise<void> {
  const ordered = fields.map((f, idx) => ({ ...f, order: idx }));
  if (isFirebaseConfigured && db) {
    const ref = doc(db, 'settings', 'formSchema');
    await setDoc(ref, { fields: ordered, updatedAt: new Date().toISOString() });
    return;
  }
  writeLocal(LS_KEYS.fields, ordered);
}

// ============================================================================
// USER PROFILES
// ============================================================================

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  }
  const users = readLocal<Record<string, UserProfile>>(LS_KEYS.users, {});
  return users[uid] || null;
}

export async function upsertUserProfile(profile: UserProfile): Promise<void> {
  const data = { ...profile, updatedAt: new Date().toISOString() };
  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'users', profile.uid), data, { merge: true });
    return;
  }
  const users = readLocal<Record<string, UserProfile>>(LS_KEYS.users, {});
  users[profile.uid] = data;
  writeLocal(LS_KEYS.users, users);
}

// ============================================================================
// APPLICATIONS (1 Gmail / UID = 1 Application)
// ============================================================================

export function subscribeUserApplication(
  uid: string,
  callback: (app: ApplicationRecord | null) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const ref = doc(db, 'applications', uid);
    return onSnapshot(
      ref,
      (snap) => {
        callback(snap.exists() ? (snap.data() as ApplicationRecord) : null);
      },
      () => callback(null)
    );
  }

  const emit = () => {
    const apps = readLocal<Record<string, ApplicationRecord>>(LS_KEYS.applications, {});
    callback(apps[uid] || null);
  };
  emit();
  return subscribeLocal(LS_KEYS.applications, emit);
}

export function subscribeAllApplications(
  callback: (apps: ApplicationRecord[]) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'applications'), orderBy('submittedAt', 'desc'));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ApplicationRecord);
        callback(list);
      },
      () => callback([])
    );
  }

  const emit = () => {
    const apps = readLocal<Record<string, ApplicationRecord>>(LS_KEYS.applications, {});
    const list = Object.values(apps).sort(
      (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );
    callback(list);
  };
  emit();
  return subscribeLocal(LS_KEYS.applications, emit);
}

export async function submitApplication(record: ApplicationRecord): Promise<void> {
  if (isFirebaseConfigured && db) {
    const existing = await getDoc(doc(db, 'applications', record.uid));
    if (existing.exists()) {
      throw new Error('ဤ Gmail အကောင့်ဖြင့် Form တင်ပြီးသား ဖြစ်ပါသည်။');
    }
    await setDoc(doc(db, 'applications', record.uid), record);
    return;
  }

  const apps = readLocal<Record<string, ApplicationRecord>>(LS_KEYS.applications, {});
  if (apps[record.uid]) {
    throw new Error('ဤ Gmail အကောင့်ဖြင့် Form တင်ပြီးသား ဖြစ်ပါသည်။');
  }
  apps[record.uid] = record;
  writeLocal(LS_KEYS.applications, apps);
}

export async function updateApplication(
  uid: string,
  updates: Partial<ApplicationRecord>
): Promise<void> {
  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'applications', uid), updates);
    return;
  }
  const apps = readLocal<Record<string, ApplicationRecord>>(LS_KEYS.applications, {});
  if (apps[uid]) {
    apps[uid] = { ...apps[uid], ...updates };
    writeLocal(LS_KEYS.applications, apps);
  }
}

export async function approveApplication(
  uid: string,
  emailSent: boolean
): Promise<void> {
  await updateApplication(uid, {
    status: 'approved' as ApplicationStatus,
    approvedAt: new Date().toISOString(),
    approvalEmailSent: emailSent,
  });
}

export async function setApplicantGrade(
  uid: string,
  grade: ApplicantGrade
): Promise<void> {
  await updateApplication(uid, { grade });
}

export async function assignInterview(
  uid: string,
  interview: InterviewInfo
): Promise<void> {
  await updateApplication(uid, {
    status: 'interview' as ApplicationStatus,
    interview,
  });
}

export async function markApplicantPlaced(
  uid: string,
  companyName?: string
): Promise<void> {
  await updateApplication(uid, {
    status: 'placed' as ApplicationStatus,
    placedAt: new Date().toISOString(),
    ...(companyName ? { placedCompany: companyName } : {}),
  });
}

// ============================================================================
// ADMIN ACCOUNTS & RBAC (Super Admin Managed)
// ============================================================================

export function subscribeAdmins(
  callback: (admins: AdminAccount[]) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'admins'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snap) => {
        callback(snap.docs.map((d) => d.data() as AdminAccount));
      },
      () => callback([])
    );
  }

  const emit = () => {
    const admins = readLocal<AdminAccount[]>(LS_KEYS.admins, []);
    callback(admins);
  };
  emit();
  return subscribeLocal(LS_KEYS.admins, emit);
}

export async function createAdminAccount(
  admin: Omit<AdminAccount, 'passwordHash'>,
  rawPassword: string
): Promise<void> {
  const passwordHash = await hashPassword(rawPassword);
  const full: AdminAccount = {
    ...admin,
    username: admin.username.trim().toLowerCase(),
    passwordHash,
  };

  if (isFirebaseConfigured && db) {
    const q = query(
      collection(db, 'admins'),
      where('username', '==', full.username)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      throw new Error('ဤ Username သည် အသုံးပြုပြီးသား ဖြစ်နေပါသည်။');
    }
    await setDoc(doc(db, 'admins', full.id), full);
    return;
  }

  const admins = readLocal<AdminAccount[]>(LS_KEYS.admins, []);
  if (admins.some((a) => a.username === full.username)) {
    throw new Error('ဤ Username သည် အသုံးပြုပြီးသား ဖြစ်နေပါသည်။');
  }
  writeLocal(LS_KEYS.admins, [full, ...admins]);
}

export async function updateAdminAccount(
  id: string,
  updates: Partial<AdminAccount>,
  newPassword?: string
): Promise<void> {
  const finalUpdates: Partial<AdminAccount> = { ...updates };
  if (newPassword && newPassword.trim()) {
    finalUpdates.passwordHash = await hashPassword(newPassword.trim());
  }

  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'admins', id), finalUpdates);
    return;
  }

  const admins = readLocal<AdminAccount[]>(LS_KEYS.admins, []);
  const next = admins.map((a) => (a.id === id ? { ...a, ...finalUpdates } : a));
  writeLocal(LS_KEYS.admins, next);
}

export async function deleteAdminAccount(id: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'admins', id));
    return;
  }
  const admins = readLocal<AdminAccount[]>(LS_KEYS.admins, []);
  writeLocal(
    LS_KEYS.admins,
    admins.filter((a) => a.id !== id)
  );
}

export async function verifyAdminCredentials(
  username: string,
  password: string
): Promise<AdminAccount | null> {
  const cleanUser = username.trim().toLowerCase();
  const hash = await hashPassword(password);

  if (isFirebaseConfigured && db) {
    const q = query(
      collection(db, 'admins'),
      where('username', '==', cleanUser)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const found = snap.docs[0].data() as AdminAccount;
    if (!found.active || found.passwordHash !== hash) return null;
    return found;
  }

  const admins = readLocal<AdminAccount[]>(LS_KEYS.admins, []);
  const found = admins.find((a) => a.username === cleanUser);
  if (!found || !found.active || found.passwordHash !== hash) return null;
  return found;
}
