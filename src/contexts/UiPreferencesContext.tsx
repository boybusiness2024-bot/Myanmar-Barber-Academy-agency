import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeMode = 'white' | 'warm-gray';
export type LanguageMode = 'en' | 'my';

const THEME_STORAGE_KEY = 'mba_ui_theme_v1';
const LANG_STORAGE_KEY = 'mba_ui_lang_v1';

const TRANSLATIONS: Record<string, { en: string; my: string }> = {
  // Common / Controls
  'common.home': { en: 'Home', my: 'ပင်မစာမျက်နှာ' },
  'common.back': { en: 'Back', my: 'နောက်သို့' },
  'common.backHome': { en: 'Back to Home', my: 'ပင်မစာမျက်နှာသို့' },
  'common.signIn': { en: 'Sign In', my: 'ဝင်ရောက်မည်' },
  'common.signOut': { en: 'Sign Out', my: 'ထွက်မည်' },
  'common.profile': { en: 'Profile', my: 'ပရိုဖိုင်' },
  'common.loading': { en: 'Loading...', my: 'ခဏစောင့်ပါ...' },
  'common.save': { en: 'Save', my: 'သိမ်းဆည်းမည်' },
  'common.cancel': { en: 'Cancel', my: 'မလုပ်တော့ပါ' },
  'common.admin': { en: 'Admin', my: 'အက်ဒမင်' },
  'common.superAdmin': { en: 'Super Admin', my: 'စူပါအက်ဒမင်' },
  'common.website': { en: 'Website', my: 'ဝက်ဘ်ဆိုက်' },
  'common.adminContact': { en: 'Admin Contact', my: 'ဆက်သွယ်ရန်' },
  'common.share': { en: 'Share', my: 'မျှဝေမည်' },
  'common.copied': { en: 'Copied!', my: 'ကူးယူပြီး!' },
  'common.copyLink': { en: 'Copy Website Link', my: 'လင့်ခ် ကူးယူမည်' },
  'common.themeWhite': { en: 'White', my: 'အဖြူ' },
  'common.themeWarm': { en: 'Warm', my: 'မီးခိုးညို' },
  'common.switchTheme': { en: 'Switch Theme', my: 'အရောင်ပြောင်းမည်' },

  // Landing Page
  'landing.badge': { en: 'Barber Recruitment Agency', my: 'ဘာဘာ အလုပ်အကိုင် ချိတ်ဆက်ရေး အေဂျင်စီ' },
  'landing.desc': {
    en: 'Connecting skilled barbers directly with premier barbershops across Myanmar. Submit your CV once with your Gmail account and track every step from review to job placement.',
    my: 'မြန်မာနိုင်ငံတစ်ဝန်းရှိ ဆံပင်ညှပ်ဆိုင်ကြီးများနှင့် ကျွမ်းကျင်ဘာဘာများကို တိုက်ရိုက်ချိတ်ဆက်ပေးပါသည်။ Gmail ဖြင့် CV တစ်ကြိမ်တင်ရုံဖြင့် စစ်ဆေးခြင်းမှ အလုပ်ရရှိသည်အထိ အဆင့်တိုင်းကို ကြည့်ရှုနိုင်ပါသည်။',
  },
  'landing.applyCta': { en: 'Apply Now — Fill CV Form', my: 'အလုပ်လျှောက်ရန် — CV ဖောင်ဖြည့်ပါ' },
  'landing.profileCta': { en: 'My Profile & Status', my: 'ကျွန်ုပ်၏ ပရိုဖိုင်နှင့် အခြေအနေ' },
  'landing.stage1': { en: 'Stage 1', my: 'အဆင့် ၁' },
  'landing.stage1Title': { en: 'CV Review & Acceptance', my: 'CV စစ်ဆေးခြင်းနှင့် လက်ခံခြင်း' },
  'landing.stage1Desc': {
    en: 'Sign in with Gmail and submit your CV once. Receive instant confirmation when accepted.',
    my: 'Gmail ဖြင့်ဝင်ရောက်ပြီး CV တစ်ကြိမ်တင်ပါ။ Admin မှ လက်ခံသည်နှင့် အတည်ပြုချက် ချက်ချင်းရရှိပါမည်။',
  },
  'landing.stage2': { en: 'Stage 2', my: 'အဆင့် ၂' },
  'landing.stage2Title': { en: 'Interview Scheduling', my: 'အင်တာဗျူး ရက်ချိန်းသတ်မှတ်ခြင်း' },
  'landing.stage2Desc': {
    en: 'Get private notifications and email alerts with shop name, role, date, and exact interview time.',
    my: 'ဆိုင်နာမည်၊ ရာထူး၊ ရက်စွဲ၊ အချိန်နှင့် တည်နေရာ Google Maps လင့်ခ်အတိအကျကို ကိုယ်ပိုင်အကောင့်နှင့် Gmail တွင် ရရှိပါမည်။',
  },
  'landing.stage3': { en: 'Stage 3', my: 'အဆင့် ၃' },
  'landing.stage3Title': { en: 'Hired & Job Placement', my: 'အလုပ်ရရှိခြင်းနှင့် ချိတ်ဆက်ပြီးစီးခြင်း' },
  'landing.stage3Desc': {
    en: 'Pass your interview and start your career at top partner barbershops with official placement.',
    my: 'အင်တာဗျူးအောင်မြင်ပြီးသည်နှင့် မိတ်ဖက်ဆံပင်ညှပ်ဆိုင်များတွင် တရားဝင် အလုပ်ဝင်ရောက်နိုင်ပါသည်။',
  },
  'landing.viewDetails': { en: 'View Details →', my: 'အသေးစိတ်ကြည့်ရန် →' },
  'landing.viewNotice': { en: 'View Notice →', my: 'အကြောင်းကြားစာကြည့်ရန် →' },
  'landing.suspended': { en: 'Account Suspended:', my: 'အကောင့်ပိတ်ပင်ထားပါသည်:' },
  'landing.recalled': { en: 'Placement Recalled:', my: 'ပြန်လည်ခေါ်ယူ (Recall) ထားပါသည်:' },
  'landing.interviewScheduled': { en: 'Interview Scheduled:', my: 'အင်တာဗျူးချိန်းဆိုထားပါသည်:' },

  // Apply Page
  'apply.signInTitle': { en: 'Sign In to Apply', my: 'အလုပ်လျှောက်ရန် ဝင်ရောက်ပါ' },
  'apply.signInDesc': {
    en: 'Sign in with your Gmail account to fill out the application form. Each Gmail account can submit one CV application.',
    my: 'CV ဖောင်ဖြည့်ရန် မိမိ၏ Gmail အကောင့်ဖြင့် ဝင်ရောက်ပါ။ Gmail တစ်ခုလျှင် CV တစ်စောင်သာ တင်ခွင့်ရှိပါသည်။',
  },
  'apply.continueGoogle': { en: 'Continue with Google (Gmail)', my: 'Google (Gmail) ဖြင့် ဆက်လက်ဝင်မည်' },
  'apply.useEmail': { en: 'Use Email & Password', my: 'Email နှင့် Password ဖြင့်ဝင်မည်' },
  'apply.hideEmail': { en: 'Hide Email Login', my: 'Email ဝင်ရောက်မှု ပိတ်မည်' },
  'apply.forgotPassword': { en: 'Forgot password?', my: 'စကားဝှက် မေ့နေပါသလား?' },
  'apply.formTitle': { en: 'Barber Job Application (CV Form)', my: 'ဘာဘာ အလုပ်လျှောက်လွှာ (CV ဖောင်)' },
  'apply.formSubtitle': {
    en: 'All fields and photos are mandatory. Please complete every item accurately before submitting.',
    my: 'အကွက်အားလုံးနှင့် ပုံအားလုံး မဖြစ်မနေ ဖြည့်သွင်းရပါမည်။ ပြည့်စုံမှန်ကန်စွာ ဖြည့်ပြီးမှ ပေးပို့ပါ။',
  },
  'apply.profilePhoto': { en: 'Profile Photo *', my: 'ပရိုဖိုင်ဓာတ်ပုံ *' },
  'apply.uploadPhoto': { en: 'Upload Profile Photo', my: 'ပရိုဖိုင်ပုံ တင်မည်' },
  'apply.changePhoto': { en: 'Change Profile Photo', my: 'ပရိုဖိုင်ပုံ ပြောင်းမည်' },
  'apply.submitBtn': { en: 'Review Terms & Submit Application', my: 'စည်းကမ်းချက်ဖတ်ပြီး လျှောက်လွှာတင်မည်' },
  'apply.alreadySubmitted': { en: 'Application Already Submitted', my: 'လျှောက်လွှာ တင်ပြီးသား ဖြစ်ပါသည်' },
  'apply.goToProfile': { en: 'Open My Profile & Status →', my: 'ကျွန်ုပ်၏ ပရိုဖိုင်သို့ သွားမည် →' },
  'apply.submittedTitle': { en: 'Application Sent Successfully!', my: 'အချက်အလက် ပေးပို့ပြီးပါပြီ!' },

  // Profile Page
  'profile.settings': { en: 'Profile Settings', my: 'ပရိုဖိုင် ပြင်ဆင်ရန်' },
  'profile.interviewsAttended': { en: 'Interviews Attended', my: 'အင်တာဗျူးဖြေဆိုမှု' },
  'profile.passed': { en: 'Passed', my: 'အောင်မြင်' },
  'profile.notPassed': { en: 'Not Passed', my: 'မအောင်မြင်' },
  'profile.recalled': { en: 'Recalled', my: 'ပြန်ခေါ်ယူမှု' },
  'profile.signInPrompt': {
    en: 'Please sign in with your Gmail account to view your personal profile.',
    my: 'ကိုယ်ပိုင်ပရိုဖိုင်နှင့် လျှောက်လွှာအခြေအနေကို ကြည့်ရှုရန် Gmail ဖြင့် ဝင်ရောက်ပါ။',
  },
  'profile.myCv': { en: 'My Submitted CV Details', my: 'ကျွန်ုပ်တင်ထားသော CV အချက်အလက်များ' },
  'profile.noApp': { en: 'You have not submitted a CV application yet.', my: 'CV လျှောက်လွှာ မတင်ရသေးပါ။' },
  'profile.fillCvNow': { en: 'Fill CV Form Now', my: 'ယခုပင် CV ဖောင်ဖြည့်မည်' },
  'profile.stageProgress': { en: '3-Stage Placement Progress', my: 'အဆင့် ၃ ဆင့် အလုပ်ချိတ်ဆက်မှု အခြေအနေ' },
  'profile.interviewHistory': { en: 'Interview History', my: 'အင်တာဗျူး မှတ်တမ်းများ' },
  'profile.recallHistory': { en: 'Recall History', my: 'ပြန်လည်ခေါ်ယူမှု မှတ်တမ်းများ' },

  // Admin Login & Dashboard
  'admin.portal': { en: 'Admin Portal', my: 'အက်ဒမင် ပေါ်တယ်' },
  'admin.resetTitle': { en: 'Reset Admin Password', my: 'အက်ဒမင် စကားဝှက် ပြန်သတ်မှတ်ရန်' },
  'admin.subtitle': {
    en: 'Myanmar Barber Academy — Management System',
    my: 'Myanmar Barber Academy — စီမံခန့်ခွဲမှု စနစ်',
  },
  'admin.usernameOrEmail': { en: 'Username or Email', my: 'အသုံးပြုသူအမည် သို့မဟုတ် Email' },
  'admin.password': { en: 'Password', my: 'စကားဝှက်' },
  'admin.signInGmail': { en: 'Sign In with Gmail (Admin & Super Admin)', my: 'Gmail ဖြင့် ဝင်ရောက်မည် (Admin & Super Admin)' },
  'admin.orGmail': { en: 'Or Connect with Gmail', my: 'သို့မဟုတ် Gmail ဖြင့် ဝင်ရောက်ရန်' },
  'admin.sendResetLink': { en: 'Send Reset Link', my: 'ပြန်သတ်မှတ်ရန် လင့်ခ်ပို့မည်' },
  'admin.backToLogin': { en: '← Back to Login', my: '← ဝင်ရောက်ရန် စာမျက်နှာသို့' },

  // Admin Sidebar & Groups
  'admin.group.Management': { en: 'Management', my: 'စီမံခန့်ခွဲမှု' },
  'admin.group.Configuration': { en: 'Configuration', my: 'ဆက်တင်များ' },
  'admin.group.Account': { en: 'Account', my: 'အကောင့်' },
  'admin.nav.analytics': { en: 'Analytics & Reports', my: 'စာရင်းအင်းနှင့် အစီရင်ခံစာ' },
  'admin.nav.applicants': { en: 'Applicants Directory', my: 'အလုပ်လျှောက်ထားသူများ' },
  'admin.nav.form': { en: 'Form Builder', my: 'CV ဖောင် ပြင်ဆင်ရန်' },
  'admin.nav.logo': { en: 'Logo & Branding', my: 'လိုဂိုနှင့် ဆက်သွယ်ရန်' },
  'admin.nav.admins': { en: 'Admins & Permissions', my: 'အက်ဒမင်နှင့် ခွင့်ပြုချက်များ' },
  'admin.nav.profile': { en: 'My Profile & Password', my: 'ကျွန်ုပ်၏ ပရိုဖိုင်နှင့် စကားဝှက်' },
};

