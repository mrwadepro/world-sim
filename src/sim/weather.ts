import {
  LIGHTNING_INTERVAL,
  RAIN_RAMP_PER_SECOND,
  RAIN_TARGET,
  WEATHER_DURATIONS,
  WEATHER_FIRST_CLEAR,
} from './constants';
import { range, type Rng } from './rng';

export type WeatherKind = 'clear' | 'rain' | 'storm';

export interface Weather {
  kind: WeatherKind;
  /** Seconds until the weather moves on by itself. */
  timeLeft: number;
  /** Rain intensity, 0..1; ramps toward the current kind's target. */
  rain: number;
  /** Seconds until the next lightning strike while stormy. */
  nextStrike: number;
  /** Whether the cycle is heading toward a storm (clear → rain → storm) or back to clear. */
  rising: boolean;
}

export interface WeatherSnapshot {
  kind: WeatherKind;
  rain: number;
}

export function createWeather(): Weather {
  return { kind: 'clear', timeLeft: WEATHER_FIRST_CLEAR, rain: 0, nextStrike: 0, rising: true };
}

/** Switches to a kind of weather now; rain intensity still ramps rather than jumping. */
export function setWeatherKind(w: Weather, kind: WeatherKind, rng: Rng): void {
  if (kind === 'clear') w.rising = true;
  if (kind === 'storm') {
    w.rising = false;
    w.nextStrike = range(rng, ...LIGHTNING_INTERVAL);
  }
  const [min, max] = WEATHER_DURATIONS[kind];
  w.kind = kind;
  w.timeLeft = range(rng, min, max);
}

/** Advances the weather by dt seconds. Returns true when a lightning strike is due. */
export function stepWeather(w: Weather, rng: Rng, dt: number): boolean {
  const target = RAIN_TARGET[w.kind];
  const maxStep = RAIN_RAMP_PER_SECOND * dt;
  w.rain += Math.max(-maxStep, Math.min(maxStep, target - w.rain));

  w.timeLeft -= dt;
  if (w.timeLeft <= 0) setWeatherKind(w, autoNext(w), rng);

  if (w.kind !== 'storm') return false;
  w.nextStrike -= dt;
  if (w.nextStrike > 0) return false;
  w.nextStrike = range(rng, ...LIGHTNING_INTERVAL);
  return true;
}

/** The weather a player's button press switches to: clear → rain → storm → clear. */
export function nextWeatherKind(kind: WeatherKind): WeatherKind {
  if (kind === 'clear') return 'rain';
  if (kind === 'rain') return 'storm';
  return 'clear';
}

function autoNext(w: Weather): WeatherKind {
  if (w.kind === 'clear') return 'rain';
  if (w.kind === 'storm') return 'rain';
  return w.rising ? 'storm' : 'clear';
}
