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
import { auth, db, isFirebaseConfigured, SUPER_ADMIN_EMAIL } from './firebase';
import { hashPassword } from './crypto';
import type {
  AdminAccount,
  ApplicantGrade,
  ApplicationRecord,
  ApplicationStatus,
  FormField,
  InterviewHistoryItem,
  InterviewInfo,
  RecallHistoryItem,
  SiteSettings,
  SuperAdminProfile,
  UserProfile,
} from '../types';

export const DEFAULT_SUPER_ADMIN_PASSWORD_HASH =
  '59c0e3db8f0a51a67a0f80a337a3e12301d8cc40e50d4a5a346b7f03abfb5b48';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  logoUrl: '', // Blank by default until Admin uploads a custom logo
  brandTitle: 'Myanmar Barber Academy',
  brandSubtitle: 'Professional Barber Recruitment & Placement Agency',
  companyName: 'Myanmar Barber Academy Agency',
  companyAddress: 'Dagon Center 1, Second Floor',
  companyPhone: '09887288853',
  termsTitle: 'Applicant Terms & Conditions',
  termsText: `Welcome to Myanmar Barber Academy Agency. Before submitting your CV application, please read the following terms and conditions carefully:

1. Accuracy of Information
You confirm that all personal information, work experience, phone number, and documents submitted in this CV form are true, accurate, and complete.

2. One Application Per Account
Each Gmail account is permitted to submit only one active job application. Submitting duplicate or fraudulent applications may result in account suspension.

3. 3-Stage Placement Process
- Stage 1 (CV Review): Our administration team will review your CV and notify you by email once accepted.
- Stage 2 (Interview): When matched with a partner barbershop, you will receive exact interview details via your private account dashboard and Gmail. You agree to attend scheduled interviews punctually and professionally.
- Stage 3 (Job Placement): Upon passing your interview, your job placement will be confirmed with the partner barbershop.

4. Professional Conduct
Applicants placed through Myanmar Barber Academy Agency agree to maintain high standards of professionalism, hygiene, and respect at all partner barbershops.

5. Privacy & Data Use
Your submitted CV details and profile photo will only be shared with verified partner barbershops for recruitment and interview purposes.

By checking the box below and clicking Confirm, you acknowledge that you have read, understood, and agreed to all terms and conditions stated above.`,
};

export const DEFAULT_FORM_FIELDS: FormField[] = [
  {
    id: 'field_full_name',
    label: 'Full Name',
    type: 'text',
    required: true,
    placeholder: 'e.g. Kyaw Kyaw',
    order: 0,
    systemKey: 'fullName',
  },
  {
    id: 'field_phone',
    label: 'Phone Number',
    type: 'tel',
    required: true,
    placeholder: 'e.g. 09-xxxxxxxxx',
    order: 1,
    systemKey: 'phone',
  },
  {
    id: 'field_age',
    label: 'Age',
    type: 'number',
    required: true,
    placeholder: 'e.g. 24',
    order: 2,
  },
  {
    id: 'field_address',
    label: 'Current Address (Township / City)',
    type: 'text',
    required: true,
    placeholder: 'e.g. Hlaing Township, Yangon',
    order: 3,
  },
  {
    id: 'field_mba_graduate',
    label: 'Are you an MBA (Myanmar Barber Academy) Graduate?',
    type: 'select',
    required: true,
    options: ['Yes — MBA Graduate', 'No — Not an MBA Graduate'],
    order: 4,
  },
  {
    id: 'field_experience',
    label: 'Barber Work Experience',
    type: 'select',
    required: true,
    options: [
      'Entry Level / Academy Graduate',
      '6 Months – 1 Year',
      '1 – 3 Years',
      '3+ Years Senior',
    ],
    order: 5,
  },
  {
    id: 'field_skills',
    label: 'Barbering Skills & Specialties',
    type: 'textarea',
    required: true,
    placeholder: 'e.g. Skin Fade, Taper, Scissor Cut, Beard Styling, Hair Coloring...',
    order: 6,
  },
  {
    id: 'field_expected_salary',
    label: 'Expected Monthly Salary',
    type: 'text',
    required: true,
    placeholder: 'e.g. 400,000 MMK or Negotiable',
    order: 7,
  },
  {
    id: 'field_cv_file',
    label: 'Certificate / Portfolio Photo',
    type: 'file',
    required: true,
    order: 8,
  },
];

