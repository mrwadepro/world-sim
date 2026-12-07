import { useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Quaternion, Vector3, type Group } from 'three';
import type { CreatureState } from '../sim/creatures';
import { useSim } from './SimContext';

const BODY_COLOURS = ['#f08a5d', '#b83b5e', '#6a2c70', '#3fc1c9', '#f9ed69'];
const UP = new Vector3(0, 1, 0);

const BUBBLES: Partial<Record<CreatureState, string>> = {
  grabbed: 'eep!',
  airborne: 'AAAAH!',
  swimming: 'glub',
};

interface Props {
  id: number;
  onGrab: (id: number, e: ThreeEvent<PointerEvent>) => void;
}

/** A little islander: follows its physics body, tumbles when flung, sees stars when dazed. */
export function Creature({ id, onGrab }: Props) {
  const { snapshot } = useSim();
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const stars = useRef<Group>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const yaw = useRef(new Quaternion());
  const shownBubble = useRef<string | undefined>(undefined);

  useFrame((state) => {
    const c = snapshot.current.creatures.find((x) => x.id === id);
    if (!c || !root.current || !body.current || !stars.current) return;
    const t = state.clock.elapsedTime;

    root.current.position.set(...c.position);
    root.current.quaternion.set(...c.rotation);
    yaw.current.setFromAxisAngle(UP, c.heading);
    root.current.quaternion.multiply(yaw.current);

    const walking = c.state === 'wandering' || c.state === 'fleeing';
    const bobSpeed = c.state === 'fleeing' ? 22 : 12;
    body.current.position.y = walking ? Math.abs(Math.sin(t * bobSpeed + id)) * 0.12 : 0;

    stars.current.visible = c.state === 'dazed';
    stars.current.rotation.y = t * 4;

    const text = BUBBLES[c.state];
    if (bubble.current && text !== shownBubble.current) {
      shownBubble.current = text;
      bubble.current.style.display = text ? 'block' : 'none';
      bubble.current.textContent = text ?? '';
    }
  });

  const colour = BODY_COLOURS[id % BODY_COLOURS.length];
  return (
    <group ref={root} name={`creature-${id}`}>
      <group
        ref={body}
        onPointerDown={(e) => onGrab(id, e)}
        onPointerOver={() => (document.body.style.cursor = 'grab')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <mesh castShadow scale={[0.8, 1, 0.8]}>
          <icosahedronGeometry args={[0.45, 1]} />
          <meshStandardMaterial color={colour} flatShading />
        </mesh>
        <mesh castShadow position={[0, 0.5, 0]}>
          <icosahedronGeometry args={[0.3, 1]} />
          <meshStandardMaterial color={colour} flatShading />
        </mesh>
        {[-0.11, 0.11].map((x) => (
          <group key={x} position={[x, 0.56, 0.24]}>
            <mesh>
              <sphereGeometry args={[0.08, 8, 6]} />
              <meshStandardMaterial color="white" />
            </mesh>
            <mesh position={[0, 0, 0.06]}>
              <sphereGeometry args={[0.04, 6, 4]} />
              <meshStandardMaterial color="black" />
            </mesh>
          </group>
        ))}
      </group>
      <group ref={stars} position={[0, 1.05, 0]} visible={false}>
        {[0, 1, 2].map((i) => (
          <mesh
            key={i}
            position={[
              Math.cos((i * 2 * Math.PI) / 3) * 0.4,
              0,
              Math.sin((i * 2 * Math.PI) / 3) * 0.4,
            ]}
          >
            <octahedronGeometry args={[0.09]} />
            <meshBasicMaterial color="#ffe14d" />
          </mesh>
        ))}
      </group>
      <Html position={[0, 1.4, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
        <div ref={bubble} className="bubble" style={{ display: 'none' }} />
      </Html>
    </group>
  );
}
