import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarOff, Clock, Radar, UserCheck, UserX, Users } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { StatusChip, type ChipTone } from '@/components/ui/StatusChip';
import { CountUp } from '@/components/ui/CountUp';
import {
  ATTENDANCE_STATUS_LABELS,
  fetchAttendanceSummary,
  fetchTeamAttendance,
  formatMinutes,
  parseUtc,
  type AttendanceRecord,
  type AttendanceStatus,
  type AttendanceSummary,
} from '@/services/attendance';

const STATUS_TONE: Record<AttendanceStatus, ChipTone> = { present: 'green', late: 'amber', half_day: 'cyan' };

function localIsoDate(d = new Date()) {
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

function fmtTime(v: string | null) {
  return v ? parseUtc(v).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
}

export function TeamAttendancePage() {
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [day, setDay] = useState(localIsoDate());
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | ''>('');

  useEffect(() => {
    fetchAttendanceSummary()
      .then((s) => {
        setSummary(s);
        setDay(s.work_date);
      })
      .catch(() => toast.error('Unable to load attendance summary.'));
  }, []);

  useEffect(() => {
    fetchTeamAttendance({ date: day, status: statusFilter || undefined, limit: 200 })
      .then((page) => setRecords(page.items))
      .catch(() => toast.error('Unable to load attendance records.'));
  }, [day, statusFilter]);

  const tiles = [
    { label: 'Active employees', value: summary?.active_employees ?? 0, icon: Users, tone: 'text-accent' },
    { label: 'Present today', value: summary?.present ?? 0, icon: UserCheck, tone: 'text-emerald-400' },
    { label: 'Late', value: summary?.late ?? 0, icon: Clock, tone: 'text-amber-400' },
    { label: 'On leave', value: summary?.on_leave ?? 0, icon: CalendarOff, tone: 'text-cyan-400' },
    { label: summary && !summary.is_working_day ? 'Day off (no one due)' : 'Not checked in', value: summary?.absent ?? 0, icon: UserX, tone: 'text-rose-400' },
  ];

  const trend = (summary?.trend ?? []).map((d) => ({
    ...d,
    label: new Date(`${d.date}T00:00:00`).toLocaleDateString([], { month: 'short', day: 'numeric' }),
  }));

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">HR Console</p>
        <h1 className="mt-2 flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-4xl">
          <span className="text-gradient">Team Attendance</span>
          <Radar className="text-accent" />
        </h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {tiles.map(({ label, value, icon: Icon, tone }) => (
          <Card tilt key={label} className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-text-muted">{label}</p>
              <Icon size={18} className={tone} />
            </div>
            <p className="lift mt-3 font-['Space_Grotesk'] text-4xl font-bold">
              <CountUp value={value} />
            </p>
          </Card>
        ))}
      </div>

      <Card>
        <h3 className="text-lg font-semibold">Check-ins, last 14 days</h3>
        <p className="text-sm text-text-muted">Total punch-ins per day, with late arrivals.</p>
        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ left: -20, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="presentFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgb(139 92 246)" stopOpacity={0.5} />
                  <stop offset="100%" stopColor="rgb(139 92 246)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="lateFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgb(245 158 11)" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="rgb(245 158 11)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--color-border) / 0.4)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: 'rgb(var(--color-text-muted))', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: 'rgb(var(--color-text-muted))', fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: 'rgb(var(--color-surface))', border: '1px solid rgb(var(--color-border))', borderRadius: 12 }}
                labelStyle={{ color: 'rgb(var(--color-text))' }}
              />
              <Area type="monotone" dataKey="present" name="Checked in" stroke="rgb(139 92 246)" strokeWidth={2.5} fill="url(#presentFill)" />
              <Area type="monotone" dataKey="late" name="Late" stroke="rgb(245 158 11)" strokeWidth={2} fill="url(#lateFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold">Daily register</h3>
            <p className="text-sm text-text-muted">Who punched in, when, and from which IP.</p>
          </div>
          <div className="flex gap-3">
            <input type="date" className="input-field w-auto" value={day} onChange={(e) => setDay(e.target.value)} />
            <select
              className="input-field w-auto"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as AttendanceStatus | '')}
            >
              <option value="">All statuses</option>
              <option value="present">On time</option>
              <option value="late">Late</option>
              <option value="half_day">Half day</option>
            </select>
          </div>
        </div>

        {records.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-border px-6 py-12 text-center text-sm text-text-muted">
            No punch-ins recorded for this day.
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-widest text-text-muted">
                  <th className="pb-3 font-semibold">Employee</th>
                  <th className="pb-3 font-semibold">In</th>
                  <th className="pb-3 font-semibold">Out</th>
                  <th className="pb-3 font-semibold">Worked</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {records.map((r) => (
                  <tr key={r.id} className="transition hover:bg-surface-soft/40">
                    <td className="py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient text-xs font-bold text-white">
                          {(r.employee_name ?? '?').split(' ').map((p) => p[0]).slice(0, 2).join('')}
                        </div>
                        <div>
                          <p className="font-medium">{r.employee_name}</p>
                          <p className="text-xs text-text-muted">{r.department ?? '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 tabular-nums">{fmtTime(r.punch_in_at)}</td>
                    <td className="py-3 tabular-nums">{r.punch_out_at ? fmtTime(r.punch_out_at) : <StatusChip tone="green">Working</StatusChip>}</td>
                    <td className="py-3 tabular-nums">{formatMinutes(r.worked_minutes)}</td>
                    <td className="py-3">
                      <StatusChip tone={STATUS_TONE[r.status]}>{ATTENDANCE_STATUS_LABELS[r.status]}</StatusChip>
                    </td>
                    <td className="py-3 font-mono text-xs text-text-muted">{r.punch_in_ip ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
