import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferAttribute,
  BufferGeometry,
  Vector3,
  type AmbientLight,
  type LineSegments,
} from 'three';
import { useSim } from './SimContext';
import { enableThunderOnFirstGesture, playThunder } from './thunder';

const SEGMENTS = 14;
const HEIGHT = 60;
const FLASH_TIME = 0.35;
const at = new Vector3();

/** A jagged bolt and a sky flash for each lightning event, followed by thunder. */
export function Lightning() {
  const { snapshot } = useSim();
  const bolt = useRef<LineSegments>(null);
  const flash = useRef<AmbientLight>(null);
  const life = useRef(0);
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(SEGMENTS * 2 * 3), 3));
    return g;
  }, []);

  useEffect(enableThunderOnFirstGesture, []);

  useFrame(({ camera }, dt) => {
    const strike = snapshot.current.events.find((e) => e.type === 'lightning');
    if (strike) {
      const [x, y, z] = strike.position;
      const attr = geometry.getAttribute('position') as BufferAttribute;
      let px = x;
      let pz = z;
      for (let i = 0; i < SEGMENTS; i++) {
        const t0 = i / SEGMENTS;
        const t1 = (i + 1) / SEGMENTS;
        const last = i === SEGMENTS - 1;
        const nx = last ? x : x + (Math.random() - 0.5) * 6 * (1 - t1);
        const nz = last ? z : z + (Math.random() - 0.5) * 6 * (1 - t1);
        attr.setXYZ(i * 2, px, y + HEIGHT * (1 - t0), pz);
        attr.setXYZ(i * 2 + 1, nx, y + HEIGHT * (1 - t1), nz);
        px = nx;
        pz = nz;
      }
      attr.needsUpdate = true;
      geometry.computeBoundingSphere();
      life.current = FLASH_TIME;
      playThunder(camera.position.distanceTo(at.set(x, y, z)));
    }
    life.current = Math.max(0, life.current - dt);
    const k = life.current / FLASH_TIME;
    if (bolt.current) bolt.current.visible = k > 0;
    // Flicker: the flash dips once before fading out.
    if (flash.current)
      flash.current.intensity = k > 0 ? 3 * k * (k > 0.6 && k < 0.75 ? 0.3 : 1) : 0;
  });

  return (
    <>
      <lineSegments ref={bolt} geometry={geometry} visible={false} raycast={() => null}>
        <lineBasicMaterial color="#f4f7ff" />
      </lineSegments>
      <ambientLight ref={flash} color="#dfe8ff" intensity={0} />
    </>
  );
}
