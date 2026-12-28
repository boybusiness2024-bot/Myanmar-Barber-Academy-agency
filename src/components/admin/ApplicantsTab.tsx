import React, { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Eye,
  Loader2,
  Phone,
  Search,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { sendApprovalEmail } from '../../lib/r2';
import {
  approveApplication,
  assignInterview,
  markApplicantPlaced,
  setApplicantGrade,
} from '../../lib/store';
import type {
  ApplicantGrade,
  ApplicationRecord,
  ApplicationStatus,
} from '../../types';

interface ApplicantsTabProps {
  applications: ApplicationRecord[];
}

const GRADE_TABS: { key: 'ALL' | 'A' | 'B' | 'C' | 'UNASSIGNED'; label: string; desc: string }[] = [
  { key: 'ALL', label: 'အားလုံး', desc: 'လျှောက်ထားသူအားလုံး' },
  { key: 'A', label: 'Grade A', desc: 'အကျွမ်းကျင်ဆုံး' },
  { key: 'B', label: 'Grade B', desc: 'အလယ်အလတ် ကျွမ်းကျင်' },
  { key: 'C', label: 'Grade C', desc: 'အခြေခံ' },
  { key: 'UNASSIGNED', label: 'Grade မသတ်မှတ်ရသေး', desc: 'စစ်ဆေးရန်ကျန်' },
];

export function ApplicantsTab({ applications }: ApplicantsTabProps) {
  const { adminSession, hasPermission } = useAuth();
  const [gradeFilter, setGradeFilter] = useState<'ALL' | 'A' | 'B' | 'C' | 'UNASSIGNED'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ApplicationStatus>('ALL');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ApplicationRecord | null>(null);

  // Action states inside View More modal
  const [approving, setApproving] = useState(false);
  const [grading, setGrading] = useState(false);
  const [sendingInterview, setSendingInterview] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [actionNotice, setActionNotice] = useState('');

  // Interview form state
  const [companyName, setCompanyName] = useState('');
  const [position, setPosition] = useState('');
  const [interviewDate, setInterviewDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    return applications.filter((app) => {
      if (gradeFilter === 'UNASSIGNED' && app.grade !== null) return false;
      if (
        (gradeFilter === 'A' || gradeFilter === 'B' || gradeFilter === 'C') &&
        app.grade !== gradeFilter
      ) {
        return false;
      }
      if (statusFilter !== 'ALL' && app.status !== statusFilter) return false;

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchName = app.applicantName.toLowerCase().includes(q);
        const matchPhone = app.phone.toLowerCase().includes(q);
        const matchEmail = app.email.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchEmail) return false;
      }
      return true;
    });
  }, [applications, gradeFilter, statusFilter, search]);

  const openModal = (app: ApplicationRecord) => {
    setSelected(app);
    setActionNotice('');
    setCompanyName(app.interview?.companyName || '');
    setPosition(app.interview?.position || 'Barber');
    setInterviewDate(app.interview?.date || new Date().toISOString().slice(0, 10));
    setStartTime(app.interview?.startTime || '10:00');
    setEndTime(app.interview?.endTime || '12:00');
    setNotes(app.interview?.notes || '');
  };

  // Keep selected synced with live updates
  const liveSelected = selected
    ? applications.find((a) => a.uid === selected.uid) || selected
    : null;

  const handleApprove = async () => {
    if (!liveSelected) return;
    setApproving(true);
    setActionNotice('');
    try {
      const emailRes = await sendApprovalEmail({
        toEmail: liveSelected.email,
        applicantName: liveSelected.applicantName,
      });
      await approveApplication(liveSelected.uid, emailRes.sent);
      setActionNotice(
        emailRes.sent
          ? `Approve ပြုလုပ်ပြီး ${liveSelected.email} သို့ "Form ကို Admin က လက်ခံရရှိပါပြီ" Mail ပို့ပြီးပါပြီ။`
          : `Approve ပြုလုပ်ပြီးပါပြီ။ (${emailRes.message})`
      );
    } finally {
      setApproving(false);
    }
  };

  const handleSetGrade = async (grade: ApplicantGrade) => {
    if (!liveSelected) return;
    setGrading(true);
    setActionNotice('');
    try {
      await setApplicantGrade(liveSelected.uid, grade);
      setActionNotice(
        grade
          ? `Grade ${grade} အဖြစ် သတ်မှတ်ပြီးပါပြီ။`
          : 'Grade ကို ဖယ်ရှားပြီးပါပြီ။'
      );
    } finally {
      setGrading(false);
    }
  };

  const handleConfirmInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveSelected) return;
    if (!companyName.trim() || !position.trim() || !interviewDate || !startTime || !endTime) {
      setActionNotice('ဆိုင်/ကုမ္ပဏီအမည်၊ Position နှင့် Interview အချိန်အတိအကျ ဖြည့်သွင်းပါ။');
      return;
    }
    setSendingInterview(true);
    setActionNotice('');
    try {
      await assignInterview(liveSelected.uid, {
        companyName: companyName.trim(),
        position: position.trim(),
        date: interviewDate,
        startTime,
        endTime,
        notes: notes.trim(),
        confirmedAt: new Date().toISOString(),
        confirmedBy: adminSession?.displayName || 'Admin',
        readByUser: false,
      });
      setActionNotice(
        `${liveSelected.applicantName} ၏ ကိုယ်ပိုင် Account Interface သို့ "Interview ရှိပါသည်" အကြောင်းကြားစာ ပေးပို့ပြီးပါပြီ။`
      );
    } finally {
      setSendingInterview(false);
    }
  };

  const handleMarkPlaced = async () => {
    if (!liveSelected) return;
    setPlacing(true);
    setActionNotice('');
    try {
      await markApplicantPlaced(
        liveSelected.uid,
        companyName.trim() || liveSelected.interview?.companyName
      );
      setActionNotice('အလုပ်ချိတ်ဆက်ပြီးစီး (Placed) အဖြစ် မှတ်တမ်းတင်ပြီးပါပြီ။');
    } finally {
      setPlacing(false);
    }
  };

  const countByGrade = (key: 'ALL' | 'A' | 'B' | 'C' | 'UNASSIGNED') => {
    if (key === 'ALL') return applications.length;
    if (key === 'UNASSIGNED') return applications.filter((a) => !a.grade).length;
    return applications.filter((a) => a.grade === key).length;
  };

  const statusLabel = (s: ApplicationStatus) => {
    switch (s) {
      case 'pending':
        return 'Pending';
      case 'approved':
        return 'Approved';
      case 'interview':
        return 'Interview';
      case 'placed':
        return 'Placed (ပြီးစီး)';
      case 'rejected':
        return 'Rejected';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-black">အလုပ်လျှောက်ထားသူများ စာရင်း</h2>
        <p className="mt-1 text-xs text-neutral-500">
          နာမည်၊ ဖုန်းနံပါတ်နှင့် Profile ပုံဖြင့် အလွယ်တကူ ရှာဖွေနိုင်ပြီး View More နှိပ်၍ အချက်အလက်အပြည့်အစုံနှင့် Grade A/B/C ခွဲခြားနိုင်ပါသည်။
        </p>
      </div>

      {/* Grade A / B / C Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {GRADE_TABS.map((tab) => {
          const active = gradeFilter === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setGradeFilter(tab.key)}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'border-black bg-black text-white'
                  : 'border-neutral-300 bg-white text-black hover:border-black'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  active ? 'bg-white/20 text-white' : 'bg-neutral-100 text-neutral-700'
                }`}
              >
                {countByGrade(tab.key)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Status Filter */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="နာမည်၊ ဖုန်းနံပါတ် သို့မဟုတ် Gmail ဖြင့် ရှာရန်..."
            className="w-full rounded-xl border border-neutral-300 bg-white py-2.5 pl-10 pr-4 text-sm text-black focus:border-black focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ApplicationStatus)}
          className="rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm text-black focus:border-black focus:outline-none"
        >
          <option value="ALL">Status အားလုံး</option>
          <option value="pending">Pending (စောင့်ဆိုင်းဆဲ)</option>
          <option value="approved">Approved (လက်ခံပြီး)</option>
          <option value="interview">Interview (ချိန်းဆိုပြီး)</option>
          <option value="placed">Placed (အလုပ်ရပြီး)</option>
        </select>
      </div>

      {/* Scannable List: Profile Photo, Name, Phone Number + View More */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 p-12 text-center text-sm text-neutral-500">
          ရှာဖွေမှုနှင့် ကိုက်ညီသော အလုပ်လျှောက်ထားသူ မရှိပါ။
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((app) => (
            <div
              key={app.uid}
              className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-4 hover:border-black transition-colors"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-neutral-200 bg-neutral-50 flex items-center justify-center">
                  {app.profilePhotoUrl ? (
                    <img
                      src={app.profilePhotoUrl}
                      alt={app.applicantName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserIcon className="h-6 w-6 text-neutral-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-sm font-bold text-black">
                      {app.applicantName}
                    </h3>
                    {app.grade && (
                      <span className="shrink-0 rounded-md bg-black px-2 py-0.5 text-[10px] font-bold text-white">
                        Grade {app.grade}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-neutral-600">
                    <Phone className="h-3 w-3" />
                    <span className="truncate">{app.phone}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-neutral-500">
                    <span className="rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 font-medium text-neutral-700">
                      {statusLabel(app.status)}
                    </span>
                    <span>
                      {new Date(app.submittedAt).toLocaleDateString('my-MM')}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => openModal(app)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-black bg-white px-3.5 py-2 text-xs font-semibold text-black hover:bg-black hover:text-white transition-colors cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>View More</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* View More Full Details Modal */}
      {liveSelected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 overflow-hidden rounded-full border border-neutral-200 bg-neutral-50 flex items-center justify-center">
                  {liveSelected.profilePhotoUrl ? (
                    <img
                      src={liveSelected.profilePhotoUrl}
                      alt={liveSelected.applicantName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserIcon className="h-7 w-7 text-neutral-400" />
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-black">
                    {liveSelected.applicantName}
                  </h3>
                  <p className="text-xs text-neutral-600">{liveSelected.email}</p>
                  <p className="text-xs text-neutral-500">
                    ဖုန်း: {liveSelected.phone} • လျှောက်ထားချိန်:{' '}
                    {new Date(liveSelected.submittedAt).toLocaleString('my-MM')}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="rounded-full p-2 text-neutral-500 hover:bg-neutral-100 hover:text-black cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {actionNotice && (
              <div className="mt-4 rounded-xl border border-black bg-neutral-50 px-4 py-3 text-xs font-medium text-black">
                {actionNotice}
              </div>
            )}

            {/* Full Submitted Form Answers */}
            <div className="mt-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                ဖြည့်သွင်းထားသော အချက်အလက်အပြည့်အစုံ
              </h4>
              <div className="mt-2 divide-y divide-neutral-100 rounded-xl border border-neutral-200">
                {Object.entries(liveSelected.answers).map(([fieldId, value]) => {
                  const label = liveSelected.answerLabels?.[fieldId] || fieldId;
                  const isFile =
                    liveSelected.answerTypes?.[fieldId] === 'file' ||
                    value.startsWith('http') ||
                    value.startsWith('data:');

                  return (
                    <div
                      key={fieldId}
                      className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:justify-between"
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
                            className="inline-flex items-center gap-1 underline underline-offset-4"
                          >
                            <span>ဖိုင် / ပုံ ဖွင့်ကြည့်ရန်</span>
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

            {/* Admin Actions Grid */}
            <div className="mt-6 space-y-5 border-t border-neutral-200 pt-5">
              {/* 1. Approve Application & Send Gmail */}
              {hasPermission('approve_applications') && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 p-4">
                  <div>
                    <div className="text-sm font-bold text-black">
                      လျှောက်လွှာ အတည်ပြုခြင်း (Approve)
                    </div>
                    <p className="text-xs text-neutral-500">
                      Approve နှိပ်ပါက User Gmail သို့ "Form ကို Admin က လက်ခံရရှိပါပြီ" ဟု Mail ပို့မည်။
                    </p>
                  </div>
                  <button
                    onClick={handleApprove}
                    disabled={approving || liveSelected.status !== 'pending'}
                    className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
                  >
                    {approving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {liveSelected.status === 'pending'
                        ? 'Approve & Mail ပို့မည်'
                        : 'Approve ပြုလုပ်ပြီး'}
                    </span>
                  </button>
                </div>
              )}

              {/* 2. Grade A / B / C Assignment (Admin only) */}
              {hasPermission('grade_applicants') && (
                <div className="rounded-xl border border-neutral-200 p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-black">
                    <Award className="h-4 w-4" />
                    <span>ကျွမ်းကျင်မှုအဆင့် ခွဲခြားသတ်မှတ်ခြင်း (Grade A / B / C)</span>
                  </div>
                  <p className="mt-1 text-xs text-neutral-500">
                    A = အကျွမ်းကျင်ဆုံး • B = အလယ်အလတ် ကျွမ်းကျင် • C = အခြေခံ
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(['A', 'B', 'C'] as const).map((g) => (
                      <button
                        key={g}
                        disabled={grading}
                        onClick={() => handleSetGrade(g)}
                        className={`rounded-full border px-5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                          liveSelected.grade === g
                            ? 'border-black bg-black text-white'
                            : 'border-neutral-300 bg-white text-black hover:border-black'
                        }`}
                      >
                        Grade {g}
                      </button>
                    ))}
                    {liveSelected.grade && (
                      <button
                        disabled={grading}
                        onClick={() => handleSetGrade(null)}
                        className="rounded-full border border-neutral-200 px-3 py-2 text-xs text-neutral-500 hover:text-black cursor-pointer"
                      >
                        ဖြုတ်မည်
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* 3. Interview Assignment & Private Notification */}
              {hasPermission('manage_interviews') && (
                <form
                  onSubmit={handleConfirmInterview}
                  className="rounded-xl border border-neutral-200 p-4 space-y-3"
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-black">
                    <Bell className="h-4 w-4" />
                    <span>Interview ရှိပါသည် (ဆိုင်/ကုမ္ပဏီ လွှဲပြောင်းအကြောင်းကြားရန်)</span>
                  </div>
                  <p className="text-xs text-neutral-500">
                    အောက်ပါအချက်အလက်များကို အတိအကျ ဖြည့်သွင်းပြီး Confirm နှိပ်ပါက ဤ User ၏ ကိုယ်ပိုင် Account Interface တွင်သာ Interview Notification ပေါ်လာပါမည်။
                  </p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-700">
                        ကုမ္ပဏီ / ဆိုင်အမည် *
                      </label>
                      <input
                        type="text"
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="ဥပမာ - Gentleman Barber Shop"
                        className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs text-black focus:border-black focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-700">
                        ရာထူး (Position) *
                      </label>
                      <input
                        type="text"
                        required
                        value={position}
                        onChange={(e) => setPosition(e.target.value)}
                        placeholder="ဥပမာ - Senior Barber"
                        className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs text-black focus:border-black focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-700">
                        Interview နေ့ရက် *
                      </label>
                      <input
                        type="date"
                        required
                        value={interviewDate}
                        onChange={(e) => setInterviewDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs text-black focus:border-black focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-700">
                          စတင်ချိန် *
                        </label>
                        <input
                          type="time"
                          required
                          value={startTime}
                          onChange={(e) => setStartTime(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-2 text-xs text-black focus:border-black focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-neutral-700">
                          ပြီးဆုံးချိန် *
                        </label>
                        <input
                          type="time"
                          required
                          value={endTime}
                          onChange={(e) => setEndTime(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-neutral-300 px-2.5 py-2 text-xs text-black focus:border-black focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-neutral-700">
                      ဆိုင်လိပ်စာ / ထပ်ဆောင်းမှတ်ချက်
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="ဥပမာ - လှည်းတန်းလမ်းမကြီး၊ ဖုန်း 09-xxxx ကို ဆက်သွယ်ပါ"
                      className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-xs text-black focus:border-black focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={sendingInterview}
                      className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                    >
                      {sendingInterview ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Bell className="h-3.5 w-3.5" />
                      )}
                      <span>Interview ရှိပါသည် — Confirm ပေးမည်</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleMarkPlaced}
                      disabled={placing || liveSelected.status === 'placed'}
                      className="inline-flex items-center gap-1.5 rounded-full border border-emerald-700 bg-white px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 cursor-pointer"
                    >
                      <Briefcase className="h-3.5 w-3.5" />
                      <span>
                        {liveSelected.status === 'placed'
                          ? 'အလုပ်ချိတ်ဆက်ပြီးစီး'
                          : 'အလုပ်ရပြီး (Placed) မှတ်မည်'}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
