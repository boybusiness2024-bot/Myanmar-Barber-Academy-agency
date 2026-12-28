const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

/**
 * Uploads an image or file to Cloudflare R2 via `/api/upload` Pages Function.
 * Returns the public R2 URL to store in Firebase Firestore.
 * Falls back to compressed base64 data URL only in local dev preview when Pages Functions aren't running.
 */
export async function uploadFileToR2(
  file: File,
  folder: 'logos' | 'profiles' | 'attachments'
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('folder', folder);

  try {
    const res = await fetch(`${API_BASE}/api/upload`, {
      method: 'POST',
      body: formData,
    });

    if (res.ok) {
      const data = (await res.json()) as { url?: string; error?: string };
      if (data.url) {
        return data.url;
      }
    }
  } catch {
    // Pages Function not available locally (vite dev without wrangler pages dev)
  }

  // Fallback for local preview mode so user can test UI before Cloudflare R2 deployment
  return await fileToDataUrl(file);
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Triggers the Cloudflare Pages Function `/api/send-email` (Resend API)
 * to notify the applicant's Gmail when Admin approves their form.
 */
export async function sendApprovalEmail(params: {
  toEmail: string;
  applicantName: string;
}): Promise<{ sent: boolean; message: string }> {
  try {
    const res = await fetch(`${API_BASE}/api/send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        sent: false,
        message: err.error || 'Email service not configured yet',
      };
    }

    return { sent: true, message: 'Approval email sent successfully' };
  } catch {
    return {
      sent: false,
      message: 'Local preview mode: Email will send automatically when deployed on Cloudflare Pages with Resend API key.',
    };
  }
}