// ---- Local fallback storage helpers ----
const LS_KEYS = {
  settings: 'mba_site_settings',
  superAdmin: 'mba_super_admin_profile',
  fields: 'mba_form_fields',
  users: 'mba_users',
  applications: 'mba_applications',
  admins: 'mba_admins',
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
// SITE SETTINGS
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

// Recursively remove undefined values so Firestore writes never fail on optional fields
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        clean[k] = stripUndefined(v);
      }
    }
    return clean as T;
  }
  return value;
}

export async function updateSiteSettings(partial: Partial<SiteSettings>): Promise<void> {
  const updated = stripUndefined({ ...partial, updatedAt: new Date().toISOString() });
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(doc(db, 'settings', 'site'), updated, { merge: true });
      return;
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isPermErr =
        code === 'permission-denied' ||
        msg.includes('permission-denied') ||
        msg.includes('insufficient permissions');

      if (isPermErr && auth?.currentUser) {
        const idToken = await auth.currentUser.getIdToken(true);
        const apiBase = import.meta.env.VITE_API_BASE_URL || '';
        const res = await fetch(`${apiBase}/api/admin/update-site-settings`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ settings: updated }),
        });
        if (res.ok) return;
      }
      throw err;
    }
  }
  const current = readLocal<SiteSettings>(LS_KEYS.settings, DEFAULT_SITE_SETTINGS);
  writeLocal(LS_KEYS.settings, { ...current, ...updated });
}

// ============================================================================
// SUPER ADMIN PROFILE & PASSWORD
// ============================================================================

export function getDefaultSuperAdminProfile(): SuperAdminProfile {
  return {
    email: SUPER_ADMIN_EMAIL,
    displayName: 'Super Admin',
    photoUrl: '',
    passwordHash: DEFAULT_SUPER_ADMIN_PASSWORD_HASH,
    updatedAt: new Date().toISOString(),
  };
}

export async function getSuperAdminProfile(): Promise<SuperAdminProfile> {
  const fallback = getDefaultSuperAdminProfile();
  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'settings', 'superAdmin'));
      if (snap.exists()) {
        return { ...fallback, ...(snap.data() as Partial<SuperAdminProfile>) };
      }
    } catch {
      // fall back to default
    }
  }
  return readLocal<SuperAdminProfile>(LS_KEYS.superAdmin, fallback);
}

export async function updateSuperAdminProfile(
  updates: Partial<SuperAdminProfile>,
  newRawPassword?: string
): Promise<SuperAdminProfile> {
  const current = await getSuperAdminProfile();
  const next: SuperAdminProfile = {
    ...current,
    ...updates,
    passwordHash: newRawPassword?.trim()
      ? await hashPassword(newRawPassword.trim())
      : current.passwordHash,
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'settings', 'superAdmin'), next, { merge: true });
  }
  writeLocal(LS_KEYS.superAdmin, next);
  return next;
}

// ============================================================================
// DYNAMIC FORM FIELDS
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
  const ordered = stripUndefined(fields.map((f, idx) => ({ ...f, order: idx })));
  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'settings', 'formSchema'), {
      fields: ordered,
      updatedAt: new Date().toISOString(),
    });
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
// APPLICATIONS — 3-STAGE WORKFLOW + EDIT / BAN / DELETE
// ============================================================================

