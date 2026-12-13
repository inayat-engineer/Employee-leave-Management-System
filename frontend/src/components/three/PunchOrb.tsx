import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial, Sparkles } from '@react-three/drei';
import { Color, type Mesh } from 'three';
import SceneFrame from './SceneFrame';

export type OrbState = 'idle' | 'working' | 'done' | 'blocked';

const PALETTE: Record<OrbState, { core: string; ring: string; emissive: string }> = {
  idle: { core: '#8b5cf6', ring: '#22d3ee', emissive: '#4c1d95' },
  working: { core: '#10b981', ring: '#34d399', emissive: '#065f46' },
  done: { core: '#22d3ee', ring: '#8b5cf6', emissive: '#155e75' },
  blocked: { core: '#64748b', ring: '#94a3b8', emissive: '#1e293b' },
};

function Orb({ state }: { state: OrbState }) {
  const core = useRef<Mesh>(null);
  const ringA = useRef<Mesh>(null);
  const ringB = useRef<Mesh>(null);
  const target = PALETTE[state];
  const speed = state === 'working' ? 1.4 : 0.4;

  useFrame((clock, delta) => {
    const t = clock.clock.elapsedTime;
    if (core.current) {
      const material = core.current.material as unknown as { color: Color; emissive: Color };
      material.color.lerp(new Color(target.core), Math.min(delta * 3, 1));
      material.emissive.lerp(new Color(target.emissive), Math.min(delta * 3, 1));
      const pulse = state === 'working' ? 1 + Math.sin(t * 2.4) * 0.04 : 1;
      core.current.scale.setScalar(pulse);
    }
    if (ringA.current) ringA.current.rotation.z += delta * speed;
    if (ringB.current) ringB.current.rotation.z -= delta * speed * 0.7;
  });

  return (
    <Float speed={1.2} floatIntensity={0.5} rotationIntensity={0.3}>
      <mesh ref={core}>
        <sphereGeometry args={[1.1, 96, 96]} />
        <MeshDistortMaterial color={target.core} emissive={target.emissive} emissiveIntensity={0.5} roughness={0.1} metalness={0.5} distort={state === 'working' ? 0.38 : 0.22} speed={state === 'working' ? 3 : 1.4} />
      </mesh>
      <mesh ref={ringA} rotation={[Math.PI / 2.3, 0, 0]}>
        <torusGeometry args={[1.65, 0.02, 16, 160]} />
        <meshBasicMaterial color={target.ring} transparent opacity={0.85} />
      </mesh>
      <mesh ref={ringB} rotation={[Math.PI / 1.7, 0.5, 0]}>
        <torusGeometry args={[1.95, 0.012, 16, 160]} />
        <meshBasicMaterial color={target.core} transparent opacity={0.5} />
      </mesh>
      <Sparkles count={state === 'working' ? 50 : 24} scale={4.5} size={2.5} speed={speed * 0.5} color={target.ring} />
    </Float>
  );
}

export default function PunchOrb({ state, className }: { state: OrbState; className?: string }) {
  return (
    <SceneFrame className={className} camera={{ position: [0, 0, 5.6], fov: 45 }}>
      <ambientLight intensity={0.4} />
      <pointLight position={[3, 3, 4]} intensity={30} color="#ffffff" />
      <pointLight position={[-3, -2, 2]} intensity={25} color={PALETTE[state].ring} />
      <Orb state={state} />
    </SceneFrame>
  );
}
