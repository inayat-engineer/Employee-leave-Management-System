import { ButtonHTMLAttributes, forwardRef } from 'react';
import { twMerge } from 'tailwind-merge';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
};

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-gradient text-white shadow-glow hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 active:brightness-95 focus-visible:ring-accent/40',
  secondary:
    'border border-border bg-surface-soft/80 text-text hover:-translate-y-0.5 hover:border-accent/50 hover:bg-surface-soft',
  ghost: 'text-text-muted hover:bg-surface-soft hover:text-text',
  danger:
    'border border-rose-500/40 bg-rose-500/10 text-rose-400 hover:-translate-y-0.5 hover:bg-rose-500/20 focus-visible:ring-rose-500/40',
  success:
    'bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-[0_18px_40px_-18px_rgb(16_185_129/0.8)] hover:-translate-y-0.5 hover:brightness-110',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'primary', type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={twMerge(
        'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:pointer-events-none disabled:opacity-50',
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
});
