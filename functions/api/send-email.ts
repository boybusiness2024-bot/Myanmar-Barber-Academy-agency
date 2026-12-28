interface Env {
  RESEND_API_KEY: string;
  EMAIL_FROM?: string;
}

interface ApprovalEmailBody {
  toEmail?: string;
  applicantName?: string;
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  try {
    const body = (await context.request.json()) as ApprovalEmailBody;
    const toEmail = body.toEmail?.trim();
    const applicantName = body.applicantName?.trim() || 'လျှောက်ထားသူ';

    if (!toEmail) {
      return Response.json({ error: 'Missing recipient email.' }, { status: 400 });
    }

    if (!context.env.RESEND_API_KEY) {
      return Response.json(
        { error: 'RESEND_API_KEY is not configured in Cloudflare Pages environment variables.' },
        { status: 500 }
      );
    }

    const fromAddress =
      context.env.EMAIL_FROM || 'Myanmar Barber Academy <onboarding@resend.dev>';

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${context.env.RESEND_API_KEY}`,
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
};
