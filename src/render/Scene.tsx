import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrbitControls, Sky } from '@react-three/drei';
import {
  BackSide,
  Color,
  type DirectionalLight,
  type Fog,
  type HemisphereLight,
  type MeshBasicMaterial,
} from 'three';
import { Creature } from './Creature';
import { Effects } from './Effects';
import { Island } from './Island';
import { Lightning } from './Lightning';
import { Ocean } from './Ocean';
import { Rain } from './Rain';
import { SimDriver } from './SimDriver';
import { useSim } from './SimContext';
import { useGrab } from './useGrab';

const CLEAR_BG = new Color('#7ec8e3');
const STORM_BG = new Color('#4a5a68');
const CLEAR_FOG = new Color('#a9dcf0');
const STORM_FOG = new Color('#6f7f8c');

/** Sky, fog and lights, darkening as the rain gets heavier. */
function WeatherLighting() {
  const { snapshot } = useSim();
  const background = useMemo(() => CLEAR_BG.clone(), []);
  const fog = useRef<Fog>(null);
  const hemi = useRef<HemisphereLight>(null);
  const sun = useRef<DirectionalLight>(null);
  const clouds = useRef<MeshBasicMaterial>(null);

  useFrame(() => {
    const k = snapshot.current.weather.rain;
    background.lerpColors(CLEAR_BG, STORM_BG, k);
    if (fog.current) {
      fog.current.color.lerpColors(CLEAR_FOG, STORM_FOG, k);
      fog.current.near = 90 - 50 * k;
      fog.current.far = 260 - 80 * k;
    }
    if (hemi.current) hemi.current.intensity = 0.7 - 0.35 * k;
    if (sun.current) sun.current.intensity = 2 - 1.5 * k;
    // drei's <Sky> paints over the background, so overcast is a dome inside it.
    if (clouds.current) clouds.current.opacity = 0.9 * k;
  });

  return (
    <>
      <primitive attach="background" object={background} />
      <Sky sunPosition={[60, 40, 30]} distance={1000} />
      <mesh raycast={() => null} renderOrder={-1}>
        <sphereGeometry args={[800, 24, 12]} />
        <meshBasicMaterial
          ref={clouds}
          color={STORM_BG}
          side={BackSide}
          transparent
          opacity={0}
          depthWrite={false}
          fog={false}
        />
      </mesh>
      <fog ref={fog} attach="fog" args={[CLEAR_FOG.clone(), 90, 260]} />
      <hemisphereLight ref={hemi} args={['#dff3ff', '#5d7a3a', 0.7]} />
      <directionalLight
        ref={sun}
        position={[40, 60, 25]}
        intensity={2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-camera-far={200}
      />
    </>
  );
}

export function Scene() {
  const { sim } = useSim();
  const ids = useMemo(() => sim.snapshot().creatures.map((c) => c.id), [sim]);
  const grab = useGrab();

  return (
    <>
      <SimDriver />
      <WeatherLighting />
      <Island />
      <Ocean />
      {ids.map((id) => (
        <Creature key={id} id={id} onGrab={grab} />
      ))}
      <Effects />
      <Rain />
      <Lightning />
      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={12}
        maxDistance={120}
        maxPolarAngle={Math.PI / 2 - 0.1}
        target={[0, 2, 0]}
      />
    </>
  );
}
