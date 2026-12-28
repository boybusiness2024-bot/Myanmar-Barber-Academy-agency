import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Briefcase,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  Save,
  User as UserIcon,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../contexts/AuthContext';
import { uploadFileToR2 } from '../lib/r2';
import {
  subscribeUserApplication,
  updateApplication,
  upsertUserProfile,
} from '../lib/store';
import type { ApplicationRecord } from '../types';

function formatDateTime(iso: string) {
  try {
    return new Date(iso).toLocaleString('my-MM', {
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
  const { user, loading, refreshUserProfile } = useAuth();
  const [myApp, setMyApp] = useState<ApplicationRecord | null>(null);
  const [appLoading, setAppLoading] = useState(true);

  const [displayName, setDisplayName] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');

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

      // Also keep application profile photo in sync if user already applied
      if (myApp && nextPhotoUrl && nextPhotoUrl !== myApp.profilePhotoUrl) {
        await updateApplication(user.uid, { profilePhotoUrl: nextPhotoUrl });
      }

      await refreshUserProfile();
      setPhotoFile(null);
      setSaveMessage('Profile အချက်အလက်များ သိမ်းဆည်းပြီးပါပြီ။');
    } finally {
      setSavingProfile(false);
    }
  };

  const renderStatusBadge = (status: ApplicationRecord['status']) => {
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black px-3.5 py-1 text-xs font-semibold text-white">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Admin မှ Approve ပြုလုပ်ပြီးပါပြီ
          </span>
        );
      case 'interview':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black px-3.5 py-1 text-xs font-semibold text-white">
            <Bell className="h-3.5 w-3.5" />
            Interview ရှိပါသည်
          </span>
        );
      case 'placed':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3.5 py-1 text-xs font-semibold text-white">
            <Briefcase className="h-3.5 w-3.5" />
            အလုပ်ချိတ်ဆက်ပြီးစီးပါပြီ
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-neutral-100 px-3.5 py-1 text-xs font-semibold text-neutral-700">
            လျှောက်လွှာ မအောင်မြင်ပါ
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-neutral-50 px-3.5 py-1 text-xs font-semibold text-neutral-700">
            <Clock className="h-3.5 w-3.5" />
            Admin စစ်ဆေးနေဆဲ (Approve မပြုသေးပါ)
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-white text-black">
      <Navbar />

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {loading || appLoading ? (
          <div className="flex justify-center py-24">
            <Loader2 className="h-7 w-7 animate-spin text-black" />
          </div>
        ) : !user ? (
          <div className="rounded-2xl border border-neutral-200 p-10 text-center">
            <p className="text-sm text-neutral-600">
              ကိုယ်ပိုင် Profile ကြည့်ရှုရန် Gmail ဖြင့် လော့ဂ်အင်ဝင်ပါ။
            </p>
            <Link
              to="/apply"
              className="mt-5 inline-flex rounded-full bg-black px-6 py-3 text-sm font-semibold text-white hover:bg-neutral-800"
            >
              Gmail ဖြင့် ဝင်ရန်
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Private Interview Notification Card (ONLY visible to this user) */}
            {myApp?.interview && (
              <section className="rounded-2xl border-2 border-black bg-neutral-50 p-6">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black text-white">
                    <Bell className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                      ကိုယ်ပိုင် အကြောင်းကြားစာ
                    </div>
                    <h2 className="mt-0.5 text-xl font-bold text-black">
                      Interview ရှိပါသည်
                    </h2>
                    <p className="mt-1 text-xs text-neutral-600">
                      သင်၏ အလုပ်လျှောက်လွှာအတွက် အောက်ပါ ဆိုင်/ကုမ္ပဏီတွင် Interview ချိန်းဆိုထားပါသည်။
                    </p>

                    <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-2">
                      <div>
                        <div className="text-[11px] font-medium text-neutral-500">
                          ကုမ္ပဏီ / ဆိုင်အမည်
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-black">
                          {myApp.interview.companyName}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-medium text-neutral-500">
                          ရာထူး (Position)
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-black">
                          {myApp.interview.position}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-medium text-neutral-500">
                          Interview နေ့ရက်
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-black">
                          <Calendar className="h-3.5 w-3.5" />
                          {myApp.interview.date}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-medium text-neutral-500">
                          Interview အချိန်
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-black">
                          <Clock className="h-3.5 w-3.5" />
                          {myApp.interview.startTime} – {myApp.interview.endTime}
                        </div>
                      </div>
                      {myApp.interview.notes && (
                        <div className="sm:col-span-2 border-t border-neutral-100 pt-2.5">
                          <div className="text-[11px] font-medium text-neutral-500">
                            ထပ်ဆောင်းမှတ်ချက် / လိပ်စာ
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

            {/* Personal Profile Settings */}
            <section className="rounded-2xl border border-neutral-200 bg-white p-6">
              <h2 className="text-lg font-bold text-black">ကိုယ်ပိုင် Profile</h2>
              <p className="mt-1 text-xs text-neutral-500">
                Profile ပုံနှင့် အမည်ကို စိတ်ကြိုက် ပြင်ဆင်နိုင်ပါသည်။
              </p>

              <form onSubmit={handleSaveProfile} className="mt-5 space-y-5">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                  <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-neutral-300 bg-neutral-50">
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
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-black px-4 py-1.5 text-xs font-semibold text-black hover:bg-neutral-50">
                        <Camera className="h-3.5 w-3.5" />
                        <span>Profile ပုံပြောင်းမည်</span>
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
                      <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                        <Mail className="h-3.5 w-3.5" />
                        {user.email}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="အမည်"
                        className="flex-1 rounded-xl border border-neutral-300 px-3.5 py-2 text-sm text-black focus:border-black focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-black px-5 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                      >
                        {savingProfile ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        <span>သိမ်းမည်</span>
                      </button>
                    </div>
                  </div>
                </div>
                {saveMessage && (
                  <p className="text-xs font-medium text-emerald-700">{saveMessage}</p>
                )}
              </form>
            </section>

            {/* Submitted Application Status & Details */}
            <section className="rounded-2xl border border-neutral-200 bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-black">
                    ကျွန်ုပ်၏ အလုပ်လျှောက်လွှာ အခြေအနေ
                  </h2>
                  {myApp && (
                    <p className="mt-1 text-xs text-neutral-500">
                      လျှောက်ထားခဲ့သည့်အချိန်: {formatDateTime(myApp.submittedAt)}
                    </p>
                  )}
                </div>
                {myApp && renderStatusBadge(myApp.status)}
              </div>

              {!myApp ? (
                <div className="py-10 text-center">
                  <FileText className="mx-auto h-8 w-8 text-neutral-300" />
                  <p className="mt-3 text-sm text-neutral-600">
                    သင်သည် အလုပ်လျှောက်လွှာ Form မဖြည့်သွင်းရသေးပါ။
                  </p>
                  <Link
                    to="/apply"
                    className="mt-4 inline-flex rounded-full bg-black px-6 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800"
                  >
                    Form ဖြည့်ရန် နှိပ်ပါ
                  </Link>
                </div>
              ) : (
                <div className="mt-5 space-y-5">
                  {myApp.approvedAt && (
                    <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs text-neutral-700">
                      <strong>Admin အတည်ပြုချက်:</strong> Form ကို Admin က လက်ခံရရှိပါပြီ ({formatDateTime(myApp.approvedAt)})
                    </div>
                  )}

                  <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
                    {Object.entries(myApp.answers).map(([fieldId, value]) => {
                      const label = myApp.answerLabels?.[fieldId] || fieldId;
                      const isFile =
                        myApp.answerTypes?.[fieldId] === 'file' ||
                        value.startsWith('http') ||
                        value.startsWith('data:');

                      return (
                        <div
                          key={fieldId}
                          className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:justify-between"
                        >
                          <span className="text-xs font-medium text-neutral-500 sm:w-2/5">
                            {label}
                          </span>
                          <div className="text-sm font-medium text-black sm:w-3/5 sm:text-right">
                            {isFile && value ? (
                              <a
                                href={value}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 underline underline-offset-4 hover:opacity-70"
                              >
                                <span>ဖိုင် / ပုံ ကြည့်ရန်</span>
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
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
