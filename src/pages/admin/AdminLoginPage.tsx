import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { SUPER_ADMIN_EMAIL } from '../../lib/firebase';

export function AdminLoginPage() {
  const { adminSession, loginAdminWithCredentials, loginSuperAdminWithGoogle } =
    useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (adminSession) {
      navigate('/admin', { replace: true });
    }
  }, [adminSession, navigate]);

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginAdminWithCredentials(username, password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ဝင်ရောက်မှု မအောင်မြင်ပါ။'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSuperAdminLogin = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      await loginSuperAdminWithGoogle();
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Super Admin ဝင်ရောက်မှု မအောင်မြင်ပါ။'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-4 py-12 text-black">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-black transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>ပင်မစာမျက်နှာသို့ ပြန်သွားမည်</span>
        </Link>

        <div className="rounded-2xl border border-neutral-200 bg-white p-8">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-black text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-black">Admin Panel ဝင်ရန်</h1>
          <p className="mt-1 text-xs text-neutral-500">
            မြန်မာ ဘာဘာ အကယ်ဒမီ — စီမံခန့်ခွဲမှုစနစ်
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Username / Password Login for Appointed Admins */}
          <form onSubmit={handleAdminSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-800">
                Admin Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="username"
                className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-800">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-black px-6 py-3 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Admin ဖြင့် ဝင်မည်</span>
            </button>
          </form>

          {/* Divider */}
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-neutral-200" />
            <span className="text-[11px] font-medium text-neutral-400">
              သို့မဟုတ် Super Admin
            </span>
            <div className="h-px flex-1 bg-neutral-200" />
          </div>

          {/* Dedicated Super Admin Gmail Login */}
          <button
            type="button"
            onClick={handleSuperAdminLogin}
            disabled={googleLoading}
            className="flex w-full items-center justify-center gap-2.5 rounded-full border border-black bg-white px-6 py-3 text-sm font-semibold text-black hover:bg-neutral-50 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {googleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <svg className="h-4 w-4" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.47-1.72 4.31-5.27 4.31-3.17 0-5.76-2.62-5.76-5.86s2.59-5.86 5.76-5.86c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.14 14.69 3.2 12.17 3.2 7.18 3.2 3.14 7.25 3.14 12.53s4.04 9.33 9.03 9.33c5.21 0 8.67-3.66 8.67-8.82 0-.59-.07-1.3-.19-1.94z"
                />
              </svg>
            )}
            <span>Super Admin Gmail ဖြင့် ဝင်မည်</span>
          </button>

          <p className="mt-3 text-center text-[11px] text-neutral-400">
            Super Admin Gmail: {SUPER_ADMIN_EMAIL}
          </p>
        </div>
      </div>
    </div>
  );
}