export function normalizeStage(
  status: ApplicationStatus
): 'pending' | 'cv_accepted' | 'interview' | 'interview_failed' | 'recalled' | 'hired' | 'rejected' {
  if (status === 'approved') return 'cv_accepted';
  if (status === 'placed') return 'hired';
  return status;
}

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
  callback: (apps: ApplicationRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'applications'), orderBy('submittedAt', 'desc'));
    return onSnapshot(
      q,
      (snap) => {
        callback(snap.docs.map((d) => d.data() as ApplicationRecord));
      },
      (err) => {
        if (onError) onError(err);
        callback([]);
      }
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
  const cleanRecord = stripUndefined(record);
  if (isFirebaseConfigured && db) {
    const existing = await getDoc(doc(db, 'applications', cleanRecord.uid));
    if (existing.exists()) {
      throw new Error('An application has already been submitted with this Gmail account.');
    }
    await setDoc(doc(db, 'applications', cleanRecord.uid), cleanRecord);
    return;
  }

  const apps = readLocal<Record<string, ApplicationRecord>>(LS_KEYS.applications, {});
  if (apps[cleanRecord.uid]) {
    throw new Error('An application has already been submitted with this Gmail account.');
  }
  apps[cleanRecord.uid] = cleanRecord;
  writeLocal(LS_KEYS.applications, apps);
}

export async function updateApplication(
  uid: string,
  updates: Partial<ApplicationRecord>
): Promise<void> {
  const cleanUpdates = stripUndefined(updates);
  if (isFirebaseConfigured && db) {
    try {
      await updateDoc(doc(db, 'applications', uid), cleanUpdates);
      return;
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const isPermErr =
        code === 'permission-denied' ||
        msg.includes('permission-denied') ||
        msg.includes('insufficient permissions');

      // Fallback to server-verified active Admin update endpoint when direct rule denies
      if (isPermErr && auth?.currentUser) {
        const idToken = await auth.currentUser.getIdToken(true);
        const apiBase = import.meta.env.VITE_API_BASE_URL || '';
        const res = await fetch(`${apiBase}/api/admin/update-application`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ uid, updates: cleanUpdates }),
        });
        if (res.ok) {
          return;
        }
        const errBody = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        if (errBody?.error) {
          throw new Error(errBody.error);
        }
      }
      throw err;
    }
  }
  const apps = readLocal<Record<string, ApplicationRecord>>(LS_KEYS.applications, {});
  if (apps[uid]) {
    apps[uid] = { ...apps[uid], ...cleanUpdates };
    writeLocal(LS_KEYS.applications, apps);
  }
}

/** Stage 1: Confirm & Accept CV */
export async function acceptApplicationCv(
  uid: string,
  emailSent: boolean
): Promise<void> {
  await updateApplication(uid, {
    status: 'cv_accepted',
    approvedAt: new Date().toISOString(),
    approvalEmailSent: emailSent,
  });
}

/** Stage 2: Schedule Interview */
export async function assignInterview(
  uid: string,
  interview: InterviewInfo,
  emailSent: boolean
): Promise<void> {
  await updateApplication(uid, {
    status: 'interview',
    interview,
    interviewEmailSent: emailSent,
  });
}

/** Stage 3 (Failed): Mark Interview Not Passed — returns applicant to Stage 1 pool with interview count & history */
export async function markInterviewFailed(
  app: ApplicationRecord,
  remark: string,
  recordedBy: string
): Promise<void> {
  const prevHistory: InterviewHistoryItem[] = Array.isArray(app.interviewHistory)
    ? app.interviewHistory
    : [];
  const nextCount = (app.interviewCount || prevHistory.length) + 1;
  const entry: InterviewHistoryItem = {
    companyName: app.interview?.companyName || 'Partner Barbershop',
    position: app.interview?.position || 'Barber',
    date: app.interview?.date || new Date().toISOString().slice(0, 10),
    startTime: app.interview?.startTime || '',
    endTime: app.interview?.endTime || '',
    ...(app.interview?.mapLink ? { mapLink: app.interview.mapLink } : {}),
    outcome: 'failed',
    remark: remark.trim() || 'Did not pass interview',
    recordedAt: new Date().toISOString(),
    recordedBy,
  };

  await updateApplication(app.uid, {
    status: 'interview_failed',
    interviewCount: nextCount,
    interviewHistory: [entry, ...prevHistory],
    lastInterviewRemark: entry.remark,
  });
}

