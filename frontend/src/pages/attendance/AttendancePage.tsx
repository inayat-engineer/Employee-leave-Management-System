import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { CalendarOff, Clock3, Coffee, Fingerprint, LogIn, LogOut, MapPin, Palmtree, Timer, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { RingMeter } from '@/components/ui/RingMeter';
import { StatusChip, type ChipTone } from '@/components/ui/StatusChip';
import { StaticOrb } from '@/components/three/StaticOrb';
import type { OrbState } from '@/components/three/PunchOrb';
import {
  ATTENDANCE_STATUS_LABELS,
  fetchMyAttendance,
  fetchMyAttendanceStats,
  fetchToday,
  formatMinutes,
  parseUtc,
  punchIn,
  punchOut,
  type AttendanceRecord,
  type AttendanceStatus,
  type MyAttendanceStats,
  type TodayStatus,
} from '@/services/attendance';

const PunchOrb = lazy(() => import('@/components/three/PunchOrb'));

const STATUS_TONE: Record<AttendanceStatus, ChipTone> = { present: 'green', late: 'amber', half_day: 'cyan' };

function apiError(error: unknown, fallback: string) {
  const detail = (error as { response?: { data?: { detail?: unknown } } }).response?.data?.detail;
  return typeof detail === 'string' ? detail : fallback;
}

function fmtTime(value: string | null | undefined) {
  if (!value) return '—';
  return parseUtc(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function fmtElapsed(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => n.toString().padStart(2, '0')).join(':');
}

export function AttendancePage() {
  const [today, setToday] = useState<TodayStatus | null>(null);
  const [stats, setStats] = useState<MyAttendanceStats | null>(null);
  const [history, setHistory] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  // Clock is driven by the server's time, not the device's, so the
  // displayed time matches what will be recorded.
  const [offsetMs, setOffsetMs] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const [t, s, h] = await Promise.all([fetchToday(), fetchMyAttendanceStats(), fetchMyAttendance()]);
      setOffsetMs(parseUtc(t.server_time).getTime() - Date.now());
      setToday(t);
      setStats(s);
      setHistory(h);
    } catch (error) {
      toast.error(apiError(error, 'Unable to load attendance.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const serverNow = new Date(now + offsetMs);
  const record = today?.record ?? null;
  const working = Boolean(record && !record.punch_out_at);
  const done = Boolean(record?.punch_out_at);
  const blocked = Boolean(today?.on_leave);

  const orbState: OrbState = blocked ? 'blocked' : working ? 'working' : done ? 'done' : 'idle';

  const elapsed = useMemo(() => {
    if (!record) return 0;
    const end = record.punch_out_at ? parseUtc(record.punch_out_at).getTime() : now + offsetMs;
    return end - parseUtc(record.punch_in_at).getTime();
  }, [record, now, offsetMs]);

  async function handlePunch() {
    setBusy(true);
    try {
      if (working) {
        const r = await punchOut(note.trim() || undefined);
        toast.success(`Punched out · ${formatMinutes(r.worked_minutes)} today`);
      } else {
        const r = await punchIn(note.trim() || undefined);
        toast.success(r.status === 'late' ? 'Punched in (marked late)' : 'Punched in on time ✨');
      }
      setNote('');
      await load();
    } catch (error) {
      toast.error(apiError(error, 'Punch failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  const headline = blocked
    ? 'You are on approved leave today'
    : done
      ? 'Shift complete. Nice work.'
      : working
        ? 'You are clocked in'
        : 'Ready to start your day?';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Phase 2 · Time &amp; Attendance</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            <span className="text-gradient">Attendance</span>
          </h1>
        </div>
        {today ? (
          <p className="flex items-center gap-2 text-sm text-text-muted">
            <MapPin size={14} /> Office time zone: {today.timezone}
          </p>
        ) : null}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        {/* Punch console */}
        <Card className="overflow-hidden p-0">
          <div className="grid md:grid-cols-[1fr_1fr]">
            <div className="relative h-[300px] md:h-auto md:min-h-[420px]">
              <div className="absolute inset-0 bg-radial-grid" />
              <Suspense fallback={<StaticOrb />}>
                <PunchOrb state={orbState} className="absolute inset-0" />
              </Suspense>
              <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center">
                {working ? (
                  <StatusChip tone="green">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                    </span>
                    Live session
                  </StatusChip>
                ) : null}
              </div>
            </div>

            <div className="flex flex-col justify-center gap-6 p-6 sm:p-8">
              <div>
                <p className="eyebrow">
                  {serverNow.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
                </p>
                <p className="mt-2 whitespace-nowrap font-['Space_Grotesk'] text-4xl font-bold tabular-nums tracking-tight text-text 2xl:text-5xl">
                  {serverNow.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </p>
                <p className="mt-2 text-lg font-medium text-text">{headline}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                {today ? (
                  <StatusChip tone="slate">
                    <Clock3 size={12} /> Starts {today.work_start} · late after {today.late_after}
                  </StatusChip>
                ) : null}
                {today?.holiday_name ? (
                  <StatusChip tone="violet">
                    <Palmtree size={12} /> {today.holiday_name}
                  </StatusChip>
                ) : null}
                {today?.is_weekend ? (
                  <StatusChip tone="cyan">
                    <Coffee size={12} /> Weekend
                  </StatusChip>
                ) : null}
                {blocked ? (
                  <StatusChip tone="rose">
                    <CalendarOff size={12} /> On leave
                  </StatusChip>
                ) : null}
                {record ? <StatusChip tone={STATUS_TONE[record.status]}>{ATTENDANCE_STATUS_LABELS[record.status]}</StatusChip> : null}
              </div>

              {record ? (
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: 'In', value: fmtTime(record.punch_in_at) },
                    { label: 'Out', value: fmtTime(record.punch_out_at) },
                    { label: working ? 'Elapsed' : 'Worked', value: working ? fmtElapsed(elapsed) : formatMinutes(record.worked_minutes) },
                  ].map((item) => (
                    <div key={item.label} className="rounded-2xl border border-border/60 bg-surface-soft/60 p-3">
                      <p className="text-[11px] uppercase tracking-widest text-text-muted">{item.label}</p>
                      <p className="mt-1 whitespace-nowrap font-['Space_Grotesk'] text-base font-semibold tabular-nums text-text">{item.value}</p>
                    </div>
                  ))}
                </div>
              ) : null}

              {!done && !blocked ? (
                <div className="space-y-3">
                  <input
                    className="input-field"
                    placeholder={working ? 'Optional: what did you work on?' : 'Optional note (e.g. working from client site)'}
                    maxLength={255}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <motion.div whileTap={{ scale: 0.97 }}>
                    <Button
                      variant={working ? 'danger' : 'success'}
                      className="h-14 w-full text-base"
                      disabled={busy || loading}
                      onClick={handlePunch}
                    >
                      {working ? <LogOut size={20} /> : <LogIn size={20} />}
                      {busy ? 'Recording…' : working ? 'Punch out' : 'Punch in'}
                    </Button>
                  </motion.div>
                  <p className="flex items-center gap-1.5 text-xs text-text-muted">
                    <Fingerprint size={12} /> Time is recorded by the server. Your device clock is never used.
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        </Card>

        {/* Month stats */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-2">
          <Card tilt className="flex flex-col items-center justify-center gap-3 sm:col-span-2">
            <p className="eyebrow">{stats?.month ?? 'This month'}</p>
            <RingMeter value={stats?.attendance_rate ?? 0} size={150} stroke={12} label="Attendance" />
            <p className="text-sm text-text-muted">
              {stats?.present_days ?? 0} of {stats?.working_days_so_far ?? 0} working days so far
            </p>
          </Card>
          <Card tilt>
            <div className="flex items-center justify-between">
              <p className="text-sm text-text-muted">Avg. day</p>
              <Timer size={16} className="text-accent" />
            </div>
            <p className="mt-3 font-['Space_Grotesk'] text-3xl font-bold">{formatMinutes(stats?.average_minutes ?? 0)}</p>
          </Card>
          <Card tilt>
            <div className="flex items-center justify-between">
              <p className="text-sm text-text-muted">Late arrivals</p>
              <TrendingUp size={16} className="text-amber-400" />
            </div>
            <p className="mt-3 font-['Space_Grotesk'] text-3xl font-bold">{stats?.late_days ?? 0}</p>
            <p className="text-xs text-text-muted">{stats?.half_days ?? 0} half day(s)</p>
          </Card>
        </div>
      </div>

      {/* History */}
      <Card>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold">Last 30 days</h3>
            <p className="text-sm text-text-muted">Your punch records, newest first.</p>
          </div>
        </div>

        {history.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-border px-6 py-12 text-center text-sm text-text-muted">
            No attendance recorded yet. Your first punch-in will appear here.
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-widest text-text-muted">
                  <th className="pb-3 font-semibold">Date</th>
                  <th className="pb-3 font-semibold">In</th>
                  <th className="pb-3 font-semibold">Out</th>
                  <th className="pb-3 font-semibold">Worked</th>
                  <th className="pb-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {history.map((r, i) => (
                  <motion.tr
                    key={r.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: Math.min(i * 0.03, 0.4) }}
                    className="transition hover:bg-surface-soft/40"
                  >
                    <td className="py-3 font-medium">
                      {new Date(`${r.work_date}T00:00:00`).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
                    </td>
                    <td className="py-3 tabular-nums text-text-muted">{fmtTime(r.punch_in_at)}</td>
                    <td className="py-3 tabular-nums text-text-muted">{fmtTime(r.punch_out_at)}</td>
                    <td className="py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-soft">
                          <div
                            className="h-full rounded-full bg-brand-gradient"
                            style={{ width: `${Math.min(((r.worked_minutes ?? 0) / 480) * 100, 100)}%` }}
                          />
                        </div>
                        <span className="tabular-nums">{r.punch_out_at ? formatMinutes(r.worked_minutes) : 'In progress'}</span>
                      </div>
                    </td>
                    <td className="py-3">
                      <StatusChip tone={STATUS_TONE[r.status]}>{ATTENDANCE_STATUS_LABELS[r.status]}</StatusChip>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
