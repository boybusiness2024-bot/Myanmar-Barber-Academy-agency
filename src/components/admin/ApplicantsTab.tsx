import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Ban,
  Bell,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  History,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RotateCcw,
  Save,
  Search,
  Trash2,
  User as UserIcon,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  sendBannedEmail,
  sendCvAcceptedEmail,
  sendHiredEmail,
  sendInterviewEmail,
  sendInterviewFailedEmail,
  sendRecalledEmail,
  sendUnbannedEmail,
} from '../../lib/r2';
import { toSafeErrorMessage } from '../../lib/errors';
import {
  acceptApplicationCv,
  assignInterview,
  deleteApplicantRecord,
  markApplicantHired,
  markInterviewFailed,
  normalizeStage,
  recallHiredApplicant,
  setApplicantGrade,
  toggleBanApplicant,
  updateApplication,
} from '../../lib/store';
import type { ApplicantGrade, ApplicationRecord } from '../../types';

interface ApplicantsTabProps {
  applications: ApplicationRecord[];
}

const PAGE_SIZE = 10;

const GRADE_TABS: {
  key: 'ALL' | 'A' | 'B' | 'C' | 'UNASSIGNED';
  label: string;
}[] = [
  { key: 'ALL', label: 'All Grades' },
  { key: 'A', label: 'Grade A' },
  { key: 'B', label: 'Grade B' },
  { key: 'C', label: 'Grade C' },
  { key: 'UNASSIGNED', label: 'Unassigned' },
];

type StageFilter =
  | 'ALL'
  | 'pending'
  | 'cv_accepted'
  | 'interview'
  | 'interview_failed'
  | 'recalled'
  | 'hired'
  | 'banned';

