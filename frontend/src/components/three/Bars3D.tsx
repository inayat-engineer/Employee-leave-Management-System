import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, OrbitControls, RoundedBox } from '@react-three/drei';
import { Color, type Mesh } from 'three';
import SceneFrame from './SceneFrame';

type Datum = { label: string; value: number };

function Bar({ x, height, color, datum }: { x: number; height: number; color: string; datum: Datum }) {
  const ref = useRef<Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const base = useMemo(() => new Color(color), [color]);
  const hot = useMemo(() => new Color('#ffffff'), []);

  useFrame((_, delta) => {
    if (!ref.current) return;
    // Grow from the floor on mount; ease toward the target height.
    const current = ref.current.scale.y;
    const next = current + (Math.max(height, 0.04) - current) * Math.min(delta * 4, 1);
    ref.current.scale.y = next;
    ref.current.position.y = next / 2;
    const material = ref.current.material as unknown as { emissive: Color };
    material.emissive.lerp(hovered ? hot : base, Math.min(delta * 6, 1));
  });

  return (
    <group position={[x, 0, 0]}>
      <RoundedBox
        ref={ref}
        args={[0.56, 1, 0.56]}
        radius={0.08}
        scale={[1, 0.01, 1]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={hovered ? 0.5 : 0.25} metalness={0.35} roughness={0.25} transparent opacity={0.95} />
      </RoundedBox>
      {hovered ? (
        <Html position={[0, Math.max(height, 0.2) + 0.45, 0]} center distanceFactor={9}>
          <div className="whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text shadow-glow">
            {datum.label}: {datum.value}
          </div>
        </Html>
      ) : null}
      <Html position={[0, -0.32, 0.4]} center distanceFactor={10}>
        <span className="select-none text-[10px] font-medium uppercase tracking-wider text-text-muted">{datum.label}</span>
      </Html>
    </group>
  );
}

/** Interactive 3D column chart (drag to rotate, hover for values). */
export default function Bars3D({ data, className }: { data: Datum[]; className?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const maxHeight = 3;
  const spacing = 0.78;
  const offset = ((data.length - 1) * spacing) / 2;
  const colors = ['#8b5cf6', '#7c6cf5', '#6d7cf4', '#5e8cf2', '#4f9cf0', '#40acee', '#31bcec', '#22d3ee', '#31bcec', '#40acee', '#5e8cf2', '#7c6cf5'];

  return (
    <SceneFrame className={className} camera={{ position: [0, 2.6, 9.6], fov: 38 }}>
      <ambientLight intensity={0.55} />
      <directionalLight position={[4, 8, 6]} intensity={1.4} />
      <pointLight position={[-6, 3, 2]} intensity={30} color="#8b5cf6" />
      <group position={[0, -1.3, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
          <planeGeometry args={[data.length * spacing + 0.8, 1.6]} />
          <meshStandardMaterial color="#8b5cf6" transparent opacity={0.14} />
        </mesh>
        {data.map((datum, i) => (
          <Bar
            key={datum.label}
            x={i * spacing - offset}
            height={(datum.value / max) * maxHeight}
            color={colors[i % colors.length]}
            datum={datum}
          />
        ))}
      </group>
      <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={0.6} maxPolarAngle={1.45} minAzimuthAngle={-0.7} maxAzimuthAngle={0.7} />
    </SceneFrame>
  );
}
