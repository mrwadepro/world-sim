import { describe, expect, it } from 'vitest';
import {
  FIXED_DT,
  LIGHTNING_INTERVAL,
  RAIN_RAMP_PER_SECOND,
  RAIN_TARGET,
  WEATHER_FIRST_CLEAR,
} from './constants';
import { createRng } from './rng';
import {
  createWeather,
  nextWeatherKind,
  setWeatherKind,
  stepWeather,
  type WeatherKind,
} from './weather';

const seconds = (s: number) => Math.round(s / FIXED_DT);

/** Steps a fresh weather for `s` seconds, recording each kind change and strike tick. */
function run(seed: number, s: number) {
  const rng = createRng(seed);
  const w = createWeather();
  const kinds: WeatherKind[] = [w.kind];
  const strikes: number[] = [];
  const rain: number[] = [];
  for (let tick = 0; tick < seconds(s); tick++) {
    if (stepWeather(w, rng, FIXED_DT)) strikes.push(tick);
    if (w.kind !== kinds[kinds.length - 1]) kinds.push(w.kind);
    rain.push(w.rain);
  }
  return { w, kinds, strikes, rain };
}

describe('weather', () => {
  it('starts clear and dry, and stays clear for the opening spell', () => {
    const w = createWeather();
    expect(w.kind).toBe('clear');
    expect(w.rain).toBe(0);
    const { kinds, rain } = run(1, WEATHER_FIRST_CLEAR - 1);
    expect(kinds).toEqual(['clear']);
    expect(Math.max(...rain)).toBe(0);
  });

  it('cycles clear → rain → storm → rain → clear', () => {
    const { kinds } = run(1, 600);
    expect(kinds.slice(0, 5)).toEqual(['clear', 'rain', 'storm', 'rain', 'clear']);
  });

  it('ramps rain smoothly toward each kind of weather', () => {
    const rng = createRng(3);
    const w = createWeather();
    setWeatherKind(w, 'rain', rng);
    let prev = w.rain;
    for (let i = 0; i < seconds(10); i++) {
      stepWeather(w, rng, FIXED_DT);
      expect(w.rain).toBeGreaterThanOrEqual(prev);
      expect(w.rain - prev).toBeLessThanOrEqual(RAIN_RAMP_PER_SECOND * FIXED_DT + 1e-12);
      prev = w.rain;
    }
    expect(w.rain).toBeCloseTo(RAIN_TARGET.rain);

    setWeatherKind(w, 'storm', rng);
    for (let i = 0; i < seconds(10); i++) stepWeather(w, rng, FIXED_DT);
    expect(w.rain).toBeCloseTo(RAIN_TARGET.storm);

    setWeatherKind(w, 'clear', rng);
    for (let i = 0; i < seconds(11); i++) stepWeather(w, rng, FIXED_DT);
    expect(w.rain).toBe(0);
  });

  it('strikes lightning only in storms, at the configured intervals', () => {
    const rng = createRng(5);
    const w = createWeather();
    setWeatherKind(w, 'rain', rng);
    for (let i = 0; i < seconds(20); i++) expect(stepWeather(w, rng, FIXED_DT)).toBe(false);

    setWeatherKind(w, 'storm', rng);
    w.timeLeft = Infinity;
    const strikes: number[] = [];
    for (let tick = 0; tick < seconds(120); tick++) {
      if (stepWeather(w, rng, FIXED_DT)) strikes.push(tick);
    }
    expect(strikes.length).toBeGreaterThan(10);
    for (let i = 1; i < strikes.length; i++) {
      const gap = ((strikes[i] ?? 0) - (strikes[i - 1] ?? 0)) * FIXED_DT;
      expect(gap).toBeGreaterThanOrEqual(LIGHTNING_INTERVAL[0] - 2 * FIXED_DT);
      expect(gap).toBeLessThanOrEqual(LIGHTNING_INTERVAL[1] + 2 * FIXED_DT);
    }
  });

  it('is deterministic for the same seed', () => {
    const a = run(9, 900);
    const b = run(9, 900);
    expect(a.kinds).toEqual(b.kinds);
    expect(a.strikes).toEqual(b.strikes);
    expect(a.strikes.length).toBeGreaterThan(0);
  });

  it('cycles the player button through every kind', () => {
    expect(nextWeatherKind('clear')).toBe('rain');
    expect(nextWeatherKind('rain')).toBe('storm');
    expect(nextWeatherKind('storm')).toBe('clear');
  });
});
