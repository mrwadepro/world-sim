import { createNoise2D } from 'simplex-noise';
import { TERRAIN_RESOLUTION, WATER_LEVEL, WORLD_SIZE } from './constants';
import { createRng } from './rng';

export interface Terrain {
  /** World-space edge length; the terrain spans [-size/2, size/2] on x and z. */
  size: number;
  /** Cells per side; there are (resolution + 1)² height samples. */
  resolution: number;
  /** Row-major by z: heights[iz * (resolution + 1) + ix]. */
  heights: Float32Array;
}

export function generateTerrain(seed: number): Terrain {
  const size = WORLD_SIZE;
  const resolution = TERRAIN_RESOLUTION;
  const verts = resolution + 1;
  const noise = createNoise2D(createRng(seed));
  const heights = new Float32Array(verts * verts);

  for (let iz = 0; iz < verts; iz++) {
    for (let ix = 0; ix < verts; ix++) {
      const x = gridToWorld(size, resolution, ix);
      const z = gridToWorld(size, resolution, iz);
      const d = Math.hypot(x, z) / (size / 2);
      // Dome that is +6 at the centre and -6 at the border, roughened by noise that
      // fades to zero at the border so edges always end up under the sea.
      const base = 6 * (1 - (d / 0.7) ** 2);
      const fbm = noise(x * 0.04, z * 0.04) * 2.5 + noise(x * 0.12, z * 0.12) * 0.8;
      const h = base + fbm * Math.max(0, 1 - d);
      heights[iz * verts + ix] = Math.max(h, -8);
    }
  }
  return { size, resolution, heights };
}

export function gridToWorld(size: number, resolution: number, i: number): number {
  return -size / 2 + (i * size) / resolution;
}

/** Bilinear height at world (x, z); positions outside the terrain clamp to its edge. */
export function heightAt(terrain: Terrain, x: number, z: number): number {
  const { size, resolution, heights } = terrain;
  const verts = resolution + 1;
  const fx = clamp(((x + size / 2) / size) * resolution, 0, resolution);
  const fz = clamp(((z + size / 2) / size) * resolution, 0, resolution);
  const ix = Math.min(Math.floor(fx), resolution - 1);
  const iz = Math.min(Math.floor(fz), resolution - 1);
  const tx = fx - ix;
  const tz = fz - iz;
  const h00 = heights[iz * verts + ix] ?? 0;
  const h10 = heights[iz * verts + ix + 1] ?? 0;
  const h01 = heights[(iz + 1) * verts + ix] ?? 0;
  const h11 = heights[(iz + 1) * verts + ix + 1] ?? 0;
  return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
}

export function isWater(terrain: Terrain, x: number, z: number): boolean {
  return heightAt(terrain, x, z) < WATER_LEVEL;
}

/** World positions of every grid vertex at least `minHeight` above sea level. */
export function landPoints(terrain: Terrain, minHeight: number): Array<[number, number]> {
  const { size, resolution, heights } = terrain;
  const verts = resolution + 1;
  const points: Array<[number, number]> = [];
  for (let iz = 0; iz < verts; iz++) {
    for (let ix = 0; ix < verts; ix++) {
      if ((heights[iz * verts + ix] ?? 0) >= minHeight) {
        points.push([gridToWorld(size, resolution, ix), gridToWorld(size, resolution, iz)]);
      }
    }
  }
  return points;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
