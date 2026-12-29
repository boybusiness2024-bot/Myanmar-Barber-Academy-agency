import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Ban,
  Bell,
  Briefcase,
  CheckCircle2,
  FileText,
  RotateCcw,
  Scissors,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../contexts/AuthContext';
import {
  DEFAULT_SITE_SETTINGS,
  normalizeStage,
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

  const stage = myApp ? normalizeStage(myApp.status) : null;

  return (
    <div className="flex min-h-screen flex-col bg-white text-black">
      <Navbar />

      {/* Private Notification Banners (visible ONLY to the signed-in user) */}
      {user && (user.banned || myApp?.banned) ? (
        <div className="border-b border-red-300 bg-red-50 px-4 py-3 animate-fade-in">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-red-900">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
                <Ban className="h-3.5 w-3.5" />
              </span>
              <span>
                <strong>Account Suspended:</strong>{' '}
                {myApp?.banReason || user.banReason || 'Your account has been restricted by administration.'}
              </span>
            </div>
            <Link
              to="/profile"
              className="text-xs font-bold text-red-900 underline underline-offset-4 hover:opacity-70"
            >
              View Notice →
            </Link>
          </div>
        </div>
      ) : user && stage === 'recalled' ? (
        <div className="border-b border-violet-300 bg-violet-50 px-4 py-3 animate-fade-in">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-violet-950">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-700 text-white">
                <RotateCcw className="h-3.5 w-3.5" />
              </span>
              <span>
                <strong>Placement Recalled:</strong>{' '}
                {myApp?.lastRecallReason || 'Returned to Stage 1 for new placement.'}
              </span>
            </div>
            <Link
              to="/profile"
              className="text-xs font-bold text-violet-900 underline underline-offset-4 hover:opacity-70"
            >
              View Details →
            </Link>
          </div>
        </div>
      ) : user && stage === 'interview' && myApp?.interview ? (
        <div className="border-b border-black bg-neutral-50 px-4 py-3 animate-fade-in">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-black">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black text-white">
                <Bell className="h-3.5 w-3.5" />
              </span>
              <span>
                <strong>Interview Scheduled:</strong> {myApp.interview.companyName} —{' '}
                {myApp.interview.position} ({myApp.interview.date},{' '}
                {myApp.interview.startTime}–{myApp.interview.endTime})
              </span>
            </div>
            <Link
              to="/profile"
              className="text-xs font-bold underline underline-offset-4 hover:opacity-70"
            >
              View Details →
            </Link>
          </div>
        </div>
      ) : null}

      {/* Main Centered Hero */}
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-14 text-center sm:px-6 sm:py-20">
        <div className="mx-auto flex w-full max-w-2xl flex-col items-center animate-fade-in">
          {/* Centered Logo Slot — Blank by default until Admin uploads a custom Logo */}
          <div className="mb-8 flex min-h-[116px] w-full items-center justify-center">
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={settings.brandTitle}
                className="max-h-32 max-w-[260px] object-contain drop-shadow-xs"
              />
            ) : (
              <div className="h-24 w-24" aria-hidden="true" />
            )}
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-widest text-neutral-700">
            <Scissors className="h-3.5 w-3.5 text-black" />
            <span>Barber Recruitment Agency</span>
          </div>

          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-black sm:text-5xl">
            {settings.brandTitle || 'Myanmar Barber Academy'}
          </h1>

          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-400 sm:text-sm">
            {settings.brandSubtitle || 'Professional Barber Recruitment & Placement Agency'}
          </p>

          <p className="mt-6 max-w-lg text-sm leading-relaxed text-neutral-600 sm:text-base">
            Connecting skilled barbers directly with premier barbershops across Myanmar.
            Submit your CV once with your Gmail account and track every step from review to job placement.
          </p>

          {/* Primary CTA Buttons */}
          <div className="mt-9 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
            <Link
              to="/apply"
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-black px-8 py-4 text-sm font-semibold text-white shadow-md shadow-black/10 transition-all hover:scale-[1.02] hover:bg-neutral-800 active:scale-[0.99] sm:w-auto"
            >
              <FileText className="h-4 w-4" />
              <span>Apply Now — Fill CV Form</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            {user && (
              <Link
                to="/profile"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-black bg-white px-7 py-4 text-sm font-semibold text-black transition-all hover:bg-neutral-50 sm:w-auto"
              >
                {stage === 'hired' ? (
                  <Briefcase className="h-4 w-4" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <span>My Profile & Status</span>
              </Link>
            )}
          </div>

          {/* 3-Stage Process Overview */}
          <div className="mt-16 grid w-full grid-cols-1 gap-4 border-t border-neutral-200 pt-12 text-left sm:grid-cols-3">
            <div className="card-elevated rounded-2xl p-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-black text-white">
                <UserCheck className="h-4 w-4" />
              </div>
              <div className="mt-4 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                Stage 1
              </div>
              <div className="mt-1 text-sm font-bold text-black">CV Review & Acceptance</div>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                Sign in with Gmail and submit your CV once. Receive instant confirmation when accepted.
              </p>
            </div>

            <div className="card-elevated rounded-2xl p-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-black text-white">
                <Bell className="h-4 w-4" />
              </div>
              <div className="mt-4 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                Stage 2
              </div>
              <div className="mt-1 text-sm font-bold text-black">Interview Scheduling</div>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                Get private notifications and email alerts with shop name, role, date, and exact interview time.
              </p>
            </div>

            <div className="card-elevated rounded-2xl p-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-black text-white">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div className="mt-4 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                Stage 3
              </div>
              <div className="mt-1 text-sm font-bold text-black">Hired & Job Placement</div>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                Pass your interview and start your career at top partner barbershops with official placement.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer with discreet Admin link at the very bottom */}
      <footer className="border-t border-neutral-100 bg-white px-6 py-5">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 text-xs text-neutral-500 sm:flex-row">
          <span>Powered By MBA Agency.</span>
          <Link
            to="/admin/login"
            className="text-[11px] font-medium text-neutral-400 hover:text-black transition-colors"
          >
            Admin
          </Link>
        </div>
      </footer>
    </div>
  );
}
