import RAPIER from '@dimforge/rapier3d-compat';
import {
  CREATURE_HALF_EXTENT,
  DAZE_THRESHOLD,
  FEAR_DECAY_PER_SECOND,
  FEAR_FLEE_THRESHOLD,
  FLEE_DURATION,
  LIGHTNING_KNOCK_SPEED,
  OUT_OF_BOUNDS_Y,
  SWIM_SPEED,
  WALK_SPEED,
  WARY_RADIUS,
  WATER_LEVEL,
} from './constants';
import { groundDistance, type Physics } from './physics';
import { range, type Rng } from './rng';
import { heightAt, isWater, type Terrain } from './terrain';

export type CreatureState = 'wandering' | 'grabbed' | 'airborne' | 'dazed' | 'fleeing' | 'swimming';

export const CREATURE_NAMES = ['Ooga', 'Bonk', 'Pip', 'Nooby', 'Klik'] as const;

export interface Creature {
  id: number;
  name: string;
  body: RAPIER.RigidBody;
  state: CreatureState;
  /** Seconds spent in the current state. */
  stateTime: number;
  /** How long the current dazed/fleeing state lasts. */
  stateDuration: number;
  fear: number;
  /** Walk or swim destination on the xz plane; null while idling. */
  target: [number, number] | null;
  idleTime: number;
  /** Facing angle around y, radians. */
  heading: number;
  /** Last speed sampled while clearly off the ground, used as impact speed on landing. */
  airSpeed: number;
}

export type SimEventType = 'scream' | 'thud' | 'splash' | 'respawn' | 'lightning';

export interface SimEvent {
  type: SimEventType;
  /** null for world events such as lightning. */
  creatureId: number | null;
  position: [number, number, number];
  /** Impact speed for thuds; strength (1) for lightning; 0 otherwise. */
  intensity: number;
}

export interface CreatureSnapshot {
  id: number;
  name: string;
  position: [number, number, number];
  rotation: [number, number, number, number];
  heading: number;
  state: CreatureState;
  fear: number;
}

/** Everything a creature can see of the world while it thinks. */
export interface CreatureContext {
  physics: Physics;
  terrain: Terrain;
  rng: Rng;
  /** Land points safe to walk to or spawn on. */
  land: ReadonlyArray<[number, number]>;
  /** Where the god's hand hovers over the island, if anywhere. */
  hand: [number, number, number] | null;
  emit: (event: SimEvent) => void;
}

export function setState(c: Creature, state: CreatureState, duration = 0): void {
  c.state = state;
  c.stateTime = 0;
  c.stateDuration = duration;
}

/** Runs one fixed step of a creature's brain, before the physics world steps. */
export function updateCreature(c: Creature, ctx: CreatureContext, dt: number): void {
  c.stateTime += dt;
  c.fear = Math.max(0, c.fear - FEAR_DECAY_PER_SECOND * dt);
  const p = c.body.translation();

  if (c.state === 'grabbed') return;

  if (
    p.y < OUT_OF_BOUNDS_Y ||
    Math.abs(p.x) > ctx.terrain.size / 2 + 5 ||
    Math.abs(p.z) > ctx.terrain.size / 2 + 5
  ) {
    respawn(c, ctx);
    return;
  }

  if (c.state !== 'swimming' && isWater(ctx.terrain, p.x, p.z) && p.y < WATER_LEVEL + 0.3) {
    ctx.emit(event('splash', c, 0));
    stand(c);
    c.body.setGravityScale(0, true);
    c.target = nearestLand(ctx, p.x, p.z);
    setState(c, 'swimming');
    return;
  }

  switch (c.state) {
    case 'airborne':
      return updateAirborne(c, ctx);
    case 'dazed':
      if (c.stateTime >= c.stateDuration) {
        stand(c);
        if (c.fear >= FEAR_FLEE_THRESHOLD) startFleeing(c, ctx);
        else setState(c, 'wandering');
      }
      return;
    case 'swimming':
      return updateSwimming(c, ctx);
    case 'fleeing':
      return updateFleeing(c, ctx);
    case 'wandering':
      if (handNear(c, ctx)) {
        startFleeing(c, ctx);
        return;
      }
      return updateWandering(c, ctx, dt);
  }
}

