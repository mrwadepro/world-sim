export const FIXED_DT = 1 / 60;
/** Real-time cap per advance() call: at 1× this is 8 sim steps (scaled by speed). */
export const MAX_FRAME_DT = 8 * FIXED_DT;
export const SPEEDS = [1, 2, 4] as const;
export type Speed = (typeof SPEEDS)[number];

export const GRAVITY = -9.81;
export const WATER_LEVEL = 0;

export const WORLD_SIZE = 100;
export const TERRAIN_RESOLUTION = 64;

export const MAX_CREATURES = 5;
export const CREATURE_RADIUS = 0.35;
export const CREATURE_HALF_HEIGHT = 0.4;
/** Distance from body centre to feet when upright. */
export const CREATURE_HALF_EXTENT = CREATURE_HALF_HEIGHT + CREATURE_RADIUS;

export const WALK_SPEED = 1.6;
export const SWIM_SPEED = 1.5;
export const MAX_FLING_SPEED = 30;
export const DAZE_THRESHOLD = 6;
export const FEAR_FLEE_THRESHOLD = 2;
export const FEAR_DECAY_PER_SECOND = 0.01;
export const WARY_RADIUS = 8;
export const FLEE_DURATION = 3;
export const OUT_OF_BOUNDS_Y = -20;
/** Land targets and spawns need at least this much height so they are not on the waterline. */
export const MIN_LAND_HEIGHT = 0.5;

/** The opening clear spell is fixed so every game starts with a couple of calm minutes. */
export const WEATHER_FIRST_CLEAR = 120;
/** Seconds each kind of weather lasts, [min, max]. */
export const WEATHER_DURATIONS = {
  clear: [60, 150],
  rain: [30, 70],
  storm: [25, 50],
} as const satisfies Record<string, readonly [number, number]>;
/** Rain intensity (0..1) each kind of weather ramps toward. */
export const RAIN_TARGET = { clear: 0, rain: 0.55, storm: 1 } as const;
export const RAIN_RAMP_PER_SECOND = 0.1;
/** Seconds between lightning strikes during a storm, [min, max]. */
export const LIGHTNING_INTERVAL = [3, 9] as const;
/** Creatures within this xz distance of a strike get knocked flying. */
export const LIGHTNING_RADIUS = 3.5;
export const LIGHTNING_KNOCK_SPEED = 9;
/** Chance a strike aims at an islander rather than a random spot on land. */
export const LIGHTNING_AIM_CHANCE = 0.4;
