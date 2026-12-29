import type { InterviewInfo } from '../types';

export const AGENCY_SENDER_NAME = 'Myanmar Barber Academy Agency';
export const AGENCY_PORTAL_URL =
  'https://myanmar-barber-academy-agency.myanmar-barber-academy-agency.workers.dev/';
export const AGENCY_PROFILE_URL =
  'https://myanmar-barber-academy-agency.myanmar-barber-academy-agency.workers.dev/profile';
export const AGENCY_ADMIN_LOGIN_URL =
  'https://myanmar-barber-academy-agency.myanmar-barber-academy-agency.workers.dev/admin/login';

function escapeHtml(input: string | undefined): string {
  if (!input) return '';
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

export interface ClientEmailPayload {
  type:
    | 'cv_accepted'
    | 'interview'
    | 'interview_failed'
    | 'hired'
    | 'recalled'
    | 'banned'
    | 'unbanned'
    | 'admin_appointed'
    | 'admin_password_reset';
  toEmail: string;
  applicantName: string;
  adminEmail?: string;
  companyName?: string;
  remark?: string;
  hiredCompany?: string;
  adminUsername?: string;
  adminPassword?: string;
  adminPermissions?: string[];
  interview?: Pick<
    InterviewInfo,
    'companyName' | 'position' | 'date' | 'startTime' | 'endTime' | 'notes' | 'mapLink'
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
    const safeMapLink =
      iv.mapLink && /^https?:\/\//i.test(iv.mapLink.trim())
        ? escapeHtml(iv.mapLink.trim())
        : '';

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
          <div style="background: #fafafa; border: 1px solid #e5e5e5; border-left: 4px solid #0a0a0a; border-radius: 10px; padding: 18px 20px; margin-bottom: 16px;">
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
            You can view these details anytime inside your personal Account Profile.
          </p>
          ${portalFooterBlock()}
        </div>
      `,
    };
  }

  if (payload.type === 'interview_failed') {
    const shop = escapeHtml(payload.companyName || 'our partner barbershop');
    const remark = escapeHtml(payload.remark?.trim() || 'Did not pass interview');
    return {
      subject: `Interview Result Update | ${AGENCY_SENDER_NAME}`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">${AGENCY_SENDER_NAME}</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">Interview Result Update</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 16px 0;">
            Hello <strong>${name}</strong>,<br/>
            Thank you for attending your recent interview at <strong>${shop}</strong>. Unfortunately, you were not selected for this position.
          </p>
          <div style="background: #fffbeb; border: 1px solid #fde68a; border-left: 4px solid #d97706; padding: 14px 16px; border-radius: 8px; margin-bottom: 16px; font-size: 14px; color: #78350f;">
            <strong>Reason / Admin Feedback:</strong><br/>
            <span style="display: inline-block; margin-top: 4px;">${remark}</span>
          </div>
          <p style="font-size: 13px; color: #525252; line-height: 1.6; margin: 0;">
            Your CV remains active in <strong>Stage 1 (CV Accepted)</strong>, and our agency will continue matching you with upcoming barbershop interview opportunities.
          </p>
          ${portalFooterBlock()}
        </div>
      `,
    };
  }

  if (payload.type === 'recalled') {
    const shop = escapeHtml(payload.companyName || 'your previous placement');
    const reason = escapeHtml(payload.remark?.trim() || 'Placement recalled under agency 3-month guarantee');
    return {
      subject: `Placement Recall Notice — Returned to Stage 1 | ${AGENCY_SENDER_NAME}`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">${AGENCY_SENDER_NAME}</div>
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

  if (payload.type === 'admin_appointed') {
    const uname = escapeHtml(payload.adminUsername || '');
    const pwd = escapeHtml(payload.adminPassword || '');
    const perms = (payload.adminPermissions || []).map((p) => escapeHtml(p));
    const permsHtml = perms.length
      ? `<ul style="margin: 8px 0 0 0; padding-left: 18px; color: #262626; font-size: 13px; line-height: 1.7;">${perms.map((p) => `<li>${p}</li>`).join('')}</ul>`
      : '<p style="margin: 6px 0 0 0; font-size: 13px; color: #525252;">Assigned permissions can be updated anytime by the Super Admin.</p>';

    return {
      subject: `You Have Been Appointed as Admin | ${AGENCY_SENDER_NAME}`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">${AGENCY_SENDER_NAME}</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">Welcome — You Are Now an Admin</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 18px 0;">
            Hello <strong>${name}</strong>,<br/>
            The Super Admin has appointed you as an <strong>Admin</strong> on the <strong>${AGENCY_SENDER_NAME}</strong> portal.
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

  if (payload.type === 'admin_password_reset') {
    const uname = escapeHtml(payload.adminUsername || '');
    const pwd = escapeHtml(payload.adminPassword || '');
    return {
      subject: `Your Admin Password Has Been Reset | ${AGENCY_SENDER_NAME}`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">${AGENCY_SENDER_NAME}</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">Your Admin Password Has Been Changed</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 18px 0;">
            Hello <strong>${name}</strong>,<br/>
            The Super Admin has reset your password for the <strong>${AGENCY_SENDER_NAME}</strong> Admin Portal. Please use the new password below to sign in:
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

  if (payload.type === 'banned') {
    const reason = escapeHtml(
      payload.remark?.trim() || 'Violation of agency policies'
    );
    return {
      subject: `Account Suspended Notice | ${AGENCY_SENDER_NAME}`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">${AGENCY_SENDER_NAME}</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #b91c1c;">Account Suspended</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 16px 0;">
            Hello <strong>${name}</strong>,<br/>
            Your account on the <strong>${AGENCY_SENDER_NAME}</strong> portal has been suspended by our administration team.
          </p>
          <div style="background: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid #dc2626; padding: 14px 16px; border-radius: 8px; margin-bottom: 16px; font-size: 14px; color: #7f1d1d;">
            <strong>Suspension Reason:</strong><br/>
            <span style="display: inline-block; margin-top: 4px;">${reason}</span>
          </div>
          <p style="font-size: 13px; color: #525252; line-height: 1.6; margin: 0;">
            If you believe this was in error or would like to appeal, please contact the Myanmar Barber Academy Agency administration team.
          </p>
          ${portalFooterBlock()}
        </div>
      `,
    };
  }

  if (payload.type === 'unbanned') {
    return {
      subject: `Account Reinstated | ${AGENCY_SENDER_NAME}`,
      html: `
        <div style="font-family: Inter, Arial, sans-serif; background: #ffffff; color: #0a0a0a; padding: 32px; max-width: 580px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 14px;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #737373;">${AGENCY_SENDER_NAME}</div>
          <h2 style="margin: 8px 0 16px 0; font-size: 22px; color: #0a0a0a;">Account Access Restored</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #262626; margin: 0 0 16px 0;">
            Hello <strong>${name}</strong>,<br/>
            Your account suspension on <strong>${AGENCY_SENDER_NAME}</strong> has been lifted. You now have full access to your profile and application status again.
          </p>
          ${portalFooterBlock()}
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
            Log in to your Account Profile to view your placement details. We wish you great success in your new role!
          </p>
          ${portalFooterBlock()}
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
        ${portalFooterBlock()}
      </div>
    `,
  };
}
