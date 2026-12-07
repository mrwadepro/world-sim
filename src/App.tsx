import { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor, Stats } from '@react-three/drei';
import { Sim } from './sim/sim';
import { Scene } from './render/Scene';
import { SimContext, type SimHandle } from './render/SimContext';
import { Hud } from './ui/Hud';

declare global {
  interface Window {
    __sim?: Sim;
  }
}

const params = new URLSearchParams(window.location.search);
const DEBUG = params.has('debug');
const SEED = Number(params.get('seed') ?? 1) || 1;

export function App() {
  const [handle, setHandle] = useState<SimHandle | null>(null);
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio, 2));

  useEffect(() => {
    let cancelled = false;
    void Sim.create(SEED).then((s) => {
      if (cancelled) return;
      if (DEBUG) window.__sim = s;
      setHandle({ sim: s, snapshot: { current: s.snapshot() } });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!handle) return <div className="loading">Raising the island…</div>;

  return (
    <SimContext value={handle}>
      <Canvas
        shadows
        dpr={dpr}
        camera={{ position: [40, 35, 40], fov: 50, near: 0.5, far: 1200 }}
        style={{ touchAction: 'none' }}
      >
        <PerformanceMonitor
          onDecline={() => setDpr(1)}
          onIncline={() => setDpr(Math.min(window.devicePixelRatio, 2))}
        />
        <Scene />
        {DEBUG && <Stats className="stats" />}
      </Canvas>
      <Hud sim={handle.sim} />
    </SimContext>
  );
}
