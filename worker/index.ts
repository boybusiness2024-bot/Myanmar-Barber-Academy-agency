interface Env {
  ASSETS: Fetcher;
  MBA_BUCKET?: R2Bucket;
  R2_PUBLIC_URL?: string;
  GMAIL_WEBHOOK_URL?: string;
  GMAIL_WEBHOOK_SECRET?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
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

    // 4. Serve Static SPA Assets with Security Headers
    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status === 404 && request.method === 'GET') {
      const indexUrl = new URL('/index.html', request.url);
      return withSecurityHeaders(
        await env.ASSETS.fetch(new Request(indexUrl, request))
      );
    }
    return withSecurityHeaders(assetResponse);
  },
};
