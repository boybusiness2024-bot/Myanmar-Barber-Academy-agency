import { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  CloudUpload,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { requestDirectGoogleAccessToken } from '../../lib/googleDirectAuth';
import { normalizeStage } from '../../lib/store';
import { toSafeErrorMessage } from '../../lib/errors';
import type { ApplicationRecord } from '../../types';

type Timeframe = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

interface AnalyticsTabProps {
  applications: ApplicationRecord[];
}

function getBucketKey(date: Date, timeframe: Timeframe): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');

  if (timeframe === 'daily' || timeframe === 'custom') return `${y}-${m}-${d}`;
  if (timeframe === 'monthly') return `${y}-${m}`;
  if (timeframe === 'yearly') return `${y}`;

  const copy = new Date(date);
  const day = copy.getDay();
  const diff = copy.getDate() - day + (day === 0 ? -6 : 1);
  copy.setDate(diff);
  const wy = copy.getFullYear();
  const wm = String(copy.getMonth() + 1).padStart(2, '0');
  const wd = String(copy.getDate()).padStart(2, '0');
  return `Week ${wy}-${wm}-${wd}`;
}

function csvEscape(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvContent(apps: ApplicationRecord[]): string {
  const headers = [
    'Submitted Date',
    'Applicant Name',
    'Phone Number',
    'Email',
    'Skill Grade',
    'Workflow Stage',
    'Interview Shop/Company',
    'Interview Position',
    'Interview Date',
    'Interview Time',
    'Interviews Attended',
    'Last Interview Remark',
    'Recall Count',
    'Last Recall Reason',
    'Hired Company',
    'Banned',
  ];

  const rows = apps.map((app) => {
    const stage = normalizeStage(app.status);
    const stageText =
      stage === 'hired'
        ? 'Stage 3: Hired'
        : stage === 'interview'
        ? 'Stage 2: Interview'
        : stage === 'recalled'
        ? 'Stage 1 (Recalled)'
        : stage === 'interview_failed'
        ? 'Stage 1 (Interview Not Passed)'
        : stage === 'cv_accepted'
        ? 'Stage 1: CV Accepted'
        : stage === 'rejected'
        ? 'Rejected'
        : 'Pending Review';

    return [
      new Date(app.submittedAt).toLocaleString('en-US'),
      app.applicantName,
      app.phone,
      app.email,
      app.grade ? `Grade ${app.grade}` : 'Unassigned',
      stageText,
      app.interview?.companyName || '',
      app.interview?.position || '',
      app.interview?.date || '',
      app.interview ? `${app.interview.startTime} - ${app.interview.endTime}` : '',
      app.interviewCount || app.interviewHistory?.length || 0,
      app.lastInterviewRemark || '',
      app.recallCount || app.recallHistory?.length || 0,
      app.lastRecallReason || '',
      app.placedCompany || '',
      app.banned ? 'Yes' : 'No',
    ]
      .map(csvEscape)
      .join(',');
  });

  // UTF-8 BOM for clean Excel / Sheets rendering
  return '\uFEFF' + [headers.map(csvEscape).join(','), ...rows].join('\n');
}

const DRIVE_TOKEN_KEY = 'mba_google_export_token';
const DRIVE_TOKEN_EXP_KEY = 'mba_google_export_token_exp';

export function AnalyticsTab({ applications }: AnalyticsTabProps) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgoStr = new Date(Date.now() - 30 * 86400000)
    .toISOString()
    .slice(0, 10);

  const [timeframe, setTimeframe] = useState<Timeframe>('daily');
  const [startDate, setStartDate] = useState(thirtyDaysAgoStr);
  const [endDate, setEndDate] = useState(todayStr);

  const [exportingDrive, setExportingDrive] = useState(false);
  const [exportingSheets, setExportingSheets] = useState(false);
  const [exportNotice, setExportNotice] = useState('');
  const [driveFileLink, setDriveFileLink] = useState('');
  const [driveLinkLabel, setDriveLinkLabel] = useState('Open in Google Drive');
  const [exportError, setExportError] = useState('');

  // Filter applications by selected timeframe / custom date range
  const filteredApps = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    return applications.filter((app) => {
      const dt = new Date(app.submittedAt);
      if (Number.isNaN(dt.getTime())) return false;

      if (timeframe === 'custom') {
        const from = startDate ? new Date(`${startDate}T00:00:00`) : null;
        const to = endDate ? new Date(`${endDate}T23:59:59.999`) : null;
        if (from && dt < from) return false;
        if (to && dt > to) return false;
        return true;
      }

      if (timeframe === 'daily') {
        // Last 30 days grouped daily
        const cutoff = new Date(startOfToday.getTime() - 30 * 86400000);
        return dt >= cutoff;
      }

      if (timeframe === 'weekly') {
        // Last 12 weeks grouped weekly
        const cutoff = new Date(startOfToday.getTime() - 84 * 86400000);
        return dt >= cutoff;
      }

      if (timeframe === 'monthly') {
        // Last 12 months grouped monthly
        const cutoff = new Date(now.getFullYear() - 1, now.getMonth(), 1);
        return dt >= cutoff;
      }

      // yearly: all years
      return true;
    });
  }, [applications, timeframe, startDate, endDate]);

  const stats = useMemo(() => {
    const total = filteredApps.length;
    const pending = filteredApps.filter((a) => normalizeStage(a.status) === 'pending').length;
    const stage1 = filteredApps.filter((a) => {
      const st = normalizeStage(a.status);
      return st === 'cv_accepted' || st === 'interview_failed' || st === 'recalled';
    }).length;
    const failedInterviews = filteredApps.filter(
      (a) => normalizeStage(a.status) === 'interview_failed'
    ).length;
    const recalledCount = filteredApps.filter(
      (a) => normalizeStage(a.status) === 'recalled'
    ).length;
    const stage2 = filteredApps.filter((a) => normalizeStage(a.status) === 'interview').length;
    const stage3 = filteredApps.filter((a) => normalizeStage(a.status) === 'hired').length;
    const unplaced = total - stage3;
    const conversionRate = total > 0 ? Math.round((stage3 / total) * 100) : 0;

    const gradeA = filteredApps.filter((a) => a.grade === 'A').length;
    const gradeB = filteredApps.filter((a) => a.grade === 'B').length;
    const gradeC = filteredApps.filter((a) => a.grade === 'C').length;
    const ungraded = filteredApps.filter((a) => !a.grade).length;

    return {
      total,
      pending,
      stage1,
      failedInterviews,
      recalledCount,
      stage2,
      stage3,
      unplaced,
      conversionRate,
      gradeA,
      gradeB,
      gradeC,
      ungraded,
    };
  }, [filteredApps]);

  const timeSeriesData = useMemo(() => {
    const map = new Map<
      string,
      {
        period: string;
        total: number;
        cvAccepted: number;
        interview: number;
        hired: number;
        unplaced: number;
      }
    >();

    filteredApps.forEach((app) => {
      const dt = new Date(app.submittedAt);
      if (Number.isNaN(dt.getTime())) return;
      const key = getBucketKey(dt, timeframe);
      const curr = map.get(key) || {
        period: key,
        total: 0,
        cvAccepted: 0,
        interview: 0,
        hired: 0,
        unplaced: 0,
      };
      const st = normalizeStage(app.status);
      curr.total += 1;
      if (st === 'cv_accepted') curr.cvAccepted += 1;
      if (st === 'interview') curr.interview += 1;
      if (st === 'hired') {
        curr.hired += 1;
      } else {
        curr.unplaced += 1;
      }
      map.set(key, curr);
    });

    return Array.from(map.values()).sort((a, b) =>
      a.period.localeCompare(b.period)
    );
  }, [filteredApps, timeframe]);

  const gradeChartData = [
    { name: 'Grade A (Senior)', value: stats.gradeA, color: '#0a0a0a' },
    { name: 'Grade B (Intermediate)', value: stats.gradeB, color: '#525252' },
    { name: 'Grade C (Junior)', value: stats.gradeC, color: '#a3a3a3' },
    { name: 'Unassigned', value: stats.ungraded, color: '#e5e5e5' },
  ];

  const handleDownloadCsv = () => {
    setExportError('');
    setExportNotice('');
    setDriveFileLink('');
    const csv = buildCsvContent(filteredApps);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const rangeTag =
      timeframe === 'custom' ? `${startDate}_to_${endDate}` : timeframe;
    a.href = url;
    a.download = `MBA_Agency_Report_${rangeTag}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setExportNotice(
      `Exported ${filteredApps.length} record(s) as CSV file.`
    );
  };

  const getCachedGoogleToken = (): string | null => {
    try {
      const token = sessionStorage.getItem(DRIVE_TOKEN_KEY);
      const exp = Number(sessionStorage.getItem(DRIVE_TOKEN_EXP_KEY) || '0');
      if (token && Date.now() < exp) return token;
    } catch {
      // ignore
    }
    return null;
  };

  const requestGoogleToken = async (forceRefresh = false): Promise<string> => {
    if (!forceRefresh) {
      const cached = getCachedGoogleToken();
      if (cached) return cached;
    }
    let accessToken: string | undefined;
    try {
      accessToken = await requestDirectGoogleAccessToken({
        scopes: ['https://www.googleapis.com/auth/drive.file'],
        prompt: forceRefresh ? 'consent' : 'select_account',
      });
    } catch (gisErr) {
      if (gisErr instanceof Error && gisErr.message === 'GIS_UNAVAILABLE') {
        if (!auth) throw new Error('Connection error. Please try again.');
        const provider = new GoogleAuthProvider();
        provider.addScope('https://www.googleapis.com/auth/drive.file');
        const result = await signInWithPopup(auth, provider);
        accessToken = GoogleAuthProvider.credentialFromResult(result)?.accessToken;
      } else {
        throw gisErr;
      }
    }

    if (!accessToken) {
      throw new Error('Could not authorize Google access. Please try again.');
    }

    try {
      // Cache token for 50 minutes so repeated exports need zero popups
      sessionStorage.setItem(DRIVE_TOKEN_KEY, accessToken);
      sessionStorage.setItem(DRIVE_TOKEN_EXP_KEY, String(Date.now() + 50 * 60 * 1000));
    } catch {
      // ignore
    }
    return accessToken;
  };

  const uploadToGoogleWorkspace = async (target: 'drive' | 'sheets') => {
    setExportError('');
    setExportNotice('');
    setDriveFileLink('');

    if (target === 'sheets') setExportingSheets(true);
    else setExportingDrive(true);

    try {
      let accessToken = await requestGoogleToken(false);

      const rangeTag =
        timeframe === 'custom' ? `${startDate}_to_${endDate}` : timeframe;
      const isSheets = target === 'sheets';
      const fileName = isSheets
        ? `MBA_Agency_Report_${rangeTag}`
        : `MBA_Agency_Report_${rangeTag}.csv`;
      const csvContent = buildCsvContent(filteredApps);

      const metadata = isSheets
        ? {
            name: fileName,
            mimeType: 'application/vnd.google-apps.spreadsheet',
          }
        : {
            name: fileName,
            mimeType: 'text/csv',
          };

      const boundary = 'mba_drive_upload_boundary';
      const body =
        `--${boundary}\r\n` +
        `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${JSON.stringify(metadata)}\r\n` +
        `--${boundary}\r\n` +
        `Content-Type: text/csv; charset=UTF-8\r\n\r\n` +
        `${csvContent}\r\n` +
        `--${boundary}--`;

      const doUpload = (token: string) =>
        fetch(
          'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': `multipart/related; boundary=${boundary}`,
            },
            body,
          }
        );

      let uploadRes = await doUpload(accessToken);

      // If cached token expired, silently refresh once and retry
      if (uploadRes.status === 401) {
        accessToken = await requestGoogleToken(true);
        uploadRes = await doUpload(accessToken);
      }

      if (!uploadRes.ok) {
        handleDownloadCsv();
        setExportError(
          `Direct ${isSheets ? 'Google Sheets' : 'Google Drive'} upload is not enabled yet. A CSV file has been downloaded to your device instead.`
        );
        return;
      }

      const uploaded = (await uploadRes.json()) as { id?: string; webViewLink?: string };
      setExportNotice(
        isSheets
          ? `Exported "${fileName}" (${filteredApps.length} records) to Google Sheets.`
          : `Exported "${fileName}" (${filteredApps.length} records) to Google Drive.`
      );
      setDriveLinkLabel(isSheets ? 'Open in Google Sheets' : 'Open in Google Drive');
      if (uploaded.webViewLink) {
        setDriveFileLink(uploaded.webViewLink);
        // Automatically open the exported Google Sheet / Drive file in a new tab
        window.open(uploaded.webViewLink, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setExportError(
        toSafeErrorMessage(err, 'Connection error while exporting report.')
      );
    } finally {
      setExportingDrive(false);
      setExportingSheets(false);
    }
  };

  const timeframeButtons: { key: Timeframe; label: string }[] = [
    { key: 'daily', label: 'Daily' },
    { key: 'weekly', label: 'Weekly' },
    { key: 'monthly', label: 'Monthly' },
    { key: 'yearly', label: 'Yearly' },
    { key: 'custom', label: 'Custom Date' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header + Export Controls */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-black">
            Analytics & Reports
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            Track daily, weekly, monthly, yearly, or custom date range recruitment performance and export reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 rounded-full border border-black bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-50 transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => uploadToGoogleWorkspace('sheets')}
            disabled={exportingSheets || exportingDrive}
            className="inline-flex items-center gap-2 rounded-full border border-black bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-50 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {exportingSheets ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-3.5 w-3.5" />
            )}
            <span>Export to Google Sheets</span>
          </button>

          <button
            type="button"
            onClick={() => uploadToGoogleWorkspace('drive')}
            disabled={exportingDrive || exportingSheets}
            className="inline-flex items-center gap-2 rounded-full bg-black px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {exportingDrive ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CloudUpload className="h-3.5 w-3.5" />
            )}
            <span>Export to Google Drive</span>
          </button>
        </div>
      </div>

      {/* Export Notices */}
      {exportError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {exportError}
        </div>
      )}
      {exportNotice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black bg-neutral-50 px-4 py-3 text-xs font-semibold text-black">
          <span>{exportNotice}</span>
          {driveFileLink && (
            <a
              href={driveFileLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 underline underline-offset-4"
            >
              <span>{driveLinkLabel}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Timeframe & Custom Date Filter Bar */}
      <div className="card-elevated flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {timeframeButtons.map((btn) => (
            <button
              key={btn.key}
              type="button"
              onClick={() => setTimeframe(btn.key)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                timeframe === btn.key
                  ? 'bg-black text-white shadow-xs'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 hover:text-black'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        {/* Custom Date Range Pickers */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-500">
            <Calendar className="h-3.5 w-3.5" />
            <span>From</span>
          </div>
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setTimeframe('custom');
            }}
            className="rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-black focus:border-black focus:outline-none"
          />
          <span className="text-xs font-semibold text-neutral-500">To</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setTimeframe('custom');
            }}
            className="rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-xs font-medium text-black focus:border-black focus:outline-none"
          />
        </div>
      </div>

      {/* Detailed KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="card-elevated rounded-2xl p-5">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[11px] font-bold uppercase tracking-wide">Total Applicants</span>
            <Users className="h-4 w-4 text-black" />
          </div>
          <div className="mt-3 text-3xl font-extrabold text-black">{stats.total}</div>
          <div className="mt-1 text-[11px] text-neutral-500">Pending: {stats.pending}</div>
        </div>

        <div className="card-elevated rounded-2xl p-5">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[11px] font-bold uppercase tracking-wide">Stage 1: CV Accepted</span>
            <CheckCircle2 className="h-4 w-4 text-black" />
          </div>
          <div className="mt-3 text-3xl font-extrabold text-black">{stats.stage1}</div>
          <div className="mt-1 text-[11px] text-neutral-500">
            Not Passed: {stats.failedInterviews} • Recalled: {stats.recalledCount}
          </div>
        </div>

        <div className="card-elevated rounded-2xl p-5">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[11px] font-bold uppercase tracking-wide">Stage 2: Interview</span>
            <Clock className="h-4 w-4 text-black" />
          </div>
          <div className="mt-3 text-3xl font-extrabold text-black">{stats.stage2}</div>
          <div className="mt-1 text-[11px] text-neutral-500">Assigned to shops</div>
        </div>

        <div className="card-elevated rounded-2xl p-5">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[11px] font-bold uppercase tracking-wide">Stage 3: Hired</span>
            <Briefcase className="h-4 w-4 text-black" />
          </div>
          <div className="mt-3 text-3xl font-extrabold text-black">{stats.stage3}</div>
          <div className="mt-1 text-[11px] text-neutral-500">
            Remaining: {stats.unplaced}
          </div>
        </div>

        <div className="card-elevated col-span-2 rounded-2xl p-5 lg:col-span-1">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-[11px] font-bold uppercase tracking-wide">Placement Rate</span>
            <TrendingUp className="h-4 w-4 text-black" />
          </div>
          <div className="mt-3 text-3xl font-extrabold text-black">
            {stats.conversionRate}%
          </div>
          <div className="mt-1 text-[11px] text-neutral-500">
            A:{stats.gradeA} • B:{stats.gradeB} • C:{stats.gradeC}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="card-elevated rounded-2xl p-5 lg:col-span-2">
          <h3 className="text-sm font-bold text-black">
            Recruitment Activity Breakdown ({timeframe.toUpperCase()})
          </h3>
          {timeSeriesData.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-xs text-neutral-400">
              No application records found in the selected date range.
            </div>
          ) : (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timeSeriesData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#525252' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#525252' }} />
                  <Tooltip />
                  <Bar dataKey="hired" name="Hired (Stage 3)" fill="#0a0a0a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="interview" name="Interview (Stage 2)" fill="#525252" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="cvAccepted" name="CV Accepted (Stage 1)" fill="#a3a3a3" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="unplaced" name="Not Yet Hired" fill="#e5e5e5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card-elevated rounded-2xl p-5">
          <h3 className="text-sm font-bold text-black">Skill Tier Distribution (A / B / C)</h3>
          {stats.total === 0 ? (
            <div className="flex h-64 items-center justify-center text-xs text-neutral-400">
              No data available.
            </div>
          ) : (
            <>
              <div className="mt-2 h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={gradeChartData.filter((d) => d.value > 0)}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={75}
                    >
                      {gradeChartData
                        .filter((d) => d.value > 0)
                        .map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1.5">
                {gradeChartData.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-neutral-700">{item.name}</span>
                    </div>
                    <span className="font-bold text-black">{item.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Detailed Date-by-Date Breakdown Table */}
      <div className="card-elevated overflow-hidden rounded-2xl">
        <div className="border-b border-neutral-200 px-5 py-4">
          <h3 className="text-sm font-bold text-black">
            Detailed Period Summary ({timeSeriesData.length} periods)
          </h3>
        </div>
        {timeSeriesData.length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-400">
            No records in this timeframe.
          </div>
        ) : (
          <div className="max-h-72 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-neutral-200 bg-neutral-50 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="px-5 py-3">Period</th>
                  <th className="px-5 py-3">Total Applied</th>
                  <th className="px-5 py-3">CV Accepted</th>
                  <th className="px-5 py-3">Interviewing</th>
                  <th className="px-5 py-3">Hired / Placed</th>
                  <th className="px-5 py-3">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {timeSeriesData.map((row) => (
                  <tr key={row.period} className="hover:bg-neutral-50/70">
                    <td className="px-5 py-3 font-semibold text-black">{row.period}</td>
                    <td className="px-5 py-3 font-bold text-black">{row.total}</td>
                    <td className="px-5 py-3 text-neutral-700">{row.cvAccepted}</td>
                    <td className="px-5 py-3 text-neutral-700">{row.interview}</td>
                    <td className="px-5 py-3 font-semibold text-black">{row.hired}</td>
                    <td className="px-5 py-3 text-neutral-500">{row.unplaced}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
