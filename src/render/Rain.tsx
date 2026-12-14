import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Object3D, type InstancedMesh } from 'three';
import { useSim } from './SimContext';

const POOL = window.matchMedia?.('(pointer: coarse)').matches ? 800 : 1500;
const SPREAD = 60;
const TOP = 40;
const FALL_SPEED = 32;

/** Rain streaks falling in a box around the camera; how many show follows the sim's rain level. */
export function Rain() {
  const { snapshot } = useSim();
  const mesh = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const drops = useMemo(
    () =>
      Array.from({ length: POOL }, () => ({
        x: (Math.random() - 0.5) * SPREAD,
        y: Math.random() * TOP,
        z: (Math.random() - 0.5) * SPREAD,
        speed: FALL_SPEED * (0.8 + Math.random() * 0.4),
      })),
    [],
  );

  useFrame(({ camera }, dt) => {
    const m = mesh.current;
    if (!m) return;
    const visible = Math.round(POOL * snapshot.current.weather.rain);
    m.count = visible;
    m.visible = visible > 0;
    if (!visible) return;
    const cx = camera.position.x;
    const cz = camera.position.z;
    for (let i = 0; i < visible; i++) {
      const d = drops[i];
      if (!d) continue;
      d.y -= d.speed * dt;
      if (d.y < 0) d.y += TOP;
      // Wrap drops around the camera so the shower follows the view.
      const x = cx + ((((d.x - cx) % SPREAD) + SPREAD * 1.5) % SPREAD) - SPREAD / 2;
      const z = cz + ((((d.z - cz) % SPREAD) + SPREAD * 1.5) % SPREAD) - SPREAD / 2;
      dummy.position.set(x, d.y, z);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, POOL]}
      frustumCulled={false}
      raycast={() => null}
      visible={false}
    >
      <boxGeometry args={[0.03, 0.7, 0.03]} />
      <meshBasicMaterial color="#cfe3f2" transparent opacity={0.55} depthWrite={false} />
    </instancedMesh>
  );
}
