import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useUi } from '../../contexts/UiPreferencesContext';
import { UiControlBar } from '../../components/UiControlBar';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth, SUPER_ADMIN_EMAIL } from '../../lib/firebase';
import {
  getEmailByAdminUsername,
  getSuperAdminProfile,
} from '../../lib/store';
import { requestCustomPasswordResetLink } from '../../lib/r2';
import { toSafeErrorMessage } from '../../lib/errors';

export function AdminLoginPage() {
  const {
    adminSession,
    loading: authLoading,
    loginAdminWithCredentials,
    loginSuperAdminWithGoogle,
  } = useAuth();
  const { t } = useUi();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Forgot Password state (works for both Admin & Super Admin)
  const [forgotMode, setForgotMode] = useState(false);
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  // If already signed in as Admin/Super Admin, go straight to the dashboard on refresh/revisit
  useEffect(() => {
    if (!authLoading && adminSession) {
      navigate('/admin', { replace: true });
    }
  }, [authLoading, adminSession, navigate]);

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await loginAdminWithCredentials(username, password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Invalid username or password.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSuperAdminLogin = async () => {
    setError('');
    setSuccessMsg('');
    setGoogleLoading(true);
    try {
      await loginSuperAdminWithGoogle();
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error. Unable to sign in.'));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleRequestResetLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const clean = resetIdentifier.trim().toLowerCase();
    if (!clean) return;

    if (!auth) {
      setError('Connection error. Please try again later.');
      return;
    }

    setResetLoading(true);
    try {
      let targetEmail = '';

      if (clean === 'superadmin') {
        const superProf = await getSuperAdminProfile().catch(() => null);
        targetEmail = (superProf?.email || SUPER_ADMIN_EMAIL).toLowerCase();
      } else if (clean.includes('@')) {
        targetEmail = clean;
      } else {
        const resolved = await getEmailByAdminUsername(clean);
        if (!resolved) {
          setError(
            'No admin account found for that username. Please enter your connected Gmail address instead.'
          );
          return;
        }
        targetEmail = resolved;
      }

      const customRes = await requestCustomPasswordResetLink(targetEmail);
      if (!customRes.ok) {
        if (customRes.fallback) {
          await sendPasswordResetEmail(auth, targetEmail);
        } else {
          setError(
            customRes.error ||
              'Could not send password reset email. Please check your email or sign in with Gmail.'
          );
          return;
        }
      }
      setForgotMode(false);
      setResetIdentifier('');
      setSuccessMsg(
        `A password reset link has been sent to ${targetEmail}. Please check your Gmail inbox (and Spam folder), set your new password, then sign in here.`
      );
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many requests. Please wait a minute and try again.');
      } else {
        setError(
          toSafeErrorMessage(
            err,
            'Could not send password reset email. Please check your email or sign in with Gmail.'
          )
        );
      }
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="mba-page-shell flex min-h-screen flex-col items-center justify-center bg-white px-4 py-8 text-black sm:py-12">
      <div className="w-full max-w-md animate-fade-in">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/"
            className="btn-3d-pill inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-black"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t('common.backHome')}</span>
          </Link>
          <UiControlBar showShare={false} compact />
        </div>

        <div className="card-elevated rounded-2xl p-6 sm:p-8">
          <div className="icon-3d flex h-12 w-12 items-center justify-center rounded-2xl text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-black">
            {forgotMode ? t('admin.resetTitle') : t('admin.portal')}
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            {t('admin.subtitle')}
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-black bg-neutral-50 px-3.5 py-2.5 text-xs font-semibold text-black">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {!forgotMode ? (
            <>
              <form onSubmit={handleAdminSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
                    {t('admin.usernameOrEmail')}
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={t('admin.usernameOrEmail')}
                    className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
                      {t('admin.password')}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(true);
                        setError('');
                        setSuccessMsg('');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500 hover:text-black cursor-pointer"
                    >
                      <KeyRound className="h-3 w-3" />
                      {t('apply.forgotPassword')}
                    </button>
                  </div>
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
                  className="btn-3d-primary flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{t('common.signIn')}</span>
                </button>
              </form>

              <div className="my-6 flex items-center gap-3">
                <div className="h-px flex-1 bg-neutral-200" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  {t('admin.orGmail')}
                </span>
                <div className="h-px flex-1 bg-neutral-200" />
              </div>

              <button
                type="button"
                onClick={handleSuperAdminLogin}
                disabled={googleLoading}
                className="btn-3d-secondary flex w-full items-center justify-center gap-2.5 rounded-full px-6 py-3 text-sm font-semibold text-black disabled:opacity-50 cursor-pointer"
              >
                {googleLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.47-1.72 4.31-5.27 4.31-3.17 0-5.76-2.62-5.76-5.86s2.59-5.86 5.76-5.86c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.14 14.69 3.2 12.17 3.2 7.18 3.2 3.14 7.25 3.14 12.53s4.04 9.33 9.03 9.33c5.21 0 8.67-3.66 8.67-8.82 0-.59-.07-1.3-.19-1.94z"
                    />
                  </svg>
                )}
                <span>{t('admin.signInGmail')}</span>
              </button>
            </>
          ) : (
            <form onSubmit={handleRequestResetLink} className="mt-6 space-y-4">
              <p className="text-xs leading-relaxed text-neutral-600">
                Enter your Admin username or connected Gmail address. We will send a secure password reset link directly to your Gmail inbox.
              </p>
              <input
                type="text"
                required
                value={resetIdentifier}
                onChange={(e) => setResetIdentifier(e.target.value)}
                placeholder="Username or email"
                className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setError('');
                  }}
                  className="text-xs font-semibold text-neutral-500 hover:text-black cursor-pointer"
                >
                  <span>{t('admin.backToLogin')}</span>
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="btn-3d-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                >
                  {resetLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{t('admin.sendResetLink')}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
