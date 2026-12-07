import { useCallback, useEffect, useRef } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import { heightAt } from '../sim/terrain';
import { flingVelocity, type PointerSample } from './flingVelocity';
import { useSim } from './SimContext';

/** Minimum clearance above the ground while carrying a creature. */
const CARRY_CLEARANCE = 3;

interface Controls {
  enabled: boolean;
}

/**
 * Grab-and-fling: pointerdown on a creature picks it up, dragging carries it over the
 * island, letting go throws it with the velocity of the last flick.
 */
export function useGrab(): (id: number, e: ThreeEvent<PointerEvent>) => void {
  const { sim } = useSim();
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const controls = useThree((s) => s.controls) as unknown as Controls | null;
  const stop = useRef<(() => void) | null>(null);

  useEffect(() => () => stop.current?.(), []);

  return useCallback(
    (id: number, e: ThreeEvent<PointerEvent>) => {
      if (stop.current) return;
      e.stopPropagation();
      const pointerId = e.pointerId;
      const carryHeight = e.point.y + 1;
      const samples: PointerSample[] = [];
      const raycaster = new Raycaster();
      const ndc = new Vector2();
      const hit = new Vector3();
      const plane = new Plane(new Vector3(0, 1, 0), -carryHeight);

      sim.grab(id);
      if (controls) controls.enabled = false;

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const rect = gl.domElement.getBoundingClientRect();
        ndc.set(
          ((ev.clientX - rect.left) / rect.width) * 2 - 1,
          -((ev.clientY - rect.top) / rect.height) * 2 + 1,
        );
        raycaster.setFromCamera(ndc, camera);
        if (!raycaster.ray.intersectPlane(plane, hit)) return;
        const y = Math.max(carryHeight, heightAt(sim.terrain, hit.x, hit.z) + CARRY_CLEARANCE);
        const p: [number, number, number] = [hit.x, y, hit.z];
        sim.moveGrab(id, p);
        samples.push({ t: performance.now() / 1000, p });
        if (samples.length > 32) samples.shift();
      };

      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        sim.release(id, flingVelocity(samples, performance.now() / 1000));
        stop.current?.();
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      stop.current = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        if (controls) controls.enabled = true;
        stop.current = null;
      };
    },
    [sim, camera, gl, controls],
  );
}