export function grab(c: Creature): void {
  c.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true);
  c.body.setGravityScale(1, true);
  c.target = null;
  setState(c, 'grabbed');
}

export function release(
  c: Creature,
  ctx: CreatureContext,
  velocity: [number, number, number],
): void {
  c.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
  c.body.lockRotations(false, true);
  c.body.setLinvel({ x: velocity[0], y: velocity[1], z: velocity[2] }, true);
  c.body.setAngvel(
    { x: range(ctx.rng, -6, 6), y: range(ctx.rng, -3, 3), z: range(ctx.rng, -6, 6) },
    true,
  );
  c.airSpeed = Math.hypot(...velocity);
  c.fear += 1;
  setState(c, 'airborne');
  ctx.emit(event('scream', c, 0));
}

/** Knocks a creature flying away from a lightning strike at `from` (xz). */
export function strike(c: Creature, ctx: CreatureContext, from: [number, number]): void {
  if (c.state === 'grabbed') return;
  const p = c.body.translation();
  const dx = p.x - from[0];
  const dz = p.z - from[1];
  const dist = Math.hypot(dx, dz);
  const angle = dist > 1e-3 ? Math.atan2(dx, dz) : range(ctx.rng, -Math.PI, Math.PI);
  const out = LIGHTNING_KNOCK_SPEED * 0.6;
  // Swimmers float with gravity off; give it back so they fall into the sea again.
  c.body.setGravityScale(1, true);
  c.target = null;
  release(c, ctx, [Math.sin(angle) * out, LIGHTNING_KNOCK_SPEED, Math.cos(angle) * out]);
}

function updateAirborne(c: Creature, ctx: CreatureContext): void {
  const v = c.body.linvel();
  const speed = Math.hypot(v.x, v.y, v.z);
  const gap = groundDistance(ctx.physics, c.body);
  if (gap > 0.3) c.airSpeed = speed;
  // Ignore the first few frames so a creature released at ground level can still take off.
  const landed = c.stateTime > 0.15 && gap < 0.1;
  if (!landed && c.stateTime < 10) return;

  const impact = c.airSpeed;
  ctx.emit(event('thud', c, impact));
  if (impact >= DAZE_THRESHOLD) {
    setState(c, 'dazed', range(ctx.rng, 2, 4));
  } else {
    stand(c);
    setState(c, 'wandering');
  }
}

function updateWandering(c: Creature, ctx: CreatureContext, dt: number): void {
  const p = c.body.translation();
  if (!c.target) {
    c.idleTime -= dt;
    halt(c);
    if (c.idleTime <= 0) c.target = pickLand(ctx);
    return;
  }
  const dx = c.target[0] - p.x;
  const dz = c.target[1] - p.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.5 || !walk(c, ctx, dx / dist, dz / dist, WALK_SPEED)) {
    c.target = null;
    c.idleTime = range(ctx.rng, 1, 3);
    halt(c);
  }
}

function updateFleeing(c: Creature, ctx: CreatureContext): void {
  const p = c.body.translation();
  const hand = ctx.hand;
  if (hand) {
    const dx = p.x - hand[0];
    const dz = p.z - hand[2];
    const dist = Math.hypot(dx, dz);
    if (dist < WARY_RADIUS * 1.5) {
      c.stateTime = Math.min(c.stateTime, 0);
      if (dist > 1e-3) c.heading = Math.atan2(dx, dz);
    }
  }
  if (c.stateTime >= c.stateDuration) {
    setState(c, 'wandering');
    return;
  }
  const speed = WALK_SPEED * (1 + Math.min(c.fear, 3));
  const dirX = Math.sin(c.heading);
  const dirZ = Math.cos(c.heading);
  if (!walk(c, ctx, dirX, dirZ, speed)) {
    // Cornered at the shore: turn and keep running along it.
    c.heading += Math.PI / 2 + range(ctx.rng, -0.5, 0.5);
    halt(c);
  }
}

