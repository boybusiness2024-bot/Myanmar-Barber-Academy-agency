import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, CheckCircle2, FileText } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../contexts/AuthContext';
import {
  DEFAULT_SITE_SETTINGS,
  subscribeSiteSettings,
  subscribeUserApplication,
} from '../lib/store';
import type { ApplicationRecord, SiteSettings } from '../types';

export function LandingPage() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [myApp, setMyApp] = useState<ApplicationRecord | null>(null);

  useEffect(() => {
    return subscribeSiteSettings(setSettings);
  }, []);

  useEffect(() => {
    if (!user) {
      setMyApp(null);
      return;
    }
    return subscribeUserApplication(user.uid, setMyApp);
  }, [user]);

  return (
    <div className="flex min-h-screen flex-col bg-white text-black">
      <Navbar />

      {/* Private Interview Notification Banner (visible ONLY to the signed-in user who received it) */}
      {user && myApp?.interview && (
        <div className="border-b border-black bg-neutral-50 px-4 py-3">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-medium text-black">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black text-white">
                <Bell className="h-3.5 w-3.5" />
              </span>
              <span>
                <strong>Interview ရှိပါသည်</strong> — {myApp.interview.companyName} ({myApp.interview.position})
              </span>
            </div>
            <Link
              to="/profile"
              className="text-xs font-semibold underline underline-offset-4 hover:opacity-70"
            >
              အသေးစိတ်ကြည့်ရန် →
            </Link>
          </div>
        </div>
      )}

      {/* Main Centered Hero */}
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <div className="mx-auto flex w-full max-w-xl flex-col items-center">
          {/* Centered Logo Slot — Blank by default until Admin uploads a custom Logo */}
          <div className="mb-8 flex min-h-[112px] w-full items-center justify-center">
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={settings.brandTitle}
                className="max-h-32 max-w-[240px] object-contain"
              />
            ) : (
              <div className="h-24 w-24" aria-hidden="true" />
            )}
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-black sm:text-4xl">
            {settings.brandTitle || 'မြန်မာ ဘာဘာ အကယ်ဒမီ'}
          </h1>

          <p className="mt-2 text-sm font-medium tracking-wide text-neutral-500 uppercase">
            {settings.brandSubtitle || 'Myanmar Barber Academy — Barber Agency'}
          </p>

          <p className="mt-6 max-w-md text-sm leading-relaxed text-neutral-700 sm:text-base">
            ဘာဘာဆိုင်များနှင့် ကျွမ်းကျင်ဘာဘာများကို တိုက်ရိုက်ချိတ်ဆက်ပေးနေသော
            မြန်မာ ဘာဘာ အကယ်ဒမီ အေဂျင်စီမှ ကြိုဆိုပါသည်။ အလုပ်လျှောက်ထားလိုပါက
            အောက်ပါခလုတ်ကို နှိပ်၍ Form ဖြည့်သွင်းနိုင်ပါသည်။
          </p>

          {/* Primary Action */}
          <div className="mt-10 flex flex-col items-center gap-3 sm:flex-row">
            <Link
              to="/apply"
              className="inline-flex items-center justify-center gap-2.5 rounded-full bg-black px-8 py-4 text-sm font-semibold text-white transition-transform hover:scale-[1.02] hover:bg-neutral-800 active:scale-[0.99]"
            >
              <FileText className="h-4 w-4" />
              <span>Form ဖြည့်ရန် နှိပ်ပါ</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            {user && myApp && (
              <Link
                to="/profile"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-black bg-white px-6 py-4 text-sm font-semibold text-black transition-colors hover:bg-neutral-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>ကျွန်ုပ်၏ လျှောက်လွှာ ကြည့်မည်</span>
              </Link>
            )}
          </div>

          {/* Minimal 3-step guide */}
          <div className="mt-16 grid w-full grid-cols-1 gap-4 border-t border-neutral-200 pt-10 text-left sm:grid-cols-3">
            <div className="rounded-xl border border-neutral-200 p-4">
              <div className="text-xs font-bold text-neutral-400">01</div>
              <div className="mt-1 text-sm font-semibold text-black">Gmail ဖြင့် ဝင်ပါ</div>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600">
                Gmail အကောင့်တစ်ခုလျှင် အလုပ်လျှောက်လွှာ Form တစ်စောင် တင်သွင်းနိုင်ပါသည်။
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200 p-4">
              <div className="text-xs font-bold text-neutral-400">02</div>
              <div className="mt-1 text-sm font-semibold text-black">CV Form ဖြည့်ပါ</div>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600">
                ကိုယ်ရေးအချက်အလက်နှင့် Profile ပုံကို ထည့်သွင်းပြီး ပေးပို့ပါ။
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200 p-4">
              <div className="text-xs font-bold text-neutral-400">03</div>
              <div className="mt-1 text-sm font-semibold text-black">အခြေအနေ စစ်ဆေးပါ</div>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600">
                Admin မှ Approve ပေးခြင်းနှင့် Interview ခေါ်ယူမှုများကို ကိုယ်ပိုင် Profile တွင် ကြည့်နိုင်ပါသည်။
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer with discreet small Admin link at the very bottom */}
      <footer className="border-t border-neutral-100 bg-white px-6 py-5">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 text-xs text-neutral-400 sm:flex-row">
          <span>© {new Date().getFullYear()} မြန်မာ ဘာဘာ အကယ်ဒမီ (Myanmar Barber Academy)</span>
          <Link
            to="/admin/login"
            className="text-[11px] text-neutral-400 hover:text-black transition-colors"
          >
            Admin
          </Link>
        </div>
      </footer>
    </div>
  );
}
