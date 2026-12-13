import { Canvas, type CanvasProps } from '@react-three/fiber';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from '@/hooks/useTilt';
import { StaticOrb } from './StaticOrb';

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

type SceneFrameProps = {
  children: ReactNode;
  className?: string;
  camera?: CanvasProps['camera'];
  fallback?: ReactNode;
};

/**
 * Shared WebGL host: caps pixel ratio, pauses rendering while off-screen
 * (saves battery on the dashboard), and renders a static fallback when
 * WebGL is unavailable.
 */
export default function SceneFrame({ children, className, camera, fallback }: SceneFrameProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(true);
  const [supported] = useState(hasWebGL);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.01 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (!supported) {
    return <div className={className}>{fallback ?? <StaticOrb />}</div>;
  }

  return (
    <div ref={hostRef} className={className}>
      <Canvas
        dpr={[1, 1.75]}
        camera={camera ?? { position: [0, 0, 6], fov: 45 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        frameloop={!visible ? 'never' : reduced ? 'demand' : 'always'}
      >
        {children}
      </Canvas>
    </div>
  );
}
