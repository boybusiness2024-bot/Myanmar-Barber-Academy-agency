import type { InterviewInfo } from '../types';
import {
  AGENCY_SENDER_NAME,
  buildClientEmailHtml,
  type ClientEmailPayload,
} from './emailTemplates';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

export const ADMIN_GOOGLE_TOKEN_KEY = 'mba_admin_google_token';
export const ADMIN_GOOGLE_TOKEN_EXP_KEY = 'mba_admin_google_token_exp';
export const ADMIN_GOOGLE_EMAIL_KEY = 'mba_admin_google_email';

export function saveAdminGoogleToken(accessToken: string, email: string) {
  try {
    const exp = String(Date.now() + 50 * 60 * 1000);
    localStorage.setItem(ADMIN_GOOGLE_TOKEN_KEY, accessToken);
    localStorage.setItem(ADMIN_GOOGLE_TOKEN_EXP_KEY, exp);
    localStorage.setItem(ADMIN_GOOGLE_EMAIL_KEY, email.toLowerCase());
    // Also share with Analytics export cache so Drive/Sheets need zero extra popups
    localStorage.setItem('mba_google_export_token', accessToken);
    localStorage.setItem('mba_google_export_token_exp', exp);
  } catch {
    // ignore storage errors
  }
}

export function getAdminGoogleToken(): { token: string; email: string } | null {
  try {
    const token =
      localStorage.getItem(ADMIN_GOOGLE_TOKEN_KEY) ||
      sessionStorage.getItem(ADMIN_GOOGLE_TOKEN_KEY);
    const exp = Number(
      localStorage.getItem(ADMIN_GOOGLE_TOKEN_EXP_KEY) ||
        sessionStorage.getItem(ADMIN_GOOGLE_TOKEN_EXP_KEY) ||
        '0'
    );
    const email =
      localStorage.getItem(ADMIN_GOOGLE_EMAIL_KEY) ||
      sessionStorage.getItem(ADMIN_GOOGLE_EMAIL_KEY) ||
      '';
    if (token && email && Date.now() < exp) {
      return { token, email };
    }
  } catch {
    // ignore
  }
  return null;
}

export function clearAdminGoogleToken() {
  try {
    localStorage.removeItem(ADMIN_GOOGLE_TOKEN_KEY);
    localStorage.removeItem(ADMIN_GOOGLE_TOKEN_EXP_KEY);
    localStorage.removeItem(ADMIN_GOOGLE_EMAIL_KEY);
    localStorage.removeItem('mba_google_export_token');
    localStorage.removeItem('mba_google_export_token_exp');
    sessionStorage.removeItem(ADMIN_GOOGLE_TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_GOOGLE_TOKEN_EXP_KEY);
    sessionStorage.removeItem(ADMIN_GOOGLE_EMAIL_KEY);
  } catch {
    // ignore
  }
}

/**
 * Uploads an image or file to media storage via `/api/upload` and returns its URL.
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
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        return data.url;
      }
    }
  } catch {
    // Fallback below only for local dev without API server
  }

  return await fileToDataUrl(file);
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export interface SendEmailResult {
  sent: boolean;
  message: string;
}

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Primary delivery: Sends directly from the logged-in Admin or Super Admin's Gmail
 * with display name "Myanmar Barber Academy Agency" via Gmail API.
 */
async function trySendViaAdminGmail(payload: ClientEmailPayload): Promise<boolean> {
  const creds = getAdminGoogleToken();
  if (!creds) return false;

  const { subject, html } = buildClientEmailHtml(payload);
  const encodedSubject = `=?UTF-8?B?${btoa(
    unescape(encodeURIComponent(subject))
  )}?=`;

  const rawMessage = [
    `From: "${AGENCY_SENDER_NAME}" <${creds.email}>`,
    `To: ${payload.toEmail}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    '',
    html,
  ].join('\r\n');

  try {
    const res = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${creds.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: utf8ToBase64Url(rawMessage) }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

async function postEmailServerFallback(
  payload: Record<string, unknown>
): Promise<SendEmailResult> {
  try {
    const res = await fetch(`${API_BASE}/api/send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return {
        sent: false,
        message: 'Status updated, but email notification could not be delivered.',
      };
    }

    return { sent: true, message: 'Email notification sent successfully.' };
  } catch {
    return {
      sent: false,
      message: 'Connection error while sending email notification.',
    };
  }
}

