import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell, Building2, LogOut, MapPin, Phone, User as UserIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useUi } from '../contexts/UiPreferencesContext';
import { UiControlBar } from './UiControlBar';
import {
  DEFAULT_SITE_SETTINGS,
  normalizeStage,
  subscribeSiteSettings,
  subscribeUserApplication,
} from '../lib/store';
import type { ApplicationRecord, SiteSettings } from '../types';

interface NavbarProps {
  showBack?: boolean;
  backTo?: string;
  backLabel?: string;
}

export function Navbar({ showBack = false, backTo, backLabel }: NavbarProps) {
  const { user, logoutUser } = useAuth();
  const { t } = useUi();
  const location = useLocation();
  const navigate = useNavigate();
  const [myApp, setMyApp] = useState<ApplicationRecord | null>(null);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);

  useEffect(() => {
    return subscribeSiteSettings(setSiteSettings);
  }, []);

  useEffect(() => {
    if (!user) {
      setMyApp(null);
      return;
    }
    return subscribeUserApplication(user.uid, setMyApp);
  }, [user]);

  const stage = myApp ? normalizeStage(myApp.status) : null;
  const notifLabel =
    myApp?.banned || user?.banned
      ? 'Suspended'
      : stage === 'recalled'
      ? 'Recalled'
      : stage === 'interview' && myApp?.interview
      ? 'Interview'
      : null;

  const handleBack = () => {
    if (backTo) {
      navigate(backTo);
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  const companyName = (siteSettings.companyName ?? DEFAULT_SITE_SETTINGS.companyName ?? '').trim();
  const companyAddress = (siteSettings.companyAddress ?? DEFAULT_SITE_SETTINGS.companyAddress ?? '').trim();
  const companyPhone = (siteSettings.companyPhone ?? DEFAULT_SITE_SETTINGS.companyPhone ?? '').trim();
  const resolvedBackLabel = backLabel || t('common.back');

  return (
    <header className="sticky top-0 z-30 w-full border-b border-neutral-200/80 bg-white/95 backdrop-blur-md">
      {/* Top Utility Bar: Company Contact Info + Theme, Language & Share (balanced on mobile & desktop) */}
      <div className="mba-topbar border-b border-neutral-200/80 bg-neutral-50 px-3.5 py-2 text-[11px] text-neutral-700 sm:px-6 sm:text-xs">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            {companyName && (
              <div className="inline-flex items-center gap-1.5 font-extrabold text-black">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-black" />
                <span>{companyName}</span>
              </div>
            )}
            {companyAddress && (
              <span className="inline-flex items-center gap-1 text-neutral-700">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-black" />
                <span>{companyAddress}</span>
              </span>
            )}
            {companyPhone && (
              <a
                href={`tel:${companyPhone.replace(/[^+\d]/g, '')}`}
                className="inline-flex items-center gap-1 font-semibold text-black hover:underline underline-offset-2"
              >
                <Phone className="h-3.5 w-3.5 shrink-0 text-black" />
                <span>
                  {t('common.adminContact')}: {companyPhone}
                </span>
              </a>
            )}
          </div>

          <div className="flex w-full items-center justify-end border-t border-neutral-200/60 pt-1.5 md:w-auto md:border-t-0 md:pt-0">
            <UiControlBar showShare compact />
          </div>
        </div>
      </div>

      {/* Main Navigation Row */}
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {showBack && (
            <button
              type="button"
              onClick={handleBack}
              className="btn-3d-pill inline-flex shrink-0 items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-black cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>{resolvedBackLabel}</span>
            </button>
          )}
          <Link
            to="/"
            className="truncate text-sm font-extrabold tracking-tight text-black hover:opacity-75 transition-opacity sm:text-base"
          >
            Myanmar Barber Academy
          </Link>
        </div>

        <nav className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {user ? (
            <>
              <Link
                to="/profile"
                className={`relative inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition-all sm:gap-2 sm:px-3 ${
                  location.pathname === '/profile'
                    ? 'btn-3d-primary border-black text-white'
                    : 'btn-3d-pill border-neutral-300 bg-white text-black'
                }`}
              >
                {user.photoUrl ? (
                  <img
                    src={user.photoUrl}
                    alt={user.displayName}
                    className="h-5 w-5 shrink-0 rounded-full object-cover ring-1 ring-neutral-200"
                  />
                ) : (
                  <UserIcon className="h-4 w-4 shrink-0" />
                )}
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {user.displayName}
                </span>
                <span className="sm:hidden">{t('common.profile')}</span>
                {notifLabel && (
                  <span
                    title={notifLabel}
                    className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white ${
                      notifLabel === 'Recalled' ? 'bg-violet-700' : 'bg-red-600'
                    }`}
                  >
                    <Bell className="h-2.5 w-2.5" />
                    <span className="hidden sm:inline">{notifLabel}</span>
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => logoutUser()}
                title={t('common.signOut')}
                className="btn-3d-pill inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-black cursor-pointer sm:px-3"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">{t('common.signOut')}</span>
              </button>
            </>
          ) : (
            <Link
              to="/apply"
              className="btn-3d-primary rounded-full px-4 py-2 text-xs font-semibold text-white"
            >
              {t('common.signIn')}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
