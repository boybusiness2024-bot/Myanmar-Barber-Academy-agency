import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, LogOut, User as UserIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { subscribeUserApplication } from '../lib/store';
import type { ApplicationRecord } from '../types';
import { isFirebaseConfigured } from '../lib/firebase';

export function Navbar() {
  const { user, logoutUser } = useAuth();
  const location = useLocation();
  const [myApp, setMyApp] = useState<ApplicationRecord | null>(null);

  useEffect(() => {
    if (!user) {
      setMyApp(null);
      return;
    }
    return subscribeUserApplication(user.uid, setMyApp);
  }, [user]);

  const hasInterviewNotif = Boolean(myApp?.interview);

  return (
    <header className="w-full border-b border-neutral-200 bg-white">
      {!isFirebaseConfigured && (
        <div className="bg-neutral-100 border-b border-neutral-200 px-4 py-1.5 text-center text-xs text-neutral-700">
          Local Preview Mode — Firebase & Cloudflare R2 keys မထည့်ရသေးပါ (`.env` ထည့်ပြီးပါက Live Database ဖြင့် အလိုအလျောက် ချိတ်ဆက်ပါမည်)
        </div>
      )}
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link
          to="/"
          className="text-sm font-semibold tracking-tight text-black hover:opacity-75 transition-opacity"
        >
          မြန်မာ ဘာဘာ အကယ်ဒမီ
        </Link>

        <nav className="flex items-center gap-3">
          {user ? (
            <>
              <Link
                to="/profile"
                className={`relative inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  location.pathname === '/profile'
                    ? 'border-black bg-black text-white'
                    : 'border-neutral-300 bg-white text-black hover:border-black'
                }`}
              >
                {user.photoUrl ? (
                  <img
                    src={user.photoUrl}
                    alt={user.displayName}
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : (
                  <UserIcon className="h-4 w-4" />
                )}
                <span className="max-w-[120px] truncate">{user.displayName}</span>
                {hasInterviewNotif && (
                  <span
                    title="Interview ရှိပါသည်"
                    className="inline-flex items-center gap-1 rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                  >
                    <Bell className="h-2.5 w-2.5" />
                    Interview
                  </span>
                )}
              </Link>

              <button
                onClick={() => logoutUser()}
                title="Sign Out"
                className="inline-flex items-center gap-1 rounded-full border border-neutral-200 p-2 text-neutral-600 hover:border-black hover:text-black transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <Link
              to="/apply"
              className="rounded-full border border-neutral-300 px-4 py-1.5 text-xs font-medium text-black hover:border-black transition-colors"
            >
              Gmail ဖြင့် ဝင်ရန်
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
