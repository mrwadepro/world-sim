import { useMemo } from 'react';
import { Color, Float32BufferAttribute, PlaneGeometry } from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { useSim } from './SimContext';

const SAND = new Color('#e8d28a');
const GRASS = new Color('#5fae4b');
const DARK_GRASS = new Color('#3f8a3a');
const ROCK = new Color('#8a8079');
const SEABED = new Color('#c9b26f');

function colourFor(h: number, out: Color): Color {
  if (h < 0) return out.copy(SEABED).multiplyScalar(Math.max(0.45, 1 + h * 0.08));
  if (h < 0.7) return out.copy(SAND);
  if (h < 3) return out.copy(GRASS).lerp(DARK_GRASS, (h - 0.7) / 2.3);
  return out.copy(DARK_GRASS).lerp(ROCK, Math.min(1, (h - 3) / 2));
}

export function Island() {
  const { sim } = useSim();
  const { terrain } = sim;

  const geometry = useMemo(() => {
    const { size, resolution, heights } = terrain;
    // After rotating flat, plane row r sits at z = -size/2 + r·step and column c at x,
    // which is exactly the terrain's row-major-by-z layout.
    const g = new PlaneGeometry(size, size, resolution, resolution);
    g.rotateX(-Math.PI / 2);
    const pos = g.getAttribute('position');
    const colours = new Float32Array(pos.count * 3);
    const c = new Color();
    for (let i = 0; i < pos.count; i++) {
      const h = heights[i] ?? 0;
      pos.setY(i, h);
      colourFor(h, c).toArray(colours, i * 3);
    }
    g.setAttribute('color', new Float32BufferAttribute(colours, 3));
    g.computeVertexNormals();
    return g;
  }, [terrain]);

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    sim.setHandPosition([e.point.x, e.point.y, e.point.z]);
  };

  return (
    <mesh
      name="island"
      geometry={geometry}
      receiveShadow
      onPointerMove={onMove}
      onPointerOut={() => sim.setHandPosition(null)}
    >
      <meshStandardMaterial vertexColors flatShading roughness={0.95} />
    </mesh>
  );
}
