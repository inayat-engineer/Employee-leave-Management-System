import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Ban,
  CheckCircle2,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Timer,
  UserMinus,
  UserPlus,
  UserCog,
  XCircle,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { fetchAuditLogs, type AuditLog } from '@/services/audit';
import { parseUtc } from '@/services/attendance';

const ACTIONS: Record<string, { label: string; icon: typeof LogIn; tone: string }> = {
  login: { label: 'Signed in', icon: LogIn, tone: 'text-emerald-400 bg-emerald-500/10' },
  login_failed: { label: 'Failed sign-in', icon: ShieldAlert, tone: 'text-rose-400 bg-rose-500/10' },
  account_locked: { label: 'Account locked', icon: Lock, tone: 'text-rose-400 bg-rose-500/10' },
  logout_all: { label: 'Signed out everywhere', icon: LogOut, tone: 'text-cyan-400 bg-cyan-500/10' },
  password_reset: { label: 'Password reset', icon: KeyRound, tone: 'text-amber-400 bg-amber-500/10' },
  password_changed: { label: 'Password changed', icon: KeyRound, tone: 'text-amber-400 bg-amber-500/10' },
  invite_accepted: { label: 'Invite accepted', icon: UserPlus, tone: 'text-emerald-400 bg-emerald-500/10' },
  employee_invited: { label: 'Employee invited', icon: UserPlus, tone: 'text-violet-400 bg-violet-500/10' },
  employee_updated: { label: 'Employee updated', icon: UserCog, tone: 'text-violet-400 bg-violet-500/10' },
  employee_deactivated: { label: 'Employee deactivated', icon: Ban, tone: 'text-rose-400 bg-rose-500/10' },
  employee_reactivated: { label: 'Employee reactivated', icon: CheckCircle2, tone: 'text-emerald-400 bg-emerald-500/10' },
  employee_deleted: { label: 'Employee deleted', icon: UserMinus, tone: 'text-rose-400 bg-rose-500/10' },
  leave_approved: { label: 'Leave approved', icon: CheckCircle2, tone: 'text-emerald-400 bg-emerald-500/10' },
  leave_rejected: { label: 'Leave rejected', icon: XCircle, tone: 'text-rose-400 bg-rose-500/10' },
  punch_in: { label: 'Punched in', icon: Timer, tone: 'text-cyan-400 bg-cyan-500/10' },
  punch_out: { label: 'Punched out', icon: Timer, tone: 'text-cyan-400 bg-cyan-500/10' },
};

const PAGE = 40;

export function AuditLogPage() {
  const [items, setItems] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [action, setAction] = useState('');
  const [skip, setSkip] = useState(0);

  useEffect(() => {
    fetchAuditLogs({ action: action || undefined, skip, limit: PAGE })
      .then((page) => {
        setItems(page.items);
        setTotal(page.total);
      })
      .catch(() => toast.error('Unable to load the audit log.'));
  }, [action, skip]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">HR Console · Security</p>
          <h1 className="mt-2 flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-4xl">
            <span className="text-gradient">Audit Log</span>
            <ShieldCheck className="text-accent" />
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-text-muted">
            Append-only record of sign-ins, account changes, approvals and punches. Entries can't be edited or deleted from the app.
          </p>
        </div>
        <select
          className="input-field w-auto"
          value={action}
          onChange={(e) => {
            setSkip(0);
            setAction(e.target.value);
          }}
        >
          <option value="">All events</option>
          {Object.entries(ACTIONS).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </select>
      </div>

      <Card className="p-0">
        {items.length === 0 ? (
          <p className="px-6 py-16 text-center text-sm text-text-muted">No events yet.</p>
        ) : (
          <ol className="divide-y divide-border/50">
            {items.map((log) => {
              const meta = ACTIONS[log.action] ?? { label: log.action, icon: ShieldCheck, tone: 'text-text-muted bg-surface-soft' };
              const Icon = meta.icon;
              return (
                <li key={log.id} className="flex items-start gap-4 px-6 py-4 transition hover:bg-surface-soft/30">
                  <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.tone}`}>
                    <Icon size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-semibold text-text">{meta.label}</span>
                      <span className="text-text-muted"> · {log.actor_email ?? 'unknown'}</span>
                      {log.target_type ? (
                        <span className="text-text-muted">
                          {' '}→ {log.target_type} #{log.target_id}
                        </span>
                      ) : null}
                    </p>
                    {log.detail ? <p className="mt-0.5 truncate text-xs text-text-muted">{log.detail}</p> : null}
                  </div>
                  <div className="shrink-0 text-right text-xs text-text-muted">
                    <p>{parseUtc(log.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
                    <p className="font-mono">{log.ip_address ?? ''}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      <div className="flex items-center justify-between text-sm text-text-muted">
        <span>
          {total === 0 ? 0 : skip + 1}–{Math.min(skip + PAGE, total)} of {total}
        </span>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={skip === 0} onClick={() => setSkip(Math.max(skip - PAGE, 0))}>
            Previous
          </Button>
          <Button variant="secondary" disabled={skip + PAGE >= total} onClick={() => setSkip(skip + PAGE)}>
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
