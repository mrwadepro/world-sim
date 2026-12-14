import { describe, expect, it } from 'vitest';
import { FIXED_DT, WARY_RADIUS } from './constants';
import { Sim } from './sim';
import { isWater } from './terrain';

const SEED = 1;
const seconds = (s: number) => Math.round(s / FIXED_DT);

function runUntil(sim: Sim, maxSeconds: number, done: () => boolean): boolean {
  for (let i = 0; i < seconds(maxSeconds); i++) {
    sim.step();
    if (done()) return true;
  }
  return false;
}

function creature(sim: Sim, id = 0) {
  const c = sim.snapshot().creatures.find((x) => x.id === id);
  if (!c) throw new Error(`no creature ${id}`);
  return c;
}

/** Grabs creature 0, carries it to `at`, and releases it with `velocity`. */
function fling(sim: Sim, at: [number, number, number], velocity: [number, number, number]) {
  sim.grab(0);
  for (let i = 0; i < 30; i++) {
    sim.moveGrab(0, at);
    sim.step();
  }
  sim.release(0, velocity);
}

describe('Sim time control', () => {
  it('runs fixed steps scaled by speed, nothing while paused, capped for huge frames', async () => {
    const sim = await Sim.create(SEED, 1);
    expect(sim.advance(0.1)).toBe(6);
    sim.setSpeed(2);
    expect(sim.advance(0.1)).toBe(12);
    sim.setSpeed(4);
    expect(sim.advance(0.1)).toBe(24);
    sim.setPaused(true);
    expect(sim.advance(0.1)).toBe(0);
    sim.setPaused(false);
    sim.setSpeed(1);
    expect(sim.advance(10)).toBe(8);
    expect(sim.tick).toBe(6 + 12 + 24 + 8);
  });

  it('carries the remainder between frames', async () => {
    const sim = await Sim.create(SEED, 1);
    let steps = 0;
    for (let i = 0; i < 120; i++) steps += sim.advance(1 / 120);
    expect(steps).toBe(60);
  });
});

describe('Sim creatures', () => {
  it('spawns creatures on land and they stay on land while wandering', async () => {
    const sim = await Sim.create(SEED);
    const snap = sim.snapshot();
    expect(snap.creatures).toHaveLength(5);
    for (let i = 0; i < seconds(10); i++) {
      sim.step();
      if (i % 30 === 0) {
        for (const c of sim.snapshot().creatures) {
          expect(isWater(sim.terrain, c.position[0], c.position[2])).toBe(false);
          expect(c.state).toBe('wandering');
        }
      }
    }
    const moved = sim
      .snapshot()
      .creatures.some(
        (c, i) =>
          Math.hypot(
            c.position[0] - snap.creatures[i]!.position[0],
            c.position[2] - snap.creatures[i]!.position[2],
          ) > 1,
      );
    expect(moved).toBe(true);
  });

  it('flung over land: screams, flies, lands with a thud, is dazed, then gets up warier', async () => {
    const sim = await Sim.create(SEED, 1);
    fling(sim, [0, 12, 0], [6, 8, 2]);
    expect(creature(sim).state).toBe('airborne');
    expect(creature(sim).fear).toBeCloseTo(1, 2);
    expect(sim.snapshot().events.map((e) => e.type)).toContain('scream');
    expect(sim.smites).toBe(1);

    let thud = 0;
    expect(
      runUntil(sim, 10, () => {
        for (const e of sim.snapshot().events) if (e.type === 'thud') thud = e.intensity;
        return creature(sim).state !== 'airborne';
      }),
    ).toBe(true);
    expect(creature(sim).state).toBe('dazed');
    expect(thud).toBeGreaterThan(6);

    expect(runUntil(sim, 6, () => creature(sim).state !== 'dazed')).toBe(true);
    const c = creature(sim);
    expect(['wandering', 'fleeing']).toContain(c.state);
    expect(c.rotation).toEqual([0, 0, 0, 1]);
    expect(c.fear).toBeGreaterThan(0.9);
  });

  it('a gentle drop does not daze', async () => {
    const sim = await Sim.create(SEED, 1);
    const p = creature(sim).position;
    fling(sim, [p[0], p[1] + 0.5, p[2]], [0, 0, 0]);
    expect(runUntil(sim, 5, () => creature(sim).state !== 'airborne')).toBe(true);
    expect(creature(sim).state).toBe('wandering');
  });

  it('flung into the sea: splashes, swims, and is back on land within 60 s', async () => {
    const sim = await Sim.create(SEED, 1);
    fling(sim, [44, 6, 0], [2, 0, 0]);
    expect(runUntil(sim, 5, () => creature(sim).state === 'swimming')).toBe(true);
    expect(sim.snapshot().events.map((e) => e.type)).toContain('splash');
    const y = creature(sim).position[1];
    expect(y).toBeGreaterThan(-1.5);

    expect(
      runUntil(sim, 60, () => {
        const c = creature(sim);
        return c.state === 'wandering' && !isWater(sim.terrain, c.position[0], c.position[2]);
      }),
    ).toBe(true);
  });

  it('a scared creature runs from the hand; a calm one ignores it', async () => {
    const sim = await Sim.create(SEED, 2);
    sim.step(seconds(1));
    const scared = creature(sim, 0);
    const calm = creature(sim, 1);
    sim.setFear(0, 3);
    const hand0: [number, number, number] = [
      scared.position[0] + 2,
      scared.position[1],
      scared.position[2],
    ];
    sim.setHandPosition(hand0);
    sim.step(seconds(1));
    const after = creature(sim, 0);
    expect(after.state).toBe('fleeing');
    const before = Math.hypot(scared.position[0] - hand0[0], scared.position[2] - hand0[2]);
    const now = Math.hypot(after.position[0] - hand0[0], after.position[2] - hand0[2]);
    expect(now).toBeGreaterThan(before + 1);

    sim.setHandPosition([calm.position[0] + 1, calm.position[1], calm.position[2]]);
    sim.step(seconds(0.5));
    expect(creature(sim, 1).state).not.toBe('fleeing');
    expect(WARY_RADIUS).toBeGreaterThan(2);
  });

  it('respawns a creature that falls off the world', async () => {
    const sim = await Sim.create(SEED, 1);
    fling(sim, [49, 5, 49], [30, 5, 30]);
    expect(runUntil(sim, 15, () => sim.snapshot().events.some((e) => e.type === 'respawn'))).toBe(
      true,
    );
    const c = creature(sim);
    expect(isWater(sim.terrain, c.position[0], c.position[2])).toBe(false);
    expect(c.fear).toBeGreaterThan(1.5);
  });
});

