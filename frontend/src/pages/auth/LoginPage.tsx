import { useState } from 'react';
import { lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import { CalendarCheck2, Eye, EyeOff, Fingerprint, Lock, LogIn, ShieldCheck, Sparkles, UserRound, UsersRound } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { StaticOrb } from '@/components/three/StaticOrb';

const HeroScene = lazy(() => import('@/components/three/HeroScene'));
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';

const IS_DEMO = import.meta.env.VITE_DEMO_MODE === 'true';

// Public sample accounts that exist only in the demo deployment's seeded data.
const DEMO_ACCOUNTS = [
  { role: 'HR Manager', email: 'hr@leaveops.dev', password: 'LeaveOpsDemo2026' },
  { role: 'Employee', email: 'bilal@leaveops.dev', password: 'Employee2026' },
] as const;

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  rememberMe: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function getApiErrorMessage(error: unknown) {
  if (typeof error === 'object' && error && 'response' in error) {
    const response = (error as { response?: { status?: number; data?: { detail?: unknown } } })
      .response;
    const detail = response?.data?.detail;

    if (Array.isArray(detail)) {
      return 'Please fix the highlighted fields.';
    }

    if (typeof detail === 'string') {
      return detail;
    }
  }

  return 'Unable to sign in right now. Please try again.';
}

export function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    setValue,
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: true,
    },
  });

  function signInAsDemo(account: (typeof DEMO_ACCOUNTS)[number]) {
    setValue('email', account.email, { shouldValidate: true });
    setValue('password', account.password, { shouldValidate: true });
    void handleSubmit(onSubmit)();
  }

  async function onSubmit(values: LoginFormValues) {
    setSubmitError(null);

    try {
      await login({
        email: values.email,
        password: values.password,
        rememberMe: values.rememberMe,
      });
      toast.success('Signed in successfully');
      navigate(fromPath, { replace: true });
    } catch (error) {
      const apiError = error as {
        response?: { status?: number; data?: { detail?: unknown } };
      };

      if (apiError.response?.status === 422 && Array.isArray(apiError.response.data?.detail)) {
        for (const issue of apiError.response.data.detail as Array<{ loc?: unknown[]; msg?: string }>) {
          const fieldName = issue.loc?.[issue.loc.length - 1];
          if (fieldName === 'username') {
            setError('email', { type: 'server', message: issue.msg ?? 'Invalid email' });
          }
          if (fieldName === 'password') {
            setError('password', { type: 'server', message: issue.msg ?? 'Invalid password' });
          }
        }
        setSubmitError('Please correct the highlighted fields.');
        return;
      }

      const message = getApiErrorMessage(error);
      setSubmitError(message);
      toast.error(message);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="aurora" aria-hidden />
      <div className="grid-backdrop" aria-hidden />

      <div className="relative z-10 grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
        {/* 3D hero */}
        <section className="relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
          <div className="flex items-center gap-3">
            <BrandMark />
            <span className="font-['Space_Grotesk'] text-xl font-bold tracking-tight">LeaveOps</span>
          </div>

          <div className="absolute inset-x-0 top-[6%] h-[62%]">
            <Suspense fallback={<StaticOrb />}>
              <HeroScene className="h-full w-full" />
            </Suspense>
          </div>

          <motion.div
            className="relative max-w-xl"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <p className="eyebrow">Workforce operations, reimagined</p>
            <h1 className="mt-4 text-4xl font-bold leading-[1.08] tracking-tight xl:text-5xl">
              <span className="text-gradient">Leave, attendance &amp; people ops</span> in one secure command center.
            </h1>
            <div className="mt-8 flex flex-wrap gap-3">
              {[
                { icon: Fingerprint, label: 'Punch in / out' },
                { icon: CalendarCheck2, label: 'Smart leave engine' },
                { icon: Lock, label: 'httpOnly sessions + lockout' },
              ].map(({ icon: Icon, label }) => (
                <span key={label} className="glass inline-flex items-center gap-2 rounded-full border border-border/60 px-4 py-2 text-sm text-text-muted">
                  <Icon size={15} className="text-accent" />
                  {label}
                </span>
              ))}
            </div>
          </motion.div>
        </section>

        {/* Form */}
        <section className="flex items-center justify-center px-4 py-10 sm:px-8">
          <motion.div
            className="w-full max-w-md"
            initial={{ opacity: 0, y: 30, rotateX: 8 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ transformPerspective: 1200 }}
          >
            <Card className="p-8 sm:p-10">
              <div className="flex items-center gap-3 lg:hidden">
                <BrandMark size={38} />
                <span className="font-['Space_Grotesk'] text-lg font-bold">LeaveOps</span>
              </div>
              <div className="mt-6 lg:mt-0">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
                  <ShieldCheck size={13} /> Secure sign-in
                </div>
                <h2 className="mt-4 text-3xl font-bold tracking-tight text-text">Welcome back</h2>
                <p className="mt-2 text-sm leading-6 text-text-muted">
                  Sign in with your company email to access your workspace.
                </p>
              </div>

        <form className="mt-6 space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div>
            <label className="mb-2 block text-sm font-medium text-text" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className="input-field"
              placeholder="you@company.com"
              {...register('email')}
            />
            {errors.email ? <p className="mt-2 text-sm text-red-400">{errors.email.message}</p> : null}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-text" htmlFor="password">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="input-field pr-12"
                placeholder="••••••••"
                {...register('password')}
              />
              <button
                type="button"
                className="absolute inset-y-0 right-0 flex items-center px-4 text-text-muted transition hover:text-text"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {errors.password ? <p className="mt-2 text-sm text-red-400">{errors.password.message}</p> : null}
          </div>

          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm text-text-muted">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-border bg-surface-soft text-accent focus:ring-accent/20"
                {...register('rememberMe')}
              />
              Remember me
            </label>
            <Link to="/forgot-password" className="text-sm font-medium text-accent hover:underline">
              Forgot password?
            </Link>
          </div>

          {submitError ? (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-rose-300">
              {submitError}
            </div>
          ) : null}

          <Button type="submit" className="w-full gap-2 py-3.5" disabled={isSubmitting}>
            <LogIn size={18} />
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        {IS_DEMO ? (
          <div className="mt-6 rounded-2xl border border-accent/30 bg-accent/5 p-4">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              <Sparkles size={14} /> Public demo
            </p>
            <p className="mt-2 text-sm leading-6 text-text-muted">
              Try it with sample data. Everything resets every night.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => signInAsDemo(account)}
                  className="flex items-center gap-3 rounded-xl border border-border bg-surface-soft px-3 py-2.5 text-left transition hover:border-accent/60 disabled:opacity-60"
                >
                  {account.role === 'HR Manager' ? <UsersRound size={18} className="text-accent" /> : <UserRound size={18} className="text-accent" />}
                  <span>
                    <span className="block text-sm font-semibold text-text">Sign in as {account.role}</span>
                    <span className="block text-xs text-text-muted">{account.email}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
            </Card>
            <p className="mt-6 text-center text-xs text-text-muted">
              Accounts are invite-only. Ask HR for an activation link.
            </p>
          </motion.div>
        </section>
      </div>
    </div>
  );
}
