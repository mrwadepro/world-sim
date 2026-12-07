import { Canvas } from '@react-three/fiber';

export function App() {
  return (
    <Canvas camera={{ position: [3, 3, 3] }}>
      <ambientLight />
      <directionalLight position={[5, 5, 5]} />
      <mesh>
        <boxGeometry />
        <meshStandardMaterial color="orange" />
      </mesh>
    </Canvas>
  );
}