interface UiPreferencesContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  lang: LanguageMode;
  setLang: (lang: LanguageMode) => void;
  toggleLang: () => void;
  t: (key: string, fallback?: string) => string;
}

const UiPreferencesContext = createContext<UiPreferencesContextValue | null>(null);

export function UiPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'warm-gray' ? 'warm-gray' : 'white';
    } catch {
      return 'white';
    }
  });

  const [lang, setLangState] = useState<LanguageMode>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'my' ? 'my' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  const setTheme = (next: ThemeMode) => setThemeState(next);
  const toggleTheme = () =>
    setThemeState((prev) => (prev === 'white' ? 'warm-gray' : 'white'));

  const setLang = (next: LanguageMode) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'en' ? 'my' : 'en'));

  const t = (key: string, fallback?: string): string => {
    const entry = TRANSLATIONS[key];
    if (!entry) return fallback ?? key;
    return entry[lang] || entry.en || fallback || key;
  };

  return (
    <UiPreferencesContext.Provider
      value={{ theme, setTheme, toggleTheme, lang, setLang, toggleLang, t }}
    >
      {children}
    </UiPreferencesContext.Provider>
  );
}

export function useUi() {
  const ctx = useContext(UiPreferencesContext);
  if (!ctx) throw new Error('useUi must be used within UiPreferencesProvider');
  return ctx;
}
