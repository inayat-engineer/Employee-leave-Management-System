import { cn } from '@/utils/cn';

const TONES = {
  green: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
  rose: 'border-rose-500/30 bg-rose-500/10 text-rose-400',
  cyan: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-400',
  violet: 'border-violet-500/30 bg-violet-500/10 text-violet-400',
  slate: 'border-border bg-surface-soft text-text-muted',
} as const;

export type ChipTone = keyof typeof TONES;

export function StatusChip({ tone, children, className }: { tone: ChipTone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold', TONES[tone], className)}>
      {children}
    </span>
  );
}
