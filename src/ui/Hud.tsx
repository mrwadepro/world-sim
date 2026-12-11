import { useEffect, useState } from 'react';
import { SPEEDS, type Speed } from '../sim/constants';
import type { Sim } from '../sim/sim';
import { nextWeatherKind, type WeatherKind } from '../sim/weather';

const WEATHER_ICON: Record<WeatherKind, string> = { clear: '☀', rain: '🌧', storm: '⛈' };

/** Pause, game speed, weather and the smite tally. Lives outside the canvas as plain DOM. */
export function Hud({ sim }: { sim: Sim }) {
  const [paused, setPaused] = useState(sim.paused);
  const [speed, setSpeed] = useState<Speed>(sim.speed);
  const [smites, setSmites] = useState(sim.smites);
  const [weather, setWeather] = useState<WeatherKind>(sim.weatherKind);

  useEffect(() => {
    const timer = setInterval(() => {
      setSmites(sim.smites);
      setWeather(sim.weatherKind);
    }, 250);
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

  const cycleWeather = () => {
    const next = nextWeatherKind(weather);
    sim.setWeather(next);
    setWeather(next);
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
      <button
        type="button"
        onClick={cycleWeather}
        aria-label={`Weather: ${weather}. Change weather`}
        data-testid="weather"
        data-weather={weather}
      >
        {WEATHER_ICON[weather]}
      </button>
      <span className="smites" data-testid="smites">
        Smites: {smites}
      </span>
    </div>
  );
}
