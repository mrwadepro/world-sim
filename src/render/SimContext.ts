import { createContext, useContext, type RefObject } from 'react';
import type { Sim, SimSnapshot } from '../sim/sim';

export interface SimHandle {
  sim: Sim;
  /** Latest snapshot, refreshed every frame by <SimDriver>; read it in useFrame, not in render. */
  snapshot: RefObject<SimSnapshot>;
}

export const SimContext = createContext<SimHandle | null>(null);

export function useSim(): SimHandle {
  const handle = useContext(SimContext);
  if (!handle) throw new Error('useSim must be used inside <SimContext>');
  return handle;
}
