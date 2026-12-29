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
import { SUPER_ADMIN_EMAIL } from '../../lib/firebase';
import {
  findAdminByEmailOrUsername,
  getSuperAdminProfile,
  updateAdminAccount,
  updateSuperAdminProfile,
} from '../../lib/store';
import { sendPasswordResetCodeEmail } from '../../lib/r2';
import { toSafeErrorMessage } from '../../lib/errors';

export function AdminLoginPage() {
  const {
    adminSession,
    loading: authLoading,
    loginAdminWithCredentials,
    loginSuperAdminWithGoogle,
  } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Forgot Password modal state (works for both Admin & Super Admin)
  const [forgotMode, setForgotMode] = useState(false);
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [resetTarget, setResetTarget] = useState<{
    isSuperAdmin: boolean;
    adminId?: string;
    email: string;
  } | null>(null);
  const [enteredCode, setEnteredCode] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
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

  const handleRequestResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const clean = resetIdentifier.trim().toLowerCase();
    if (!clean) return;

    setResetLoading(true);
    try {
      let targetEmail = '';
      let targetName = 'Admin';
      let isSuperAdmin = false;
      let adminId: string | undefined;

      const superProf = await getSuperAdminProfile();
      if (
        clean === SUPER_ADMIN_EMAIL ||
        clean === superProf.email.toLowerCase() ||
        clean === 'superadmin'
      ) {
        isSuperAdmin = true;
        targetEmail = superProf.email;
        targetName = superProf.displayName || 'Super Admin';
      } else {
        const found = await findAdminByEmailOrUsername(clean);
        if (!found) {
          setError('No admin account found matching that username or email.');
          return;
        }
        if (!found.email) {
          setError('This admin account has no email linked. Please contact the Super Admin.');
          return;
        }
        adminId = found.id;
        targetEmail = found.email;
        targetName = found.displayName;
      }

      const code = String(Math.floor(100000 + Math.random() * 900000));
      const emailRes = await sendPasswordResetCodeEmail({
        toEmail: targetEmail,
        applicantName: targetName,
        resetCode: code,
      });

      if (!emailRes.sent) {
        setError('Connection error while sending reset code. Please try again.');
        return;
      }

      setGeneratedCode(code);
      setResetTarget({ isSuperAdmin, adminId, email: targetEmail });
      setSuccessMsg(`A 6-digit verification code has been sent to ${targetEmail}.`);
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error. Please try again.'));
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!resetTarget) return;
    if (enteredCode.trim() !== generatedCode) {
      setError('Invalid verification code. Please check your email.');
      return;
    }
    if (newResetPassword.trim().length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    setResetLoading(true);
    try {
      if (resetTarget.isSuperAdmin) {
        await updateSuperAdminProfile({}, newResetPassword.trim());
      } else if (resetTarget.adminId) {
        await updateAdminAccount(resetTarget.adminId, {}, newResetPassword.trim());
      }
      setForgotMode(false);
      setResetTarget(null);
      setGeneratedCode('');
      setEnteredCode('');
      setNewResetPassword('');
      setSuccessMsg('Password has been reset successfully. You can now sign in.');
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while resetting password.'));
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-4 py-12 text-black">
      <div className="w-full max-w-md animate-fade-in">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-semibold text-black hover:border-black transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Home</span>
        </Link>

        <div className="card-elevated rounded-2xl p-7 sm:p-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-black text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-black">
            {forgotMode ? 'Reset Admin Password' : 'Admin Portal'}
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Myanmar Barber Academy — Management System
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
                    Username or Email
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter username or email"
                    className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
                      Password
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
                      Forgot Password?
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
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-black px-6 py-3.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Sign In</span>
                </button>
              </form>

              <div className="my-6 flex items-center gap-3">
                <div className="h-px flex-1 bg-neutral-200" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  Or Connect with Gmail
                </span>
                <div className="h-px flex-1 bg-neutral-200" />
              </div>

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
                <span>Sign In with Gmail (Admin &amp; Super Admin)</span>
              </button>
            </>
          ) : !resetTarget ? (
            <form onSubmit={handleRequestResetCode} className="mt-6 space-y-4">
              <p className="text-xs leading-relaxed text-neutral-600">
                Enter your Admin username or email address. We will send a 6-digit verification code to reset your password.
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
                  ← Back to Login
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                >
                  {resetLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Send Code</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleConfirmResetPassword} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-700">
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  required
                  value={enteredCode}
                  onChange={(e) => setEnteredCode(e.target.value)}
                  placeholder="123456"
                  className="mt-1 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm tracking-widest text-black focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  value={newResetPassword}
                  onChange={(e) => setNewResetPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="mt-1 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetTarget(null);
                    setForgotMode(false);
                  }}
                  className="text-xs font-semibold text-neutral-500 hover:text-black cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                >
                  {resetLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Save New Password</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
