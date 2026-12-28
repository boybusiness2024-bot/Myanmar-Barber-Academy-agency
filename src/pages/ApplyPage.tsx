import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  FileUp,
  Loader2,
  Lock,
  Send,
  UserCheck,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../contexts/AuthContext';
import { isFirebaseConfigured } from '../lib/firebase';
import { uploadFileToR2 } from '../lib/r2';
import {
  subscribeFormFields,
  subscribeUserApplication,
  submitApplication,
  upsertUserProfile,
} from '../lib/store';
import type { ApplicationRecord, FormField, FormFieldType } from '../types';

export function ApplyPage() {
  const { user, loading, signInWithGoogle, signInPreviewUser, refreshUserProfile } =
    useAuth();
  const [fields, setFields] = useState<FormField[]>([]);
  const [existingApp, setExistingApp] = useState<ApplicationRecord | null>(null);
  const [checkingExisting, setCheckingExisting] = useState(true);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [profilePhotoFile, setProfilePhotoFile] = useState<File | null>(null);
  const [profilePhotoPreview, setProfilePhotoPreview] = useState<string>('');
  const [fileUploads, setFileUploads] = useState<Record<string, File>>({});

  const [submitting, setSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [error, setError] = useState('');

  // Preview login inputs (only used if Firebase .env is not set yet)
  const [previewEmail, setPreviewEmail] = useState('');
  const [previewName, setPreviewName] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    return subscribeFormFields(setFields);
  }, []);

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
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google ဖြင့် ဝင်ရောက်ရာတွင် အမှားအယွင်း ဖြစ်ပေါ်ခဲ့ပါသည်။'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handlePreviewSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewEmail.trim() || !previewEmail.includes('@')) {
      setError('မှန်ကန်သော Gmail လိပ်စာ ထည့်သွင်းပါ။');
      return;
    }
    setError('');
    setSigningIn(true);
    try {
      await signInPreviewUser(previewEmail, previewName);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError('');

    if (!profilePhotoFile && !profilePhotoPreview) {
      setError('ကျေးဇူးပြု၍ ကိုယ်ပိုင် Profile ပုံ တင်ပေးပါ။');
      return;
    }

    // Validate required dynamic fields
    for (const f of fields) {
      if (f.required) {
        if (f.type === 'file') {
          if (!fileUploads[f.id] && !answers[f.id]) {
            setError(`"${f.label}" ဖိုင်ကို တင်ပေးပါ။`);
            return;
          }
        } else if (!answers[f.id]?.trim()) {
          setError(`"${f.label}" ကို ဖြည့်သွင်းပေးပါ။`);
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      // 1. Upload profile photo to Cloudflare R2
      let finalPhotoUrl = profilePhotoPreview;
      if (profilePhotoFile) {
        finalPhotoUrl = await uploadFileToR2(profilePhotoFile, 'profiles');
      }

      // 2. Upload any file fields to Cloudflare R2
      const finalAnswers: Record<string, string> = { ...answers };
      const answerLabels: Record<string, string> = {};
      const answerTypes: Record<string, FormFieldType> = {};

      for (const f of fields) {
        answerLabels[f.id] = f.label;
        answerTypes[f.id] = f.type;
        if (f.type === 'file' && fileUploads[f.id]) {
          const uploadedUrl = await uploadFileToR2(
            fileUploads[f.id],
            'attachments'
          );
          finalAnswers[f.id] = uploadedUrl;
        }
      }

      // Extract Applicant Name & Phone cleanly for Admin summary view
      const nameField =
        fields.find((f) => f.systemKey === 'fullName') ||
        fields.find((f) => f.label.includes('အမည်') || f.label.toLowerCase().includes('name')) ||
        fields[0];
      const phoneField =
        fields.find((f) => f.systemKey === 'phone') ||
        fields.find((f) => f.type === 'tel' || f.label.includes('ဖုန်း'));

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

      // Keep user profile photo & display name synced
      await upsertUserProfile({
        ...user,
        displayName: applicantName || user.displayName,
        photoUrl: finalPhotoUrl || user.photoUrl,
        updatedAt: new Date().toISOString(),
      });
      await refreshUserProfile();

      setSubmittedSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'အချက်အလက် ပေးပို့ရာတွင် အမှားအယွင်း ဖြစ်ပေါ်ခဲ့ပါသည်။'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-black">
      <Navbar />

      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        {loading || checkingExisting ? (
          <div className="flex flex-col items-center justify-center py-24 text-neutral-500">
            <Loader2 className="h-7 w-7 animate-spin text-black" />
            <p className="mt-3 text-sm">ခဏစောင့်ပါ...</p>
          </div>
        ) : !user ? (
          /* Step 1: Gmail Login Gate */
          <div className="mx-auto max-w-md rounded-2xl border border-neutral-200 bg-white p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-neutral-200 bg-neutral-50">
              <Lock className="h-5 w-5 text-black" />
            </div>
            <h1 className="mt-5 text-xl font-bold text-black">
              Gmail ဖြင့် လော့ဂ်အင်ဝင်ပါ
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              အလုပ်လျှောက်လွှာ Form ဖြည့်ရန်အတွက် မိမိ၏ Gmail အကောင့်ဖြင့် ဝင်ရောက်ရန် လိုအပ်ပါသည်။
              Gmail အကောင့်တစ်ခုလျှင် Form တစ်စောင်သာ တင်သွင်းနိုင်ပါသည်။
            </p>

            {error && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            {isFirebaseConfigured ? (
              <button
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="mt-6 flex w-full items-center justify-center gap-3 rounded-full bg-black px-6 py-3.5 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 transition-colors cursor-pointer"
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
                <span>Google (Gmail) ဖြင့် ဆက်လက်လုပ်ဆောင်မည်</span>
              </button>
            ) : (
              <form onSubmit={handlePreviewSignIn} className="mt-6 space-y-3 text-left">
                <div>
                  <label className="block text-xs font-medium text-neutral-700">
                    Gmail လိပ်စာ (Preview စမ်းသပ်ရန်)
                  </label>
                  <input
                    type="email"
                    required
                    value={previewEmail}
                    onChange={(e) => setPreviewEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700">
                    အမည်
                  </label>
                  <input
                    type="text"
                    required
                    value={previewName}
                    onChange={(e) => setPreviewName(e.target.value)}
                    placeholder="ဥပမာ - မောင်မောင်"
                    className="mt-1 w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={signingIn}
                  className="mt-2 w-full rounded-full bg-black px-6 py-3 text-sm font-semibold text-white hover:bg-neutral-800 cursor-pointer"
                >
                  Gmail ဖြင့် ဝင်မည် (Preview Mode)
                </button>
              </form>
            )}
          </div>
        ) : submittedSuccess ? (
          /* Success Screen after submission */
          <div className="mx-auto max-w-md rounded-2xl border border-black bg-white p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-black text-white">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h1 className="mt-5 text-2xl font-bold text-black">
              အချက်အလက် ပေးပို့ပြီးပါပြီ
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600">
              သင်၏ အလုပ်လျှောက်လွှာကို Admin ထံသို့ အောင်မြင်စွာ ပေးပို့ပြီးပါပြီ။
              Admin မှ Approve ပေးပြီးပါက သင်၏ Gmail ({user.email}) သို့ အကြောင်းကြားစာ
              ပေးပို့မည်ဖြစ်ပြီး Profile စာမျက်နှာတွင်လည်း အခြေအနေကို အချိန်မရွေး ကြည့်ရှုနိုင်ပါသည်။
            </p>
            <div className="mt-7 flex flex-col gap-3">
              <Link
                to="/profile"
                className="w-full rounded-full bg-black px-6 py-3.5 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors"
              >
                ကျွန်ုပ်၏ Profile နှင့် အခြေအနေ ကြည့်မည်
              </Link>
              <Link
                to="/"
                className="w-full rounded-full border border-neutral-300 px-6 py-3 text-sm font-medium text-black hover:border-black transition-colors"
              >
                ပင်မစာမျက်နှာသို့ ပြန်သွားမည်
              </Link>
            </div>
          </div>
        ) : existingApp ? (
          /* Already submitted (1 Gmail = 1 Form enforcement) */
          <div className="mx-auto max-w-md rounded-2xl border border-neutral-200 bg-white p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-black">
              <UserCheck className="h-6 w-6" />
            </div>
            <h1 className="mt-5 text-xl font-bold text-black">
              Form တင်သွင်းပြီးသား ဖြစ်ပါသည်
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              <strong>{user.email}</strong> ဖြင့် အလုပ်လျှောက်လွှာ Form တစ်စောင် တင်သွင်းထားပြီး
              ဖြစ်ပါသည်။ Gmail အကောင့်တစ်ခုလျှင် Form တစ်ခုသာ ဖြည့်သွင်းနိုင်ပါသည်။
            </p>
            <Link
              to="/profile"
              className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-black px-6 py-3.5 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors"
            >
              ဖြည့်သွင်းထားသော အချက်အလက်များ ကြည့်မည်
            </Link>
          </div>
        ) : (
          /* Dynamic Application Form */
          <div>
            <div className="mb-8 border-b border-neutral-200 pb-6">
              <h1 className="text-2xl font-bold text-black">
                ဘာဘာ အလုပ်လျှောက်လွှာ (CV Form)
              </h1>
              <p className="mt-1.5 text-sm text-neutral-600">
                လျှောက်ထားသူ Gmail: <span className="font-medium text-black">{user.email}</span>
              </p>
            </div>

            {error && (
              <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Mandatory Profile Photo Upload */}
              <div className="rounded-xl border border-neutral-200 p-5">
                <label className="block text-sm font-semibold text-black">
                  ကိုယ်ပိုင် Profile ပုံ <span className="text-red-600">*</span>
                </label>
                <p className="mt-1 text-xs text-neutral-500">
                  သင်၏ မျက်နှာကြည်လင်ပြတ်သားသော ဓာတ်ပုံကို ထည့်သွင်းပေးပါ။
                </p>

                <div className="mt-4 flex items-center gap-5">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-neutral-300 bg-neutral-50">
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
                  <div>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-black bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-50 transition-colors">
                      <FileUp className="h-3.5 w-3.5" />
                      <span>{profilePhotoPreview ? 'ပုံပြောင်းမည်' : 'ပုံရွေးချယ်မည်'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProfilePhotoChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Admin-configured Dynamic Form Fields */}
              {fields.map((field) => (
                <div key={field.id} className="space-y-1.5">
                  <label className="block text-sm font-semibold text-black">
                    {field.label}{' '}
                    {field.required && <span className="text-red-600">*</span>}
                  </label>

                  {field.type === 'textarea' ? (
                    <textarea
                      rows={4}
                      required={field.required}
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
                      required={field.required}
                      value={answers[field.id] || ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [field.id]: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-black focus:border-black focus:outline-none"
                    >
                      <option value="">-- ရွေးချယ်ပါ --</option>
                      {(field.options || []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : field.type === 'file' ? (
                    <div className="rounded-xl border border-dashed border-neutral-300 p-4">
                      <label className="flex cursor-pointer items-center justify-between gap-3">
                        <span className="truncate text-xs text-neutral-600">
                          {fileUploads[field.id]?.name ||
                            'ဖိုင် သို့မဟုတ် ပုံ ရွေးချယ်ပါ (JPG, PNG, PDF)'}
                        </span>
                        <span className="shrink-0 rounded-full border border-neutral-300 px-3 py-1.5 text-xs font-medium text-black hover:border-black">
                          ဖိုင်ရွေးမည်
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
                      required={field.required}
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

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-black px-6 py-4 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>ပေးပို့နေပါသည်...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Confirm — အချက်အလက် ပေးပို့မည်</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