/** Stage 3 (Passed): Confirm Hired / Job Placed */
export async function markApplicantHired(
  app: ApplicationRecord,
  companyName: string,
  emailSent: boolean,
  recordedBy: string
): Promise<void> {
  const prevHistory: InterviewHistoryItem[] = Array.isArray(app.interviewHistory)
    ? app.interviewHistory
    : [];
  const nextCount = (app.interviewCount || prevHistory.length) + 1;
  const entry: InterviewHistoryItem = {
    companyName,
    position: app.interview?.position || 'Barber',
    date: app.interview?.date || new Date().toISOString().slice(0, 10),
    startTime: app.interview?.startTime || '',
    endTime: app.interview?.endTime || '',
    ...(app.interview?.mapLink ? { mapLink: app.interview.mapLink } : {}),
    outcome: 'passed',
    remark: 'Passed interview & hired',
    recordedAt: new Date().toISOString(),
    recordedBy,
  };

  await updateApplication(app.uid, {
    status: 'hired',
    placedAt: new Date().toISOString(),
    placedCompany: companyName,
    hiredEmailSent: emailSent,
    interviewCount: nextCount,
    interviewHistory: [entry, ...prevHistory],
  });
}

/** Recall a Stage 3 (Hired) applicant (e.g. within 3-month guarantee) — returns to Stage 1 active pool with recall remark & history */
export async function recallHiredApplicant(
  app: ApplicationRecord,
  reason: string,
  recalledBy: string
): Promise<void> {
  const prevRecalls: RecallHistoryItem[] = Array.isArray(app.recallHistory)
    ? app.recallHistory
    : [];
  const nextCount = (app.recallCount || prevRecalls.length) + 1;
  const entry: RecallHistoryItem = {
    companyName: app.placedCompany || app.interview?.companyName || 'Previous Placement',
    reason: reason.trim() || 'Placement recalled under 3-month guarantee',
    recalledAt: new Date().toISOString(),
    recalledBy,
  };

  await updateApplication(app.uid, {
    status: 'recalled',
    recallCount: nextCount,
    recallHistory: [entry, ...prevRecalls],
    lastRecallReason: entry.reason,
  });
}

export async function setApplicantGrade(
  uid: string,
  grade: ApplicantGrade
): Promise<void> {
  await updateApplication(uid, { grade });
}

export async function toggleBanApplicant(
  uid: string,
  banned: boolean,
  banReason = ''
): Promise<void> {
  await updateApplication(uid, { banned, banReason });
  if (isFirebaseConfigured && db) {
    try {
      await setDoc(
        doc(db, 'users', uid),
        { banned, banReason, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch {
      // user doc may not exist separately
    }
  } else {
    const users = readLocal<Record<string, UserProfile>>(LS_KEYS.users, {});
    if (users[uid]) {
      users[uid] = { ...users[uid], banned, banReason };
      writeLocal(LS_KEYS.users, users);
    }
  }
}

export async function deleteApplicantRecord(uid: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'applications', uid));
    return;
  }
  const apps = readLocal<Record<string, ApplicationRecord>>(LS_KEYS.applications, {});
  delete apps[uid];
  writeLocal(LS_KEYS.applications, apps);
}

// ============================================================================
// ADMIN ACCOUNTS & RBAC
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
    callback(readLocal<AdminAccount[]>(LS_KEYS.admins, []));
  };
  emit();
  return subscribeLocal(LS_KEYS.admins, emit);
}

export async function syncAdminEmailIndex(admin: AdminAccount): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const normalizedUsername = admin.username.trim().toLowerCase();
  const normalizedEmail = (admin.email || '').trim().toLowerCase();

  if (normalizedEmail) {
    await setDoc(doc(db, 'adminEmails', normalizedEmail), {
      email: normalizedEmail,
      adminId: admin.id,
      username: normalizedUsername,
      displayName: admin.displayName,
      photoUrl: admin.photoUrl || '',
      role: admin.role,
      permissions: admin.permissions,
      active: admin.active,
      updatedAt: new Date().toISOString(),
    });

    if (normalizedUsername) {
      await setDoc(doc(db, 'adminUsernames', normalizedUsername), {
        username: normalizedUsername,
        email: normalizedEmail,
        adminId: admin.id,
        active: admin.active,
        updatedAt: new Date().toISOString(),
      });
    }
  }
}

