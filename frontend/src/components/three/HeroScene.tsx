import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial, RoundedBox, Sparkles } from '@react-three/drei';
import type { Group, Mesh } from 'three';
import SceneFrame from './SceneFrame';

const VIOLET = '#8b5cf6';
const CYAN = '#22d3ee';
const GOLD = '#f5be50';

/** Camera follows the pointer a little: cheap, convincing depth. */
function ParallaxRig({ children }: { children: React.ReactNode }) {
  const group = useRef<Group>(null);
  useFrame(({ pointer }, delta) => {
    if (!group.current) return;
    group.current.rotation.y += (pointer.x * 0.35 - group.current.rotation.y) * Math.min(delta * 2, 1);
    group.current.rotation.x += (-pointer.y * 0.2 - group.current.rotation.x) * Math.min(delta * 2, 1);
  });
  return <group ref={group}>{children}</group>;
}

function Core() {
  const mesh = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (mesh.current) mesh.current.rotation.y += delta * 0.15;
  });
  return (
    <Float speed={1.4} rotationIntensity={0.4} floatIntensity={0.8}>
      <mesh ref={mesh}>
        <icosahedronGeometry args={[1.25, 16]} />
        <MeshDistortMaterial color={VIOLET} emissive="#3b1d8f" emissiveIntensity={0.35} roughness={0.15} metalness={0.6} distort={0.32} speed={1.6} />
      </mesh>
    </Float>
  );
}

function Ring({ radius, tilt, speed, color }: { radius: number; tilt: [number, number, number]; speed: number; color: string }) {
  const ref = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.z += delta * speed;
  });
  return (
    <mesh ref={ref} rotation={tilt}>
      <torusGeometry args={[radius, 0.012, 16, 160]} />
      <meshBasicMaterial color={color} transparent opacity={0.75} />
    </mesh>
  );
}

/** Small floating tiles: stand-ins for calendar days orbiting the core. */
function DayTiles() {
  const group = useRef<Group>(null);
  const tiles = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const angle = (i / 14) * Math.PI * 2;
        const r = 2.6 + (i % 3) * 0.35;
        return {
          position: [Math.cos(angle) * r, Math.sin(i * 1.7) * 0.9, Math.sin(angle) * r] as [number, number, number],
          color: i % 5 === 0 ? GOLD : i % 2 ? CYAN : VIOLET,
          scale: 0.16 + (i % 4) * 0.03,
        };
      }),
    [],
  );
  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y -= delta * 0.12;
  });
  return (
    <group ref={group}>
      {tiles.map((tile, i) => (
        <Float key={i} speed={2} floatIntensity={0.6} rotationIntensity={1.2}>
          <RoundedBox args={[1, 1, 0.25]} radius={0.12} position={tile.position} scale={tile.scale}>
            <meshStandardMaterial color={tile.color} emissive={tile.color} emissiveIntensity={0.45} metalness={0.4} roughness={0.3} />
          </RoundedBox>
        </Float>
      ))}
    </group>
  );
}

export default function HeroScene({ className }: { className?: string }) {
  return (
    <SceneFrame className={className} camera={{ position: [0, 0.4, 7], fov: 42 }}>
      <ambientLight intensity={0.35} />
      <pointLight position={[4, 3, 4]} intensity={40} color={CYAN} />
      <pointLight position={[-4, -2, 3]} intensity={35} color={VIOLET} />
      <directionalLight position={[0, 5, 5]} intensity={0.8} />
      <ParallaxRig>
        <Core />
        <Ring radius={1.9} tilt={[Math.PI / 2.4, 0, 0]} speed={0.4} color={CYAN} />
        <Ring radius={2.25} tilt={[Math.PI / 1.8, 0.4, 0]} speed={-0.25} color={VIOLET} />
        <Ring radius={2.6} tilt={[Math.PI / 2.1, -0.5, 0]} speed={0.18} color={GOLD} />
        <DayTiles />
        <Sparkles count={70} scale={[9, 6, 6]} size={2.2} speed={0.35} color={CYAN} opacity={0.7} />
      </ParallaxRig>
    </SceneFrame>
  );
}
