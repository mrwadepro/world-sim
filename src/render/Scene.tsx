import { useMemo } from 'react';
import { OrbitControls, Sky } from '@react-three/drei';
import { Creature } from './Creature';
import { Effects } from './Effects';
import { Island } from './Island';
import { Ocean } from './Ocean';
import { SimDriver } from './SimDriver';
import { useSim } from './SimContext';
import { useGrab } from './useGrab';

export function Scene() {
  const { sim } = useSim();
  const ids = useMemo(() => sim.snapshot().creatures.map((c) => c.id), [sim]);
  const grab = useGrab();

  return (
    <>
      <SimDriver />
      <color attach="background" args={['#7ec8e3']} />
      <fog attach="fog" args={['#a9dcf0', 90, 260]} />
      <Sky sunPosition={[60, 40, 30]} distance={1000} />
      <hemisphereLight args={['#dff3ff', '#5d7a3a', 0.7]} />
      <directionalLight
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
      <Island />
      <Ocean />
      {ids.map((id) => (
        <Creature key={id} id={id} onGrab={grab} />
      ))}
      <Effects />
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
