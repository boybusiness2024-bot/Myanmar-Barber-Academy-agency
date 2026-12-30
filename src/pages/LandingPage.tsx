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
import { useUi } from '../contexts/UiPreferencesContext';
import {
  DEFAULT_SITE_SETTINGS,
  normalizeStage,
  subscribeSiteSettings,
  subscribeUserApplication,
} from '../lib/store';
import type { ApplicationRecord, SiteSettings } from '../types';

export function LandingPage() {
  const { user } = useAuth();
  const { t } = useUi();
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
    <div className="mba-page-shell flex min-h-screen flex-col bg-white text-black">
      <Navbar />

      {/* Private Notification Banners (visible ONLY to the signed-in user) */}
      {user && (user.banned || myApp?.banned) ? (
        <div className="border-b border-red-300 bg-red-50 px-4 py-3 animate-fade-in">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-red-900">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-600 text-white shadow-sm">
                <Ban className="h-3.5 w-3.5" />
              </span>
              <span>
                <strong>{t('landing.suspended')}</strong>{' '}
                {myApp?.banReason || user.banReason || 'Your account has been restricted by administration.'}
              </span>
            </div>
            <Link
              to="/profile"
              className="text-xs font-bold text-red-900 underline underline-offset-4 hover:opacity-70"
            >
              {t('landing.viewNotice')}
            </Link>
          </div>
        </div>
      ) : user && stage === 'recalled' ? (
        <div className="border-b border-violet-300 bg-violet-50 px-4 py-3 animate-fade-in">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-violet-950">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-700 text-white shadow-sm">
                <RotateCcw className="h-3.5 w-3.5" />
              </span>
              <span>
                <strong>{t('landing.recalled')}</strong>{' '}
                {myApp?.lastRecallReason || 'Returned to Stage 1 for new placement.'}
              </span>
            </div>
            <Link
              to="/profile"
              className="text-xs font-bold text-violet-900 underline underline-offset-4 hover:opacity-70"
            >
              {t('landing.viewDetails')}
            </Link>
          </div>
        </div>
      ) : user && stage === 'interview' && myApp?.interview ? (
        <div className="border-b border-black bg-neutral-50 px-4 py-3 animate-fade-in">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-black">
              <span className="icon-3d flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white">
                <Bell className="h-3.5 w-3.5" />
              </span>
              <span>
                <strong>{t('landing.interviewScheduled')}</strong> {myApp.interview.companyName} —{' '}
                {myApp.interview.position} ({myApp.interview.date},{' '}
                {myApp.interview.startTime}–{myApp.interview.endTime})
              </span>
            </div>
            <Link
              to="/profile"
              className="text-xs font-bold underline underline-offset-4 hover:opacity-70"
            >
              {t('landing.viewDetails')}
            </Link>
          </div>
        </div>
      ) : null}

      {/* Main Centered Hero */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center sm:px-6 sm:py-16">
        <div className="mx-auto flex w-full max-w-2xl flex-col items-center animate-fade-in">
          {/* Centered Logo Slot — Blank by default until Admin uploads a custom Logo */}
          <div className="mb-6 flex min-h-[104px] w-full items-center justify-center sm:mb-8 sm:min-h-[116px]">
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={settings.brandTitle}
                className="max-h-28 max-w-[240px] object-contain drop-shadow-md sm:max-h-32 sm:max-w-[260px]"
              />
            ) : (
              <div className="h-20 w-20 sm:h-24 sm:w-24" aria-hidden="true" />
            )}
          </div>

          <div className="btn-3d-pill inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-widest text-neutral-700">
            <Scissors className="h-3.5 w-3.5 shrink-0 text-black" />
            <span>{t('landing.badge')}</span>
          </div>

          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-black sm:text-5xl">
            {settings.brandTitle || 'Myanmar Barber Academy'}
          </h1>

          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500 sm:text-sm">
            {settings.brandSubtitle || 'Professional Barber Recruitment & Placement Agency'}
          </p>

          <p className="mt-5 max-w-lg text-sm leading-relaxed text-neutral-700 sm:mt-6 sm:text-base">
            {t('landing.desc')}
          </p>

          {/* Primary 3D CTA Buttons */}
          <div className="mt-8 flex w-full flex-col items-center justify-center gap-3.5 sm:mt-9 sm:w-auto sm:flex-row">
            <Link
              to="/apply"
              className="btn-3d-primary inline-flex w-full items-center justify-center gap-2.5 rounded-full px-8 py-4 text-sm font-semibold text-white sm:w-auto"
            >
              <FileText className="h-4 w-4 shrink-0" />
              <span>{t('landing.applyCta')}</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>

            {user && (
              <Link
                to="/profile"
                className="btn-3d-secondary inline-flex w-full items-center justify-center gap-2 rounded-full px-7 py-4 text-sm font-semibold text-black sm:w-auto"
              >
                {stage === 'hired' ? (
                  <Briefcase className="h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                <span>{t('landing.profileCta')}</span>
              </Link>
            )}
          </div>

          {/* 3-Stage Process Overview — Sculpted 3D Cards & Icons */}
          <div className="mt-14 grid w-full grid-cols-1 gap-4 border-t border-neutral-200 pt-10 text-left sm:mt-16 sm:grid-cols-3 sm:pt-12">
            <div className="card-elevated rounded-2xl p-5">
              <div className="icon-3d flex h-10 w-10 items-center justify-center rounded-xl text-white">
                <UserCheck className="h-4 w-4" />
              </div>
              <div className="mt-4 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                {t('landing.stage1')}
              </div>
              <div className="mt-1 text-sm font-bold text-black">
                {t('landing.stage1Title')}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                {t('landing.stage1Desc')}
              </p>
            </div>

            <div className="card-elevated rounded-2xl p-5">
              <div className="icon-3d flex h-10 w-10 items-center justify-center rounded-xl text-white">
                <Bell className="h-4 w-4" />
              </div>
              <div className="mt-4 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                {t('landing.stage2')}
              </div>
              <div className="mt-1 text-sm font-bold text-black">
                {t('landing.stage2Title')}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                {t('landing.stage2Desc')}
              </p>
            </div>

            <div className="card-elevated rounded-2xl p-5">
              <div className="icon-3d flex h-10 w-10 items-center justify-center rounded-xl text-white">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div className="mt-4 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                {t('landing.stage3')}
              </div>
              <div className="mt-1 text-sm font-bold text-black">
                {t('landing.stage3Title')}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                {t('landing.stage3Desc')}
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer with discreet Admin link at the very bottom */}
      <footer className="border-t border-neutral-200 bg-white px-6 py-5">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 text-xs text-neutral-600 sm:flex-row">
          <span>Powered By MBA Agency.</span>
          <Link
            to="/admin/login"
            className="text-[11px] font-semibold text-neutral-500 hover:text-black transition-colors"
          >
            {t('common.admin')}
          </Link>
        </div>
      </footer>
    </div>
  );
}
