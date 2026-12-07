import RAPIER from '@dimforge/rapier3d-compat';
import { CREATURE_HALF_EXTENT, CREATURE_HALF_HEIGHT, CREATURE_RADIUS, GRAVITY } from './constants';
import type { Terrain } from './terrain';

export { RAPIER };

let ready: Promise<void> | undefined;

/** Loads the Rapier WASM module once per process. */
export function initPhysics(): Promise<void> {
  ready ??= RAPIER.init();
  return ready;
}

export interface Physics {
  world: RAPIER.World;
  ground: RAPIER.Collider;
}

export function createPhysics(terrain: Terrain): Physics {
  const world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
  const n = terrain.resolution;
  const verts = n + 1;
  // Rapier wants a column-major matrix with rows along z and columns along x,
  // i.e. index = iz + ix * verts; our terrain is row-major by z, so transpose.
  const heights = new Float32Array(verts * verts);
  for (let iz = 0; iz < verts; iz++) {
    for (let ix = 0; ix < verts; ix++) {
      heights[iz + ix * verts] = terrain.heights[iz * verts + ix] ?? 0;
    }
  }
  const ground = world.createCollider(
    RAPIER.ColliderDesc.heightfield(n, n, heights, {
      x: terrain.size,
      y: 1,
      z: terrain.size,
    }).setFriction(0.9),
  );
  return { world, ground };
}

export function createCreatureBody(
  world: RAPIER.World,
  x: number,
  y: number,
  z: number,
): RAPIER.RigidBody {
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .lockRotations()
      .setCcdEnabled(true)
      .setAngularDamping(1.5)
      .setCanSleep(false),
  );
  world.createCollider(
    RAPIER.ColliderDesc.capsule(CREATURE_HALF_HEIGHT, CREATURE_RADIUS)
      .setFriction(0.8)
      .setRestitution(0.3)
      .setDensity(1),
    body,
  );
  return body;
}

/** Distance from the body's feet (upright) to the ground straight below; Infinity if none. */
export function groundDistance(physics: Physics, body: RAPIER.RigidBody): number {
  const p = body.translation();
  const ray = new RAPIER.Ray({ x: p.x, y: p.y + 50, z: p.z }, { x: 0, y: -1, z: 0 });
  const toi = physics.ground.castRay(ray, 200, true);
  if (toi < 0) return Infinity;
  const groundY = p.y + 50 - toi;
  return p.y - CREATURE_HALF_EXTENT - groundY;
}