export async function updateOwnAdminEmailProfile(
  email: string,
  updates: { displayName?: string; photoUrl?: string }
): Promise<void> {
  const clean = email.trim().toLowerCase();
  if (!clean || !isFirebaseConfigured || !db) return;
  const payload = stripUndefined({
    ...(updates.displayName ? { displayName: updates.displayName.trim() } : {}),
    ...(updates.photoUrl !== undefined ? { photoUrl: updates.photoUrl } : {}),
    updatedAt: new Date().toISOString(),
  });
  await updateDoc(doc(db, 'adminEmails', clean), payload);
}

export async function getEmailByAdminUsername(username: string): Promise<string | null> {
  const clean = username.trim().toLowerCase();
  if (!clean || !isFirebaseConfigured || !db) return null;
  try {
    const snap = await getDoc(doc(db, 'adminUsernames', clean));
    if (snap.exists()) {
      const data = snap.data() as { email?: string; active?: boolean };
      if (data.email && data.active !== false) {
        return data.email.toLowerCase();
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export function subscribeAdminEmailAccess(
  email: string,
  callback: (admin: AdminAccount | null) => void
): () => void {
  const clean = email.trim().toLowerCase();
  if (!clean || !isFirebaseConfigured || !db) {
    return () => {};
  }

  const ref = doc(db, 'adminEmails', clean);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      const d = snap.data() as {
        adminId: string;
        username: string;
        displayName: string;
        photoUrl?: string;
        email: string;
        role: 'super_admin' | 'admin';
        permissions: AdminAccount['permissions'];
        active: boolean;
        updatedAt?: string;
      };
      callback({
        id: d.adminId,
        username: d.username,
        passwordHash: '',
        displayName: d.displayName,
        photoUrl: d.photoUrl || '',
        email: d.email,
        role: d.role,
        permissions: d.permissions || [],
        active: Boolean(d.active),
        createdAt: d.updatedAt || new Date().toISOString(),
        createdBy: 'Super Admin',
      });
    },
    () => {}
  );
}

export async function getAdminByVerifiedEmail(email: string): Promise<AdminAccount | null> {
  const clean = email.trim().toLowerCase();
  if (!clean) return null;

  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'adminEmails', clean));
      if (snap.exists()) {
        const d = snap.data() as {
          adminId: string;
          username: string;
          displayName: string;
          photoUrl?: string;
          email: string;
          role: 'super_admin' | 'admin';
          permissions: AdminAccount['permissions'];
          active: boolean;
          updatedAt?: string;
        };
        return {
          id: d.adminId,
          username: d.username,
          passwordHash: '',
          displayName: d.displayName,
          photoUrl: d.photoUrl || '',
          email: d.email,
          role: d.role,
          permissions: d.permissions || [],
          active: Boolean(d.active),
          createdAt: d.updatedAt || new Date().toISOString(),
          createdBy: 'Super Admin',
        };
      }
    } catch {
      // fall through to legacy lookup
    }
  }

  return null;
}

export async function createAdminAccount(
  admin: Omit<AdminAccount, 'passwordHash'>,
  rawPassword: string
): Promise<void> {
  const passwordHash = await hashPassword(rawPassword);
  const full: AdminAccount = stripUndefined({
    ...admin,
    username: admin.username.trim().toLowerCase(),
    ...(admin.email ? { email: admin.email.trim().toLowerCase() } : {}),
    passwordHash,
  });

  if (isFirebaseConfigured && db) {
    const q = query(
      collection(db, 'admins'),
      where('username', '==', full.username)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      throw new Error('This username is already taken.');
    }
    await setDoc(doc(db, 'admins', full.id), full);
    await syncAdminEmailIndex(full);
    return;
  }

  const admins = readLocal<AdminAccount[]>(LS_KEYS.admins, []);
  if (admins.some((a) => a.username === full.username)) {
    throw new Error('This username is already taken.');
  }
  writeLocal(LS_KEYS.admins, [full, ...admins]);
}

