import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useUi } from '../contexts/UiPreferencesContext';
import { UiControlBar } from '../components/UiControlBar';

export function ResetPasswordPage() {
  const { t } = useUi();
  const [searchParams] = useSearchParams();
  const oobCode = (
    searchParams.get('code') ||
    searchParams.get('oobCode') ||
    ''
  ).trim();

  const [verifying, setVerifying] = useState(true);
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [linkInvalid, setLinkInvalid] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkCode() {
      if (!oobCode || !auth) {
        if (active) {
          setLinkInvalid(true);
          setVerifying(false);
        }
        return;
      }

      try {
        const email = await verifyPasswordResetCode(auth, oobCode);
        if (active) {
          setVerifiedEmail(email);
          setLinkInvalid(false);
        }
      } catch {
        if (active) {
          setLinkInvalid(true);
        }
      } finally {
        if (active) {
          setVerifying(false);
        }
      }
    }

    checkCode();
    return () => {
      active = false;
    };
  }, [oobCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.trim().length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!auth || !oobCode) {
      setError('This reset link is no longer valid. Please request a new one.');
      return;
    }

    setSubmitting(true);
    try {
      await confirmPasswordReset(auth, oobCode, newPassword.trim());
      setDone(true);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/expired-action-code' ||
        code === 'auth/invalid-action-code'
      ) {
        setLinkInvalid(true);
      } else if (code === 'auth/weak-password') {
        setError('Please choose a stronger password (at least 6 characters).');
      } else {
        setError('Could not update your password. Please request a new reset link.');
      }
    } finally {
      setSubmitting(false);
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
            Set New Password
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Myanmar Barber Academy Agency — Secure Password Reset
          </p>

          {verifying ? (
            <div className="mt-8 flex flex-col items-center justify-center gap-3 py-6 text-neutral-500">
              <Loader2 className="h-6 w-6 animate-spin text-black" />
              <span className="text-xs font-medium">Verifying reset link...</span>
            </div>
          ) : done ? (
            <div className="mt-6 space-y-5">
              <div className="flex items-start gap-2.5 rounded-xl border border-black bg-neutral-50 p-4 text-xs font-semibold text-black">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div>Your password has been updated successfully.</div>
                  {verifiedEmail && (
                    <div className="mt-1 font-normal text-neutral-600">
                      You can now sign in with <strong>{verifiedEmail}</strong> and your new password.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <Link
                  to="/admin/login"
                  className="flex w-full items-center justify-center rounded-full bg-black px-6 py-3 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors"
                >
                  Go to Admin Login →
                </Link>
                <Link
                  to="/"
                  className="flex w-full items-center justify-center rounded-full border border-neutral-300 px-6 py-2.5 text-xs font-semibold text-black hover:border-black transition-colors"
                >
                  Return to Website
                </Link>
              </div>
            </div>
          ) : linkInvalid ? (
            <div className="mt-6 space-y-5">
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-bold">This reset link has expired or was already used.</div>
                  <div className="mt-1">
                    Only the most recent reset email works, and links expire after 1 hour. Please request a fresh reset link.
                  </div>
                </div>
              </div>

              <Link
                to="/admin/login"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-black px-6 py-3 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors"
              >
                <KeyRound className="h-4 w-4" />
                <span>Request New Reset Link</span>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {verifiedEmail && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs text-neutral-600">
                  Resetting password for{' '}
                  <strong className="text-black">{verifiedEmail}</strong>
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
                  New Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 pr-10 text-sm text-black focus:border-black focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
                  Confirm New Password
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-black px-6 py-3 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save New Password</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
