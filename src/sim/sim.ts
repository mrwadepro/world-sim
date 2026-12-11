import {
  CREATURE_HALF_EXTENT,
  FIXED_DT,
  LIGHTNING_AIM_CHANCE,
  LIGHTNING_RADIUS,
  MAX_CREATURES,
  MAX_FLING_SPEED,
  MAX_FRAME_DT,
  MIN_LAND_HEIGHT,
  type Speed,
} from './constants';
import {
  CREATURE_NAMES,
  grab,
  pickLand,
  release,
  setState,
  strike,
  updateCreature,
  type Creature,
  type CreatureContext,
  type CreatureSnapshot,
  type SimEvent,
} from './creatures';
import { createCreatureBody, createPhysics, initPhysics, type Physics } from './physics';
import { createRng, type Rng } from './rng';
import { generateTerrain, heightAt, isWater, landPoints, type Terrain } from './terrain';
import {
  createWeather,
  setWeatherKind,
  stepWeather,
  type WeatherKind,
  type WeatherSnapshot,
} from './weather';

export type Vec3 = [number, number, number];

export interface SimSnapshot {
  tick: number;
  paused: boolean;
  speed: Speed;
  /** Total flings so far. */
  smites: number;
  weather: WeatherSnapshot;
  creatures: CreatureSnapshot[];
  /** Events produced during the most recent advance()/step() call. */
  events: SimEvent[];
}

/**
 * The whole game world, independent of rendering: terrain, physics and creature brains,
 * stepped on a fixed timestep. Same seed and same inputs give the same world.
 */
export class Sim {
  readonly terrain: Terrain;
  paused = false;
  speed: Speed = 1;
  tick = 0;
  smites = 0;

  private readonly physics: Physics;
  private readonly creatures: Creature[] = [];
  private readonly ctx: CreatureContext;
  private events: SimEvent[] = [];
  private readonly weather = createWeather();
  /** Separate from the creature RNG so weather rolls never change how islanders behave. */
  private readonly weatherRng: Rng;
  private accumulator = 0;

  static async create(seed: number, creatureCount = MAX_CREATURES): Promise<Sim> {
    await initPhysics();
    return new Sim(seed, Math.min(creatureCount, MAX_CREATURES));
  }

  private constructor(seed: number, creatureCount: number) {
    this.terrain = generateTerrain(seed);
    this.physics = createPhysics(this.terrain);
    this.weatherRng = createRng(seed ^ 0x51ed270b);
    this.ctx = {
      physics: this.physics,
      terrain: this.terrain,
      rng: createRng(seed ^ 0x9e3779b9),
      land: landPoints(this.terrain, MIN_LAND_HEIGHT),
      hand: null,
      emit: (e) => this.events.push(e),
    };
    for (let id = 0; id < creatureCount; id++) {
      const [x, z] = pickLand(this.ctx);
      const y = heightAt(this.terrain, x, z) + CREATURE_HALF_EXTENT + 0.2;
      this.creatures.push({
        id,
        name: CREATURE_NAMES[id % CREATURE_NAMES.length] ?? `Creature ${id}`,
        body: createCreatureBody(this.physics.world, x, y, z),
        state: 'wandering',
        stateTime: 0,
        stateDuration: 0,
        fear: 0,
        target: null,
        idleTime: this.ctx.rng() * 2,
        heading: this.ctx.rng() * Math.PI * 2,
        airSpeed: 0,
      });
    }
  }

  /**
   * Advances by real elapsed seconds, scaled by speed. Runs whole fixed steps and carries
   * the remainder; a long frame is capped so the sim never spirals trying to catch up.
   * Returns the number of steps run.
   */
  advance(realDt: number): number {
    this.events = [];
    if (this.paused) return 0;
    this.accumulator += Math.min(realDt, MAX_FRAME_DT) * this.speed;
    let steps = 0;
    while (this.accumulator >= FIXED_DT - 1e-9) {
      this.accumulator -= FIXED_DT;
      this.runStep();
      steps++;
    }
    return steps;
  }

  /** Runs exactly n fixed steps, ignoring pause and speed (for tests and tools). */
  step(n = 1): void {
    this.events = [];
    for (let i = 0; i < n; i++) this.runStep();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.accumulator = 0;
  }