describe('Sim determinism', () => {
  it('same seed and inputs give identical snapshots', async () => {
    const run = async () => {
      const sim = await Sim.create(42);
      sim.step(seconds(2));
      sim.grab(2);
      sim.moveGrab(2, [0, 10, 0]);
      sim.step(10);
      sim.release(2, [5, 5, -3]);
      sim.setHandPosition([3, 2, 3]);
      sim.step(seconds(5));
      return sim.snapshot();
    };
    const a = await run();
    const b = await run();
    expect(a).toEqual(b);
    expect(a.tick).toBe(seconds(7) + 10);
  });
});

describe('Sim weather', () => {
  it('starts clear and reports weather in the snapshot', async () => {
    const sim = await Sim.create(SEED, 1);
    expect(sim.snapshot().weather).toEqual({ kind: 'clear', rain: 0 });
    sim.setWeather('rain');
    sim.step(seconds(2));
    const w = sim.snapshot().weather;
    expect(w.kind).toBe('rain');
    expect(w.rain).toBeGreaterThan(0);
  });

  it('lightning knocks a nearby islander flying: scream, thud, dazed, warier', async () => {
    const sim = await Sim.create(SEED, 1);
    sim.step(seconds(1));
    const before = creature(sim);
    sim.strikeAt(before.position[0] + 0.5, before.position[2]);
    const events = sim.snapshot().events;
    expect(events.some((e) => e.type === 'lightning' && e.creatureId === null)).toBe(true);
    expect(events.some((e) => e.type === 'scream' && e.creatureId === 0)).toBe(true);
    expect(creature(sim).state).toBe('airborne');
    expect(creature(sim).fear).toBeGreaterThan(before.fear + 0.9);
    expect(sim.smites).toBe(0);
    expect(runUntil(sim, 5, () => creature(sim).state === 'dazed')).toBe(true);
  });

  it('lightning far away leaves islanders alone', async () => {
    const sim = await Sim.create(SEED, 1);
    sim.step(seconds(1));
    const c = creature(sim);
    sim.strikeAt(c.position[0] + 20, c.position[2] + 20);
    expect(sim.snapshot().events.map((e) => e.type)).toEqual(['lightning']);
    expect(creature(sim).state).not.toBe('airborne');
  });

  it('storms strike on their own, deterministically', async () => {
    const run = async () => {
      const sim = await Sim.create(7);
      sim.setWeather('storm');
      const strikes: [number, number, number][] = [];
      for (let i = 0; i < seconds(20); i++) {
        sim.step();
        for (const e of sim.snapshot().events) if (e.type === 'lightning') strikes.push(e.position);
      }
      return { strikes, snap: sim.snapshot() };
    };
    const a = await run();
    const b = await run();
    expect(a.strikes.length).toBeGreaterThan(1);
    expect(a).toEqual(b);
  });
});