async function dispatchStageEmail(
  payload: ClientEmailPayload
): Promise<SendEmailResult> {
  // 1. Try sending directly from the confirming Admin/Super Admin's Gmail
  //    with Display Name "Myanmar Barber Academy Agency"
  const sentViaAdminGmail = await trySendViaAdminGmail(payload);
  if (sentViaAdminGmail) {
    return {
      sent: true,
      message: 'Email notification sent from Myanmar Barber Academy Agency.',
    };
  }

  // 2. Fallback to server-side email delivery (still showing "Myanmar Barber Academy Agency" & Reply-To confirming Admin)
  return postEmailServerFallback({
    ...payload,
    replyTo: payload.adminEmail || getAdminGoogleToken()?.email || '',
  });
}

export async function sendCvAcceptedEmail(params: {
  toEmail: string;
  applicantName: string;
  adminEmail?: string;
}): Promise<SendEmailResult> {
  return dispatchStageEmail({ type: 'cv_accepted', ...params });
}

export async function sendInterviewEmail(params: {
  toEmail: string;
  applicantName: string;
  adminEmail?: string;
  interview: Pick<
    InterviewInfo,
    'companyName' | 'position' | 'date' | 'startTime' | 'endTime' | 'notes' | 'mapLink'
  >;
}): Promise<SendEmailResult> {
  return dispatchStageEmail({ type: 'interview', ...params });
}

export async function sendHiredEmail(params: {
  toEmail: string;
  applicantName: string;
  adminEmail?: string;
  hiredCompany?: string;
}): Promise<SendEmailResult> {
  return dispatchStageEmail({ type: 'hired', ...params });
}

export async function sendInterviewFailedEmail(params: {
  toEmail: string;
  applicantName: string;
  adminEmail?: string;
  companyName?: string;
  remark?: string;
}): Promise<SendEmailResult> {
  return dispatchStageEmail({ type: 'interview_failed', ...params });
}

export async function sendRecalledEmail(params: {
  toEmail: string;
  applicantName: string;
  adminEmail?: string;
  companyName?: string;
  remark?: string;
}): Promise<SendEmailResult> {
  return dispatchStageEmail({ type: 'recalled', ...params });
}

export async function sendBannedEmail(params: {
  toEmail: string;
  applicantName: string;
  adminEmail?: string;
  remark: string;
}): Promise<SendEmailResult> {
  return dispatchStageEmail({ type: 'banned', ...params });
}

export async function sendUnbannedEmail(params: {
  toEmail: string;
  applicantName: string;
  adminEmail?: string;
}): Promise<SendEmailResult> {
  return dispatchStageEmail({ type: 'unbanned', ...params });
}

export async function sendAdminAppointedEmail(params: {
  toEmail: string;
  applicantName: string;
  adminEmail?: string;
  adminUsername: string;
  adminPassword: string;
  adminPermissions: string[];
}): Promise<SendEmailResult> {
  return dispatchStageEmail({ type: 'admin_appointed', ...params });
}

export async function sendAdminPasswordResetEmail(params: {
  toEmail: string;
  applicantName: string;
  adminEmail?: string;
  adminUsername?: string;
  adminPassword: string;
}): Promise<SendEmailResult> {
  return dispatchStageEmail({ type: 'admin_password_reset', ...params });
}

export interface ResetAdminPasswordResult {
  ok: boolean;
  code?: string;
  error?: string;
}

export async function resetAdminPasswordOnServer(params: {
  targetEmail: string;
  newPassword: string;
  idToken: string;
}): Promise<ResetAdminPasswordResult> {
  try {
    const res = await fetch(`${API_BASE}/api/admin/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.idToken}`,
      },
      body: JSON.stringify({
        email: params.targetEmail.trim().toLowerCase(),
        newPassword: params.newPassword,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as ResetAdminPasswordResult;
    if (!res.ok) {
      return {
        ok: false,
        code: data.code,
        error: data.error || 'Could not reset admin password right now.',
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Connection error while updating admin password.',
    };
  }
}

export async function requestCustomPasswordResetLink(
  email: string
): Promise<{ ok: boolean; fallback?: boolean; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/api/auth/send-reset-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      fallback?: boolean;
      error?: string;
    };
    return {
      ok: Boolean(res.ok && data.ok),
      fallback: Boolean(data.fallback),
      error: data.error,
    };
  } catch {
    return { ok: false, fallback: true };
  }
}

export async function sendPasswordResetCodeEmail(params: {
  toEmail: string;
  applicantName: string;
  resetCode: string;
}): Promise<SendEmailResult> {
  return postEmailServerFallback({ type: 'password_reset', ...params });
}
