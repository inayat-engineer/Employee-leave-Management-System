import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  ArrowRight,
  Building2,
  CalendarCheck2,
  CalendarClock,
  CalendarOff,
  CheckCircle2,
  Clock3,
  Fingerprint,
  Hourglass,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { CountUp } from '@/components/ui/CountUp';
import { RingMeter } from '@/components/ui/RingMeter';
import { StatusChip } from '@/components/ui/StatusChip';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { StaticOrb } from '@/components/three/StaticOrb';
import {
  fetchDashboardStats,
  fetchLeaveBalance,
  fetchLeaves,
  fetchMyDashboardStats,
  type DashboardStats,
  type LabelValue,
  type LeaveBalance,
  type LeaveRecord,
  type MyDashboardStats,
} from '@/services/dashboard';
import { LEAVE_TYPE_COLORS, LEAVE_TYPE_LABELS, type LeaveType } from '@/services/leaves';
import { fetchToday, parseUtc, type TodayStatus } from '@/services/attendance';

const Bars3D = lazy(() => import('@/components/three/Bars3D'));

const STATUS_TONE = { pending: 'amber', approved: 'green', rejected: 'rose' } as const;

function fmtRange(a: string, b: string) {
  const f = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
  const s = f.format(new Date(`${a}T00:00:00`));
  return a === b ? s : `${s} – ${f.format(new Date(`${b}T00:00:00`))}`;
}

type Tile = { label: string; value: number; icon: typeof Users; tone: string; hint: string };