export function ApplicantsTab({ applications }: ApplicantsTabProps) {
  const { adminSession, hasPermission } = useAuth();
  const [gradeFilter, setGradeFilter] = useState<'ALL' | 'A' | 'B' | 'C' | 'UNASSIGNED'>('ALL');
  const [stageFilter, setStageFilter] = useState<StageFilter>('ALL');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [gradeMenuOpen, setGradeMenuOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [selected, setSelected] = useState<ApplicationRecord | null>(null);
  const [modalTab, setModalTab] = useState<'workflow' | 'cv' | 'history'>('workflow');
  const [actionNotice, setActionNotice] = useState('');
  const [actionError, setActionError] = useState('');

  // Loading states
  const [accepting, setAccepting] = useState(false);
  const [grading, setGrading] = useState(false);
  const [sendingInterview, setSendingInterview] = useState(false);
  const [hiring, setHiring] = useState(false);
  const [failingInterview, setFailingInterview] = useState(false);
  const [failRemark, setFailRemark] = useState('');
  const [recalling, setRecalling] = useState(false);
  const [recallReason, setRecallReason] = useState('');
  const [banning, setBanning] = useState(false);
  const [showBanBox, setShowBanBox] = useState(false);
  const [banReasonInput, setBanReasonInput] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Edit mode inside View All modal
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAnswers, setEditAnswers] = useState<Record<string, string>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Stage 2 Interview form
  const [companyName, setCompanyName] = useState('');
  const [position, setPosition] = useState('');
  const [interviewDate, setInterviewDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
  const [notes, setNotes] = useState('');
  const [mapLink, setMapLink] = useState('');

  // Stage 3 Hired company
  const [hiredCompany, setHiredCompany] = useState('');

  const filtered = useMemo(() => {
    return applications.filter((app) => {
      if (gradeFilter === 'UNASSIGNED' && app.grade !== null) return false;
      if (
        (gradeFilter === 'A' || gradeFilter === 'B' || gradeFilter === 'C') &&
        app.grade !== gradeFilter
      ) {
        return false;
      }

      if (stageFilter === 'banned') {
        if (!app.banned) return false;
      } else if (stageFilter === 'cv_accepted') {
        // Applicants who failed an interview OR were recalled remain active in Stage 1 (CV Accepted)
        const st = normalizeStage(app.status);
        if (st !== 'cv_accepted' && st !== 'interview_failed' && st !== 'recalled') return false;
      } else if (stageFilter !== 'ALL') {
        if (normalizeStage(app.status) !== stageFilter) return false;
      }

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchName = app.applicantName.toLowerCase().includes(q);
        const matchPhone = app.phone.toLowerCase().includes(q);
        const matchEmail = app.email.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchEmail) return false;
      }
      return true;
    });
  }, [applications, gradeFilter, stageFilter, search]);

  // Reset to page 1 when filters/search change
  useEffect(() => {
    setCurrentPage(1);
  }, [gradeFilter, stageFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  const openModal = (app: ApplicationRecord) => {
    setSelected(app);
    setModalTab('workflow');
    setActionNotice('');
    setActionError('');
    setEditMode(false);
    setConfirmDelete(false);
    setShowBanBox(false);
    setBanReasonInput(app.banReason || '');

    setEditName(app.applicantName);
    setEditPhone(app.phone);
    setEditAnswers({ ...app.answers });

    setCompanyName(app.interview?.companyName || '');
    setPosition(app.interview?.position || 'Barber');
    setInterviewDate(app.interview?.date || new Date().toISOString().slice(0, 10));
    setStartTime(app.interview?.startTime || '10:00');
    setEndTime(app.interview?.endTime || '12:00');
    setNotes(app.interview?.notes || '');
    setMapLink(app.interview?.mapLink || '');
    setHiredCompany(app.placedCompany || app.interview?.companyName || '');
    setFailRemark('');
    setRecallReason('');
  };

  const liveSelected = selected
    ? applications.find((a) => a.uid === selected.uid) || selected
    : null;

  const liveStage = liveSelected ? normalizeStage(liveSelected.status) : 'pending';

  // Stage 1: Confirm & Accept CV (Save to database FIRST, then send Gmail notification)
  const handleAcceptCv = async () => {
    if (!liveSelected) return;
    setAccepting(true);
    setActionNotice('');
    setActionError('');
    try {
      await acceptApplicationCv(liveSelected.uid, false);
      const emailRes = await sendCvAcceptedEmail({
        toEmail: liveSelected.email,
        applicantName: liveSelected.applicantName,
        adminEmail: adminSession?.email,
      });
      if (emailRes.sent) {
        await updateApplication(liveSelected.uid, { approvalEmailSent: true }).catch(() => {});
      }
      setActionNotice(
        emailRes.sent
          ? `Stage 1 complete: CV accepted and confirmation email sent to ${liveSelected.email}.`
          : `Stage 1 complete: CV accepted. (${emailRes.message})`
      );
    } catch (err) {
      setActionError(toSafeErrorMessage(err, 'Connection error while accepting CV.'));
    } finally {
      setAccepting(false);
    }
  };

  // Stage 2: Schedule Interview (STRICTLY requires Step 1 completed first!)
  const handleConfirmInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveSelected) return;
    if (liveStage === 'pending') {
      setActionError('You must complete Step 1 (Accept CV) before scheduling an interview.');
      return;
    }
    if (liveStage === 'hired') {
      setActionError('This applicant has already completed Step 3 (Hired).');
      return;
    }
    if (!companyName.trim() || !position.trim() || !interviewDate || !startTime || !endTime) {
      setActionError('Please fill in Shop/Company, Position, Date, and Interview Time.');
      return;
    }
    if (mapLink.trim() && !/^https?:\/\//i.test(mapLink.trim())) {
      setActionError('Google Maps link must start with https:// or http://');
      return;
    }
    setSendingInterview(true);
    setActionNotice('');
    setActionError('');
    try {
      const interviewPayload = {
        companyName: companyName.trim(),
        position: position.trim(),
        date: interviewDate,
        startTime,
        endTime,
        notes: notes.trim(),
        ...(mapLink.trim() ? { mapLink: mapLink.trim() } : {}),
        confirmedAt: new Date().toISOString(),
        confirmedBy: adminSession?.displayName || 'Admin',
        readByUser: false,
      };

      // Save to database FIRST so we NEVER send an interview email if the save fails!
      await assignInterview(liveSelected.uid, interviewPayload, false);

      const emailRes = await sendInterviewEmail({
        toEmail: liveSelected.email,
        applicantName: liveSelected.applicantName,
        adminEmail: adminSession?.email,
        interview: interviewPayload,
      });
      if (emailRes.sent) {
        await updateApplication(liveSelected.uid, { interviewEmailSent: true }).catch(() => {});
      }
      setHiredCompany(companyName.trim());
      setActionNotice(
        emailRes.sent
          ? `Stage 2 complete: Interview scheduled. Private notification and full details email sent to ${liveSelected.email}.`
          : `Stage 2 complete: Interview scheduled in user profile. (${emailRes.message})`
      );
    } catch (err) {
      setActionError(toSafeErrorMessage(err, 'Connection error while scheduling interview.'));
    } finally {
      setSendingInterview(false);
    }
  };

  // Stage 3 (Passed): Confirm Hired / Placed (STRICTLY requires Step 2 Interview first — CANNOT skip Step 2!)
  const handleMarkHired = async () => {
    if (!liveSelected) return;
    if (liveStage !== 'interview') {
      setActionError('Step 2 (Schedule Interview) must be completed before marking as Hired.');
      return;
    }
    const finalShop =
      hiredCompany.trim() || liveSelected.interview?.companyName || 'Partner Barbershop';
    setHiring(true);
    setActionNotice('');
    setActionError('');
    try {
      // Save to database FIRST, then send congratulations email
      await markApplicantHired(
        liveSelected,
        finalShop,
        false,
        adminSession?.displayName || 'Admin'
      );
      const emailRes = await sendHiredEmail({
        toEmail: liveSelected.email,
        applicantName: liveSelected.applicantName,
        adminEmail: adminSession?.email,
        hiredCompany: finalShop,
      });
      if (emailRes.sent) {
        await updateApplication(liveSelected.uid, { hiredEmailSent: true }).catch(() => {});
      }
      setActionNotice(
        emailRes.sent
          ? `Stage 3 complete: Marked as Hired at ${finalShop} and congratulatory email sent.`
          : `Stage 3 complete: Marked as Hired at ${finalShop}. (${emailRes.message})`
      );
    } catch (err) {
      setActionError(toSafeErrorMessage(err, 'Connection error while confirming hire.'));
    } finally {
      setHiring(false);
    }
  };

  // Stage 3 (Not Passed): Mark Interview Failed (STRICTLY requires Step 2 Interview first!)
  const handleMarkInterviewFailed = async () => {
    if (!liveSelected) return;
    if (liveStage !== 'interview') {
      setActionError('An active Step 2 interview is required before recording an interview outcome.');
      return;
    }
    setFailingInterview(true);
    setActionNotice('');
    setActionError('');
    try {
      const remarkText = failRemark.trim() || 'Did not pass interview';
      await markInterviewFailed(
        liveSelected,
        remarkText,
        adminSession?.displayName || 'Admin'
      );
      const emailRes = await sendInterviewFailedEmail({
        toEmail: liveSelected.email,
        applicantName: liveSelected.applicantName,
        adminEmail: adminSession?.email,
        companyName: liveSelected.interview?.companyName,
        remark: remarkText,
      });
      setFailRemark('');
      const newCount =
        (liveSelected.interviewCount || liveSelected.interviewHistory?.length || 0) + 1;
      setActionNotice(
        emailRes.sent
          ? `Recorded as Interview Not Passed (Total Interviews: ${newCount}). Applicant remains available in Stage 1 and was notified by email.`
          : `Recorded as Interview Not Passed (Total Interviews: ${newCount}). Applicant remains available in Stage 1.`
      );
    } catch (err) {
      setActionError(
        toSafeErrorMessage(err, 'Connection error while recording interview result.')
      );
    } finally {
      setFailingInterview(false);
    }
  };

  // Recall (from Stage 3 Hired -> returns to Stage 1 Active Pool with Recall Reason & Email)
  const handleRecallApplicant = async () => {
    if (!liveSelected) return;
    if (liveStage !== 'hired') {
      setActionError('Only Stage 3 (Hired) applicants can be recalled.');
      return;
    }
    if (!recallReason.trim()) {
      setActionError('Please enter a Recall Reason / Remark before confirming.');
      return;
    }
    setRecalling(true);
    setActionNotice('');
    setActionError('');
    try {
      const reasonText = recallReason.trim();
      const prevShop =
        liveSelected.placedCompany || liveSelected.interview?.companyName;
      await recallHiredApplicant(
        liveSelected,
        reasonText,
        adminSession?.displayName || 'Admin'
      );
      const emailRes = await sendRecalledEmail({
        toEmail: liveSelected.email,
        applicantName: liveSelected.applicantName,
        adminEmail: adminSession?.email,
        companyName: prevShop,
        remark: reasonText,
      });
      setRecallReason('');
      setActionNotice(
        emailRes.sent
          ? `Applicant recalled and returned to Stage 1 Active Pool. Recall notice & remark sent to ${liveSelected.email}.`
          : `Applicant recalled and returned to Stage 1 Active Pool. (${emailRes.message})`
      );
    } catch (err) {
      setActionError(
        toSafeErrorMessage(err, 'Connection error while recalling applicant.')
      );
    } finally {
      setRecalling(false);
    }
  };

  const handleSetGrade = async (grade: ApplicantGrade) => {
    if (!liveSelected) return;
    setGrading(true);
    setActionNotice('');
    setActionError('');
    try {
      await setApplicantGrade(liveSelected.uid, grade);
      setActionNotice(grade ? `Assigned Grade ${grade}.` : 'Grade cleared.');
    } catch (err) {
      setActionError(toSafeErrorMessage(err, 'Connection error while updating grade.'));
    } finally {
      setGrading(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveSelected) return;
    setSavingEdit(true);
    setActionNotice('');
    setActionError('');
    try {
      await updateApplication(liveSelected.uid, {
        applicantName: editName.trim() || liveSelected.applicantName,
        phone: editPhone.trim() || liveSelected.phone,
        answers: editAnswers,
      });
      setEditMode(false);
      setActionNotice('Applicant information updated successfully.');
    } catch (err) {
      setActionError(toSafeErrorMessage(err, 'Connection error while saving changes.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmBan = async () => {
    if (!liveSelected) return;
    const reasonText = banReasonInput.trim();
    if (!reasonText) {
      setActionError('Please enter a Ban Reason before banning this user.');
      return;
    }
    setBanning(true);
    setActionNotice('');
    setActionError('');
    try {
      await toggleBanApplicant(liveSelected.uid, true, reasonText);
      const emailRes = await sendBannedEmail({
        toEmail: liveSelected.email,
        applicantName: liveSelected.applicantName,
        adminEmail: adminSession?.email,
        remark: reasonText,
      });
      setShowBanBox(false);
      setActionNotice(
        emailRes.sent
          ? `User banned. In-app notification and email with reason sent to ${liveSelected.email}.`
          : `User banned and notified in their web profile. (${emailRes.message})`
      );
    } catch (err) {
      setActionError(toSafeErrorMessage(err, 'Connection error while banning user.'));
    } finally {
      setBanning(false);
    }
  };

  const handleUnbanUser = async () => {
    if (!liveSelected) return;
    setBanning(true);
    setActionNotice('');
    setActionError('');
    try {
      await toggleBanApplicant(liveSelected.uid, false, '');
      const emailRes = await sendUnbannedEmail({
        toEmail: liveSelected.email,
        applicantName: liveSelected.applicantName,
        adminEmail: adminSession?.email,
      });
      setBanReasonInput('');
      setActionNotice(
        emailRes.sent
          ? `User ban lifted and confirmation email sent to ${liveSelected.email}.`
          : 'User ban has been lifted.'
      );
    } catch (err) {
      setActionError(toSafeErrorMessage(err, 'Connection error while unbanning user.'));
    } finally {
      setBanning(false);
    }
  };

  const handleDelete = async () => {
    if (!liveSelected) return;
    setDeleting(true);
    setActionError('');
    try {
      await deleteApplicantRecord(liveSelected.uid);
      setSelected(null);
    } catch (err) {
      setActionError(toSafeErrorMessage(err, 'Connection error while deleting record.'));
    } finally {
      setDeleting(false);
    }
  };

  const countByGrade = (key: 'ALL' | 'A' | 'B' | 'C' | 'UNASSIGNED') => {
    if (key === 'ALL') return applications.length;
    if (key === 'UNASSIGNED') return applications.filter((a) => !a.grade).length;
    return applications.filter((a) => a.grade === key).length;
  };

  const countByStage = (key: StageFilter) => {
    if (key === 'ALL') return applications.length;
    if (key === 'banned') return applications.filter((a) => Boolean(a.banned)).length;
    if (key === 'cv_accepted') {
      return applications.filter((a) => {
        const st = normalizeStage(a.status);
        return st === 'cv_accepted' || st === 'interview_failed' || st === 'recalled';
      }).length;
    }
    return applications.filter((a) => normalizeStage(a.status) === key).length;
  };

  const PRIMARY_STAGE_PILLS: { key: StageFilter; label: string }[] = [
    { key: 'ALL', label: 'All' },
    { key: 'pending', label: 'Pending' },
    { key: 'cv_accepted', label: 'Stage 1' },
    { key: 'interview', label: 'Stage 2' },
  ];

  const MORE_STAGE_PILLS: {
    key: StageFilter;
    label: string;
    tone: 'emerald' | 'amber' | 'violet' | 'red';
  }[] = [
    { key: 'hired', label: 'Stage 3: Hired', tone: 'emerald' },
    { key: 'interview_failed', label: 'Interview Not Passed', tone: 'amber' },
    { key: 'recalled', label: 'Recalled', tone: 'violet' },
    { key: 'banned', label: 'Banned Users', tone: 'red' },
  ];

  const activeMoreStage = MORE_STAGE_PILLS.find((p) => p.key === stageFilter);
  const activeGradeMeta = GRADE_TABS.find((g) => g.key === gradeFilter);

  const stageBadge = (app: ApplicationRecord) => {
    if (app.banned) {
      return (
        <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
          Banned
        </span>
      );
    }
    const st = normalizeStage(app.status);
    if (st === 'hired') {
      return (
        <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-[10px] font-bold text-white">
          Stage 3: Hired
        </span>
      );
    }
    if (st === 'interview') {
      return (
        <span className="whitespace-nowrap rounded-full bg-black px-2.5 py-0.5 text-[10px] font-bold text-white">
          Stage 2: Interview
        </span>
      );
    }
    if (st === 'recalled') {
      return (
        <span className="whitespace-nowrap rounded-full border border-violet-600 bg-violet-50 px-2.5 py-0.5 text-[10px] font-bold text-violet-800">
          Stage 1 • Recalled
        </span>
      );
    }
    if (st === 'interview_failed') {
      return (
        <span className="whitespace-nowrap rounded-full border border-amber-600 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
          Stage 1 • Not Passed
        </span>
      );
    }
    if (st === 'cv_accepted') {
      return (
        <span className="whitespace-nowrap rounded-full border border-black bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold text-black">
          Stage 1: CV Accepted
        </span>
      );
    }
    return (
      <span className="whitespace-nowrap rounded-full border border-neutral-300 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-neutral-600">
        Pending Review
      </span>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 animate-fade-in">
      {/* FIXED TOP HEADER + SLEEK SINGLE-ROW TOOLBAR (Independent of scrolling list!) */}
      <div className="shrink-0 space-y-2.5 sm:space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="hidden text-xl font-extrabold tracking-tight text-black sm:text-2xl lg:block">
              Applicants Directory
            </h2>
            <p className="text-xs text-neutral-500 lg:mt-0.5">
              Showing{' '}
              <strong className="text-black tabular-nums">
                {filtered.length === 0 ? 0 : startIdx + 1}–
                {Math.min(startIdx + PAGE_SIZE, filtered.length)}
              </strong>{' '}
              of <strong className="text-black tabular-nums">{filtered.length}</strong> applicants
            </p>
          </div>
          <span className="inline-flex rounded-full border border-neutral-200 bg-white px-3 py-1 text-[11px] font-semibold text-neutral-600 tabular-nums">
            Page {safePage} / {totalPages}
          </span>
        </div>

        {/* Clean Single-Row Toolbar: Search + Primary Tabs + More ▾ + Grade ▾ */}
        <div className="rounded-2xl border border-neutral-200/90 bg-white p-3 shadow-xs">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            {/* Search Box */}
            <div className="relative w-full lg:max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, phone, or Gmail..."
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50/80 py-2 pl-9 pr-3 text-xs font-medium text-black placeholder:text-neutral-400 focus:border-black focus:bg-white focus:outline-none transition-colors"
              />
            </div>

            {/* Compact Filter Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              {PRIMARY_STAGE_PILLS.map((pill) => {
                const active = stageFilter === pill.key;
                const cnt = countByStage(pill.key);
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => {
                      setStageFilter(pill.key);
                      setMoreMenuOpen(false);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'border-black bg-black text-white shadow-xs'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:border-black hover:text-black'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-neutral-100 text-neutral-600'
                      }`}
                    >
                      {cnt}
                    </span>
                  </button>
                );
              })}

              {/* "More ▾" Popover (Hired, Not Passed, Recalled, Banned) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen((v) => !v);
                    setGradeMenuOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    activeMoreStage
                      ? activeMoreStage.tone === 'red'
                        ? 'border-red-600 bg-red-600 text-white'
                        : activeMoreStage.tone === 'violet'
                        ? 'border-violet-700 bg-violet-700 text-white'
                        : activeMoreStage.tone === 'amber'
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-neutral-300 bg-neutral-50 text-black hover:border-black'
                  }`}
                >
                  <Filter className="h-3 w-3" />
                  <span>{activeMoreStage ? activeMoreStage.label : 'More'}</span>
                  {activeMoreStage && (
                    <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                      {countByStage(activeMoreStage.key)}
                    </span>
                  )}
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>

                {moreMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] sm:bg-transparent sm:backdrop-blur-none"
                      onClick={() => setMoreMenuOpen(false)}
                    />
                    <div className="card-elevated animate-scale-in fixed inset-x-4 bottom-6 z-50 mx-auto max-w-xs rounded-2xl border border-neutral-200 bg-white p-2 shadow-2xl sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-56 sm:max-w-none sm:p-1.5">
                      <div className="flex items-center justify-between px-3 py-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                          More Status Filters
                        </span>
                        <button
                          type="button"
                          onClick={() => setMoreMenuOpen(false)}
                          className="rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-black sm:hidden cursor-pointer"
                          aria-label="Close"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {MORE_STAGE_PILLS.map((item) => {
                        const active = stageFilter === item.key;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => {
                              setStageFilter(item.key);
                              setMoreMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-black text-white'
                                : 'text-neutral-700 hover:bg-neutral-100 hover:text-black'
                            }`}
                          >
                            <span>{item.label}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : 'bg-neutral-100 text-neutral-600'
                              }`}
                            >
                              {countByStage(item.key)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>

              {/* Compact "Grade ▾" Dropdown (Grade A / B / C / Unassigned) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setGradeMenuOpen((v) => !v);
                    setMoreMenuOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    gradeFilter !== 'ALL'
                      ? 'border-black bg-black text-white'
                      : 'border-neutral-300 bg-white text-black hover:border-black'
                  }`}
                >
                  <Award className="h-3.5 w-3.5" />
                  <span>{activeGradeMeta?.label || 'All Grades'}</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>

                {gradeMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] sm:bg-transparent sm:backdrop-blur-none"
                      onClick={() => setGradeMenuOpen(false)}
                    />
                    <div className="card-elevated animate-scale-in fixed inset-x-4 bottom-6 z-50 mx-auto max-w-xs rounded-2xl border border-neutral-200 bg-white p-2 shadow-2xl sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-52 sm:max-w-none sm:p-1.5">
                      <div className="flex items-center justify-between px-3 py-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
                          Skill Grade (A / B / C)
                        </span>
                        <button
                          type="button"
                          onClick={() => setGradeMenuOpen(false)}
                          className="rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-black sm:hidden cursor-pointer"
                          aria-label="Close"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {GRADE_TABS.map((tab) => {
                        const active = gradeFilter === tab.key;
                        return (
                          <button
                            key={tab.key}
                            type="button"
                            onClick={() => {
                              setGradeFilter(tab.key);
                              setGradeMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-black text-white'
                                : 'text-neutral-700 hover:bg-neutral-100 hover:text-black'
                            }`}
                          >
                            <span>{tab.label}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : 'bg-neutral-100 text-neutral-600'
                              }`}
                            >
                              {countByGrade(tab.key)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* INDEPENDENTLY SCROLLABLE APPLICANTS LIST PANE */}
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {pageItems.length === 0 ? (
          <div className="card-elevated rounded-2xl p-12 text-center text-sm text-neutral-500">
            No applicants match your current filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 pb-2 md:grid-cols-2">
            {pageItems.map((app) => (
              <div
                key={app.uid}
                className={`card-elevated flex items-center justify-between gap-3 rounded-2xl p-4 ${
                  app.banned ? 'border-red-200 bg-red-50/30' : 'bg-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-neutral-200 bg-neutral-50">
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
                    <div className="flex flex-wrap items-center gap-1.5">
                      <UserIcon className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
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
                      <Phone className="h-3 w-3 shrink-0 text-neutral-400" />
                      <span className="truncate">{app.phone}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {stageBadge(app)}
                      {((app.interviewCount || 0) > 0 ||
                        (app.interviewHistory?.length || 0) > 0) && (
                        <span className="rounded-full border border-neutral-300 bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-800">
                          {app.interviewCount || app.interviewHistory?.length}{' '}
                          {(app.interviewCount || app.interviewHistory?.length) === 1
                            ? 'Interview'
                            : 'Interviews'}
                        </span>
                      )}
                      {((app.recallCount || 0) > 0 ||
                        (app.recallHistory?.length || 0) > 0) && (
                        <span className="rounded-full border border-violet-300 bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-800">
                          Recall: {app.recallCount || app.recallHistory?.length}
                        </span>
                      )}
                      <span className="text-[11px] text-neutral-400">
                        {new Date(app.submittedAt).toLocaleDateString('en-US')}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openModal(app)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-black bg-white px-3.5 py-2 text-xs font-semibold text-black hover:bg-black hover:text-white transition-colors cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>View All</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ANCHORED BOTTOM PAGINATION BAR */}
      {totalPages > 1 && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200/90 bg-white px-4 py-2.5 shadow-xs">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-black hover:border-black disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Previous</span>
          </button>

          <div className="flex flex-wrap items-center gap-1">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setCurrentPage(pageNum)}
                className={`h-7 w-7 rounded-full text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                  pageNum === safePage
                    ? 'bg-black text-white'
                    : 'border border-neutral-200 bg-white text-neutral-700 hover:border-black'
                }`}
              >
                {pageNum}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-black hover:border-black disabled:opacity-40 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* View All Full CV & 3-Stage Workflow Modal */}
      {liveSelected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-5">
          <div className="animate-scale-in max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-7">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-neutral-200 bg-neutral-50">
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
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-lg font-extrabold text-black">
                      {liveSelected.applicantName}
                    </h3>
                    {stageBadge(liveSelected)}
                    {liveSelected.grade && (
                      <span className="rounded-md bg-black px-2 py-0.5 text-[10px] font-bold text-white">
                        Grade {liveSelected.grade}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-neutral-500">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" />
                      {liveSelected.email}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" />
                      {liveSelected.phone}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-full p-2 text-neutral-500 hover:bg-neutral-100 hover:text-black cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {actionError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {actionError}
              </div>
            )}
            {actionNotice && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-black bg-neutral-50 px-4 py-3 text-xs font-semibold text-black">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{actionNotice}</span>
              </div>
            )}

            {/* Compact All-in-One Navigation Tabs inside Applicant Profile Modal */}
            <div className="mt-4 flex flex-wrap gap-1.5 border-b border-neutral-200 pb-3">
              {[
                { key: 'workflow', label: 'Workflow & Grade', icon: CheckCircle2 },
                { key: 'cv', label: 'Full CV Form', icon: FileText },
                {
                  key: 'history',
                  label: `History (${(liveSelected.interviewHistory?.length || 0) + (liveSelected.recallHistory?.length || 0)})`,
                  icon: History,
                },
              ].map((t) => {
                const Icon = t.icon;
                const active = modalTab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setModalTab(t.key as 'workflow' | 'cv' | 'history')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-black text-white'
                        : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 hover:text-black'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 2: Full CV Information (View or Edit Mode) */}
            {modalTab === 'cv' && (
              <div className="mt-5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                    Full CV Application Details
                  </h4>
                  {hasPermission('edit_users') && !editMode && (
                    <button
                      type="button"
                      onClick={() => setEditMode(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3 py-1 text-xs font-semibold text-black hover:border-black cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit Info</span>
                    </button>
                  )}
                </div>

                {editMode ? (
                  <form
                    onSubmit={handleSaveEdit}
                    className="mt-3 space-y-3 rounded-2xl border border-black bg-neutral-50 p-4"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-600">
                          Applicant Name
                        </label>
                        <input
                          type="text"
                          required
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-black"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-600">
                          Phone Number
                        </label>
                        <input
                          type="text"
                          required
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-black"
                        />
                      </div>
                      {Object.entries(editAnswers).map(([fid, val]) => {
                        const label = liveSelected.answerLabels?.[fid] || fid;
                        if (
                          liveSelected.answerTypes?.[fid] === 'file' ||
                          val.startsWith('http') ||
                          val.startsWith('data:')
                        ) {
                          return null;
                        }
                        return (
                          <div key={fid}>
                            <label className="block text-[11px] font-bold text-neutral-600">
                              {label}
                            </label>
                            <input
                              type="text"
                              value={val}
                              onChange={(e) =>
                                setEditAnswers((prev) => ({
                                  ...prev,
                                  [fid]: e.target.value,
                                }))
                              }
                              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-black"
                            />
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEditMode(false)}
                        className="rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-xs font-semibold text-neutral-700 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        {savingEdit ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        <span>Save Changes</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="mt-2.5 divide-y divide-neutral-100 rounded-xl border border-neutral-200">
                    {Object.entries(liveSelected.answers).map(([fieldId, value]) => {
                      const label = liveSelected.answerLabels?.[fieldId] || fieldId;
                      const isFile =
                        liveSelected.answerTypes?.[fieldId] === 'file' ||
                        value.startsWith('http') ||
                        value.startsWith('data:') ||
                        value.startsWith('/api/file');

                      return (
                        <div
                          key={fieldId}
                          className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:justify-between"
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
                                className="inline-flex items-center gap-1 font-semibold underline underline-offset-4"
                              >
                                <span>Open Attachment</span>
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
              </div>
            )}

            {/* TAB 3: Complete Interview & Recall History */}
            {modalTab === 'history' && (
              <div className="mt-5 space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-center">
                    <div className="text-[10px] font-bold uppercase text-neutral-500">
                      Interviews
                    </div>
                    <div className="mt-1 text-xl font-extrabold text-black">
                      {liveSelected.interviewCount || liveSelected.interviewHistory?.length || 0}
                    </div>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center">
                    <div className="text-[10px] font-bold uppercase text-emerald-700">
                      Passed
                    </div>
                    <div className="mt-1 text-xl font-extrabold text-emerald-900">
                      {(liveSelected.interviewHistory || []).filter((i) => i.outcome === 'passed').length}
                    </div>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center">
                    <div className="text-[10px] font-bold uppercase text-amber-700">
                      Not Passed
                    </div>
                    <div className="mt-1 text-xl font-extrabold text-amber-900">
                      {(liveSelected.interviewHistory || []).filter((i) => i.outcome === 'failed').length}
                    </div>
                  </div>
                  <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-center">
                    <div className="text-[10px] font-bold uppercase text-violet-700">
                      Recalled
                    </div>
                    <div className="mt-1 text-xl font-extrabold text-violet-900">
                      {liveSelected.recallCount || liveSelected.recallHistory?.length || 0}
                    </div>
                  </div>
                </div>

                {/* Recall History List */}
                {liveSelected.recallHistory && liveSelected.recallHistory.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
                      Recall History ({liveSelected.recallHistory.length})
                    </div>
                    {liveSelected.recallHistory.map((rec, idx) => (
                      <div
                        key={`${rec.recalledAt}_${idx}`}
                        className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50/40 px-4 py-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-black">
                            Recall #{(liveSelected.recallHistory?.length || 0) - idx} — {rec.companyName}
                          </div>
                          <div className="mt-0.5 text-[11px] text-neutral-500">
                            {new Date(rec.recalledAt).toLocaleString('en-US')} • by {rec.recalledBy}
                          </div>
                          <div className="mt-1 text-[11px] text-violet-900">
                            <strong>Recall Remark:</strong> {rec.reason}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full border border-violet-600 bg-violet-100 px-2.5 py-1 text-[10px] font-bold text-violet-900">
                          <RotateCcw className="h-3 w-3" />
                          <span>Recalled</span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Interview History List */}
                {!liveSelected.interviewHistory || liveSelected.interviewHistory.length === 0 ? (
                  <div className="rounded-2xl border border-neutral-200 p-8 text-center text-xs text-neutral-500">
                    No completed interview history yet.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                      Interview History ({liveSelected.interviewHistory.length})
                    </div>
                    {liveSelected.interviewHistory.map((item, idx) => (
                      <div
                        key={`${item.recordedAt}_${idx}`}
                        className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-black">
                            #{(liveSelected.interviewHistory?.length || 0) - idx} — {item.companyName} ({item.position})
                          </div>
                          <div className="mt-0.5 text-[11px] text-neutral-500">
                            {item.date} {item.startTime ? `• ${item.startTime}–${item.endTime}` : ''} • Recorded by {item.recordedBy}
                          </div>
                          {item.remark && (
                            <div className="mt-1 text-[11px] text-neutral-700">
                              <strong>Remark:</strong> {item.remark}
                            </div>
                          )}
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                            item.outcome === 'passed'
                              ? 'bg-emerald-700 text-white'
                              : 'border border-amber-600 bg-amber-50 text-amber-800'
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
                )}
              </div>
            )}

            {/* TAB 1: Strict Sequential 3-Step Workflow + Skill Grade */}
            {modalTab === 'workflow' && (
              <div className="mt-5 space-y-4">
                {/* Skill Tier Grade A / B / C */}
                {hasPermission('grade_applicants') && (
                  <div className="rounded-2xl border border-neutral-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-black">
                        <Award className="h-4 w-4" />
                        <span>Skill Grade (A / B / C)</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(['A', 'B', 'C'] as const).map((g) => (
                          <button
                            key={g}
                            type="button"
                            disabled={grading}
                            onClick={() => handleSetGrade(g)}
                            className={`rounded-full border px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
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
                            type="button"
                            disabled={grading}
                            onClick={() => handleSetGrade(null)}
                            className="rounded-full border border-neutral-200 px-3 py-1.5 text-xs text-neutral-500 hover:text-black cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 1: Accept CV */}
                {hasPermission('accept_cv') && (
                  <div
                    className={`rounded-2xl border p-4 ${
                      liveStage === 'pending'
                        ? 'border-black bg-white'
                        : 'border-neutral-200 bg-neutral-50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                          Step 1 — CV Review
                        </div>
                        <div className="text-sm font-bold text-black">
                          Accept Submitted CV Form
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleAcceptCv}
                        disabled={accepting || liveStage !== 'pending'}
                        className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
                      >
                        {accepting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {liveStage === 'pending' ? 'Confirm & Accept CV' : 'Step 1 Completed'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 2: Schedule Interview (LOCKED until Step 1 is complete) */}
                {hasPermission('manage_interviews') && (
                  <div
                    className={`rounded-2xl border p-4 ${
                      liveStage === 'pending'
                        ? 'border-neutral-200 bg-neutral-50 opacity-65'
                        : liveStage === 'cv_accepted' ||
                          liveStage === 'interview_failed' ||
                          liveStage === 'recalled' ||
                          liveStage === 'interview'
                        ? 'border-black bg-white'
                        : 'border-neutral-200 bg-neutral-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                          Step 2 — Interview Scheduling
                        </div>
                        <div className="flex items-center gap-2 text-sm font-bold text-black">
                          <Bell className="h-4 w-4" />
                          <span>Schedule Barbershop Interview</span>
                        </div>
                      </div>
                      {liveStage === 'pending' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-neutral-200 px-3 py-1 text-[10px] font-bold text-neutral-600">
                          <Lock className="h-3 w-3" />
                          Complete Step 1 First
                        </span>
                      )}
                    </div>

                    {liveStage !== 'pending' && liveStage !== 'hired' && (
                      <form onSubmit={handleConfirmInterview} className="mt-3 space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="block text-[11px] font-bold text-neutral-700">
                              Shop / Company Name *
                            </label>
                            <input
                              type="text"
                              required
                              value={companyName}
                              onChange={(e) => setCompanyName(e.target.value)}
                              placeholder="e.g. Gentleman Barber Lounge"
                              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-black focus:border-black focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-neutral-700">
                              Position *
                            </label>
                            <input
                              type="text"
                              required
                              value={position}
                              onChange={(e) => setPosition(e.target.value)}
                              placeholder="e.g. Senior Barber"
                              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-black focus:border-black focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-neutral-700">
                              Interview Date *
                            </label>
                            <input
                              type="date"
                              required
                              value={interviewDate}
                              onChange={(e) => setInterviewDate(e.target.value)}
                              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-black focus:border-black focus:outline-none"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] font-bold text-neutral-700">
                                Start Time *
                              </label>
                              <input
                                type="time"
                                required
                                value={startTime}
                                onChange={(e) => setStartTime(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs text-black focus:border-black focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-neutral-700">
                                End Time *
                              </label>
                              <input
                                type="time"
                                required
                                value={endTime}
                                onChange={(e) => setEndTime(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs text-black focus:border-black focus:outline-none"
                              />
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-neutral-700">
                            Shop Address / Notes (Optional)
                          </label>
                          <input
                            type="text"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="e.g. Hledan Road, Yangon — Ask for Store Manager"
                            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-black focus:border-black focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="flex items-center gap-1 text-[11px] font-bold text-neutral-700">
                            <MapPin className="h-3 w-3 text-neutral-500" />
                            <span>Location Google Maps Link (Optional)</span>
                          </label>
                          <input
                            type="url"
                            value={mapLink}
                            onChange={(e) => setMapLink(e.target.value)}
                            placeholder="https://maps.app.goo.gl/... or https://maps.google.com/..."
                            className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-black focus:border-black focus:outline-none"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={sendingInterview}
                          className="inline-flex items-center gap-1.5 rounded-full bg-black px-5 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
                        >
                          {sendingInterview ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Bell className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {liveStage === 'interview'
                              ? 'Update & Resend Interview Email'
                              : 'Confirm Step 2 Interview & Send Email'}
                          </span>
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* STEP 3: Interview Outcome — STRICTLY LOCKED unless currently in Step 2 (Interview) */}
                {hasPermission('manage_hiring') && (
                  <div
                    className={`space-y-4 rounded-2xl border p-4 ${
                      liveStage === 'interview'
                        ? 'border-black bg-white'
                        : 'border-neutral-200 bg-neutral-50 opacity-70'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                          Step 3 — Interview Outcome
                        </div>
                        <div className="text-sm font-bold text-black">
                          {liveStage === 'hired'
                            ? `Hired at ${liveSelected.placedCompany || 'Partner Barbershop'}`
                            : 'Record Interview Pass or Not Passed'}
                        </div>
                      </div>
                      {liveStage !== 'interview' && liveStage !== 'hired' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-neutral-200 px-3 py-1 text-[10px] font-bold text-neutral-600">
                          <Lock className="h-3 w-3" />
                          Complete Step 2 (Interview) First
                        </span>
                      )}
                    </div>

                    {liveStage === 'interview' && (
                      <>
                        {/* Option A: Passed -> Hired */}
                        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200 pb-4">
                          <div className="flex-1 min-w-[200px]">
                            <div className="text-xs font-bold text-emerald-800">
                              Passed Interview → Move to Step 3 (Hired)
                            </div>
                            <input
                              type="text"
                              value={hiredCompany}
                              onChange={(e) => setHiredCompany(e.target.value)}
                              placeholder="Final Hired Barbershop / Company Name"
                              className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-black focus:border-black focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleMarkHired}
                            disabled={hiring}
                            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40 cursor-pointer"
                          >
                            {hiring ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Briefcase className="h-3.5 w-3.5" />
                            )}
                            <span>Confirm Hired &amp; Notify</span>
                          </button>
                        </div>

                        {/* Option B: Did Not Pass -> Returns to Step 1 with interview history & emails reason */}
                        <div className="flex flex-wrap items-end justify-between gap-3">
                          <div className="flex-1 min-w-[200px]">
                            <div className="text-xs font-bold text-amber-800">
                              Did Not Pass Interview → Return to Step 1 Pool
                            </div>
                            <input
                              type="text"
                              value={failRemark}
                              onChange={(e) => setFailRemark(e.target.value)}
                              placeholder="Reason for not passing (sent in applicant's email & saved in history)"
                              className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-black focus:border-black focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleMarkInterviewFailed}
                            disabled={failingInterview}
                            className="inline-flex items-center gap-1.5 rounded-full border border-amber-600 bg-amber-50 px-5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-40 cursor-pointer"
                          >
                            {failingInterview && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            <span>Mark Not Passed &amp; Email</span>
                          </button>
                        </div>
                      </>
                    )}

                    {/* Recall Option (Available ONLY when applicant is currently Step 3 Hired — e.g. within 3-Month Guarantee) */}
                    {liveStage === 'hired' && (
                      <div className="mt-3 border-t border-neutral-200 pt-4">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                          <div className="flex-1 min-w-[200px]">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-violet-800">
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Recall Placement (3-Month Guarantee) → Return to Step 1</span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-neutral-500">
                              Recalls the hired barber back to Stage 1 Active Pool and sends the recall reason to their Gmail.
                            </p>
                            <input
                              type="text"
                              value={recallReason}
                              onChange={(e) => setRecallReason(e.target.value)}
                              placeholder="Enter recall reason / remark (required)"
                              className="mt-1.5 w-full rounded-lg border border-violet-300 bg-white px-3 py-2 text-xs text-black focus:border-violet-700 focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={handleRecallApplicant}
                            disabled={recalling}
                            className="inline-flex items-center gap-1.5 rounded-full border border-violet-700 bg-violet-50 px-5 py-2 text-xs font-bold text-violet-900 hover:bg-violet-100 disabled:opacity-40 cursor-pointer"
                          >
                            {recalling ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3.5 w-3.5" />
                            )}
                            <span>Recall &amp; Email</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* User Moderation Controls: Mandatory-Reason Ban & Delete */}
            {(hasPermission('ban_users') || hasPermission('delete_users')) && (
              <div className="mt-6 space-y-3 border-t border-neutral-200 pt-5">
                {showBanBox && hasPermission('ban_users') && !liveSelected.banned && (
                  <div className="rounded-2xl border border-red-300 bg-red-50/70 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-red-900">
                        <Ban className="h-3.5 w-3.5" />
                        <span>Ban User — Reason Required</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowBanBox(false)}
                        className="text-xs font-semibold text-neutral-500 hover:text-black cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    <p className="text-[11px] text-red-800">
                      This reason will be displayed immediately in the applicant&apos;s web profile notification and sent to their Gmail.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={banReasonInput}
                        onChange={(e) => setBanReasonInput(e.target.value)}
                        placeholder="Enter exact reason for banning this user (required)..."
                        className="flex-1 rounded-xl border border-red-300 bg-white px-3.5 py-2 text-xs text-black focus:border-red-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={banning}
                        onClick={handleConfirmBan}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full bg-red-600 px-5 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                      >
                        {banning ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Ban className="h-3.5 w-3.5" />
                        )}
                        <span>Confirm Ban &amp; Notify</span>
                      </button>
                    </div>
                  </div>
                )}

                {liveSelected.banned && liveSelected.banReason && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
                    <strong>Current Ban Reason:</strong> {liveSelected.banReason}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  {hasPermission('ban_users') &&
                    (liveSelected.banned ? (
                      <button
                        type="button"
                        disabled={banning}
                        onClick={handleUnbanUser}
                        className="inline-flex items-center gap-1.5 rounded-full border border-black bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                      >
                        {banning ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>Unban User &amp; Notify</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setShowBanBox(!showBanBox);
                          setActionError('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-red-500 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        <span>Ban User</span>
                      </button>
                    ))}

                  {hasPermission('delete_users') &&
                    (!confirmDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete Applicant</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-red-600">
                          Confirm permanent delete?
                        </span>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="rounded-full border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-neutral-700 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={handleDelete}
                          className="inline-flex items-center gap-1 rounded-full bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                        >
                          {deleting && <Loader2 className="h-3 w-3 animate-spin" />}
                          <span>Yes, Delete</span>
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
