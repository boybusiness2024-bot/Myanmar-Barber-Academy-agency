export type AdminPermission =
  | 'manage_logo'
  | 'manage_form_fields'
  | 'view_applications'
  | 'approve_applications'
  | 'grade_applicants'
  | 'manage_interviews'
  | 'view_analytics'
  | 'manage_admins';

export const ALL_ADMIN_PERMISSIONS: {
  key: AdminPermission;
  label: string;
  description: string;
}[] = [
  {
    key: 'view_applications',
    label: 'အလုပ်လျှောက်လွှာများ ကြည့်ရှုခွင့်',
    description: 'အလုပ်လျှောက်ထားသူများ၏ စာရင်းနှင့် အချက်အလက်အပြည့်အစုံ ကြည့်ရှုနိုင်သည်',
  },
  {
    key: 'approve_applications',
    label: 'Approve / လက်ခံအတည်ပြုခွင့်',
    description: 'လျှောက်လွှာများကို Approve ပေးပြီး Gmail သို့ အကြောင်းကြားစာ ပို့နိုင်သည်',
  },
  {
    key: 'grade_applicants',
    label: 'Grade A / B / C ခွဲခြားသတ်မှတ်ခွင့်',
    description: 'ဘာဘာကျွမ်းကျင်မှုအလိုက် Grade A, B, C သတ်မှတ်ပေးနိုင်သည်',
  },
  {
    key: 'manage_interviews',
    label: 'Interview နှင့် ဆိုင်ချိတ်ဆက်ခွင့်',
    description: 'ဆိုင်/ကုမ္ပဏီသို့ လွှဲပြောင်းခြင်းနှင့် Interview အကြောင်းကြားစာ ပို့နိုင်သည်',
  },
  {
    key: 'manage_form_fields',
    label: 'Form အချက်အလက်များ ပြင်ဆင်ခွင့်',
    description: 'အလုပ်လျှောက်လွှာ Form ရှိ မေးခွန်းများကို ထည့်သွင်း/ပြင်ဆင်/ဖျက်သိမ်းနိုင်သည်',
  },
  {
    key: 'manage_logo',
    label: 'Logo Upload နှင့် ပြင်ဆင်ခွင့်',
    description: 'Website ပင်မစာမျက်နှာရှိ Logo ကို ပြောင်းလဲတင်နိုင်သည်',
  },
  {
    key: 'view_analytics',
    label: 'Analytics နှင့် စာရင်းအင်း ကြည့်ရှုခွင့်',
    description: 'Daily / Weekly / Monthly / Yearly စာရင်းများကို ကြည့်ရှုစစ်ဆေးနိုင်သည်',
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

export type ApplicationStatus =
  | 'pending'
  | 'approved'
  | 'interview'
  | 'placed'
  | 'rejected';

export interface InterviewInfo {
  companyName: string;
  position: string;
  date: string;
  startTime: string;
  endTime: string;
  notes?: string;
  confirmedAt: string;
  confirmedBy: string;
  readByUser?: boolean;
}

export interface ApplicationRecord {
  id: string; // matches user uid (1 Gmail = 1 Form)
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
  placedAt?: string;
  placedCompany?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  updatedAt: string;
}

export interface AdminAccount {
  id: string;
  username: string;
  passwordHash: string;
  displayName: string;
  email?: string;
  role: 'super_admin' | 'admin';
  permissions: AdminPermission[];
  active: boolean;
  createdAt: string;
  createdBy: string;
}

export interface AdminSession {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  role: 'super_admin' | 'admin';
  permissions: AdminPermission[];
}

export interface SiteSettings {
  logoUrl: string;
  brandTitle: string;
  brandSubtitle: string;
  updatedAt?: string;
}
