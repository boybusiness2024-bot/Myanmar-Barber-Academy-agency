import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Bell,
  Briefcase,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  KeyRound,
  Loader2,
  Mail,
  Save,
  User as UserIcon,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../contexts/AuthContext';
import { uploadFileToR2 } from '../lib/r2';
import { toSafeErrorMessage } from '../lib/errors';
import {
  normalizeStage,
  subscribeUserApplication,
  updateApplication,
  upsertUserProfile,
} from '../lib/store';
import type { ApplicationRecord } from '../types';

function formatDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function ProfilePage() {
  const {
    user,
    loading,
    refreshUserProfile,
    changeUserPassword,
    requestUserPasswordReset,
  } = useAuth();
  const [myApp, setMyApp] = useState<ApplicationRecord | null>(null);
  const [appLoading, setAppLoading] = useState(true);

  const [displayName, setDisplayName] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

  // Password Change & Forgot Password
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState('');
  const [passwordErr, setPasswordErr] = useState('');

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setPhotoPreview(user.photoUrl);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setMyApp(null);
      setAppLoading(false);
      return;
    }
    setAppLoading(true);
    return subscribeUserApplication(user.uid, (app) => {
      setMyApp(app);
      setAppLoading(false);
    });
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setSaveMessage('');
    try {
      let nextPhotoUrl = photoPreview;
      if (photoFile) {
        nextPhotoUrl = await uploadFileToR2(photoFile, 'profiles');
      }
      await upsertUserProfile({
        ...user,
        displayName: displayName.trim() || user.displayName,
        photoUrl: nextPhotoUrl,
        updatedAt: new Date().toISOString(),
      });

      if (myApp && nextPhotoUrl && nextPhotoUrl !== myApp.profilePhotoUrl) {
        await updateApplication(user.uid, { profilePhotoUrl: nextPhotoUrl });
      }

      await refreshUserProfile();
      setPhotoFile(null);
      setSaveMessage('Profile updated successfully.');
    } catch (err) {
      setSaveMessage(toSafeErrorMessage(err, 'Connection error. Please try again.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordErr('');
    setPasswordMsg('');
    if (newPassword.length < 6) {
      setPasswordErr('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordErr('Passwords do not match.');
      return;
    }
    setPasswordLoading(true);
    try {
      await changeUserPassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg('Password updated successfully.');
    } catch (err) {
      setPasswordErr(toSafeErrorMessage(err, 'Unable to update password.'));
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!user?.email) return;
    setPasswordErr('');
    setPasswordMsg('');
    setPasswordLoading(true);
    try {
      await requestUserPasswordReset(user.email);
      setPasswordMsg(`Password reset email sent to ${user.email}.`);
    } catch (err) {
      setPasswordErr(toSafeErrorMessage(err, 'Connection error. Unable to send reset email.'));
    } finally {
      setPasswordLoading(false);
    }
  };

  const stage = myApp ? normalizeStage(myApp.status) : null;
  const stageIndex =
    stage === 'hired'
      ? 3
      : stage === 'interview'
      ? 2
      : stage === 'cv_accepted' || stage === 'interview_failed'
      ? 1
      : 0;

  return (
    <div className="min-h-screen bg-white text-black">
      <Navbar showBack backTo="/" backLabel="Home" />

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        {loading || appLoading ? (
          <div className="flex justify-center py-24">
            <Loader2 className="h-7 w-7 animate-spin text-black" />
          </div>
        ) : !user ? (
          <div className="card-elevated rounded-2xl p-10 text-center">
            <p className="text-sm text-neutral-600">
              Please sign in with your Gmail account to view your personal profile.
            </p>
            <Link
              to="/apply"
              className="mt-5 inline-flex rounded-full bg-black px-6 py-3 text-sm font-semibold text-white hover:bg-neutral-800"
            >
              Sign In
            </Link>
          </div>
        ) : (
          <div className="space-y-7 animate-fade-in">
            {/* Banned Banner */}
            {(user.banned || myApp?.banned) && (
              <div className="flex items-start gap-3 rounded-2xl border border-red-300 bg-red-50 p-5 text-red-800">
                <Ban className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold">Account Suspended</h3>
                  <p className="mt-1 text-xs">
                    Your account has been restricted by administration.
                    {myApp?.banReason ? ` Reason: ${myApp.banReason}` : ''}
                  </p>
                </div>
              </div>
            )}

            {/* 3-Stage Application Progress Stepper */}
            {myApp && (
              <section className="card-elevated rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
                      Application Progress
                    </div>
                    <h2 className="mt-0.5 text-lg font-bold text-black">
                      {stage === 'hired'
                        ? 'Congratulations — You Have Been Hired!'
                        : stage === 'interview'
                        ? 'Stage 2: Interview Scheduled'
                        : stage === 'interview_failed'
                        ? 'Interview Not Passed — Active in Stage 1'
                        : stage === 'cv_accepted'
                        ? 'Stage 1: Your CV Has Been Accepted'
                        : 'Pending Admin Review'}
                    </h2>
                  </div>
                  <span className="rounded-full bg-black px-3.5 py-1 text-xs font-bold text-white">
                    {stage === 'hired'
                      ? 'Stage 3 / 3 — Hired'
                      : stage === 'interview'
                      ? 'Stage 2 / 3 — Interview'
                      : stage === 'interview_failed'
                      ? `Stage 1 • ${myApp.interviewCount || 1} Interview(s) Attended`
                      : stage === 'cv_accepted'
                      ? 'Stage 1 / 3 — CV Accepted'
                      : 'Under Review'}
                  </span>
                </div>

                {/* Visual 3-Step Bar */}
                <div className="mt-6 grid grid-cols-3 gap-3">
                  {[
                    { num: 1, title: 'CV Accepted', desc: 'Reviewed & confirmed' },
                    { num: 2, title: 'Interview', desc: 'Shop interview set' },
                    { num: 3, title: 'Hired / Placed', desc: 'Job confirmed' },
                  ].map((step) => {
                    const done = stageIndex >= step.num;
                    return (
                      <div
                        key={step.num}
                        className={`rounded-xl border p-3.5 transition-all ${
                          done
                            ? 'border-black bg-black text-white'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-400'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase">
                            Step {step.num}
                          </span>
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 text-white" />
                          ) : (
                            <Clock className="h-3.5 w-3.5" />
                          )}
                        </div>
                        <div className="mt-2 text-xs font-bold sm:text-sm">
                          {step.title}
                        </div>
                        <div
                          className={`mt-0.5 hidden text-[11px] sm:block ${
                            done ? 'text-neutral-300' : 'text-neutral-400'
                          }`}
                        >
                          {step.desc}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {stage === 'interview_failed' && (
                  <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                    <strong>Interview Update:</strong> You were not selected in your recent interview (Interviews attended: {myApp.interviewCount || 1}). Your CV remains active in <strong>Stage 1</strong> for upcoming barbershop opportunities.
                    {myApp.lastInterviewRemark ? ` Remark: ${myApp.lastInterviewRemark}` : ''}
                  </div>
                )}

                {stage === 'hired' && (
                  <div className="mt-4 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
                    <Briefcase className="h-4 w-4 shrink-0" />
                    <span>
                      Job Placement Confirmed
                      {myApp.placedCompany ? ` at ${myApp.placedCompany}` : ''}
                      {myApp.placedAt ? ` (${formatDateTime(myApp.placedAt)})` : ''}.
                    </span>
                  </div>
                )}
              </section>
            )}

            {/* Private Interview Notification Card (ONLY visible to this user) */}
            {myApp?.interview && (
              <section className="rounded-2xl border-2 border-black bg-neutral-50 p-6 shadow-sm">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black text-white">
                    <Bell className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">
                      Private Notification
                    </div>
                    <h2 className="mt-0.5 text-xl font-extrabold text-black">
                      Interview Scheduled
                    </h2>
                    <p className="mt-1 text-xs text-neutral-600">
                      You have been assigned an interview. Please review the details below carefully.
                    </p>

                    <div className="mt-4 grid grid-cols-1 gap-3.5 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-2">
                      <div>
                        <div className="text-[11px] font-semibold uppercase text-neutral-400">
                          Shop / Company
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-black">
                          {myApp.interview.companyName}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold uppercase text-neutral-400">
                          Position
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-black">
                          {myApp.interview.position}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold uppercase text-neutral-400">
                          Date
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-black">
                          <Calendar className="h-3.5 w-3.5" />
                          {myApp.interview.date}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-semibold uppercase text-neutral-400">
                          Time
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-black">
                          <Clock className="h-3.5 w-3.5" />
                          {myApp.interview.startTime} – {myApp.interview.endTime}
                        </div>
                      </div>
                      {myApp.interview.notes && (
                        <div className="border-t border-neutral-100 pt-2.5 sm:col-span-2">
                          <div className="text-[11px] font-semibold uppercase text-neutral-400">
                            Location / Additional Notes
                          </div>
                          <div className="mt-0.5 text-sm text-neutral-800">
                            {myApp.interview.notes}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Personal Profile Customization */}
            <section className="card-elevated rounded-2xl p-6">
              <h2 className="text-lg font-bold text-black">Personal Profile</h2>
              <p className="mt-1 text-xs text-neutral-500">
                Customize your profile photo and display name anytime.
              </p>

              <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-neutral-200 bg-neutral-50">
                    {photoPreview ? (
                      <img
                        src={photoPreview}
                        alt={displayName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <UserIcon className="h-7 w-7 text-neutral-400" />
                    )}
                  </div>
                  <div className="flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-black px-4 py-1.5 text-xs font-semibold text-black hover:bg-black hover:text-white transition-colors">
                        <Camera className="h-3.5 w-3.5" />
                        <span>Change Photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              setPhotoFile(f);
                              setPhotoPreview(URL.createObjectURL(f));
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                      <span className="inline-flex items-center gap-1.5 text-xs text-neutral-500">
                        <Mail className="h-3.5 w-3.5" />
                        {user.email}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Display Name"
                        className="flex-1 rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                      >
                        {savingProfile ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        <span>Save Profile</span>
                      </button>
                    </div>
                  </div>
                </div>
                {saveMessage && (
                  <p className="text-xs font-semibold text-emerald-700">{saveMessage}</p>
                )}
              </form>
            </section>

            {/* Password Security Section */}
            <section className="card-elevated rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-black">
                    <KeyRound className="h-4 w-4" />
                    <span>Password & Account Security</span>
                  </h2>
                  <p className="mt-1 text-xs text-neutral-500">
                    Set or change your account password, or send a password reset email if forgotten.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={passwordLoading}
                  className="rounded-full border border-neutral-300 px-4 py-1.5 text-xs font-semibold text-black hover:border-black transition-colors cursor-pointer"
                >
                  Forgot Password? Send Reset Email
                </button>
              </div>

              <form
                onSubmit={handleChangePassword}
                className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
              >
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New Password (min 6 chars)"
                  className="rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm New Password"
                  className="rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={passwordLoading}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-black px-4 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                >
                  {passwordLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Update Password</span>
                </button>
              </form>
              {passwordErr && (
                <p className="mt-2.5 text-xs font-medium text-red-600">{passwordErr}</p>
              )}
              {passwordMsg && (
                <p className="mt-2.5 text-xs font-semibold text-emerald-700">{passwordMsg}</p>
              )}
            </section>

            {/* Submitted CV Application Details */}
            <section className="card-elevated rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-black">My Submitted CV</h2>
                  {myApp && (
                    <p className="mt-1 text-xs text-neutral-500">
                      Submitted on {formatDateTime(myApp.submittedAt)}
                    </p>
                  )}
                </div>
              </div>

              {!myApp ? (
                <div className="py-10 text-center">
                  <FileText className="mx-auto h-8 w-8 text-neutral-300" />
                  <p className="mt-3 text-sm text-neutral-600">
                    You have not submitted a CV application yet.
                  </p>
                  <Link
                    to="/apply"
                    className="mt-4 inline-flex rounded-full bg-black px-6 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800"
                  >
                    Fill Out CV Form
                  </Link>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-neutral-100 rounded-xl border border-neutral-200">
                  {Object.entries(myApp.answers).map(([fieldId, value]) => {
                    const label = myApp.answerLabels?.[fieldId] || fieldId;
                    const isFile =
                      myApp.answerTypes?.[fieldId] === 'file' ||
                      value.startsWith('http') ||
                      value.startsWith('data:') ||
                      value.startsWith('/api/file');

                    return (
                      <div
                        key={fieldId}
                        className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <span className="text-xs font-semibold text-neutral-500 sm:w-2/5">
                          {label}
                        </span>
                        <div className="text-sm font-medium text-black sm:w-3/5 sm:text-right">
                          {isFile && value ? (
                            <a
                              href={value}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:opacity-70"
                            >
                              <span>View Attachment</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          ) : (
                            <span className="whitespace-pre-wrap">{value || '-'}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
