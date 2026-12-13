import { NavLink, useLocation } from 'react-router-dom';
import {
  CalendarHeart,
  ClipboardList,
  FilePlus2,
  Fingerprint,
  History,
  LayoutDashboard,
  LogOut,
  Radar,
  Settings,
  ShieldCheck,
  UserCircle2,
  Users,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/utils/cn';
import { BrandMark } from '@/components/ui/BrandMark';

type NavItem = {
  label: string;
  path: string;
  icon: typeof LayoutDashboard;
  roles: Array<'hr' | 'employee'>;
  section: 'main' | 'people' | 'account';
};

const navigationItems: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['hr', 'employee'], section: 'main' },
  { label: 'Attendance', path: '/attendance', icon: Fingerprint, roles: ['hr', 'employee'], section: 'main' },
  { label: 'Apply Leave', path: '/apply-leave', icon: FilePlus2, roles: ['hr', 'employee'], section: 'main' },
  { label: 'Leave History', path: '/leave-history', icon: History, roles: ['hr', 'employee'], section: 'main' },
  { label: 'Holidays', path: '/holidays', icon: CalendarHeart, roles: ['hr', 'employee'], section: 'main' },
  { label: 'Employees', path: '/employees', icon: Users, roles: ['hr'], section: 'people' },
  { label: 'Leave Requests', path: '/leave-requests', icon: ClipboardList, roles: ['hr'], section: 'people' },
  { label: 'Team Attendance', path: '/team-attendance', icon: Radar, roles: ['hr'], section: 'people' },
  { label: 'Audit Log', path: '/audit-log', icon: ShieldCheck, roles: ['hr'], section: 'people' },
  { label: 'Profile', path: '/profile', icon: UserCircle2, roles: ['hr', 'employee'], section: 'account' },
  { label: 'Settings', path: '/settings', icon: Settings, roles: ['hr', 'employee'], section: 'account' },
];

const SECTION_LABELS = { main: 'Workspace', people: 'HR Console', account: 'Account' } as const;

type AppSidebarProps = {
  mobile?: boolean;
  onNavigate?: () => void;
};

export function AppSidebar({ mobile = false, onNavigate }: AppSidebarProps) {
  const { logout, user } = useAuth();
  const location = useLocation();
  const role = user?.is_superuser ? 'hr' : 'employee';
  const visibleItems = navigationItems.filter((item) => item.roles.includes(role));
  const sections = (['main', 'people', 'account'] as const).filter((s) => visibleItems.some((i) => i.section === s));
  const initials = (user?.full_name ?? 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <aside
      className={cn(
        'glass flex h-full flex-col overflow-y-auto border-border/50 px-4 py-6',
        mobile ? 'w-full' : 'border-r',
      )}
    >
      <div className="flex items-center gap-3 px-2 pb-8">
        <BrandMark />
        <div>
          <p className="font-['Space_Grotesk'] text-lg font-bold tracking-tight text-text">LeaveOps</p>
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-text-muted">
            {role === 'hr' ? 'HR Command Center' : 'Employee Portal'}
          </p>
        </div>
      </div>

      <nav className="space-y-6">
        {sections.map((section) => (
          <div key={section}>
            <p className="eyebrow px-3 pb-2">{SECTION_LABELS[section]}</p>
            <div className="space-y-1">
              {visibleItems
                .filter((item) => item.section === section)
                .map((item) => {
                  const Icon = item.icon;
                  const active = location.pathname === item.path;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={onNavigate}
                      className={cn(
                        'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-200',
                        active ? 'text-text' : 'text-text-muted hover:text-text',
                      )}
                    >
                      {active ? (
                        <motion.span
                          layoutId={mobile ? 'nav-active-mobile' : 'nav-active'}
                          className="absolute inset-0 rounded-xl border border-accent/30 bg-gradient-to-r from-accent/20 to-accent-muted/5 shadow-glow"
                          transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                        />
                      ) : null}
                      <Icon
                        size={18}
                        className={cn('relative transition-transform group-hover:scale-110', active ? 'text-accent' : '')}
                      />
                      <span className="relative">{item.label}</span>
                    </NavLink>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-auto pt-6">
        <div className="gradient-border relative flex items-center gap-3 rounded-2xl bg-surface-soft/60 p-3">
          {user?.profile_picture_url ? (
            <img src={user.profile_picture_url} alt="" className="h-10 w-10 rounded-xl object-cover" referrerPolicy="no-referrer" />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-gradient text-sm font-bold text-white">
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-text">{user?.full_name ?? 'Employee'}</p>
            <p className="truncate text-xs text-text-muted">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-lg p-2 text-text-muted transition hover:bg-rose-500/10 hover:text-rose-400"
            aria-label="Log out"
            title="Log out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </aside>
  );
}
