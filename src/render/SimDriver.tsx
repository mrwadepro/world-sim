import { useFrame } from '@react-three/fiber';
import { useSim } from './SimContext';

/** Steps the sim from the render loop and publishes the snapshot without React re-renders. */
export function SimDriver() {
  const { sim, snapshot } = useSim();
  // Runs before other useFrame callbacks so they all see this frame's snapshot.
  useFrame((_, delta) => {
    sim.advance(delta);
    snapshot.current = sim.snapshot();
  }, -1);
  return null;
}
