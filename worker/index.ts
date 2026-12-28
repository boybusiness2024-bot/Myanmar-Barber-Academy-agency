interface Env {
  ASSETS: Fetcher;
  MBA_BUCKET?: R2Bucket;
  R2_PUBLIC_URL?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}

const ALLOWED_FOLDERS = new Set(['logos', 'profiles', 'attachments']);
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // 1. Upload image / file to Cloudflare R2
    if (url.pathname === '/api/upload' && request.method === 'POST') {
      try {
        const formData = await request.formData();
        const file = formData.get('file');
        const folderRaw = String(formData.get('folder') || 'attachments');
        const folder = ALLOWED_FOLDERS.has(folderRaw) ? folderRaw : 'attachments';

        if (!(file instanceof File)) {
          return Response.json(
            { error: 'No file provided in form data.' },
            { status: 400 }
          );
        }

        if (file.size > MAX_FILE_SIZE_BYTES) {
          return Response.json(
            { error: 'File exceeds maximum allowed size of 10MB.' },
            { status: 413 }
          );
        }

        if (!env.MBA_BUCKET) {
          return Response.json(
            { error: 'Cloudflare R2 bucket binding (MBA_BUCKET) is not configured yet.' },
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
      } catch (err) {
        return Response.json(
          { error: err instanceof Error ? err.message : 'Failed to upload file to R2' },
          { status: 500 }
        );
      }
    }

    // 2. Serve R2 file via Worker proxy (when R2_PUBLIC_URL is not set)
    if (url.pathname === '/api/file' && request.method === 'GET') {
      const key = url.searchParams.get('key');
      if (!key) return new Response('Missing key', { status: 400 });
      if (!env.MBA_BUCKET) {
        return new Response('R2 bucket not configured', { status: 500 });
      }

      const object = await env.MBA_BUCKET.get(key);
      if (!object) return new Response('Not found', { status: 404 });

      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set('etag', object.httpEtag);
      headers.set('cache-control', 'public, max-age=31536000, immutable');
      return new Response(object.body, { headers });
    }

    // 3. Send Approval Email via Resend API
    if (url.pathname === '/api/send-email' && request.method === 'POST') {
      try {
        const body = (await request.json()) as {
          toEmail?: string;
          applicantName?: string;
        };
        const toEmail = body.toEmail?.trim();
        const applicantName = body.applicantName?.trim() || 'လျှောက်ထားသူ';

        if (!toEmail) {
          return Response.json({ error: 'Missing recipient email.' }, { status: 400 });
        }

        if (!env.RESEND_API_KEY) {
          return Response.json(
            { error: 'RESEND_API_KEY is not configured in Cloudflare environment variables.' },
            { status: 500 }
          );
        }

        const fromAddress =
          env.EMAIL_FROM || 'Myanmar Barber Academy <onboarding@resend.dev>';

        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [toEmail],
            subject: 'မြန်မာ ဘာဘာ အကယ်ဒမီ — Form ကို Admin က လက်ခံရရှိပါပြီ',
            html: `
              <div style="font-family: 'Noto Sans Myanmar', Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 560px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 12px;">
                <h2 style="margin: 0 0 12px 0; font-size: 20px;">မြန်မာ ဘာဘာ အကယ်ဒမီ (Myanmar Barber Academy)</h2>
                <p style="font-size: 14px; line-height: 1.7; margin: 0 0 16px 0;">
                  မင်္ဂလာပါ <strong>${applicantName}</strong> ခင်ဗျာ၊
                </p>
                <div style="background: #f5f5f5; border-left: 4px solid #0a0a0a; padding: 14px 16px; margin-bottom: 16px; font-size: 15px; font-weight: bold;">
                  သင်တင်သွင်းထားသော Form ကို Admin က လက်ခံရရှိပါပြီ (Approved)။
                </div>
                <p style="font-size: 13px; line-height: 1.7; color: #525252; margin: 0;">
                  Interview ချိန်းဆိုမှုနှင့် အလုပ်ချိတ်ဆက်မှု အခြေအနေများကို Website ထဲရှိ သင်၏ ကိုယ်ပိုင် Profile တွင် အချိန်မရွေး ဝင်ရောက်ကြည့်ရှုနိုင်ပါသည်။
                </p>
              </div>
            `,
          }),
        });

        if (!res.ok) {
          const errText = await res.text();
          return Response.json(
            { error: `Resend API error: ${errText}` },
            { status: res.status }
          );
        }

        const data = await res.json();
        return Response.json({ ok: true, data });
      } catch (err) {
        return Response.json(
          { error: err instanceof Error ? err.message : 'Failed to send email' },
          { status: 500 }
        );
      }
    }

    // 4. Serve static SPA assets with automatic index.html fallback for React Router
    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status === 404 && request.method === 'GET') {
      const indexUrl = new URL('/index.html', request.url);
      return env.ASSETS.fetch(new Request(indexUrl, request));
    }
    return assetResponse;
  },
};
