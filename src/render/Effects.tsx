import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Object3D, type InstancedMesh } from 'three';
import type { SimEvent } from '../sim/creatures';
import { useSim } from './SimContext';

const POOL = 200;
const GRAVITY = -14;
const SPLASH = new Color('#dff4ff');
const DUST = new Color('#b89a6a');

/** Pooled particle bursts for splashes and hard landings. */
export function Effects() {
  const { snapshot } = useSim();
  const mesh = useRef<InstancedMesh>(null);
  const next = useRef(0);
  const particles = useMemo(
    () =>
      Array.from({ length: POOL }, () => ({
        p: [0, 0, 0] as [number, number, number],
        v: [0, 0, 0] as [number, number, number],
        life: 0,
      })),
    [],
  );
  const dummy = useMemo(() => new Object3D(), []);

  const burst = (e: SimEvent, m: InstancedMesh) => {
    const splash = e.type === 'splash';
    const count = splash ? 24 : Math.min(30, Math.round(e.intensity * 1.5));
    const speed = splash ? 5 : 1 + e.intensity * 0.25;
    for (let i = 0; i < count; i++) {
      const idx = next.current;
      next.current = (idx + 1) % POOL;
      const part = particles[idx];
      if (!part) continue;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      part.p = [...e.position];
      part.v = [Math.cos(a) * s * 0.5, s, Math.sin(a) * s * 0.5];
      part.life = 0.6 + Math.random() * 0.5;
      m.setColorAt(idx, splash ? SPLASH : DUST);
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  };

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    for (const e of snapshot.current.events) {
      if (e.type === 'splash' || (e.type === 'thud' && e.intensity > 3)) burst(e, m);
    }
    particles.forEach((part, i) => {
      if (part.life > 0) {
        part.life -= dt;
        part.v[1] += GRAVITY * dt;
        part.p[0] += part.v[0] * dt;
        part.p[1] += part.v[1] * dt;
        part.p[2] += part.v[2] * dt;
      }
      dummy.position.set(...part.p);
      dummy.scale.setScalar(part.life > 0 ? Math.min(1, part.life * 2) : 0);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, POOL]}
      frustumCulled={false}
      raycast={() => null}
    >
      <icosahedronGeometry args={[0.12, 0]} />
      <meshBasicMaterial />
    </instancedMesh>
  );
}
