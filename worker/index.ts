interface Env {
  ASSETS: Fetcher;
  MBA_BUCKET?: R2Bucket;
  R2_PUBLIC_URL?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}

const ALLOWED_FOLDERS = new Set(['logos', 'profiles', 'attachments']);
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

interface EmailPayload {
  type?: 'cv_accepted' | 'interview' | 'interview_failed' | 'hired' | 'password_reset';
  toEmail?: string;
  applicantName?: string;
  companyName?: string;
  remark?: string;
  interview?: {
    companyName: string;
    position: string;
    date: string;
    startTime: string;
    endTime: string;
    notes?: string;
  };
  hiredCompany?: string;
  resetCode?: string;
}

function buildEmailContent(payload: EmailPayload): { subject: string; html: string } {
  const name = payload.applicantName?.trim() || 'Applicant';
  const type = payload.type || 'cv_accepted';

  if (type === 'interview' && payload.interview) {
    const iv = payload.interview;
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
              <tr><td style="padding: 6px 0; color: #737373; width: 140px;">Shop / Company:</td><td style="padding: 6px 0; font-weight: 700; color: #0a0a0a;">${iv.companyName}</td></tr>
              <tr><td style="padding: 6px 0; color: #737373;">Position:</td><td style="padding: 6px 0; font-weight: 700; color: #0a0a0a;">${iv.position}</td></tr>
              <tr><td style="padding: 6px 0; color: #737373;">Date:</td><td style="padding: 6px 0; font-weight: 600; color: #0a0a0a;">${iv.date}</td></tr>
              <tr><td style="padding: 6px 0; color: #737373;">Time:</td><td style="padding: 6px 0; font-weight: 600; color: #0a0a0a;">${iv.startTime} – ${iv.endTime}</td></tr>
              ${iv.notes ? `<tr><td style="padding: 6px 0; color: #737373; vertical-align: top;">Location / Notes:</td><td style="padding: 6px 0; color: #262626;">${iv.notes}</td></tr>` : ''}
            </table>
          </div>
          <p style="font-size: 13px; color: #525252; line-height: 1.6; margin: 0;">
            You can also view these details anytime inside your private Account Profile on the Myanmar Barber Academy portal.
          </p>
        </div>
      `,
    };
  }

  if (type === 'interview_failed') {
    const shop = payload.companyName || 'our partner barbershop';
    return {
      subject: 'Interview Result Update | Myanmar Barber Academy',
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">Myanmar Barber Academy Agency</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">Interview Result Update</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 16px 0;">
            Hello <strong>${name}</strong>,<br/>
            Thank you for attending your recent interview at <strong>${shop}</strong>. Unfortunately, you were not selected for this position at this time.
          </p>
          ${payload.remark ? `<div style="background: #fafafa; border-left: 4px solid #737373; padding: 12px 16px; border-radius: 8px; margin-bottom: 16px; font-size: 13px; color: #404040;"><strong>Remark:</strong> ${payload.remark}</div>` : ''}
          <p style="font-size: 13px; color: #525252; line-height: 1.6; margin: 0;">
            Your CV remains active in <strong>Stage 1 (CV Accepted)</strong>, and our team will continue matching you with upcoming barbershop interview opportunities.
          </p>
        </div>
      `,
    };
  }

  if (type === 'hired') {
    const company = payload.hiredCompany || 'our partner barbershop';
    return {
      subject: 'Congratulations! Job Placement Confirmed | Myanmar Barber Academy',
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
        </div>
      `,
    };
  }

  if (type === 'password_reset') {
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
            ${payload.resetCode || '------'}
          </div>
          <p style="font-size: 12px; color: #737373; margin: 0;">
            If you did not request a password reset, you can safely ignore this email.
          </p>
        </div>
      `,
    };
  }

  // Default: Stage 1 CV Accepted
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
      </div>
    `,
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // 1. Media Upload Endpoint
    if (url.pathname === '/api/upload' && request.method === 'POST') {
      try {
        const formData = await request.formData();
        const file = formData.get('file');
        const folderRaw = String(formData.get('folder') || 'attachments');
        const folder = ALLOWED_FOLDERS.has(folderRaw) ? folderRaw : 'attachments';

        if (!(file instanceof File)) {
          return Response.json({ error: 'No file selected.' }, { status: 400 });
        }

        if (file.size > MAX_FILE_SIZE_BYTES) {
          return Response.json(
            { error: 'File exceeds the 10MB maximum limit.' },
            { status: 413 }
          );
        }

        if (!env.MBA_BUCKET) {
          return Response.json(
            { error: 'Media storage is temporarily unavailable.' },
            { status: 500 }
          );
        }

        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const key = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}`;

        await env.MBA_BUCKET.put(key, await file.arrayBuffer(), {
          httpMetadata: {
            contentType: file.type || 'application/octet-stream',
          },
        });

        const baseUrl = (env.R2_PUBLIC_URL || '').replace(/\/+$/, '');
        const publicUrl = baseUrl
          ? `${baseUrl}/${key}`
          : `/api/file?key=${encodeURIComponent(key)}`;

        return Response.json({ url: publicUrl, key });
      } catch {
        return Response.json(
          { error: 'Connection error while uploading file. Please try again.' },
          { status: 500 }
        );
      }
    }

    // 2. Media File Proxy
    if (url.pathname === '/api/file' && request.method === 'GET') {
      const key = url.searchParams.get('key');
      if (!key) return new Response('Not found', { status: 400 });
      if (!env.MBA_BUCKET) return new Response('Unavailable', { status: 500 });

      const object = await env.MBA_BUCKET.get(key);
      if (!object) return new Response('Not found', { status: 404 });

      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set('etag', object.httpEtag);
      headers.set('cache-control', 'public, max-age=31536000, immutable');
      return new Response(object.body, { headers });
    }

    // 3. Email Notification Endpoint (CV Accepted, Interview Details, Hired, Password Reset)
    if (url.pathname === '/api/send-email' && request.method === 'POST') {
      try {
        const body = (await request.json()) as EmailPayload;
        const toEmail = body.toEmail?.trim();

        if (!toEmail) {
          return Response.json({ error: 'Missing recipient email.' }, { status: 400 });
        }

        if (!env.RESEND_API_KEY) {
          return Response.json(
            { error: 'Email service is temporarily unavailable.' },
            { status: 500 }
          );
        }

        const fromAddress =
          env.EMAIL_FROM || 'Myanmar Barber Academy <onboarding@resend.dev>';
        const { subject, html } = buildEmailContent(body);

        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [toEmail],
            subject,
            html,
          }),
        });

        if (!res.ok) {
          return Response.json(
            { error: 'Could not deliver email at this time.' },
            { status: res.status }
          );
        }

        const data = await res.json();
        return Response.json({ ok: true, data });
      } catch {
        return Response.json(
          { error: 'Connection error while sending email.' },
          { status: 500 }
        );
      }
    }

    // 4. Serve Static SPA Assets with index.html fallback
    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status === 404 && request.method === 'GET') {
      const indexUrl = new URL('/index.html', request.url);
      return env.ASSETS.fetch(new Request(indexUrl, request));
    }
    return assetResponse;
  },
};
