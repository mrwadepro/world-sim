import { useEffect, useState } from 'react';
import { SPEEDS, type Speed } from '../sim/constants';
import type { Sim } from '../sim/sim';

/** Pause, game speed and the smite tally. Lives outside the canvas as plain DOM. */
export function Hud({ sim }: { sim: Sim }) {
  const [paused, setPaused] = useState(sim.paused);
  const [speed, setSpeed] = useState<Speed>(sim.speed);
  const [smites, setSmites] = useState(sim.smites);

  useEffect(() => {
    const timer = setInterval(() => setSmites(sim.smites), 250);
    return () => clearInterval(timer);
  }, [sim]);

  const togglePause = () => {
    sim.setPaused(!paused);
    setPaused(!paused);
  };

  const pickSpeed = (s: Speed) => {
    sim.setSpeed(s);
    setSpeed(s);
  };

  return (
    <div className="hud">
      <button
        type="button"
        onClick={togglePause}
        aria-label={paused ? 'Play' : 'Pause'}
        data-testid="pause"
      >
        {paused ? '▶' : '❚❚'}
      </button>
      {SPEEDS.map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={speed === s}
          onClick={() => pickSpeed(s)}
          data-testid={`speed-${s}`}
        >
          {s}×
        </button>
      ))}
      <span className="smites" data-testid="smites">
        Smites: {smites}
      </span>
    </div>
  );
}
