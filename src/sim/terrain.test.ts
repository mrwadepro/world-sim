import { describe, expect, it } from 'vitest';
import { generateTerrain, heightAt, isWater } from './terrain';

describe('terrain', () => {
  it('is deterministic for a seed', () => {
    expect(generateTerrain(7).heights).toEqual(generateTerrain(7).heights);
    expect(generateTerrain(7).heights).not.toEqual(generateTerrain(8).heights);
  });

  it.each([1, 2, 3, 42, 1234])(
    'has land at the centre and sea on every border (seed %i)',
    (seed) => {
      const t = generateTerrain(seed);
      const verts = t.resolution + 1;
      expect(heightAt(t, 0, 0)).toBeGreaterThan(0);
      for (let i = 0; i < verts; i++) {
        for (const idx of [i, (verts - 1) * verts + i, i * verts, i * verts + verts - 1]) {
          expect(t.heights[idx]).toBeLessThan(0);
        }
      }
      expect(isWater(t, 49, 49)).toBe(true);
      expect(isWater(t, 0, 0)).toBe(false);
    },
  );

  it('interpolates between grid points', () => {
    const t = generateTerrain(1);
    const step = t.size / t.resolution;
    const x0 = 0;
    const a = heightAt(t, x0, 0);
    const b = heightAt(t, x0 + step, 0);
    expect(heightAt(t, x0 + step / 2, 0)).toBeCloseTo((a + b) / 2, 5);
    const verts = t.resolution + 1;
    const mid = t.resolution / 2;
    expect(a).toBeCloseTo(t.heights[mid * verts + mid] ?? NaN, 5);
  });
});