export async function updateAdminAccount(
  id: string,
  updates: Partial<AdminAccount>,
  newPassword?: string
): Promise<void> {
  const finalUpdates: Partial<AdminAccount> = stripUndefined({ ...updates });
  if (finalUpdates.email) {
    finalUpdates.email = finalUpdates.email.trim().toLowerCase();
  }
  if (newPassword && newPassword.trim()) {
    finalUpdates.passwordHash = await hashPassword(newPassword.trim());
  }

  if (isFirebaseConfigured && db) {
    const ref = doc(db, 'admins', id);
    const prevSnap = await getDoc(ref).catch(() => null);
    const prevData = prevSnap?.exists() ? (prevSnap.data() as AdminAccount) : null;
    await updateDoc(ref, finalUpdates);

    const merged = { ...(prevData || {}), ...finalUpdates } as AdminAccount;
    if (prevData?.email && finalUpdates.email && prevData.email.toLowerCase() !== finalUpdates.email) {
      await deleteDoc(doc(db, 'adminEmails', prevData.email.toLowerCase())).catch(() => {});
    }
    if (merged.email) {
      await syncAdminEmailIndex(merged).catch(() => {});
    }
    return;
  }

  const admins = readLocal<AdminAccount[]>(LS_KEYS.admins, []);
  writeLocal(
    LS_KEYS.admins,
    admins.map((a) => (a.id === id ? { ...a, ...finalUpdates } : a))
  );
}

export async function deleteAdminAccount(id: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    const ref = doc(db, 'admins', id);
    const prevSnap = await getDoc(ref).catch(() => null);
    const prevEmail = prevSnap?.exists()
      ? ((prevSnap.data() as AdminAccount).email || '').toLowerCase()
      : '';
    await deleteDoc(ref);
    if (prevEmail) {
      await deleteDoc(doc(db, 'adminEmails', prevEmail)).catch(() => {});
    }
    const prevUsername = prevSnap?.exists()
      ? ((prevSnap.data() as AdminAccount).username || '').toLowerCase()
      : '';
    if (prevUsername) {
      await deleteDoc(doc(db, 'adminUsernames', prevUsername)).catch(() => {});
    }
    return;
  }
  const admins = readLocal<AdminAccount[]>(LS_KEYS.admins, []);
  writeLocal(
    LS_KEYS.admins,
    admins.filter((a) => a.id !== id)
  );
}

export async function findAdminByEmailOrUsername(
  identifier: string
): Promise<AdminAccount | null> {
  const clean = identifier.trim().toLowerCase();
  if (isFirebaseConfigured && db) {
    // 1. If identifier looks like an email, query by email FIRST so Firestore
    //    verified-email security rules allow the read without failing on username query.
    if (clean.includes('@')) {
      try {
        const byEmail = await getDocs(
          query(collection(db, 'admins'), where('email', '==', clean))
        );
        if (!byEmail.empty) return byEmail.docs[0].data() as AdminAccount;
      } catch {
        // ignore permission error and fall through
      }
    }

    try {
      const byUser = await getDocs(
        query(collection(db, 'admins'), where('username', '==', clean))
      );
      if (!byUser.empty) return byUser.docs[0].data() as AdminAccount;
    } catch {
      // ignore permission error and fall through
    }

    if (!clean.includes('@')) {
      try {
        const byEmail = await getDocs(
          query(collection(db, 'admins'), where('email', '==', clean))
        );
        if (!byEmail.empty) return byEmail.docs[0].data() as AdminAccount;
      } catch {
        // ignore
      }
    }
    return null;
  }

  const admins = readLocal<AdminAccount[]>(LS_KEYS.admins, []);
  return (
    admins.find((a) => a.username === clean || a.email?.toLowerCase() === clean) ||
    null
  );
}

export async function verifyAdminCredentials(
  username: string,
  password: string
): Promise<AdminAccount | null> {
  const clean = username.trim().toLowerCase();
  const hash = await hashPassword(password);
  const found = await findAdminByEmailOrUsername(clean);
  if (!found || !found.active || found.passwordHash !== hash) return null;
  return found;
}
