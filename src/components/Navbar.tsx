import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell, Building2, LogOut, MapPin, Phone, User as UserIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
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

export function Navbar({ showBack = false, backTo, backLabel = 'Back' }: NavbarProps) {
  const { user, logoutUser } = useAuth();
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
  const hasCompanyBar = Boolean(companyName || companyAddress || companyPhone);

  return (
    <header className="sticky top-0 z-30 w-full border-b border-neutral-200/80 bg-white/95 backdrop-blur-md">
      {hasCompanyBar && (
        <div className="border-b border-neutral-200/80 bg-neutral-50 px-4 py-2 text-[11px] text-neutral-700 sm:px-6 sm:text-xs">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1">
            {companyName && (
              <div className="inline-flex items-center gap-1.5 font-bold text-black">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-black" />
                <span>{companyName}</span>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {companyAddress && (
                <span className="inline-flex items-center gap-1.5 text-neutral-600">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-black" />
                  <span>{companyAddress}</span>
                </span>
              )}
              {companyPhone && (
                <a
                  href={`tel:${companyPhone.replace(/[^+\d]/g, '')}`}
                  className="inline-flex items-center gap-1.5 font-semibold text-black hover:underline underline-offset-2"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0 text-black" />
                  <span>Admin Contact: {companyPhone}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          {showBack && (
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-black hover:border-black hover:bg-neutral-50 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{backLabel}</span>
            </button>
          )}
          <Link
            to="/"
            className="truncate text-sm font-bold tracking-tight text-black hover:opacity-75 transition-opacity sm:text-base"
          >
            Myanmar Barber Academy
          </Link>
        </div>

        <nav className="flex shrink-0 items-center gap-2 sm:gap-3">
          {user ? (
            <>
              <Link
                to="/profile"
                className={`relative inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                  location.pathname === '/profile'
                    ? 'border-black bg-black text-white shadow-sm'
                    : 'border-neutral-300 bg-white text-black hover:border-black'
                }`}
              >
                {user.photoUrl ? (
                  <img
                    src={user.photoUrl}
                    alt={user.displayName}
                    className="h-5 w-5 rounded-full object-cover ring-1 ring-neutral-200"
                  />
                ) : (
                  <UserIcon className="h-4 w-4" />
                )}
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {user.displayName}
                </span>
                <span className="sm:hidden">Profile</span>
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
                title="Sign Out"
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:border-black hover:text-black transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </>
          ) : (
            <Link
              to="/apply"
              className="rounded-full bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 transition-colors"
            >
              Sign In
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
