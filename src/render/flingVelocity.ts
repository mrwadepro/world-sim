import { MAX_FLING_SPEED } from '../sim/constants';

export interface PointerSample {
  /** Seconds. */
  t: number;
  p: [number, number, number];
}

/** Only this much recent drag history counts towards the flick. */
export const FLING_WINDOW = 0.1;
/** Extra upward velocity per unit of horizontal speed, so flicks arc instead of skim. */
export const UPWARD_BIAS = 0.35;

/** Turns the last moments of a drag into a throw velocity (world units per second). */
export function flingVelocity(
  samples: readonly PointerSample[],
  now: number,
): [number, number, number] {
  const recent = samples.filter((s) => now - s.t <= FLING_WINDOW);
  const first = recent[0];
  const last = recent[recent.length - 1];
  if (!first || !last) return [0, 0, 0];
  const dt = last.t - first.t;
  if (dt < 1e-3) return [0, 0, 0];

  const vx = (last.p[0] - first.p[0]) / dt;
  const vz = (last.p[2] - first.p[2]) / dt;
  const vy = (last.p[1] - first.p[1]) / dt + Math.hypot(vx, vz) * UPWARD_BIAS;
  const speed = Math.hypot(vx, vy, vz);
  const scale = speed > MAX_FLING_SPEED ? MAX_FLING_SPEED / speed : 1;
  return [vx * scale, vy * scale, vz * scale];
}
