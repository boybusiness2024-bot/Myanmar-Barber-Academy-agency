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
import { Briefcase, CheckCircle2, Clock, Users } from 'lucide-react';
import type { ApplicationRecord } from '../../types';

type Timeframe = 'daily' | 'weekly' | 'monthly' | 'yearly';

interface AnalyticsTabProps {
  applications: ApplicationRecord[];
}

function getBucketKey(date: Date, timeframe: Timeframe): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');

  if (timeframe === 'daily') return `${y}-${m}-${d}`;
  if (timeframe === 'monthly') return `${y}-${m}`;
  if (timeframe === 'yearly') return `${y}`;

  // Weekly: ISO week start (Monday)
  const copy = new Date(date);
  const day = copy.getDay();
  const diff = copy.getDate() - day + (day === 0 ? -6 : 1);
  copy.setDate(diff);
  const wy = copy.getFullYear();
  const wm = String(copy.getMonth() + 1).padStart(2, '0');
  const wd = String(copy.getDate()).padStart(2, '0');
  return `W(${wy}-${wm}-${wd})`;
}

export function AnalyticsTab({ applications }: AnalyticsTabProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>('daily');

  const stats = useMemo(() => {
    const total = applications.length;
    const placed = applications.filter(
      (a) => a.status === 'placed' || a.status === 'interview'
    ).length;
    const unplaced = total - placed;
    const pending = applications.filter((a) => a.status === 'pending').length;
    const approved = applications.filter((a) => a.status === 'approved').length;

    const gradeA = applications.filter((a) => a.grade === 'A').length;
    const gradeB = applications.filter((a) => a.grade === 'B').length;
    const gradeC = applications.filter((a) => a.grade === 'C').length;
    const ungraded = applications.filter((a) => !a.grade).length;

    return { total, placed, unplaced, pending, approved, gradeA, gradeB, gradeC, ungraded };
  }, [applications]);

  const timeSeriesData = useMemo(() => {
    const map = new Map<
      string,
      { period: string; total: number; placed: number; unplaced: number }
    >();

    applications.forEach((app) => {
      const dt = new Date(app.submittedAt);
      if (Number.isNaN(dt.getTime())) return;
      const key = getBucketKey(dt, timeframe);
      const curr = map.get(key) || {
        period: key,
        total: 0,
        placed: 0,
        unplaced: 0,
      };
      curr.total += 1;
      if (app.status === 'placed' || app.status === 'interview') {
        curr.placed += 1;
      } else {
        curr.unplaced += 1;
      }
      map.set(key, curr);
    });

    return Array.from(map.values()).sort((a, b) =>
      a.period.localeCompare(b.period)
    );
  }, [applications, timeframe]);

  const gradeChartData = [
    { name: 'Grade A (အကျွမ်းကျင်ဆုံး)', value: stats.gradeA, color: '#0a0a0a' },
    { name: 'Grade B (အလယ်အလတ်)', value: stats.gradeB, color: '#525252' },
    { name: 'Grade C (အခြေခံ)', value: stats.gradeC, color: '#a3a3a3' },
    { name: 'မသတ်မှတ်ရသေး', value: stats.ungraded, color: '#e5e5e5' },
  ];

  const timeframeButtons: { key: Timeframe; label: string }[] = [
    { key: 'daily', label: 'Daily (နေ့စဉ်)' },
    { key: 'weekly', label: 'Weekly (အပတ်စဉ်)' },
    { key: 'monthly', label: 'Monthly (လစဉ်)' },
    { key: 'yearly', label: 'Yearly (နှစ်စဉ်)' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-black">Analytics & စာရင်းအင်း အနှစ်ချုပ်</h2>
          <p className="mt-1 text-xs text-neutral-500">
            နေ့စဉ်၊ အပတ်စဉ်၊ လစဉ်၊ နှစ်စဉ် အလုပ်လျှောက်ထားမှုနှင့် ဆိုင်ချိတ်ဆက်ပြီးစီးမှု အခြေအနေများ
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-full border border-neutral-200 p-1">
          {timeframeButtons.map((btn) => (
            <button
              key={btn.key}
              onClick={() => setTimeframe(btn.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                timeframe === btn.key
                  ? 'bg-black text-white'
                  : 'text-neutral-600 hover:text-black'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 p-5">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-xs font-medium">စုစုပေါင်း လျှောက်ထားသူ</span>
            <Users className="h-4 w-4 text-black" />
          </div>
          <div className="mt-3 text-3xl font-bold text-black">{stats.total}</div>
          <div className="mt-1 text-[11px] text-neutral-500">
            Pending: {stats.pending} • Approved: {stats.approved}
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 p-5">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-xs font-medium">ချိတ်ဆက်/လွှဲပြောင်းပြီး</span>
            <Briefcase className="h-4 w-4 text-black" />
          </div>
          <div className="mt-3 text-3xl font-bold text-black">{stats.placed}</div>
          <div className="mt-1 text-[11px] text-neutral-500">
            Interview & Placed ပြီးစီးသူ
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 p-5">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-xs font-medium">မပေးရသေး (ကျန်ရှိ)</span>
            <Clock className="h-4 w-4 text-black" />
          </div>
          <div className="mt-3 text-3xl font-bold text-black">{stats.unplaced}</div>
          <div className="mt-1 text-[11px] text-neutral-500">
            ဆိုင်ချိတ်ဆက်ရန် ကျန်ရှိသူ
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 p-5">
          <div className="flex items-center justify-between text-neutral-500">
            <span className="text-xs font-medium">Grade A / B / C</span>
            <CheckCircle2 className="h-4 w-4 text-black" />
          </div>
          <div className="mt-3 flex items-baseline gap-2 text-xl font-bold text-black">
            <span>A:{stats.gradeA}</span>
            <span className="text-neutral-300">/</span>
            <span>B:{stats.gradeB}</span>
            <span className="text-neutral-300">/</span>
            <span>C:{stats.gradeC}</span>
          </div>
          <div className="mt-1 text-[11px] text-neutral-500">
            မသတ်မှတ်ရသေး: {stats.ungraded}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-neutral-200 p-5 lg:col-span-2">
          <h3 className="text-sm font-bold text-black">
            အလုပ်လျှောက်ထားမှု နှင့် ချိတ်ဆက်ပြီးစီးမှု ({timeframe.toUpperCase()})
          </h3>
          {timeSeriesData.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-xs text-neutral-400">
              စာရင်းအချက်အလက် မရှိသေးပါ။
            </div>
          ) : (
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={timeSeriesData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#525252' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#525252' }} />
                  <Tooltip />
                  <Bar dataKey="placed" name="ချိတ်ဆက်ပြီး" fill="#0a0a0a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="unplaced" name="မပေးရသေး" fill="#a3a3a3" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-neutral-200 p-5">
          <h3 className="text-sm font-bold text-black">Grade A / B / C အချိုးအစား</h3>
          {stats.total === 0 ? (
            <div className="flex h-64 items-center justify-center text-xs text-neutral-400">
              စာရင်းအချက်အလက် မရှိသေးပါ။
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
    </div>
  );
}
