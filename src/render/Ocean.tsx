import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { PlaneGeometry } from 'three';
import { WATER_LEVEL } from '../sim/constants';

const SIZE = 400;
const SEGMENTS = 60;

export function Ocean() {
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const pos = geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, Math.sin(x * 0.15 + t * 1.2) * 0.15 + Math.cos(z * 0.12 + t * 0.9) * 0.15);
    }
    pos.needsUpdate = true;
  });

  return (
    <mesh geometry={geometry} position={[0, WATER_LEVEL, 0]} raycast={() => null}>
      <meshStandardMaterial
        color="#2f8fc7"
        transparent
        opacity={0.78}
        flatShading
        roughness={0.3}
        metalness={0.1}
      />
    </mesh>
  );
}