  setSpeed(speed: Speed): void {
    this.speed = speed;
  }

  get weatherKind(): WeatherKind {
    return this.weather.kind;
  }

  /** Switches the weather now (the HUD button); it carries on cycling from there. */
  setWeather(kind: WeatherKind): void {
    setWeatherKind(this.weather, kind, this.weatherRng);
  }

  setHandPosition(point: Vec3 | null): void {
    this.ctx.hand = point;
  }

  grab(id: number): void {
    const c = this.creature(id);
    if (c && c.state !== 'grabbed') grab(c);
  }

  moveGrab(id: number, point: Vec3): void {
    const c = this.creature(id);
    if (c?.state === 'grabbed') {
      c.body.setNextKinematicTranslation({ x: point[0], y: point[1], z: point[2] });
    }
  }

  release(id: number, velocity: Vec3): void {
    const c = this.creature(id);
    if (c?.state !== 'grabbed') return;
    const speed = Math.hypot(...velocity);
    const scale = speed > MAX_FLING_SPEED ? MAX_FLING_SPEED / speed : 1;
    release(c, this.ctx, [velocity[0] * scale, velocity[1] * scale, velocity[2] * scale]);
    this.smites++;
  }

  snapshot(): SimSnapshot {
    return {
      tick: this.tick,
      paused: this.paused,
      speed: this.speed,
      smites: this.smites,
      events: this.events.slice(),
      weather: { kind: this.weather.kind, rain: this.weather.rain },
      creatures: this.creatures.map((c) => {
        const p = c.body.translation();
        const r = c.body.rotation();
        return {
          id: c.id,
          name: c.name,
          position: [p.x, p.y, p.z],
          rotation: [r.x, r.y, r.z, r.w],
          heading: c.heading,
          state: c.state,
          fear: c.fear,
        };
      }),
    };
  }

  /** Test/debug hook: set how scared a creature is. */
  setFear(id: number, fear: number): void {
    const c = this.creature(id);
    if (c) c.fear = fear;
  }

  /** Test/debug hook: drop a creature at a point; it resumes wandering from there. */
  teleport(id: number, point: Vec3): void {
    const c = this.creature(id);
    if (!c) return;
    c.body.setTranslation({ x: point[0], y: point[1], z: point[2] }, true);
    c.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    c.target = null;
    setState(c, 'wandering');
  }

  /** Test/debug hook: strike lightning at a point on the xz plane. */
  strikeAt(x: number, z: number): void {
    this.lightning(x, z);
  }

  private runStep(): void {
    if (stepWeather(this.weather, this.weatherRng, FIXED_DT)) {
      const [x, z] = this.lightningTarget();
      this.lightning(x, z);
    }
    for (const c of this.creatures) updateCreature(c, this.ctx, FIXED_DT);
    this.physics.world.timestep = FIXED_DT;
    this.physics.world.step();
    this.tick++;
  }

  /** Sometimes aims at an islander standing on land, otherwise anywhere on land. */
  private lightningTarget(): [number, number] {
    if (this.weatherRng() < LIGHTNING_AIM_CHANCE) {
      const onLand = this.creatures.filter((c) => {
        const p = c.body.translation();
        return c.state !== 'grabbed' && !isWater(this.terrain, p.x, p.z);
      });
      const c = onLand[Math.floor(this.weatherRng() * onLand.length)];
      if (c) {
        const p = c.body.translation();
        return [p.x, p.z];
      }
    }
    const land = this.ctx.land;
    return land[Math.floor(this.weatherRng() * land.length)] ?? [0, 0];
  }

  private lightning(x: number, z: number): void {
    const y = Math.max(heightAt(this.terrain, x, z), 0);
    this.events.push({ type: 'lightning', creatureId: null, position: [x, y, z], intensity: 1 });
    for (const c of this.creatures) {
      const p = c.body.translation();
      if (Math.hypot(p.x - x, p.z - z) < LIGHTNING_RADIUS) strike(c, this.ctx, [x, z]);
    }
  }

  private creature(id: number): Creature | undefined {
    return this.creatures.find((c) => c.id === id);
  }
}
