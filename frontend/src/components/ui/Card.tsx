import { HTMLAttributes } from 'react';
import { twMerge } from 'tailwind-merge';
import { useTilt } from '@/hooks/useTilt';

type CardProps = HTMLAttributes<HTMLDivElement> & {
  /** Mouse-follow 3D tilt with a light sheen. Use on small cards. */
  tilt?: boolean;
};

const base =
  'glass gradient-border relative rounded-3xl border border-border/40 p-6 shadow-deep transition-colors duration-300';

export function Card({ className, tilt = false, children, ...props }: CardProps) {
  const tiltHandlers = useTilt<HTMLDivElement>(7);

  if (!tilt) {
    return (
      <div className={twMerge(base, className)} {...props}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={tiltHandlers.ref}
      onPointerMove={tiltHandlers.onPointerMove}
      onPointerLeave={tiltHandlers.onPointerLeave}
      className={twMerge(base, 'tilt', className)}
      {...props}
    >
      <span className="tilt-shine" aria-hidden />
      {children}
    </div>
  );
}
