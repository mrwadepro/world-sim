import { describe, expect, it } from 'vitest';
import { MAX_FLING_SPEED } from '../sim/constants';
import { FLING_WINDOW, UPWARD_BIAS, flingVelocity, type PointerSample } from './flingVelocity';

const sample = (t: number, x: number, y = 5, z = 0): PointerSample => ({ t, p: [x, y, z] });

describe('flingVelocity', () => {
  it('is zero when the pointer did not move', () => {
    const v = flingVelocity([sample(0, 1), sample(0.05, 1), sample(0.1, 1)], 0.1);
    expect(v).toEqual([0, 0, 0]);
  });

  it('is zero with fewer than two recent samples', () => {
    expect(flingVelocity([], 1)).toEqual([0, 0, 0]);
    expect(flingVelocity([sample(1, 3)], 1)).toEqual([0, 0, 0]);
  });

  it('ignores movement older than the window (a drag that stopped before release)', () => {
    const v = flingVelocity(
      [sample(0, 0), sample(0.5, 10), sample(0.55, 10)],
      0.55 + FLING_WINDOW / 2,
    );
    expect(v).toEqual([0, 0, 0]);
  });

  it('measures speed and adds an upward bias proportional to horizontal speed', () => {
    const [vx, vy, vz] = flingVelocity([sample(0, 0), sample(0.05, 0.25), sample(0.1, 0.5)], 0.1);
    expect(vx).toBeCloseTo(5);
    expect(vz).toBeCloseTo(0);
    expect(vy).toBeCloseTo(5 * UPWARD_BIAS);
  });

  it('clamps a violent flick to the maximum fling speed, keeping its direction', () => {
    const [vx, vy, vz] = flingVelocity([sample(0, 0), sample(0.05, 0, 5, 20)], 0.05);
    expect(Math.hypot(vx, vy, vz)).toBeCloseTo(MAX_FLING_SPEED);
    expect(vx).toBeCloseTo(0);
    expect(vy / vz).toBeCloseTo(UPWARD_BIAS);
  });
});
