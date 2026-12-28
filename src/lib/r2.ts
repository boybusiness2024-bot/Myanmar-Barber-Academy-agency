import type { InterviewInfo } from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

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

async function postEmail(payload: Record<string, unknown>): Promise<SendEmailResult> {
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

export async function sendCvAcceptedEmail(params: {
  toEmail: string;
  applicantName: string;
}): Promise<SendEmailResult> {
  return postEmail({ type: 'cv_accepted', ...params });
}

export async function sendInterviewEmail(params: {
  toEmail: string;
  applicantName: string;
  interview: Pick<
    InterviewInfo,
    'companyName' | 'position' | 'date' | 'startTime' | 'endTime' | 'notes'
  >;
}): Promise<SendEmailResult> {
  return postEmail({ type: 'interview', ...params });
}

export async function sendHiredEmail(params: {
  toEmail: string;
  applicantName: string;
  hiredCompany?: string;
}): Promise<SendEmailResult> {
  return postEmail({ type: 'hired', ...params });
}

export async function sendInterviewFailedEmail(params: {
  toEmail: string;
  applicantName: string;
  companyName?: string;
  remark?: string;
}): Promise<SendEmailResult> {
  return postEmail({ type: 'interview_failed', ...params });
}

export async function sendPasswordResetCodeEmail(params: {
  toEmail: string;
  applicantName: string;
  resetCode: string;
}): Promise<SendEmailResult> {
  return postEmail({ type: 'password_reset', ...params });
}
