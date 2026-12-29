export type AdminPermission =
  | 'view_applications'
  | 'accept_cv'
  | 'manage_interviews'
  | 'manage_hiring'
  | 'grade_applicants'
  | 'edit_users'
  | 'ban_users'
  | 'delete_users'
  | 'manage_form_fields'
  | 'manage_logo'
  | 'view_analytics'
  | 'manage_admins';

export const ALL_ADMIN_PERMISSIONS: {
  key: AdminPermission;
  label: string;
  description: string;
  category: 'Applicants & Workflow' | 'User Controls' | 'Configuration';
}[] = [
  {
    key: 'view_applications',
    label: 'View Applicants',
    description: 'Browse applicant directory, search, filter by Grade A/B/C, and view full CVs',
    category: 'Applicants & Workflow',
  },
  {
    key: 'accept_cv',
    label: 'Stage 1: Accept CV',
    description: 'Confirm and accept submitted CV forms and send acceptance emails',
    category: 'Applicants & Workflow',
  },
  {
    key: 'manage_interviews',
    label: 'Stage 2: Schedule Interviews',
    description: 'Assign barbershop interviews and send interview details to applicants',
    category: 'Applicants & Workflow',
  },
  {
    key: 'manage_hiring',
    label: 'Stage 3: Confirm Hired / Placed',
    description: 'Mark interviewed applicants as hired and placed at a barbershop',
    category: 'Applicants & Workflow',
  },
  {
    key: 'grade_applicants',
    label: 'Assign Grade A / B / C',
    description: 'Classify barber applicants into Skill Tier A, B, or C',
    category: 'Applicants & Workflow',
  },
  {
    key: 'edit_users',
    label: 'Edit Applicant Profiles',
    description: 'Edit applicant name, phone, and submitted form details',
    category: 'User Controls',
  },
  {
    key: 'ban_users',
    label: 'Ban / Unban Users',
    description: 'Restrict or restore user access to the agency portal',
    category: 'User Controls',
  },
  {
    key: 'delete_users',
    label: 'Delete Applications',
    description: 'Permanently delete applicant records from the system',
    category: 'User Controls',
  },
  {
    key: 'view_analytics',
    label: 'View Detailed Analytics',
    description: 'Access Daily/Weekly/Monthly/Yearly & Custom Date analytics reports',
    category: 'Configuration',
  },
  {
    key: 'manage_form_fields',
    label: 'Manage Application Form',
    description: 'Add, edit, reorder, and delete application form fields',
    category: 'Configuration',
  },
  {
    key: 'manage_logo',
    label: 'Manage Logo & Branding',
    description: 'Upload or update the centered landing page logo and brand headings',
    category: 'Configuration',
  },
];

export type FormFieldType =
  | 'text'
  | 'tel'
  | 'number'
  | 'textarea'
  | 'select'
  | 'date'
  | 'file';

export interface FormField {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
  order: number;
  systemKey?: 'fullName' | 'phone';
}

export type ApplicantGrade = 'A' | 'B' | 'C' | null;

// Clean 3-Stage Workflow:
// pending -> cv_accepted (Stage 1) -> interview (Stage 2) -> hired (Stage 3)
// ('approved' & 'placed' kept for backwards compatibility with existing records)
export type ApplicationStatus =
  | 'pending'
  | 'cv_accepted'
  | 'approved'
  | 'interview'
  | 'interview_failed'
  | 'recalled'
  | 'hired'
  | 'placed'
  | 'rejected';

export interface RecallHistoryItem {
  companyName: string;
  reason: string;
  recalledAt: string;
  recalledBy: string;
}

export interface InterviewHistoryItem {
  companyName: string;
  position: string;
  date: string;
  startTime: string;
  endTime: string;
  mapLink?: string;
  outcome: 'failed' | 'passed';
  remark?: string;
  recordedAt: string;
  recordedBy: string;
}

export interface InterviewInfo {
  companyName: string;
  position: string;
  date: string;
  startTime: string;
  endTime: string;
  notes?: string;
  mapLink?: string;
  confirmedAt: string;
  confirmedBy: string;
  readByUser?: boolean;
}

export interface ApplicationRecord {
  id: string;
  uid: string;
  email: string;
  applicantName: string;
  phone: string;
  profilePhotoUrl: string;
  answers: Record<string, string>;
  answerLabels: Record<string, string>;
  answerTypes?: Record<string, FormFieldType>;
  status: ApplicationStatus;
  grade: ApplicantGrade;
  submittedAt: string;
  approvedAt?: string;
  approvalEmailSent?: boolean;
  interview?: InterviewInfo;
  interviewEmailSent?: boolean;
  interviewCount?: number;
  interviewHistory?: InterviewHistoryItem[];
  lastInterviewRemark?: string;
  placedAt?: string;
  placedCompany?: string;
  hiredEmailSent?: boolean;
  recallCount?: number;
  recallHistory?: RecallHistoryItem[];
  lastRecallReason?: string;
  banned?: boolean;
  banReason?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  banned?: boolean;
  banReason?: string;
  updatedAt: string;
}

export interface AdminAccount {
  id: string;
  username: string;
  passwordHash: string;
  displayName: string;
  photoUrl?: string;
  email?: string;
  role: 'super_admin' | 'admin';
  permissions: AdminPermission[];
  active: boolean;
  createdAt: string;
  createdBy: string;
}

export interface SuperAdminProfile {
  email: string;
  displayName: string;
  photoUrl: string;
  passwordHash: string;
  updatedAt: string;
}

export interface AdminSession {
  id: string;
  username: string;
  displayName: string;
  photoUrl?: string;
  email?: string;
  role: 'super_admin' | 'admin';
  permissions: AdminPermission[];
}

export interface SiteSettings {
  logoUrl: string;
  brandTitle: string;
  brandSubtitle: string;
  companyName?: string;
  companyAddress?: string;
  companyPhone?: string;
  termsTitle?: string;
  termsText?: string;
  updatedAt?: string;
}
