import { cn } from '@/utils/cn';

/** Layered 3D-ish logo mark built from CSS only. */
export function BrandMark({ className, size = 44 }: { className?: string; size?: number }) {
  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size, perspective: 300 }} aria-hidden>
      <div
        className="absolute inset-0 rounded-[30%] bg-brand-gradient shadow-glow"
        style={{ transform: 'rotateX(18deg) rotateY(-18deg) translateZ(0)' }}
      />
      <div
        className="absolute inset-[22%] rounded-[30%] border-2 border-white/80 bg-white/10 backdrop-blur"
        style={{ transform: 'rotateX(18deg) rotateY(-18deg) translateZ(10px)' }}
      />
      <div
        className="absolute left-1/2 top-1/2 h-[18%] w-[18%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white"
        style={{ transform: 'translate(-50%, -50%) translateZ(16px)' }}
      />
    </div>
  );
}
