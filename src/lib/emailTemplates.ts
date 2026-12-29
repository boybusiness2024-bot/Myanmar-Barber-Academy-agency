import type { InterviewInfo } from '../types';

export const AGENCY_SENDER_NAME = 'Myanmar Barber Academy Agency';

function escapeHtml(input: string | undefined): string {
  if (!input) return '';
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ClientEmailPayload {
  type: 'cv_accepted' | 'interview' | 'interview_failed' | 'hired';
  toEmail: string;
  applicantName: string;
  adminEmail?: string;
  companyName?: string;
  remark?: string;
  hiredCompany?: string;
  interview?: Pick<
    InterviewInfo,
    'companyName' | 'position' | 'date' | 'startTime' | 'endTime' | 'notes'
  >;
}

export function buildClientEmailHtml(payload: ClientEmailPayload): {
  subject: string;
  html: string;
} {
  const name = escapeHtml(payload.applicantName?.trim() || 'Applicant');

  if (payload.type === 'interview' && payload.interview) {
    const iv = payload.interview;
    const company = escapeHtml(iv.companyName);
    const pos = escapeHtml(iv.position);
    const dt = escapeHtml(iv.date);
    const st = escapeHtml(iv.startTime);
    const et = escapeHtml(iv.endTime);
    const notes = escapeHtml(iv.notes);

    return {
      subject: `Interview Scheduled — ${iv.companyName} | ${AGENCY_SENDER_NAME}`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">${AGENCY_SENDER_NAME}</div>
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
            </table>
          </div>
          <p style="font-size: 13px; color: #525252; line-height: 1.6; margin: 0;">
            You can also view these details anytime inside your private Account Profile on the ${AGENCY_SENDER_NAME} portal.
          </p>
        </div>
      `,
    };
  }

  if (payload.type === 'interview_failed') {
    const shop = escapeHtml(payload.companyName || 'our partner barbershop');
    const remark = escapeHtml(payload.remark);
    return {
      subject: `Interview Result Update | ${AGENCY_SENDER_NAME}`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">${AGENCY_SENDER_NAME}</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">Interview Result Update</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 16px 0;">
            Hello <strong>${name}</strong>,<br/>
            Thank you for attending your recent interview at <strong>${shop}</strong>. Unfortunately, you were not selected for this position at this time.
          </p>
          ${remark ? `<div style="background: #fafafa; border-left: 4px solid #737373; padding: 12px 16px; border-radius: 8px; margin-bottom: 16px; font-size: 13px; color: #404040;"><strong>Remark:</strong> ${remark}</div>` : ''}
          <p style="font-size: 13px; color: #525252; line-height: 1.6; margin: 0;">
            Your CV remains active in <strong>Stage 1 (CV Accepted)</strong>, and our team will continue matching you with upcoming barbershop interview opportunities.
          </p>
        </div>
      `,
    };
  }

  if (payload.type === 'hired') {
    const company = escapeHtml(payload.hiredCompany || 'our partner barbershop');
    return {
      subject: `Congratulations! Job Placement Confirmed | ${AGENCY_SENDER_NAME}`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">${AGENCY_SENDER_NAME}</div>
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

  return {
    subject: `Your CV Form Has Been Accepted | ${AGENCY_SENDER_NAME}`,
    html: `
      <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
        <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">${AGENCY_SENDER_NAME}</div>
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