export function DashboardPage() {
  const { user } = useAuth();
  const [now, setNow] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [hrStats, setHrStats] = useState<DashboardStats | null>(null);
  const [myStats, setMyStats] = useState<MyDashboardStats | null>(null);
  const [balance, setBalance] = useState<LeaveBalance | null>(null);
  const [recent, setRecent] = useState<LeaveRecord[]>([]);
  const [today, setToday] = useState<TodayStatus | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    (async () => {
      try {
        const [mine, bal, leaves, t, hr] = await Promise.all([
          fetchMyDashboardStats(),
          fetchLeaveBalance(user.id),
          fetchLeaves(user.is_superuser),
          fetchToday().catch(() => null),
          user.is_superuser ? fetchDashboardStats() : Promise.resolve(null),
        ]);
        if (!alive) return;
        setMyStats(mine);
        setBalance(bal);
        setRecent(leaves.slice(0, 5));
        setToday(t);
        setHrStats(hr);
      } catch {
        toast.error('Unable to load dashboard data right now.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user]);

  const greeting = useMemo(() => {
    const h = now.getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  }, [now]);

  if (loading) return <DashboardSkeleton />;

  const isHr = Boolean(user?.is_superuser);
  const monthly: LabelValue[] = (isHr ? hrStats?.monthly : myStats?.monthly) ?? [];
  const byType: LabelValue[] = (isHr ? hrStats?.by_type : myStats?.by_type) ?? [];

  const tiles: Tile[] = isHr
    ? [
        { label: 'Active employees', value: hrStats?.active_employees ?? 0, icon: Users, tone: 'text-accent', hint: `${hrStats?.total_employees ?? 0} accounts in total` },
        { label: 'Checked in today', value: hrStats?.present_today ?? 0, icon: UserCheck, tone: 'text-emerald-400', hint: 'Live from punch-ins' },
        { label: 'On leave today', value: hrStats?.on_leave_today ?? 0, icon: CalendarOff, tone: 'text-cyan-400', hint: 'Approved leave covering today' },
        { label: 'Awaiting approval', value: hrStats?.leaves_pending ?? 0, icon: Hourglass, tone: 'text-amber-400', hint: 'Pending leave requests' },
      ]
    : [
        { label: 'Pending requests', value: myStats?.leaves_pending ?? 0, icon: Hourglass, tone: 'text-amber-400', hint: 'Waiting on HR' },
        { label: 'Approved', value: myStats?.leaves_approved ?? 0, icon: CheckCircle2, tone: 'text-emerald-400', hint: 'All time' },
        { label: 'Rejected', value: myStats?.leaves_rejected ?? 0, icon: XCircle, tone: 'text-rose-400', hint: 'All time' },
        { label: 'Days off this year', value: myStats?.days_taken_this_year ?? 0, icon: CalendarCheck2, tone: 'text-accent', hint: 'Working days, approved' },
      ];

  const balances = [
    { key: 'casual', label: 'Casual', used: balance?.casual_leave_used ?? 0, total: balance?.casual_leave_total ?? 0 },
    { key: 'sick', label: 'Sick', used: balance?.sick_leave_used ?? 0, total: balance?.sick_leave_total ?? 0 },
    { key: 'annual', label: 'Annual', used: balance?.annual_leave_used ?? 0, total: balance?.annual_leave_total ?? 0 },
  ];

  const record = today?.record;
  const attendanceLine = today?.on_leave
    ? 'You are on leave today'
    : record?.punch_out_at
      ? 'Shift completed'
      : record
        ? `Clocked in at ${parseUtc(record.punch_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        : 'Not clocked in yet';

  const container = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };
  const item = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.2, 0.8, 0.2, 1] } } };

  return (
    <motion.div className="space-y-6" variants={container} initial="hidden" animate="show">
      {/* Hero */}
      <motion.div variants={item}>
        <Card className="overflow-hidden bg-radial-grid p-8">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="eyebrow flex items-center gap-2">
                <Sparkles size={13} className="text-accent" /> {greeting}, {user?.full_name?.split(' ')[0] ?? 'there'}
              </p>
              <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
                <span className="text-gradient">{isHr ? 'Your HR command center' : 'Your workday, at a glance'}</span>
              </h1>
              <p className="mt-4 text-sm leading-6 text-text-muted">
                {isHr
                  ? 'Live attendance, approvals and team health in one place.'
                  : 'Check in, track your balance and plan time off without the back-and-forth.'}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
              <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-surface-soft/60 px-5 py-4">
                <Clock3 size={20} className="text-accent" />
                <div>
                  <p className="eyebrow">Local time</p>
                  <p className="font-['Space_Grotesk'] text-2xl font-bold tabular-nums">
                    {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </p>
                </div>
              </div>
              <Link
                to="/attendance"
                className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-surface-soft/60 px-5 py-4 transition hover:border-accent/50"
              >
                <Fingerprint size={20} className={record && !record.punch_out_at ? 'text-emerald-400' : 'text-accent'} />
                <div className="flex-1">
                  <p className="eyebrow">Attendance</p>
                  <p className="text-sm font-semibold">{attendanceLine}</p>
                </div>
                <ArrowRight size={16} className="text-text-muted transition group-hover:translate-x-1 group-hover:text-accent" />
              </Link>
            </div>
          </div>
        </Card>
      </motion.div>

      {/* KPI tiles */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(({ label, value, icon: Icon, tone, hint }) => (
          <motion.div key={label} variants={item}>
            <Card tilt className="h-full p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm text-text-muted">{label}</p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-soft">
                  <Icon size={18} className={tone} />
                </div>
              </div>
              <p className="lift mt-4 font-['Space_Grotesk'] text-4xl font-bold">
                <CountUp value={value} />
              </p>
              <p className="mt-1 text-xs text-text-muted">{hint}</p>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Balances */}
      <div className="grid gap-4 md:grid-cols-3">
        {balances.map((b) => {
          const remaining = Math.max(b.total - b.used, 0);
          return (
            <motion.div key={b.key} variants={item}>
              <Card tilt className="flex items-center gap-5 p-5">
                <RingMeter value={b.total ? (remaining / b.total) * 100 : 0} size={96} stroke={9} />
                <div>
                  <p className="eyebrow">{b.label} leave</p>
                  <p className="mt-1 font-['Space_Grotesk'] text-3xl font-bold">
                    {remaining}
                    <span className="text-base font-medium text-text-muted"> / {b.total} left</span>
                  </p>
                  <p className="text-xs text-text-muted">{b.used} used this cycle</p>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <motion.div variants={item}>
          <Card className="h-full">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold">Leave requests by month</h3>
                <p className="text-sm text-text-muted">
                  {new Date().getFullYear()} · {isHr ? 'whole organisation' : 'your requests'} · drag to rotate, hover a bar
                </p>
              </div>
              <StatusChip tone="violet">3D</StatusChip>
            </div>
            <Suspense fallback={<div className="h-[320px]"><StaticOrb /></div>}>
              <Bars3D data={monthly} className="mt-2 h-[320px] w-full cursor-grab active:cursor-grabbing" />
            </Suspense>
          </Card>
        </motion.div>

        <motion.div variants={item}>
          <Card className="h-full">
            <h3 className="text-lg font-semibold">Leave mix</h3>
            <p className="text-sm text-text-muted">By type, this year</p>
            {byType.length === 0 ? (
              <div className="mt-6 flex h-[240px] items-center justify-center rounded-2xl border border-dashed border-border text-sm text-text-muted">
                No leave requests yet this year.
              </div>
            ) : (
              <>
                <div className="relative mt-2 h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={byType} dataKey="value" nameKey="label" innerRadius={58} outerRadius={88} paddingAngle={3} stroke="none">
                        {byType.map((d) => (
                          <Cell key={d.label} fill={LEAVE_TYPE_COLORS[d.label as LeaveType] ?? '#94a3b8'} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v: number, n: string) => [v, LEAVE_TYPE_LABELS[n as LeaveType] ?? n]}
                        contentStyle={{ background: 'rgb(var(--color-surface))', border: '1px solid rgb(var(--color-border))', borderRadius: 12 }}
                        itemStyle={{ color: 'rgb(var(--color-text))' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-['Space_Grotesk'] text-3xl font-bold">{byType.reduce((a, d) => a + d.value, 0)}</span>
                    <span className="text-[10px] uppercase tracking-widest text-text-muted">requests</span>
                  </div>
                </div>
                <ul className="mt-4 space-y-2">
                  {byType.map((d) => (
                    <li key={d.label} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: LEAVE_TYPE_COLORS[d.label as LeaveType] ?? '#94a3b8' }} />
                        {LEAVE_TYPE_LABELS[d.label as LeaveType] ?? d.label}
                      </span>
                      <span className="font-semibold tabular-nums">{d.value}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
        </motion.div>
      </div>

      <div className={`grid gap-6 ${isHr ? 'xl:grid-cols-[1.6fr_1fr]' : ''}`}>
        {/* Recent */}
        <motion.div variants={item}>
          <Card className="h-full">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold">Recent leave requests</h3>
                <p className="text-sm text-text-muted">Latest five</p>
              </div>
              <Link to={isHr ? '/leave-requests' : '/leave-history'}>
                <Button variant="secondary" className="py-2">
                  View all <ArrowRight size={14} />
                </Button>
              </Link>
            </div>
            <div className="mt-5 space-y-3">
              {recent.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-sm text-text-muted">
                  No leave requests yet.
                </div>
              ) : (
                recent.map((leave) => {
                  const name = leave.employee_name ?? user?.full_name ?? '';
                  return (
                    <div key={leave.id} className="flex items-center gap-4 rounded-2xl border border-border/50 bg-surface-soft/40 p-4 transition hover:border-accent/40 hover:bg-surface-soft/70">
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                        style={{ background: LEAVE_TYPE_COLORS[leave.leave_type] }}
                      >
                        {name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{name}</p>
                          <StatusChip tone={STATUS_TONE[leave.status]}>{leave.status}</StatusChip>
                        </div>
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-text-muted">
                          <CalendarClock size={13} /> {fmtRange(leave.start_date, leave.end_date)} · {LEAVE_TYPE_LABELS[leave.leave_type]}
                          {leave.days ? ` · ${leave.days} day${leave.days > 1 ? 's' : ''}` : ''}
                        </p>
                        <p className="mt-0.5 truncate text-sm text-text-muted">{leave.reason}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        </motion.div>

        {isHr ? (
          <motion.div variants={item}>
            <Card className="h-full">
              <h3 className="flex items-center gap-2 text-lg font-semibold">
                <Building2 size={18} className="text-accent" /> Headcount by department
              </h3>
              <div className="mt-5 space-y-4">
                {(hrStats?.by_department ?? []).map((d) => {
                  const max = Math.max(1, ...(hrStats?.by_department ?? []).map((x) => x.value));
                  return (
                    <div key={d.label}>
                      <div className="flex justify-between text-sm">
                        <span>{d.label}</span>
                        <span className="font-semibold tabular-nums">{d.value}</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-soft">
                        <motion.div
                          className="h-full rounded-full bg-brand-gradient"
                          initial={{ width: 0 }}
                          animate={{ width: `${(d.value / max) * 100}%` }}
                          transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </motion.div>
        ) : null}
      </div>
    </motion.div>
  );
}
