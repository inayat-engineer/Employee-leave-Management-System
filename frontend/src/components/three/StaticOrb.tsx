/** Lightweight stand-in while a 3D scene loads, or when WebGL is unavailable. */
export function StaticOrb() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="h-40 w-40 animate-float rounded-full bg-brand-gradient opacity-70 blur-[2px] shadow-glow" />
    </div>
  );
}
