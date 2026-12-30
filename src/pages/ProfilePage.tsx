import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Bell,
  Briefcase,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileText,
  History,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  User as UserIcon,
  X,
  XCircle,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../contexts/AuthContext';
import { useUi } from '../contexts/UiPreferencesContext';
import { uploadFileToR2 } from '../lib/r2';
import { toSafeErrorMessage } from '../lib/errors';
import {
  normalizeStage,
  subscribeAdminEmailAccess,
  subscribeUserApplication,
  updateApplication,
  upsertUserProfile,
} from '../lib/store';
import type { AdminAccount, ApplicationRecord } from '../types';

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
  const { t } = useUi();
  const [myApp, setMyApp] = useState<ApplicationRecord | null>(null);
  const [appLoading, setAppLoading] = useState(true);
  const [appointedAdmin, setAppointedAdmin] = useState<AdminAccount | null>(null);

  // Compact Profile Settings Modal (Photo, Name, Change Password, Forgot Password)
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'profile' | 'password'>('profile');
  const [cvExpanded, setCvExpanded] = useState(false);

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
      setAppointedAdmin(null);
      setAppLoading(false);
      return;
    }
    setAppLoading(true);
    const unsubApp = subscribeUserApplication(user.uid, (app) => {
      setMyApp(app);
      setAppLoading(false);
    });
    const unsubAdmin = subscribeAdminEmailAccess(user.email, (adm) => {
      setAppointedAdmin(adm && adm.active ? adm : null);
    });
    return () => {
      unsubApp();
      unsubAdmin();
    };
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
      : stage === 'cv_accepted' || stage === 'interview_failed' || stage === 'recalled'
      ? 1
      : 0;

  const history = myApp?.interviewHistory || [];
  const recallHistory = myApp?.recallHistory || [];
  const totalInterviews = myApp?.interviewCount || history.length;
  const totalRecalls = myApp?.recallCount || recallHistory.length;
  const passedCount = history.filter((h) => h.outcome === 'passed').length;
  const failedCount = history.filter((h) => h.outcome === 'failed').length;

  return (
    <div className="mba-page-shell min-h-screen bg-white text-black">
      <Navbar showBack backTo="/" backLabel={t('common.home')} />

      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        {loading || appLoading ? (
          <div className="flex justify-center py-24">
            <Loader2 className="h-7 w-7 animate-spin text-black" />
          </div>
        ) : !user ? (
          <div className="card-elevated rounded-2xl p-8 text-center sm:p-10">
            <p className="text-sm text-neutral-600">
              {t('profile.signInPrompt')}
            </p>
            <Link
              to="/apply"
              className="btn-3d-primary mt-5 inline-flex rounded-full px-6 py-3 text-sm font-semibold text-white"
            >
              {t('common.signIn')}
            </Link>
          </div>
        ) : (
          <div className="space-y-5 animate-fade-in">
            {/* Compact Profile Header Card (Click "Profile Settings" to edit Photo, Name & Password) */}
            <section className="card-elevated flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:p-5">
              <div className="flex items-center gap-3.5 min-w-0 sm:gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-neutral-200 bg-neutral-50 shadow-sm">
                  {user.photoUrl ? (
                    <img
                      src={user.photoUrl}
                      alt={user.displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserIcon className="h-7 w-7 text-neutral-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-extrabold text-black">
                    {user.displayName}
                  </h1>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-600">
                    <Mail className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-100 px-2.5 py-0.5 text-[11px] font-bold text-black">
                      <History className="h-3 w-3 shrink-0" />
                      {t('profile.interviewsAttended')}: {totalInterviews}
                    </span>
                    {passedCount > 0 && (
                      <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-[10px] font-bold text-white">
                        {t('profile.passed')}: {passedCount}
                      </span>
                    )}
                    {failedCount > 0 && (
                      <span className="rounded-full border border-amber-500 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                        {t('profile.notPassed')}: {failedCount}
                      </span>
                    )}
                    {totalRecalls > 0 && (
                      <span className="rounded-full border border-violet-500 bg-violet-50 px-2.5 py-0.5 text-[10px] font-bold text-violet-800">
                        {t('profile.recalled')}: {totalRecalls}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSettingsOpen(true);
                  setSaveMessage('');
                  setPasswordMsg('');
                  setPasswordErr('');
                }}
                className="btn-3d-secondary inline-flex w-full items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-black cursor-pointer sm:w-auto"
              >
                <Settings className="h-3.5 w-3.5 shrink-0" />
                <span>{t('profile.settings')}</span>
              </button>
            </section>

            {/* Appointed Admin Notice (shown ONLY if Super Admin appointed this user) */}
            {appointedAdmin && (
              <section className="rounded-2xl border-2 border-black bg-neutral-50 p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black text-white">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                        Admin Role Assigned
                      </div>
                      <h2 className="mt-0.5 text-base font-extrabold text-black">
                        You Have Been Appointed as an Admin
                      </h2>
                      <p className="mt-1 text-xs text-neutral-600">
                        Username: <strong className="text-black">@{appointedAdmin.username}</strong> • Access to the Admin Portal is active for your Gmail ({user.email}).
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/admin/login"
                    className="inline-flex shrink-0 items-center gap-2 rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 transition-colors"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Open Admin Portal →</span>
                  </Link>
                </div>
              </section>
            )}

            {/* Prominent Ban Notification Card */}
            {(user.banned || myApp?.banned) && (
              <section className="rounded-2xl border-2 border-red-600 bg-red-50 p-5 text-red-950 shadow-xs">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
                    <Ban className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-red-700">
                      Official Agency Notice
                    </div>
                    <h2 className="mt-0.5 text-base font-extrabold text-red-900">
                      Your Account Has Been Banned / Suspended
                    </h2>
                    <div className="mt-2.5 rounded-xl border border-red-200 bg-white px-4 py-3 text-xs text-red-950">
                      <strong className="text-red-800">Reason:</strong>{' '}
                      {myApp?.banReason ||
                        user.banReason ||
                        'Your account has been suspended by administration.'}
                    </div>
                    <p className="mt-2 text-[11px] text-red-800">
                      A copy of this notice has also been sent to your Gmail ({user.email}).
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* Prominent Recall Notification Card */}
            {stage === 'recalled' && myApp && (
              <section className="rounded-2xl border-2 border-violet-700 bg-violet-50 p-5 text-violet-950 shadow-xs">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-700 text-white">
                    <RotateCcw className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-violet-700">
                      Official Agency Notification
                    </div>
                    <h2 className="mt-0.5 text-base font-extrabold text-violet-950">
                      Placement Recalled — Returned to Step 1
                    </h2>
                    <div className="mt-2.5 rounded-xl border border-violet-200 bg-white px-4 py-3 text-xs text-violet-950">
                      <strong className="text-violet-800">Recall Reason:</strong>{' '}
                      {myApp.lastRecallReason ||
                        'Your previous placement has been recalled under agency terms.'}
                    </div>
                    <p className="mt-2 text-[11px] text-violet-800">
                      Your CV is active in <strong>Step 1</strong> and our team will notify you when a new Step 2 interview is scheduled.
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* 3-Step Application Progress */}
            {myApp ? (
              <section className="card-elevated rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                      Application Status • Applied {formatDateTime(myApp.submittedAt)}
                    </div>
                    <h2 className="mt-0.5 text-base font-bold text-black">
                      {stage === 'hired'
                        ? 'Congratulations — You Have Been Hired!'
                        : stage === 'interview'
                        ? 'Step 2: Upcoming Interview Scheduled'
                        : stage === 'recalled'
                        ? 'Step 1: Placement Recalled — Ready for New Placement'
                        : stage === 'interview_failed'
                        ? 'Step 1: Active for Next Interview'
                        : stage === 'cv_accepted'
                        ? 'Step 1: Your CV Has Been Accepted'
                        : 'Pending Admin Review'}
                    </h2>
                  </div>
                  <span className="rounded-full bg-black px-3 py-1 text-[11px] font-bold text-white">
                    {stage === 'hired'
                      ? 'Step 3 — Hired'
                      : stage === 'interview'
                      ? 'Step 2 — Interview'
                      : stage === 'recalled'
                      ? 'Step 1 — Recalled'
                      : stage === 'interview_failed'
                      ? 'Step 1 — Ready for Re-Interview'
                      : stage === 'cv_accepted'
                      ? 'Step 1 — CV Accepted'
                      : 'Under Review'}
                  </span>
                </div>

                {/* Compact 3-Step Bar */}
                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  {[
                    { num: 1, title: 'CV Accepted' },
                    { num: 2, title: 'Interview' },
                    { num: 3, title: 'Hired' },
                  ].map((step) => {
                    const done = stageIndex >= step.num;
                    return (
                      <div
                        key={step.num}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                          done
                            ? 'border-black bg-black text-white'
                            : 'border-neutral-200 bg-neutral-50 text-neutral-400'
                        }`}
                      >
                        <div>
                          <div className="text-[10px] font-bold uppercase opacity-70">
                            Step {step.num}
                          </div>
                          <div className="text-xs font-bold">{step.title}</div>
                        </div>
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </div>

                {stage === 'hired' && (
                  <div className="mt-3.5 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
                    <Briefcase className="h-4 w-4 shrink-0" />
                    <span>
                      Job Placement Confirmed
                      {myApp.placedCompany ? ` at ${myApp.placedCompany}` : ''}
                      {myApp.placedAt ? ` (${formatDateTime(myApp.placedAt)})` : ''}.
                    </span>
                  </div>
                )}

                {stage === 'interview_failed' && (
                  <div className="mt-3.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                    Your recent interview was not passed. Your CV remains active in{' '}
                    <strong>Step 1</strong> for upcoming barbershop interviews.
                    {myApp.lastInterviewRemark ? ` Reason: ${myApp.lastInterviewRemark}` : ''}
                  </div>
                )}

                {stage === 'recalled' && (
                  <div className="mt-3.5 rounded-xl border border-violet-300 bg-violet-50 px-3.5 py-2.5 text-xs font-medium text-violet-900">
                    <strong>Placement Recalled:</strong> Your previous placement has been recalled and you are back in{' '}
                    <strong>Step 1 (Active Pool)</strong> for a new barbershop match.
                    {myApp.lastRecallReason ? ` Remark: ${myApp.lastRecallReason}` : ''}
                  </div>
                )}
              </section>
            ) : (
              <div className="card-elevated rounded-2xl p-8 text-center">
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
            )}

            {/* Active / Upcoming Interview Card (only when currently scheduled in Step 2) */}
            {myApp?.interview && stage === 'interview' && (
              <section className="rounded-2xl border-2 border-black bg-neutral-50 p-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black text-white">
                    <Bell className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
                      Upcoming Interview
                    </div>
                    <h2 className="text-base font-extrabold text-black">
                      {myApp.interview.companyName} — {myApp.interview.position}
                    </h2>
                    <div className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl border border-neutral-200 bg-white p-3.5 text-xs sm:grid-cols-2">
                      <div className="flex items-center gap-2 font-semibold text-black">
                        <Calendar className="h-3.5 w-3.5 text-neutral-500" />
                        <span>Date: {myApp.interview.date}</span>
                      </div>
                      <div className="flex items-center gap-2 font-semibold text-black">
                        <Clock className="h-3.5 w-3.5 text-neutral-500" />
                        <span>
                          Time: {myApp.interview.startTime} – {myApp.interview.endTime}
                        </span>
                      </div>
                      {myApp.interview.notes && (
                        <div className="border-t border-neutral-100 pt-2 text-neutral-700 sm:col-span-2">
                          <strong className="text-black">Location / Notes:</strong>{' '}
                          {myApp.interview.notes}
                        </div>
                      )}
                      {myApp.interview.mapLink && (
                        <div className="border-t border-neutral-100 pt-2.5 sm:col-span-2">
                          <a
                            href={myApp.interview.mapLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-full bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 transition-colors"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            <span>Open Location in Google Maps</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Recall History (if any) */}
            {recallHistory.length > 0 && (
              <section className="card-elevated rounded-2xl p-5">
                <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                  <div className="flex items-center gap-2">
                    <RotateCcw className="h-4 w-4 text-violet-700" />
                    <h2 className="text-sm font-bold text-black">
                      Recall History ({recallHistory.length})
                    </h2>
                  </div>
                </div>
                <div className="mt-3 space-y-2.5">
                  {recallHistory.map((rec, idx) => (
                    <div
                      key={`${rec.recalledAt}_${idx}`}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50/40 px-4 py-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-black">
                          Recall #{recallHistory.length - idx} — {rec.companyName}
                        </div>
                        <div className="mt-0.5 text-[11px] text-neutral-500">
                          {formatDateTime(rec.recalledAt)}
                        </div>
                        <div className="mt-1 text-[11px] text-violet-900">
                          <strong>Remark:</strong> {rec.reason}
                        </div>
                      </div>
                      <span className="rounded-full border border-violet-600 bg-violet-100 px-2.5 py-1 text-[10px] font-bold text-violet-900">
                        Recalled
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Permanent Interview History (Passed & Not Passed) */}
            {history.length > 0 && (
              <section className="card-elevated rounded-2xl p-5">
                <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                  <div className="flex items-center gap-2">
                    <History className="h-4 w-4 text-black" />
                    <h2 className="text-sm font-bold text-black">
                      Interview History ({history.length})
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold text-neutral-500">
                    Passed: {passedCount} • Not Passed: {failedCount}
                  </span>
                </div>

                <div className="mt-3 space-y-2.5">
                  {history.map((item, idx) => (
                    <div
                      key={`${item.recordedAt}_${idx}`}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50/70 px-4 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-black">
                          #{history.length - idx} — {item.companyName} ({item.position})
                        </div>
                        <div className="mt-0.5 text-[11px] text-neutral-500">
                          Date: {item.date}
                          {item.startTime ? ` • ${item.startTime} – ${item.endTime}` : ''}
                        </div>
                        {item.remark && (
                          <div className="mt-1 text-[11px] text-neutral-700">
                            <strong>Remark:</strong> {item.remark}
                          </div>
                        )}
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          item.outcome === 'passed'
                            ? 'bg-emerald-700 text-white'
                            : 'border border-amber-500 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {item.outcome === 'passed' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <XCircle className="h-3 w-3" />
                        )}
                        <span>{item.outcome === 'passed' ? 'Passed' : 'Not Passed'}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Collapsible Submitted CV Summary (keeps main screen clean & compact) */}
            {myApp && (
              <section className="card-elevated overflow-hidden rounded-2xl">
                <button
                  type="button"
                  onClick={() => setCvExpanded(!cvExpanded)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-neutral-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-black" />
                    <span className="text-sm font-bold text-black">
                      My Submitted CV Details
                    </span>
                  </div>
                  {cvExpanded ? (
                    <ChevronUp className="h-4 w-4 text-neutral-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-neutral-500" />
                  )}
                </button>

                {cvExpanded && (
                  <div className="divide-y divide-neutral-100 border-t border-neutral-200">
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
                          className="flex flex-col gap-1 px-5 py-2.5 sm:flex-row sm:items-start sm:justify-between"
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
            )}
          </div>
        )}

        {/* Profile & Password Settings Pop-up Modal (keeps main UI uncluttered!) */}
        {settingsOpen && user && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
            <div className="animate-scale-in w-full max-w-md overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
                <h2 className="text-sm font-extrabold text-black">
                  Profile &amp; Password Settings
                </h2>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-black cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Tabs: Profile | Password */}
              <div className="flex border-b border-neutral-200 px-5 pt-2">
                <button
                  type="button"
                  onClick={() => setSettingsTab('profile')}
                  className={`border-b-2 px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                    settingsTab === 'profile'
                      ? 'border-black text-black'
                      : 'border-transparent text-neutral-500 hover:text-black'
                  }`}
                >
                  Profile Photo &amp; Name
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsTab('password')}
                  className={`border-b-2 px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                    settingsTab === 'password'
                      ? 'border-black text-black'
                      : 'border-transparent text-neutral-500 hover:text-black'
                  }`}
                >
                  Password &amp; Reset
                </button>
              </div>

              <div className="p-5">
                {settingsTab === 'profile' ? (
                  <form onSubmit={handleSaveProfile} className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-neutral-200 bg-neutral-50">
                        {photoPreview ? (
                          <img
                            src={photoPreview}
                            alt={displayName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <UserIcon className="h-6 w-6 text-neutral-400" />
                        )}
                      </div>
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
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
                        Display Name
                      </label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                      />
                    </div>

                    {saveMessage && (
                      <p className="text-xs font-semibold text-emerald-700">
                        {saveMessage}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="flex w-full items-center justify-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                    >
                      {savingProfile ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      <span>Save Profile</span>
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <form onSubmit={handleChangePassword} className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
                          New Password
                        </label>
                        <input
                          type="password"
                          required
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className="mt-1 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
                          Confirm New Password
                        </label>
                        <input
                          type="password"
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter new password"
                          className="mt-1 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={passwordLoading}
                        className="flex w-full items-center justify-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                      >
                        {passwordLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <KeyRound className="h-3.5 w-3.5" />
                        )}
                        <span>Update Password</span>
                      </button>
                    </form>

                    <div className="border-t border-neutral-200 pt-3 text-center">
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        disabled={passwordLoading}
                        className="text-xs font-semibold text-neutral-600 underline underline-offset-4 hover:text-black cursor-pointer"
                      >
                        Forgot Password? Send Reset Email to {user.email}
                      </button>
                    </div>

                    {passwordErr && (
                      <p className="text-xs font-medium text-red-600">{passwordErr}</p>
                    )}
                    {passwordMsg && (
                      <p className="text-xs font-semibold text-emerald-700">
                        {passwordMsg}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
