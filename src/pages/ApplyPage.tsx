import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ban,
  Camera,
  CheckCircle2,
  ChevronDown,
  FileText,
  FileUp,
  KeyRound,
  Loader2,
  Lock,
  Send,
  UserCheck,
  X,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../contexts/AuthContext';
import { useUi } from '../contexts/UiPreferencesContext';
import { uploadFileToR2 } from '../lib/r2';
import { toSafeErrorMessage } from '../lib/errors';
import {
  DEFAULT_SITE_SETTINGS,
  subscribeFormFields,
  subscribeSiteSettings,
  subscribeUserApplication,
  submitApplication,
  upsertUserProfile,
} from '../lib/store';
import type {
  ApplicationRecord,
  FormField,
  FormFieldType,
  SiteSettings,
} from '../types';

export function ApplyPage() {
  const {
    user,
    loading,
    signInWithGoogle,
    signInWithEmailPassword,
    requestUserPasswordReset,
    refreshUserProfile,
  } = useAuth();
  const { t } = useUi();
  const [fields, setFields] = useState<FormField[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [existingApp, setExistingApp] = useState<ApplicationRecord | null>(null);
  const [checkingExisting, setCheckingExisting] = useState(true);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [profilePhotoFile, setProfilePhotoFile] = useState<File | null>(null);
  const [profilePhotoPreview, setProfilePhotoPreview] = useState<string>('');
  const [fileUploads, setFileUploads] = useState<Record<string, File>>({});

  // Terms & Conditions Pop-up Modal state
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const termsScrollRef = useRef<HTMLDivElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [error, setError] = useState('');
  const [infoNotice, setInfoNotice] = useState('');

  // Optional Email/Password & Forgot Password login
  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const unsubFields = subscribeFormFields(setFields);
    const unsubSite = subscribeSiteSettings(setSiteSettings);
    return () => {
      unsubFields();
      unsubSite();
    };
  }, []);

  // If the terms text fits without scrolling, unlock immediately after render
  useEffect(() => {
    if (!showTermsModal) return;
    const el = termsScrollRef.current;
    if (!el) return;
    const checkScroll = () => {
      if (el.scrollHeight <= el.clientHeight + 8) {
        setHasScrolledToBottom(true);
      }
    };
    const timer = window.setTimeout(checkScroll, 60);
    return () => window.clearTimeout(timer);
  }, [showTermsModal, siteSettings.termsText]);

  useEffect(() => {
    if (!user) {
      setExistingApp(null);
      setCheckingExisting(false);
      return;
    }
    setCheckingExisting(true);
    return subscribeUserApplication(user.uid, (app) => {
      setExistingApp(app);
      setCheckingExisting(false);
    });
  }, [user]);

  useEffect(() => {
    if (user?.photoUrl && !profilePhotoPreview) {
      setProfilePhotoPreview(user.photoUrl);
    }
  }, [user, profilePhotoPreview]);

  const handleGoogleSignIn = async () => {
    setError('');
    setInfoNotice('');
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error. Unable to sign in.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoNotice('');
    setSigningIn(true);
    try {
      await signInWithEmailPassword(loginEmail, loginPassword);
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim()) {
      setError('Please enter your email address first.');
      return;
    }
    setError('');
    setInfoNotice('');
    setSigningIn(true);
    try {
      await requestUserPasswordReset(loginEmail);
      setInfoNotice('Password reset instructions have been sent to your email.');
      setShowForgot(false);
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error. Unable to send reset email.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleProfilePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfilePhotoFile(file);
    setProfilePhotoPreview(URL.createObjectURL(file));
  };

  const handleOpenTerms = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');

    if (user.banned) {
      setError('Your account has been restricted from submitting applications.');
      return;
    }

    if (!profilePhotoFile && !profilePhotoPreview) {
      setError('Profile Photo is required. Please upload your profile photo before submitting.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Strict validation: ALL fields (text, select, photo/file) must be completed before submitting
    const missingFields: string[] = [];
    for (const f of fields) {
      if (f.type === 'file') {
        if (!fileUploads[f.id] && !answers[f.id]) {
          missingFields.push(f.label);
        }
      } else if (!answers[f.id]?.trim()) {
        missingFields.push(f.label);
      }
    }

    if (missingFields.length > 0) {
      setError(
        `All fields are mandatory. Please complete: ${missingFields.join(', ')}.`
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setHasScrolledToBottom(false);
    setAgreedToTerms(false);
    setShowTermsModal(true);
  };

  const handleTermsScroll = () => {
    const el = termsScrollRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 10) {
      setHasScrolledToBottom(true);
    }
  };

  const performFinalSubmit = async () => {
    if (!user || !hasScrolledToBottom || !agreedToTerms) return;
    setError('');
    setSubmitting(true);
    try {
      let finalPhotoUrl = profilePhotoPreview;
      if (profilePhotoFile) {
        finalPhotoUrl = await uploadFileToR2(profilePhotoFile, 'profiles');
      }

      const finalAnswers: Record<string, string> = { ...answers };
      const answerLabels: Record<string, string> = {};
      const answerTypes: Record<string, FormFieldType> = {};

      for (const f of fields) {
        answerLabels[f.id] = f.label;
        answerTypes[f.id] = f.type;
        if (f.type === 'file' && fileUploads[f.id]) {
          finalAnswers[f.id] = await uploadFileToR2(
            fileUploads[f.id],
            'attachments'
          );
        }
      }

      const nameField =
        fields.find((f) => f.systemKey === 'fullName') ||
        fields.find((f) => f.label.toLowerCase().includes('name')) ||
        fields[0];
      const phoneField =
        fields.find((f) => f.systemKey === 'phone') ||
        fields.find((f) => f.type === 'tel' || f.label.toLowerCase().includes('phone'));

      const applicantName =
        (nameField ? finalAnswers[nameField.id]?.trim() : '') ||
        user.displayName;
      const phone =
        (phoneField ? finalAnswers[phoneField.id]?.trim() : '') || '-';

      const record: ApplicationRecord = {
        id: user.uid,
        uid: user.uid,
        email: user.email,
        applicantName,
        phone,
        profilePhotoUrl: finalPhotoUrl,
        answers: finalAnswers,
        answerLabels,
        answerTypes,
        status: 'pending',
        grade: null,
        submittedAt: new Date().toISOString(),
      };

      await submitApplication(record);

      await upsertUserProfile({
        ...user,
        displayName: applicantName || user.displayName,
        photoUrl: finalPhotoUrl || user.photoUrl,
        updatedAt: new Date().toISOString(),
      });
      await refreshUserProfile();

      setShowTermsModal(false);
      setSubmittedSuccess(true);
    } catch (err) {
      setShowTermsModal(false);
      setError(
        toSafeErrorMessage(err, 'Connection error while submitting your application. Please try again.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mba-page-shell min-h-screen bg-white text-black">
      <Navbar showBack backTo="/" backLabel={t('common.home')} />

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        {loading || checkingExisting ? (
          <div className="flex flex-col items-center justify-center py-24 text-neutral-500">
            <Loader2 className="h-7 w-7 animate-spin text-black" />
            <p className="mt-3 text-sm font-medium">{t('common.loading')}</p>
          </div>
        ) : !user ? (
          /* Step 1: Easy Gmail Sign-In Gate */
          <div className="card-elevated mx-auto max-w-md rounded-2xl p-6 text-center sm:p-8 animate-fade-in">
            <div className="icon-3d mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="mt-5 text-xl font-extrabold text-black">{t('apply.signInTitle')}</h1>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              {t('apply.signInDesc')}
            </p>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}
            {infoNotice && (
              <div className="mt-4 rounded-xl border border-black bg-neutral-50 px-3.5 py-2.5 text-xs font-medium text-black">
                {infoNotice}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="mt-6 flex w-full items-center justify-center gap-3 rounded-full bg-black px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-neutral-800 disabled:opacity-50 transition-all cursor-pointer"
            >
              {signingIn ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.47-1.72 4.31-5.27 4.31-3.17 0-5.76-2.62-5.76-5.86s2.59-5.86 5.76-5.86c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.14 14.69 3.2 12.17 3.2 7.18 3.2 3.14 7.25 3.14 12.53s4.04 9.33 9.03 9.33c5.21 0 8.67-3.66 8.67-8.82 0-.59-.07-1.3-.19-1.94z"
                  />
                </svg>
              )}
              <span>{t('apply.continueGoogle')}</span>
            </button>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-neutral-200" />
              <button
                type="button"
                onClick={() => {
                  setShowEmailLogin(!showEmailLogin);
                  setShowForgot(false);
                }}
                className="text-[11px] font-semibold text-neutral-500 hover:text-black cursor-pointer"
              >
                {showEmailLogin ? t('apply.hideEmail') : t('apply.useEmail')}
              </button>
              <div className="h-px flex-1 bg-neutral-200" />
            </div>

            {showEmailLogin && !showForgot && (
              <form onSubmit={handleEmailSignIn} className="space-y-3 text-left">
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                />
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                />
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowForgot(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-black cursor-pointer"
                  >
                    <KeyRound className="h-3 w-3" />
                    Forgot password?
                  </button>
                  <button
                    type="submit"
                    disabled={signingIn}
                    className="rounded-full border border-black bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-black hover:text-white transition-colors cursor-pointer"
                  >
                    Sign In
                  </button>
                </div>
              </form>
            )}

            {showForgot && (
              <form onSubmit={handleForgotPassword} className="space-y-3 text-left">
                <p className="text-xs text-neutral-600">
                  Enter your email address and we will send you a password reset link.
                </p>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="your.email@gmail.com"
                  className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                />
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowForgot(false)}
                    className="text-xs text-neutral-500 hover:text-black cursor-pointer"
                  >
                    ← Back
                  </button>
                  <button
                    type="submit"
                    disabled={signingIn}
                    className="rounded-full bg-black px-5 py-2 text-xs font-semibold text-white hover:bg-neutral-800 cursor-pointer"
                  >
                    Send Reset Email
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : user.banned || existingApp?.banned ? (
          /* Banned User Notice */
          <div className="card-elevated mx-auto max-w-md rounded-2xl border-red-200 p-8 text-center animate-fade-in">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-700">
              <Ban className="h-6 w-6" />
            </div>
            <h1 className="mt-5 text-xl font-bold text-red-900">Account Suspended</h1>
            <p className="mt-2 text-sm text-neutral-600">
              Your account has been suspended by administration.
            </p>
            {(existingApp?.banReason || user.banReason) && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-left text-xs text-red-900">
                <strong>Suspension Reason:</strong>{' '}
                {existingApp?.banReason || user.banReason}
              </div>
            )}
            <Link
              to="/profile"
              className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-black px-6 py-3 text-xs font-semibold text-white hover:bg-neutral-800"
            >
              View My Profile Notice
            </Link>
          </div>
        ) : submittedSuccess ? (
          /* Submission Confirmation */
          <div className="card-elevated mx-auto max-w-md rounded-2xl border-black p-8 text-center animate-scale-in">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-black text-white">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h1 className="mt-5 text-2xl font-bold text-black">
              {t('apply.submittedTitle')}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600">
              Your CV details have been sent to our recruitment team. You will receive an email at{' '}
              <strong className="text-black">{user.email}</strong> once your CV is accepted, and you can track all 3 stages in your Profile.
            </p>
            <div className="mt-7 flex flex-col gap-3">
              <Link
                to="/profile"
                className="w-full rounded-full bg-black px-6 py-3.5 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors"
              >
                Go to My Profile & Status
              </Link>
              <Link
                to="/"
                className="w-full rounded-full border border-neutral-300 px-6 py-3 text-sm font-semibold text-black hover:border-black transition-colors"
              >
                Back to Home
              </Link>
            </div>
          </div>
        ) : existingApp ? (
          /* Already Submitted */
          <div className="card-elevated mx-auto max-w-md rounded-2xl p-8 text-center animate-fade-in">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-black">
              <UserCheck className="h-6 w-6" />
            </div>
            <h1 className="mt-5 text-xl font-bold text-black">
              {t('apply.alreadySubmitted')}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              You have already submitted an application using <strong>{user.email}</strong>. Each Gmail account is limited to one application.
            </p>
            <Link
              to="/profile"
              className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-black px-6 py-3.5 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors"
            >
              View My Application & Status
            </Link>
          </div>
        ) : (
          /* Dynamic Application Form */
          <div className="animate-fade-in">
            <div className="mb-7 border-b border-neutral-200 pb-5">
              <div className="text-[11px] font-bold uppercase tracking-widest text-neutral-400">
                Myanmar Barber Academy
              </div>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-black">
                {t('apply.formTitle')}
              </h1>
              <p className="mt-1.5 text-xs text-neutral-600">
                Signed in as <span className="font-semibold text-black">{user.email}</span>
              </p>
            </div>

            {error && (
              <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleOpenTerms} className="space-y-6">
              {/* Profile Photo Upload */}
              <div className="card-elevated rounded-2xl p-5">
                <label className="block text-sm font-bold text-black">
                  Profile Photo <span className="text-red-600">*</span>
                </label>
                <p className="mt-1 text-xs text-neutral-500">
                  Upload a clear, recent portrait photo of yourself.
                </p>

                <div className="mt-4 flex items-center gap-5">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-neutral-200 bg-neutral-50">
                    {profilePhotoPreview ? (
                      <img
                        src={profilePhotoPreview}
                        alt="Profile Preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Camera className="h-6 w-6 text-neutral-400" />
                    )}
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-black bg-white px-4 py-2.5 text-xs font-semibold text-black hover:bg-black hover:text-white transition-colors">
                    <FileUp className="h-3.5 w-3.5" />
                    <span>{profilePhotoPreview ? 'Change Photo' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProfilePhotoChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Dynamic Form Fields — All fields strictly mandatory */}
              <div className="card-elevated space-y-5 rounded-2xl p-5 sm:p-6">
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs font-medium text-neutral-700">
                  All fields and photos marked with <span className="font-bold text-red-600">*</span> are mandatory and must be completed before submitting.
                </div>
                {fields.map((field) => (
                  <div key={field.id} className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
                      {field.label} <span className="text-red-600">*</span>
                    </label>

                    {field.type === 'textarea' ? (
                      <textarea
                        rows={4}
                        required
                        placeholder={field.placeholder || ''}
                        value={answers[field.id] || ''}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [field.id]: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-black placeholder:text-neutral-400 focus:border-black focus:outline-none"
                      />
                    ) : field.type === 'select' ? (
                      <select
                        required
                        value={answers[field.id] || ''}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [field.id]: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-black focus:border-black focus:outline-none"
                      >
                        <option value="">-- Select an option --</option>
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : field.type === 'file' ? (
                      <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50/50 p-4">
                        <label className="flex cursor-pointer items-center justify-between gap-3">
                          <span className="truncate text-xs text-neutral-600">
                            {fileUploads[field.id]?.name ||
                              'Required: Choose an image or PDF file (max 10MB)'}
                          </span>
                          <span className="shrink-0 rounded-full border border-black bg-white px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-black hover:text-white transition-colors">
                            Choose File
                          </span>
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                setFileUploads((prev) => ({ ...prev, [field.id]: f }));
                              }
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                    ) : (
                      <input
                        type={field.type}
                        required
                        placeholder={field.placeholder || ''}
                        value={answers[field.id] || ''}
                        onChange={(e) =>
                          setAnswers((prev) => ({
                            ...prev,
                            [field.id]: e.target.value,
                          }))
                        }
                        className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-black placeholder:text-neutral-400 focus:border-black focus:outline-none"
                      />
                    )}
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-black px-6 py-4 text-sm font-semibold text-white shadow-md shadow-black/10 hover:bg-neutral-800 disabled:opacity-50 transition-all cursor-pointer"
              >
                <Send className="h-4 w-4" />
                <span>Submit CV Application</span>
              </button>
            </form>

            {/* Terms & Conditions Scroll-to-Bottom Pop-up Modal */}
            {showTermsModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
                <div className="animate-scale-in flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl">
                  <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-black text-white">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div>
                        <h2 className="text-sm font-extrabold text-black">
                          {siteSettings.termsTitle || 'Applicant Terms & Conditions'}
                        </h2>
                        <p className="text-[11px] text-neutral-500">
                          Read and scroll to the bottom to continue
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowTermsModal(false)}
                      className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-black cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Scrollable Terms Box */}
                  <div
                    ref={termsScrollRef}
                    onScroll={handleTermsScroll}
                    className="max-h-72 overflow-y-auto bg-neutral-50/70 px-5 py-4 text-xs leading-relaxed text-neutral-800 whitespace-pre-wrap"
                  >
                    {siteSettings.termsText || DEFAULT_SITE_SETTINGS.termsText}
                  </div>

                  {/* Scroll Indicator + Acknowledgement Checkbox + Confirm */}
                  <div className="border-t border-neutral-200 bg-white p-5 space-y-4">
                    {!hasScrolledToBottom && (
                      <div className="flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-[11px] font-semibold text-neutral-600">
                        <ChevronDown className="h-3.5 w-3.5 animate-bounce" />
                        <span>Please scroll down to the bottom to read all terms first</span>
                      </div>
                    )}

                    <label
                      className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                        hasScrolledToBottom
                          ? 'cursor-pointer border-neutral-300 bg-white hover:border-black'
                          : 'cursor-not-allowed border-neutral-200 bg-neutral-100 opacity-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={!hasScrolledToBottom}
                        checked={agreedToTerms}
                        onChange={(e) => setAgreedToTerms(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-black"
                      />
                      <span className="text-xs font-semibold text-black">
                        I have read, understood, and agree to all Terms &amp; Conditions above.
                      </span>
                    </label>

                    <div className="flex items-center justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => setShowTermsModal(false)}
                        className="rounded-full border border-neutral-300 px-5 py-2.5 text-xs font-semibold text-neutral-700 hover:border-black hover:text-black cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={!hasScrolledToBottom || !agreedToTerms || submitting}
                        onClick={performFinalSubmit}
                        className="inline-flex items-center gap-2 rounded-full bg-black px-6 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40 transition-colors cursor-pointer"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Submitting...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Confirm &amp; Submit</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
