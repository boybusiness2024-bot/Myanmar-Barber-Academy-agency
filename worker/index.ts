interface Env {
  ASSETS: Fetcher;
  MBA_BUCKET?: R2Bucket;
  R2_PUBLIC_URL?: string;
  GMAIL_WEBHOOK_URL?: string;
  GMAIL_WEBHOOK_SECRET?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  FIREBASE_SERVICE_ACCOUNT_JSON?: string;
  SUPER_ADMIN_EMAIL?: string;
}

interface ServiceAccountJson {
  project_id: string;
  client_email: string;
  private_key: string;
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlEncodeString(str: string): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(str));
}

function base64UrlDecodeToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') +
    '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

interface VerifiedIdToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  signInProvider: string;
}

interface GoogleJwk {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

let cachedFirebaseJwks: { keys: GoogleJwk[]; fetchedAt: number } | null = null;

async function getFirebasePublicJwks(forceRefresh = false): Promise<GoogleJwk[]> {
  if (
    !forceRefresh &&
    cachedFirebaseJwks &&
    Date.now() - cachedFirebaseJwks.fetchedAt < 30 * 60 * 1000
  ) {
    return cachedFirebaseJwks.keys;
  }
  const res = await fetch(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Could not fetch public keys.');
  }
  const data = (await res.json()) as { keys?: GoogleJwk[] };
  const keys = data.keys || [];
  cachedFirebaseJwks = { keys, fetchedAt: Date.now() };
  return keys;
}

async function verifyFirebaseIdToken(
  idToken: string,
  projectId: string
): Promise<VerifiedIdToken | null> {
  try {
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;

    const header = JSON.parse(
      new TextDecoder().decode(base64UrlDecodeToBytes(parts[0]))
    ) as { alg?: string; kid?: string };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const payload = JSON.parse(
      new TextDecoder().decode(base64UrlDecodeToBytes(parts[1]))
    ) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      email?: string;
      email_verified?: boolean;
      firebase?: { sign_in_provider?: string };
    };

    const now = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== projectId ||
      payload.iss !== `https://securetoken.google.com/${projectId}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= now - 30
    ) {
      return null;
    }

    let keys = await getFirebasePublicJwks(false);
    let jwk = keys.find((k) => k.kid === header.kid);
    if (!jwk) {
      keys = await getFirebasePublicJwks(true);
      jwk = keys.find((k) => k.kid === header.kid);
    }
    if (!jwk) return null;

    const pubKey = await crypto.subtle.importKey(
      'jwk',
      jwk as JsonWebKey,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const signature = base64UrlDecodeToBytes(parts[2]);
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      pubKey,
      signature,
      signingInput
    );
    if (!valid) return null;

    return {
      uid: payload.sub,
      email: (payload.email || '').toLowerCase(),
      emailVerified: Boolean(payload.email_verified),
      signInProvider: payload.firebase?.sign_in_provider || '',
    };
  } catch {
    return null;
  }
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getGoogleAdminAccessToken(sa: ServiceAccountJson): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncodeString(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncodeString(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/cloud-platform',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );
  const signingInput = `${header}.${claim}`;

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );
  const jwt = `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error('Failed to obtain admin token.');
  }
  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    throw new Error('Missing access token.');
  }
  return tokenData.access_token;
}

const ALLOWED_SITE_SETTINGS_FIELDS = new Set([
  'logoUrl',
  'brandTitle',
  'brandSubtitle',
  'companyName',
  'companyAddress',
  'companyPhone',
  'termsTitle',
  'termsText',
  'updatedAt',
]);

const ALLOWED_ADMIN_APP_FIELDS = new Set([
  'applicantName',
  'phone',
  'answers',
  'status',
  'grade',
  'interview',
  'approvedAt',
  'approvalEmailSent',
  'interviewEmailSent',
  'interviewCount',
  'interviewHistory',
  'lastInterviewRemark',
  'placedAt',
  'placedCompany',
  'hiredEmailSent',
  'recallCount',
  'recallHistory',
  'lastRecallReason',
  'banned',
  'banReason',
]);

function toFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val)
      ? { integerValue: String(val) }
      : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

async function verifyActiveAdminCaller(
  request: Request,
  env: Env,
  adminToken: string,
  projectId: string
): Promise<{ email: string; isSuperAdmin: boolean } | null> {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return null;

  const verified = await verifyFirebaseIdToken(idToken, projectId);
  const email = (verified?.email || '').toLowerCase();
  if (!email) return null;

  const superAdminEmail = (
    env.SUPER_ADMIN_EMAIL || 'lindeveloper1@gmail.com'
  ).toLowerCase();
  if (email === superAdminEmail) {
    return { email, isSuperAdmin: true };
  }

  // 1. Verify active Common Admin directly in Firestore adminEmails/{email}
  const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/adminEmails/${encodeURIComponent(email)}`;
  const docRes = await fetch(docUrl, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  if (docRes.ok) {
    const docData = (await docRes.json()) as {
      fields?: { active?: { booleanValue?: boolean } };
    };
    if (docData.fields?.active?.booleanValue === true) {
      return { email, isSuperAdmin: false };
    }
  }

  // 2. Fallback lookup in admins collection by email (in case index wasn't synced yet)
  const queryUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents:runQuery`;
  const queryRes = await fetch(queryUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'admins' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'email' },
            op: 'EQUAL',
            value: { stringValue: email },
          },
        },
        limit: 1,
      },
    }),
  });
  if (queryRes.ok) {
    const rows = (await queryRes.json()) as Array<{
      document?: { fields?: { active?: { booleanValue?: boolean } } };
    }>;
    if (rows.some((r) => r.document?.fields?.active?.booleanValue === true)) {
      return { email, isSuperAdmin: false };
    }
  }

  return null;
}