function updateSwimming(c: Creature, ctx: CreatureContext): void {
  const p = c.body.translation();
  const ground = heightAt(ctx.terrain, p.x, p.z);
  if (ground > WATER_LEVEL + 0.05) {
    c.body.setGravityScale(1, true);
    setState(c, 'dazed', 1);
    return;
  }
  const target = c.target ?? nearestLand(ctx, p.x, p.z);
  c.target = target;
  const dx = target[0] - p.x;
  const dz = target[1] - p.z;
  const dist = Math.max(Math.hypot(dx, dz), 1e-3);
  c.heading = Math.atan2(dx, dz);
  // Float with the waterline at the creature's middle, climbing out as the seabed rises.
  const floatY = Math.max(WATER_LEVEL, ground + CREATURE_HALF_EXTENT + 0.05);
  c.body.setLinvel(
    { x: (dx / dist) * SWIM_SPEED, y: (floatY - p.y) * 3, z: (dz / dist) * SWIM_SPEED },
    true,
  );
}

function startFleeing(c: Creature, ctx: CreatureContext): void {
  const p = c.body.translation();
  const hand = ctx.hand;
  c.heading = hand ? Math.atan2(p.x - hand[0], p.z - hand[2]) : range(ctx.rng, -Math.PI, Math.PI);
  c.target = null;
  setState(c, 'fleeing', FLEE_DURATION);
}

function handNear(c: Creature, ctx: CreatureContext): boolean {
  if (!ctx.hand || c.fear <= 0) return false;
  const p = c.body.translation();
  return Math.hypot(p.x - ctx.hand[0], p.z - ctx.hand[2]) < WARY_RADIUS;
}

/** Sets horizontal velocity along (dirX, dirZ); refuses (returns false) to step into water. */
function walk(
  c: Creature,
  ctx: CreatureContext,
  dirX: number,
  dirZ: number,
  speed: number,
): boolean {
  const p = c.body.translation();
  if (isWater(ctx.terrain, p.x + dirX * 1.2, p.z + dirZ * 1.2)) return false;
  const v = c.body.linvel();
  c.body.setLinvel({ x: dirX * speed, y: v.y, z: dirZ * speed }, true);
  c.heading = Math.atan2(dirX, dirZ);
  return true;
}

function halt(c: Creature): void {
  const v = c.body.linvel();
  c.body.setLinvel({ x: 0, y: v.y, z: 0 }, true);
}

/** Back on its feet: upright, not spinning, rotations locked again. */
function stand(c: Creature): void {
  c.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
  c.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  c.body.lockRotations(true, true);
}

export function respawn(c: Creature, ctx: CreatureContext): void {
  const [x, z] = pickLand(ctx);
  c.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
  c.body.setGravityScale(1, true);
  c.body.setTranslation({ x, y: heightAt(ctx.terrain, x, z) + CREATURE_HALF_EXTENT + 1, z }, true);
  c.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  stand(c);
  c.fear += 1;
  c.target = null;
  c.idleTime = 1;
  setState(c, 'dazed', 1.5);
  ctx.emit(event('respawn', c, 0));
}

export function pickLand(ctx: CreatureContext): [number, number] {
  const i = Math.floor(ctx.rng() * ctx.land.length);
  return ctx.land[i] ?? [0, 0];
}

function nearestLand(ctx: CreatureContext, x: number, z: number): [number, number] {
  let best: [number, number] = [0, 0];
  let bestDist = Infinity;
  for (const point of ctx.land) {
    const d = (point[0] - x) ** 2 + (point[1] - z) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = point;
    }
  }
  return best;
}

function event(type: SimEventType, c: Creature, intensity: number): SimEvent {
  const p = c.body.translation();
  return { type, creatureId: c.id, position: [p.x, p.y, p.z], intensity };
}