async function verifySuperAdminCaller(
  request: Request,
  env: Env,
  _adminToken: string,
  projectId: string
): Promise<boolean> {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return false;
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return false;

  const superAdminEmail = (
    env.SUPER_ADMIN_EMAIL || 'lindeveloper1@gmail.com'
  ).toLowerCase();

  const verified = await verifyFirebaseIdToken(idToken, projectId);
  if (!verified?.email) return false;
  return (
    verified.email === superAdminEmail &&
    (verified.emailVerified || verified.signInProvider === 'password')
  );
}

const ALLOWED_FOLDERS = new Set(['logos', 'profiles', 'attachments']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]);
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
};

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function isSameOriginRequest(request: Request, url: URL): boolean {
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) {
    return false;
  }
  const fetchSite = request.headers.get('Sec-Fetch-Site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    return false;
  }
  return true;
}

function escapeHtml(input: string | undefined): string {
  if (!input) return '';
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const AGENCY_PORTAL_URL =
  'https://myanmar-barber-academy-agency.myanmar-barber-academy-agency.workers.dev/';
const AGENCY_PROFILE_URL =
  'https://myanmar-barber-academy-agency.myanmar-barber-academy-agency.workers.dev/profile';
const AGENCY_ADMIN_LOGIN_URL =
  'https://myanmar-barber-academy-agency.myanmar-barber-academy-agency.workers.dev/admin/login';

function portalFooterBlock(): string {
  return `
    <div style="margin-top: 24px; padding-top: 20px; border-top: 1px solid #e5e5e5;">
      <a href="${AGENCY_PROFILE_URL}" style="display: inline-block; background: #0a0a0a; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 700; padding: 12px 22px; border-radius: 9999px;">
        Open My Profile &amp; Application Status →
      </a>
      <p style="font-size: 12px; color: #737373; margin: 12px 0 0 0; line-height: 1.5;">
        Website Portal: <a href="${AGENCY_PORTAL_URL}" style="color: #0a0a0a; text-decoration: underline;">${AGENCY_PORTAL_URL}</a>
      </p>
    </div>
  `;
}

interface EmailPayload {
  type?:
    | 'cv_accepted'
    | 'interview'
    | 'interview_failed'
    | 'recalled'
    | 'banned'
    | 'unbanned'
    | 'admin_appointed'
    | 'admin_password_reset'
    | 'hired'
    | 'password_reset';
  toEmail?: string;
  replyTo?: string;
  applicantName?: string;
  companyName?: string;
  remark?: string;
  adminUsername?: string;
  adminPassword?: string;
  adminPermissions?: string[];
  interview?: {
    companyName: string;
    position: string;
    date: string;
    startTime: string;
    endTime: string;
    notes?: string;
    mapLink?: string;
  };
  hiredCompany?: string;
  resetCode?: string;
}

function buildEmailContent(payload: EmailPayload): { subject: string; html: string } {
  const name = escapeHtml(payload.applicantName?.trim() || 'Applicant');
  const type = payload.type || 'cv_accepted';

  if (type === 'interview' && payload.interview) {
    const iv = payload.interview;
    const company = escapeHtml(iv.companyName);
    const pos = escapeHtml(iv.position);
    const dt = escapeHtml(iv.date);
    const st = escapeHtml(iv.startTime);
    const et = escapeHtml(iv.endTime);
    const notes = escapeHtml(iv.notes);
    const safeMapLink =
      iv.mapLink && /^https?:\/\//i.test(iv.mapLink.trim())
        ? escapeHtml(iv.mapLink.trim())
        : '';

    return {
      subject: `Interview Scheduled — ${iv.companyName} | Myanmar Barber Academy`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">Myanmar Barber Academy Agency</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">You Have an Interview Scheduled</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 20px 0;">
            Hello <strong>${name}</strong>,<br/>
            Great news! Your application has progressed to <strong>Stage 2: Interview</strong>. Please review your exact interview details below:
          </p>
          <div style="background: #fafafa; border: 1px solid #e5e5e5; border-left: 4px solid #0a0a0a; border-radius: 10px; padding: 18px 20px; margin-bottom: 20px;">
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr><td style="padding: 6px 0; color: #737373; width: 140px;">Shop / Company:</td><td style="padding: 6px 0; font-weight: 700; color: #0a0a0a;">${company}</td></tr>
              <tr><td style="padding: 6px 0; color: #737373;">Position:</td><td style="padding: 6px 0; font-weight: 700; color: #0a0a0a;">${pos}</td></tr>
              <tr><td style="padding: 6px 0; color: #737373;">Date:</td><td style="padding: 6px 0; font-weight: 600; color: #0a0a0a;">${dt}</td></tr>
              <tr><td style="padding: 6px 0; color: #737373;">Time:</td><td style="padding: 6px 0; font-weight: 600; color: #0a0a0a;">${st} – ${et}</td></tr>
              ${notes ? `<tr><td style="padding: 6px 0; color: #737373; vertical-align: top;">Location / Notes:</td><td style="padding: 6px 0; color: #262626;">${notes}</td></tr>` : ''}
              ${safeMapLink ? `<tr><td style="padding: 8px 0 4px 0; color: #737373; vertical-align: middle;">Google Maps:</td><td style="padding: 8px 0 4px 0;"><a href="${safeMapLink}" style="display: inline-block; background: #0a0a0a; color: #ffffff; text-decoration: none; font-size: 12px; font-weight: 700; padding: 7px 14px; border-radius: 9999px;">Open Location in Google Maps →</a></td></tr>` : ''}
            </table>
          </div>
          <p style="font-size: 13px; color: #525252; line-height: 1.6; margin: 0;">
            You can also view these details anytime inside your private Account Profile on the Myanmar Barber Academy portal.
          </p>
          ${portalFooterBlock()}
        </div>
      `,
    };
  }

  if (type === 'interview_failed') {
    const shop = escapeHtml(payload.companyName || 'our partner barbershop');
    const remark = escapeHtml(payload.remark?.trim() || 'Did not pass interview');
    return {
      subject: 'Interview Result Update | Myanmar Barber Academy Agency',
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">Myanmar Barber Academy Agency</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">Interview Result Update</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 16px 0;">
            Hello <strong>${name}</strong>,<br/>
            Thank you for attending your recent interview at <strong>${shop}</strong>. Unfortunately, you were not selected for this position at this time.
          </p>
          <div style="background: #fffbeb; border: 1px solid #fde68a; border-left: 4px solid #d97706; padding: 14px 16px; border-radius: 8px; margin-bottom: 16px; font-size: 14px; color: #78350f;">
            <strong>Reason / Admin Feedback:</strong><br/>
            <span style="display: inline-block; margin-top: 4px;">${remark}</span>
          </div>
          <p style="font-size: 13px; color: #525252; line-height: 1.6; margin: 0;">
            Your CV remains active in <strong>Stage 1 (CV Accepted)</strong>, and our team will continue matching you with upcoming barbershop interview opportunities.
          </p>
          ${portalFooterBlock()}
        </div>
      `,
    };
  }

  if (type === 'recalled') {
    const shop = escapeHtml(payload.companyName || 'your previous placement');
    const reason = escapeHtml(payload.remark?.trim() || 'Placement recalled under agency 3-month guarantee');
    return {
      subject: 'Placement Recall Notice — Returned to Stage 1 | Myanmar Barber Academy Agency',
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">Myanmar Barber Academy Agency</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">Placement Recall Notification</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 16px 0;">
            Hello <strong>${name}</strong>,<br/>
            Your placement at <strong>${shop}</strong> has been recalled by our administration team. You have been returned to <strong>Stage 1 (Active Pool)</strong> so we can arrange a new barbershop placement for you.
          </p>
          <div style="background: #f5f3ff; border: 1px solid #ddd6fe; border-left: 4px solid #6d28d9; padding: 14px 16px; border-radius: 8px; margin-bottom: 16px; font-size: 14px; color: #4c1d95;">
            <strong>Recall Remark / Reason:</strong><br/>
            <span style="display: inline-block; margin-top: 4px;">${reason}</span>
          </div>
          <p style="font-size: 13px; color: #525252; line-height: 1.6; margin: 0;">
            Please check your Account Profile for upcoming Stage 2 interview schedules.
          </p>
          ${portalFooterBlock()}
        </div>
      `,
    };
  }

  if (type === 'admin_appointed') {
    const uname = escapeHtml(payload.adminUsername || '');
    const pwd = escapeHtml(payload.adminPassword || '');
    const perms = (payload.adminPermissions || []).map((p) => escapeHtml(p));
    const permsHtml = perms.length
      ? `<ul style="margin: 8px 0 0 0; padding-left: 18px; color: #262626; font-size: 13px; line-height: 1.7;">${perms.map((p) => `<li>${p}</li>`).join('')}</ul>`
      : '<p style="margin: 6px 0 0 0; font-size: 13px; color: #525252;">Assigned permissions can be updated anytime by the Super Admin.</p>';

    return {
      subject: 'You Have Been Appointed as Admin | Myanmar Barber Academy Agency',
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">Myanmar Barber Academy Agency</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">Welcome — You Are Now an Admin</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 18px 0;">
            Hello <strong>${name}</strong>,<br/>
            The Super Admin has appointed you as an <strong>Admin</strong> on the <strong>Myanmar Barber Academy Agency</strong> portal.
          </p>
          <div style="background: #fafafa; border: 1px solid #e5e5e5; border-left: 4px solid #0a0a0a; border-radius: 10px; padding: 16px 18px; margin-bottom: 18px;">
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <tr><td style="padding: 5px 0; color: #737373; width: 140px;">Connected Gmail:</td><td style="padding: 5px 0; font-weight: 700; color: #0a0a0a;">${escapeHtml(payload.toEmail)}</td></tr>
              ${uname ? `<tr><td style="padding: 5px 0; color: #737373;">Username:</td><td style="padding: 5px 0; font-weight: 700; color: #0a0a0a;">${uname}</td></tr>` : ''}
              ${pwd ? `<tr><td style="padding: 5px 0; color: #737373;">Temporary Password:</td><td style="padding: 5px 0; font-weight: 700; color: #0a0a0a;">${pwd}</td></tr>` : ''}
            </table>
          </div>
          <div style="margin-bottom: 18px;">
            <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #525252;">Your Assigned Permissions</div>
            ${permsHtml}
          </div>
          <div style="background: #f5f5f5; border-radius: 10px; padding: 14px 16px; margin-bottom: 18px; font-size: 13px; color: #262626; line-height: 1.6;">
            <strong>How to Sign In:</strong><br/>
            1. Click the button below to open the Admin Portal.<br/>
            2. Tap <strong>&ldquo;Sign In with Gmail (Admin &amp; Super Admin)&rdquo;</strong> and select <strong>${escapeHtml(payload.toEmail)}</strong>.
          </div>
          <a href="${AGENCY_ADMIN_LOGIN_URL}" style="display: inline-block; background: #0a0a0a; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 700; padding: 12px 24px; border-radius: 9999px;">
            Open Admin Portal →
          </a>
          <p style="font-size: 12px; color: #737373; margin: 16px 0 0 0; line-height: 1.5;">
            Direct Link: <a href="${AGENCY_ADMIN_LOGIN_URL}" style="color: #0a0a0a; text-decoration: underline;">${AGENCY_ADMIN_LOGIN_URL}</a>
          </p>
        </div>
      `,
    };
  }

  if (type === 'admin_password_reset') {
    const uname = escapeHtml(payload.adminUsername || '');
    const pwd = escapeHtml(payload.adminPassword || '');
    return {
      subject: 'Your Admin Password Has Been Reset | Myanmar Barber Academy Agency',
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">Myanmar Barber Academy Agency</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">Your Admin Password Has Been Changed</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 18px 0;">
            Hello <strong>${name}</strong>,<br/>
            The Super Admin has reset your password for the <strong>Myanmar Barber Academy Agency</strong> Admin Portal. Please use the new password below to sign in:
          </p>
          <div style="background: #fafafa; border: 1px solid #e5e5e5; border-left: 4px solid #0a0a0a; border-radius: 10px; padding: 16px 18px; margin-bottom: 18px;">
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr><td style="padding: 6px 0; color: #737373; width: 140px;">Email:</td><td style="padding: 6px 0; font-weight: 700; color: #0a0a0a;">${escapeHtml(payload.toEmail)}</td></tr>
              ${uname ? `<tr><td style="padding: 6px 0; color: #737373;">Username:</td><td style="padding: 6px 0; font-weight: 700; color: #0a0a0a;">${uname}</td></tr>` : ''}
              <tr><td style="padding: 6px 0; color: #737373;">New Password:</td><td style="padding: 6px 0; font-weight: 800; font-size: 16px; color: #0a0a0a; letter-spacing: 0.03em;">${pwd}</td></tr>
            </table>
          </div>
          <div style="background: #f5f5f5; border-radius: 10px; padding: 14px 16px; margin-bottom: 18px; font-size: 13px; color: #262626; line-height: 1.6;">
            <strong>How to Sign In:</strong><br/>
            1. Open the Admin Portal using the button below.<br/>
            2. Enter your Username or Email and the new password above.<br/>
            3. You can change this password anytime later inside <strong>My Profile &amp; Password</strong>.
          </div>
          <a href="${AGENCY_ADMIN_LOGIN_URL}" style="display: inline-block; background: #0a0a0a; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 700; padding: 12px 24px; border-radius: 9999px;">
            Open Admin Portal →
          </a>
          <p style="font-size: 12px; color: #737373; margin: 16px 0 0 0; line-height: 1.5;">
            Direct Link: <a href="${AGENCY_ADMIN_LOGIN_URL}" style="color: #0a0a0a; text-decoration: underline;">${AGENCY_ADMIN_LOGIN_URL}</a>
          </p>
        </div>
      `,
    };
  }

  if (type === 'banned') {
    const reason = escapeHtml(payload.remark?.trim() || 'Violation of agency policies');
    return {
      subject: 'Account Suspended Notice | Myanmar Barber Academy Agency',
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">Myanmar Barber Academy Agency</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #b91c1c;">Account Suspended</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 16px 0;">
            Hello <strong>${name}</strong>,<br/>
            Your account on the <strong>Myanmar Barber Academy Agency</strong> portal has been suspended by our administration team.
          </p>
          <div style="background: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid #dc2626; padding: 14px 16px; border-radius: 8px; margin-bottom: 16px; font-size: 14px; color: #7f1d1d;">
            <strong>Suspension Reason:</strong><br/>
            <span style="display: inline-block; margin-top: 4px;">${reason}</span>
          </div>
          <p style="font-size: 13px; color: #525252; line-height: 1.6; margin: 0;">
            If you have questions or wish to appeal, please contact the Myanmar Barber Academy Agency administration team.
          </p>
          ${portalFooterBlock()}
        </div>
      `,
    };
  }

  if (type === 'unbanned') {
    return {
      subject: 'Account Reinstated | Myanmar Barber Academy Agency',
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">Myanmar Barber Academy Agency</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">Account Access Restored</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 16px 0;">
            Hello <strong>${name}</strong>,<br/>
            Your account suspension on <strong>Myanmar Barber Academy Agency</strong> has been lifted. You now have full access to your profile again.
          </p>
          ${portalFooterBlock()}
        </div>
      `,
    };
  }

  if (type === 'hired') {
    const company = escapeHtml(payload.hiredCompany || 'our partner barbershop');
    return {
      subject: 'Congratulations! Job Placement Confirmed | Myanmar Barber Academy Agency',
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">Myanmar Barber Academy Agency</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">Congratulations — You Are Hired!</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 18px 0;">
            Hello <strong>${name}</strong>,<br/>
            Congratulations on passing your interview! Your job placement at <strong>${company}</strong> has been confirmed (Stage 3 Complete).
          </p>
          <p style="font-size: 13px; color: #525252; line-height: 1.6; margin: 0;">
            Log in to your Account Profile to view your placement status. We wish you great success in your new role!
          </p>
          ${portalFooterBlock()}
        </div>
      `,
    };
  }

  if (type === 'password_reset') {
    const code = escapeHtml(payload.resetCode || '------');
    return {
      subject: 'Password Reset Verification Code | Myanmar Barber Academy',
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 520px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">Myanmar Barber Academy Agency</div>
          <h2 style="margin: 8px 0 14px 0; font-size: 20px; color: #0a0a0a;">Password Reset Code</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 18px 0;">
            Use the verification code below to reset your password:
          </p>
          <div style="background: #0a0a0a; color: #ffffff; font-size: 28px; font-weight: 800; letter-spacing: 0.25em; text-align: center; padding: 16px; border-radius: 10px; margin-bottom: 18px;">
            ${code}
          </div>
          <p style="font-size: 12px; color: #737373; margin: 0;">
            If you did not request a password reset, you can safely ignore this email.
          </p>
        </div>
      `,
    };
  }

  return {
    subject: 'Your CV Form Has Been Accepted | Myanmar Barber Academy',
    html: `
      <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
        <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">Myanmar Barber Academy Agency</div>
        <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">CV Application Accepted</h2>
        <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 18px 0;">
          Hello <strong>${name}</strong>,
        </p>
        <div style="background: #fafafa; border-left: 4px solid #0a0a0a; padding: 16px 18px; border-radius: 8px; margin-bottom: 18px; font-size: 15px; font-weight: 600; color: #0a0a0a;">
          Your CV form has been reviewed and accepted by the Admin team (Stage 1 Complete).
        </div>
        <p style="font-size: 13px; line-height: 1.6; color: #525252; margin: 0;">
          We will notify you by email and inside your personal Account Profile as soon as an interview is scheduled with a partner barbershop.
        </p>
        ${portalFooterBlock()}
      </div>
    `,
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // 1. Secure Media Upload Endpoint (Same-Origin + Strict MIME + Size Limit)
    if (url.pathname === '/api/upload' && request.method === 'POST') {
      if (!isSameOriginRequest(request, url)) {
        return withSecurityHeaders(
          Response.json({ error: 'Forbidden request.' }, { status: 403 })
        );
      }

      try {
        const formData = await request.formData();
        const file = formData.get('file');
        const folderRaw = String(formData.get('folder') || 'attachments');
        const folder = ALLOWED_FOLDERS.has(folderRaw) ? folderRaw : 'attachments';

        if (!(file instanceof File)) {
          return withSecurityHeaders(
            Response.json({ error: 'No file selected.' }, { status: 400 })
          );
        }

        if (file.size > MAX_FILE_SIZE_BYTES) {
          return withSecurityHeaders(
            Response.json({ error: 'File exceeds the 10MB maximum limit.' }, { status: 413 })
          );
        }

        if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
          return withSecurityHeaders(
            Response.json(
              { error: 'Only JPG, PNG, WebP, GIF, and PDF files are allowed.' },
              { status: 415 }
            )
          );
        }

        if (!env.MBA_BUCKET) {
          return withSecurityHeaders(
            Response.json({ error: 'Service temporarily unavailable.' }, { status: 500 })
          );
        }

        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const key = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}`;

        await env.MBA_BUCKET.put(key, await file.arrayBuffer(), {
          httpMetadata: {
            contentType: file.type,
          },
        });

        const baseUrl = (env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
        const publicUrl = baseUrl
          ? `${baseUrl}/${key}`
          : `/api/file?key=${encodeURIComponent(key)}`;

        return withSecurityHeaders(Response.json({ url: publicUrl, key }));
      } catch {
        return withSecurityHeaders(
          Response.json(
            { error: 'Connection error while uploading file. Please try again.' },
            { status: 500 }
          )
        );
      }
    }

    // 2. Secure Media File Proxy (prevents path traversal)
    if (url.pathname === '/api/file' && request.method === 'GET') {
      const key = url.searchParams.get('key');
      if (!key || key.includes('..') || !/^(logos|profiles|attachments)\//.test(key)) {
        return withSecurityHeaders(new Response('Not found', { status: 404 }));
      }
      if (!env.MBA_BUCKET) {
        return withSecurityHeaders(new Response('Unavailable', { status: 500 }));
      }

      const object = await env.MBA_BUCKET.get(key);
      if (!object) {
        return withSecurityHeaders(new Response('Not found', { status: 404 }));
      }

      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set('etag', object.httpEtag);
      headers.set('cache-control', 'public, max-age=31536000, immutable');
      return withSecurityHeaders(new Response(object.body, { headers }));
    }

    // 3. Secure Email Notification Endpoint (Same-Origin + Server-Side Secret Only)
    if (url.pathname === '/api/send-email' && request.method === 'POST') {
      if (!isSameOriginRequest(request, url)) {
        return withSecurityHeaders(
          Response.json({ error: 'Forbidden request.' }, { status: 403 })
        );
      }

      try {
        const body = (await request.json()) as EmailPayload;
        const toEmail = body.toEmail?.trim();

        if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
          return withSecurityHeaders(
            Response.json({ error: 'Invalid recipient email.' }, { status: 400 })
          );
        }

        const { subject, html } = buildEmailContent(body);

        // Primary: Send directly from Admin Gmail via private Google Apps Script Web App (zero domain needed)
        if (env.GMAIL_WEBHOOK_URL) {
          const gasRes = await fetch(env.GMAIL_WEBHOOK_URL, {
            method: 'POST',
            redirect: 'follow',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              secret: env.GMAIL_WEBHOOK_SECRET || '',
              senderName: 'Myanmar Barber Academy Agency',
              replyTo: body.replyTo?.trim() || '',
              to: toEmail,
              subject,
              html,
            }),
          });

          if (!gasRes.ok) {
            return withSecurityHeaders(
              Response.json(
                { error: 'Could not deliver email at this time.' },
                { status: 502 }
              )
            );
          }

          const gasJson = (await gasRes.json().catch(() => null)) as { ok?: boolean } | null;
          if (gasJson && gasJson.ok === false) {
            return withSecurityHeaders(
              Response.json(
                { error: 'Email delivery failed. Please check email configuration.' },
                { status: 502 }
              )
            );
          }

          return withSecurityHeaders(Response.json({ ok: true }));
        }

        // Secondary fallback: Resend API (if configured with verified domain)
        if (!env.RESEND_API_KEY) {
          return withSecurityHeaders(
            Response.json({ error: 'Email service is temporarily unavailable.' }, { status: 500 })
          );
        }

        const fromAddress =
          env.EMAIL_FROM || 'Myanmar Barber Academy Agency <onboarding@resend.dev>';

        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [toEmail],
            ...(body.replyTo?.trim() ? { reply_to: body.replyTo.trim() } : {}),
            subject,
            html,
          }),
        });

        if (!res.ok) {
          return withSecurityHeaders(
            Response.json(
              { error: 'Could not deliver email at this time.' },
              { status: res.status }
            )
          );
        }

        return withSecurityHeaders(Response.json({ ok: true }));
      } catch {
        return withSecurityHeaders(
          Response.json(
            { error: 'Connection error while sending email.' },
            { status: 500 }
          )
        );
      }
    }

    // 3b. Super Admin Password Reset Endpoint (updates actual login password via Admin API)
    if (url.pathname === '/api/admin/reset-password' && request.method === 'POST') {
      if (!isSameOriginRequest(request, url)) {
        return withSecurityHeaders(
          Response.json({ error: 'Forbidden request.' }, { status: 403 })
        );
      }

      if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
        return withSecurityHeaders(
          Response.json(
            {
              ok: false,
              code: 'ADMIN_SDK_NOT_CONFIGURED',
              error:
                'Server password reset is not configured yet. Please complete the one-time server configuration.',
            },
            { status: 503 }
          )
        );
      }

      try {
        let sa: ServiceAccountJson;
        try {
          sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as ServiceAccountJson;
          if (!sa.project_id || !sa.client_email || !sa.private_key) {
            throw new Error('missing_fields');
          }
        } catch {
          return withSecurityHeaders(
            Response.json(
              {
                ok: false,
                code: 'INVALID_SERVICE_ACCOUNT_JSON',
                error:
                  'Server password reset configuration is invalid. Please re-paste the full service account JSON key.',
              },
              { status: 500 }
            )
          );
        }

        let adminToken: string;
        try {
          adminToken = await getGoogleAdminAccessToken(sa);
        } catch {
          return withSecurityHeaders(
            Response.json(
              {
                ok: false,
                code: 'TOKEN_EXCHANGE_FAILED',
                error:
                  'Server could not authenticate to update the password. Please verify the service account key.',
              },
              { status: 502 }
            )
          );
        }

        const isAllowed = await verifySuperAdminCaller(request, env, adminToken, sa.project_id);
        if (!isAllowed) {
          return withSecurityHeaders(
            Response.json(
              {
                ok: false,
                code: 'NOT_SUPER_ADMIN_GMAIL',
                error:
                  'Please sign in with the Super Admin Gmail account to reset an admin password.',
              },
              { status: 403 }
            )
          );
        }

        const body = (await request.json()) as {
          email?: string;
          newPassword?: string;
        };
        const targetEmail = (body.email || '').trim().toLowerCase();
        const newPassword = (body.newPassword || '').trim();

        if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
          return withSecurityHeaders(
            Response.json({ ok: false, error: 'Invalid admin email.' }, { status: 400 })
          );
        }
        if (newPassword.length < 6) {
          return withSecurityHeaders(
            Response.json(
              { ok: false, error: 'New password must be at least 6 characters.' },
              { status: 400 }
            )
          );
        }

        const base = `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}`;

        // 1. Lookup existing auth account by email
        const lookupRes = await fetch(`${base}/accounts:lookup`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email: [targetEmail] }),
        });

        const lookupData = (await lookupRes.json().catch(() => ({}))) as {
          users?: Array<{ localId?: string }>;
        };
        const localId = lookupData.users?.[0]?.localId;

        if (localId) {
          // 2a. Update password on existing account (works for Google-only AND Email/Password accounts!)
          const updateRes = await fetch(`${base}/accounts:update`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${adminToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              localId,
              password: newPassword,
            }),
          });
          if (!updateRes.ok) {
            return withSecurityHeaders(
              Response.json(
                {
                  ok: false,
                  code: 'AUTH_UPDATE_FAILED',
                  error: 'Could not update password. Please try again.',
                },
                { status: 502 }
              )
            );
          }
          return withSecurityHeaders(Response.json({ ok: true, updated: true }));
        }

        // 2b. Create auth account if not yet registered
        const createRes = await fetch(`${base}/accounts`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: targetEmail,
            password: newPassword,
            emailVerified: true,
          }),
        });
        if (!createRes.ok) {
          return withSecurityHeaders(
            Response.json(
              {
                ok: false,
                code: 'AUTH_CREATE_FAILED',
                error: 'Could not set password for this admin account.',
              },
              { status: 502 }
            )
          );
        }
        return withSecurityHeaders(Response.json({ ok: true, created: true }));
      } catch {
        return withSecurityHeaders(
          Response.json(
            { ok: false, error: 'Connection error while resetting admin password.' },
            { status: 500 }
          )
        );
      }
    }

    // 3c. Branded Password Reset Link Endpoint (sends custom /reset-password?code=... link with zero apiKey exposure)
    if (url.pathname === '/api/auth/send-reset-link' && request.method === 'POST') {
      if (!isSameOriginRequest(request, url)) {
        return withSecurityHeaders(
          Response.json({ error: 'Forbidden request.' }, { status: 403 })
        );
      }

      if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
        return withSecurityHeaders(
          Response.json({ ok: false, fallback: true }, { status: 503 })
        );
      }

      try {
        const body = (await request.json()) as { email?: string };
        const targetEmail = (body.email || '').trim().toLowerCase();
        if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
          return withSecurityHeaders(
            Response.json({ ok: false, error: 'Please enter a valid email address.' }, { status: 400 })
          );
        }

        const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as ServiceAccountJson;
        const adminToken = await getGoogleAdminAccessToken(sa);
        const base = `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}`;

        // Request an oobLink from Identity Toolkit Admin API without sending default firebaseapp.com email
        const oobRes = await fetch(`${base}/accounts:sendOobCode`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            requestType: 'PASSWORD_RESET',
            email: targetEmail,
            returnOobLink: true,
          }),
        });

        const oobData = (await oobRes.json().catch(() => ({}))) as {
          oobLink?: string;
        };

        if (!oobRes.ok || !oobData.oobLink) {
          // Do not reveal whether the email exists — return clean fallback signal
          return withSecurityHeaders(
            Response.json({ ok: false, fallback: true }, { status: 200 })
          );
        }

        const parsedOob = new URL(oobData.oobLink);
        const oobCode = parsedOob.searchParams.get('oobCode');
        if (!oobCode) {
          return withSecurityHeaders(
            Response.json({ ok: false, fallback: true }, { status: 200 })
          );
        }

        const customResetUrl = `${url.origin}/reset-password?code=${encodeURIComponent(oobCode)}`;
        const subject = 'Reset Your Password | Myanmar Barber Academy Agency';
        const html = `
          <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 560px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
            <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">Myanmar Barber Academy Agency</div>
            <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">Reset Your Password</h2>
            <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 20px 0;">
              We received a request to reset the password for <strong>${escapeHtml(targetEmail)}</strong>. Click the button below to choose a new password on our secure portal:
            </p>
            <a href="${customResetUrl}" style="display: inline-block; background: #0a0a0a; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 12px 26px; border-radius: 9999px;">
              Reset Password →
            </a>
            <p style="font-size: 12px; color: #737373; margin: 20px 0 0 0; line-height: 1.6;">
              This link expires in 1 hour. If you requested more than one reset email, only the newest email will work. If you did not request this, you can safely ignore this email.
            </p>
          </div>
        `;

        // Send via configured server email provider
        if (env.GMAIL_WEBHOOK_URL) {
          const gasRes = await fetch(env.GMAIL_WEBHOOK_URL, {
            method: 'POST',
            redirect: 'follow',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              secret: env.GMAIL_WEBHOOK_SECRET || '',
              senderName: 'Myanmar Barber Academy Agency',
              to: targetEmail,
              subject,
              html,
            }),
          });
          if (gasRes.ok) {
            return withSecurityHeaders(Response.json({ ok: true }));
          }
        }

        if (env.RESEND_API_KEY) {
          const fromAddress =
            env.EMAIL_FROM || 'Myanmar Barber Academy Agency <onboarding@resend.dev>';
          const resendRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${env.RESEND_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: fromAddress,
              to: [targetEmail],
              subject,
              html,
            }),
          });
          if (resendRes.ok) {
            return withSecurityHeaders(Response.json({ ok: true }));
          }
        }

        // If no server email provider succeeded, tell client to fall back
        return withSecurityHeaders(
          Response.json({ ok: false, fallback: true }, { status: 200 })
        );
      } catch {
        return withSecurityHeaders(
          Response.json({ ok: false, fallback: true }, { status: 200 })
        );
      }
    }

    // 3d. Server-Verified Admin Application Update Endpoint
    // Guarantees active Common Admins & Super Admin can always update allowed workflow fields (Step 1/2/3, Recall, Grade, Ban, Edit)
    if (url.pathname === '/api/admin/update-application' && request.method === 'POST') {
      if (!isSameOriginRequest(request, url)) {
        return withSecurityHeaders(
          Response.json({ error: 'Forbidden request.' }, { status: 403 })
        );
      }
      if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
        return withSecurityHeaders(
          Response.json({ ok: false, error: 'Server update unavailable.' }, { status: 503 })
        );
      }

      try {
        const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as ServiceAccountJson;
        const adminToken = await getGoogleAdminAccessToken(sa);
        const caller = await verifyActiveAdminCaller(request, env, adminToken, sa.project_id);
        if (!caller) {
          return withSecurityHeaders(
            Response.json(
              { ok: false, error: 'Not authorized to update applications.' },
              { status: 403 }
            )
          );
        }

        const body = (await request.json()) as {
          uid?: string;
          updates?: Record<string, unknown>;
        };
        const uid = (body.uid || '').trim();
        const rawUpdates = body.updates || {};
        if (!uid || uid.includes('/')) {
          return withSecurityHeaders(
            Response.json({ ok: false, error: 'Invalid applicant ID.' }, { status: 400 })
          );
        }

        const fields: Record<string, unknown> = {};
        const fieldPaths: string[] = [];
        for (const [k, v] of Object.entries(rawUpdates)) {
          if (ALLOWED_ADMIN_APP_FIELDS.has(k) && v !== undefined) {
            fields[k] = toFirestoreValue(v);
            fieldPaths.push(k);
          }
        }
        if (fieldPaths.length === 0) {
          return withSecurityHeaders(
            Response.json({ ok: false, error: 'No valid fields to update.' }, { status: 400 })
          );
        }

        const maskParams = fieldPaths
          .map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`)
          .join('&');
        const patchUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/databases/(default)/documents/applications/${encodeURIComponent(uid)}?${maskParams}`;

        const patchRes = await fetch(patchUrl, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ fields }),
        });

        if (!patchRes.ok) {
          return withSecurityHeaders(
            Response.json(
              {
                ok: false,
                code: `PATCH_${patchRes.status}`,
                error: `Could not save application changes (code ${patchRes.status}).`,
              },
              { status: 502 }
            )
          );
        }

        return withSecurityHeaders(Response.json({ ok: true }));
      } catch {
        return withSecurityHeaders(
          Response.json(
            { ok: false, error: 'Connection error while saving application changes.' },
            { status: 500 }
          )
        );
      }
    }

    // 3e. Server-Verified Admin Site Settings Update Endpoint
    if (url.pathname === '/api/admin/update-site-settings' && request.method === 'POST') {
      if (!isSameOriginRequest(request, url)) {
        return withSecurityHeaders(
          Response.json({ error: 'Forbidden request.' }, { status: 403 })
        );
      }
      if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
        return withSecurityHeaders(
          Response.json({ ok: false, error: 'Server update unavailable.' }, { status: 503 })
        );
      }
      try {
        const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as ServiceAccountJson;
        const adminToken = await getGoogleAdminAccessToken(sa);
        const caller = await verifyActiveAdminCaller(request, env, adminToken, sa.project_id);
        if (!caller) {
          return withSecurityHeaders(
            Response.json({ ok: false, error: 'Not authorized to update settings.' }, { status: 403 })
          );
        }

        const body = (await request.json()) as { settings?: Record<string, unknown> };
        const raw = body.settings || {};
        const fields: Record<string, unknown> = {};
        const fieldPaths: string[] = [];
        for (const [k, v] of Object.entries(raw)) {
          if (ALLOWED_SITE_SETTINGS_FIELDS.has(k) && v !== undefined) {
            fields[k] = toFirestoreValue(v);
            fieldPaths.push(k);
          }
        }
        if (fieldPaths.length === 0) {
          return withSecurityHeaders(
            Response.json({ ok: false, error: 'No valid settings fields provided.' }, { status: 400 })
          );
        }

        const maskParams = fieldPaths
          .map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`)
          .join('&');
        const patchUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(sa.project_id)}/databases/(default)/documents/settings/site?${maskParams}`;

        const patchRes = await fetch(patchUrl, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ fields }),
        });

        if (!patchRes.ok) {
          return withSecurityHeaders(
            Response.json(
              { ok: false, error: 'Could not save site settings.' },
              { status: 502 }
            )
          );
        }
        return withSecurityHeaders(Response.json({ ok: true }));
      } catch {
        return withSecurityHeaders(
          Response.json(
            { ok: false, error: 'Connection error while saving settings.' },
            { status: 500 }
          )
        );
      }
    }

    // 4. Serve Static SPA Assets with Security Headers
    if (request.method === 'GET' && !url.pathname.startsWith('/api/')) {
      const hasFileExtension = /\.[a-zA-Z0-9]+$/.test(url.pathname);
      if (!hasFileExtension) {
        const rootUrl = new URL('/', request.url);
        const spaResponse = await env.ASSETS.fetch(new Request(rootUrl, { method: 'GET' }));
        return withSecurityHeaders(spaResponse);
      }
    }

    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status === 404 && request.method === 'GET') {
      const rootUrl = new URL('/', request.url);
      return withSecurityHeaders(
        await env.ASSETS.fetch(new Request(rootUrl, { method: 'GET' }))
      );
    }
    return withSecurityHeaders(assetResponse);
  },
};
