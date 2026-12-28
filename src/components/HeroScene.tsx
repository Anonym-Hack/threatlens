import { Environment, Float, Grid, Lightformer, MeshTransmissionMaterial, Sparkles } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { Suspense, useMemo, useRef } from 'react';
import * as THREE from 'three';

function OrbitRing({
  radius,
  tube,
  arc,
  color,
  opacity,
  rotation,
  speed,
  nodeSize,
}: {
  radius: number;
  tube: number;
  arc: number;
  color: string;
  opacity: number;
  rotation: [number, number, number];
  speed: number;
  nodeSize: number;
}) {
  const spinner = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (!spinner.current) return;
    spinner.current.rotation.z += delta * speed;
  });

  const endAngle = arc;
  return (
    <group rotation={rotation}>
      <group ref={spinner}>
        <mesh>
          <torusGeometry args={[radius, tube, 8, 220, arc]} />
          <meshBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} />
        </mesh>
        <mesh position={[Math.cos(endAngle) * radius, Math.sin(endAngle) * radius, 0]}>
          <sphereGeometry args={[nodeSize, 16, 16]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
        <mesh position={[radius, 0, 0]}>
          <sphereGeometry args={[nodeSize * 0.62, 16, 16]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

function StarField() {
  const points = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const count = 460;
    const data = new Float32Array(count * 3);
    let seed = 90210;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let index = 0; index < count; index += 1) {
      const radius = 3.1 + random() * 3.3;
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      data[index * 3] = radius * Math.sin(phi) * Math.cos(theta);
      data[index * 3 + 1] = radius * Math.cos(phi) * 0.72;
      data[index * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    return data;
  }, []);

  useFrame((state, delta) => {
    if (!points.current) return;
    points.current.rotation.y += delta * 0.025;
    points.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.12) * 0.08;
  });

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#aeb8ff"
        size={0.022}
        transparent
        opacity={0.78}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function SignalCore() {
  const group = useRef<THREE.Group>(null);
  const crystal = useRef<THREE.Group>(null);
  const nucleus = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    if (!group.current) return;
    const time = state.clock.elapsedTime;
    const targetY = state.pointer.x * 0.4 + Math.sin(time * 0.22) * 0.1;
    const targetX = -state.pointer.y * 0.22 + Math.sin(time * 0.17) * 0.045;
    group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, targetY, 2.5, delta);
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, targetX, 2.2, delta);
    if (crystal.current) {
      crystal.current.rotation.y -= delta * 0.12;
      crystal.current.rotation.x += delta * 0.045;
    }
    if (nucleus.current) {
      const pulse = 1 + Math.sin(time * 1.6) * 0.055;
      nucleus.current.scale.setScalar(pulse);
    }
  });

  return (
    <group ref={group}>
      <Float speed={1.15} rotationIntensity={0.26} floatIntensity={0.6}>
        <OrbitRing
          radius={2.08}
          tube={0.011}
          arc={Math.PI * 1.55}
          color="#c1b4ff"
          opacity={0.82}
          rotation={[1.08, 0.2, 0.18]}
          speed={0.2}
          nodeSize={0.055}
        />
        <OrbitRing
          radius={2.42}
          tube={0.008}
          arc={Math.PI * 1.72}
          color="#67eaff"
          opacity={0.68}
          rotation={[0.3, 0.86, -0.34]}
          speed={-0.15}
          nodeSize={0.046}
        />
        <OrbitRing
          radius={2.82}
          tube={0.006}
          arc={Math.PI * 1.34}
          color="#ff8ad8"
          opacity={0.58}
          rotation={[1.4, -0.52, 0.72]}
          speed={0.095}
          nodeSize={0.038}
        />

        {/* Glass shell */}
        <mesh>
          <sphereGeometry args={[1.62, 64, 64]} />
          <MeshTransmissionMaterial
            transmission={1}
            thickness={1.15}
            roughness={0.08}
            ior={1.36}
            chromaticAberration={0.24}
            anisotropicBlur={0.3}
            distortion={0.15}
            distortionScale={0.35}
            temporalDistortion={0.08}
            samples={4}
            resolution={256}
            backside={false}
            color="#e8e5ff"
            attenuationColor="#6b57ff"
            attenuationDistance={1.6}
            clearcoat={1}
            clearcoatRoughness={0.06}
            envMapIntensity={1.05}
          />
        </mesh>

        {/* Faceted inner crystal */}
        <group ref={crystal}>
          <mesh>
            <icosahedronGeometry args={[1.05, 1]} />
            <meshStandardMaterial
              color="#1b1544"
              emissive="#5e43ff"
              emissiveIntensity={0.48}
              metalness={0.88}
              roughness={0.19}
              flatShading
              envMapIntensity={1.15}
            />
          </mesh>
          <mesh scale={1.018}>
            <icosahedronGeometry args={[1.05, 1]} />
            <meshBasicMaterial color="#a99cff" wireframe transparent opacity={0.28} toneMapped={false} />
          </mesh>
          <mesh rotation={[0.8, 0.4, 0.2]}>
            <torusGeometry args={[1.3, 0.007, 6, 120]} />
            <meshBasicMaterial color="#8feeff" transparent opacity={0.65} toneMapped={false} />
          </mesh>
        </group>

        {/* Light nucleus */}
        <mesh ref={nucleus}>
          <icosahedronGeometry args={[0.235, 2]} />
          <meshBasicMaterial color="#c5fbff" toneMapped={false} />
        </mesh>
        <pointLight intensity={4.2} distance={4.6} decay={2} color="#74ecff" />

        {/* A detached shard gives the core depth and scale. */}
        <Float speed={2.4} rotationIntensity={1.4} floatIntensity={1.2}>
          <mesh position={[-2.15, 1.25, 0.9]} rotation={[0.5, 0.2, 0.4]}>
            <octahedronGeometry args={[0.18, 0]} />
            <meshPhysicalMaterial
              color="#a690ff"
              roughness={0.08}
              metalness={0.4}
              emissive="#4d37d9"
              emissiveIntensity={0.8}
              clearcoat={1}
            />
          </mesh>
          <mesh position={[2.2, -1.22, 0.6]} rotation={[0.2, 0.7, 0.1]}>
            <octahedronGeometry args={[0.11, 0]} />
            <meshBasicMaterial color="#80efff" toneMapped={false} />
          </mesh>
        </Float>
      </Float>

      <Sparkles
        count={70}
        scale={[7, 5, 4]}
        size={2.4}
        speed={0.25}
        opacity={0.58}
        color="#bfc5ff"
        noise={0.8}
      />
    </group>
  );
}

function CameraRig() {
  useFrame((state, delta) => {
    const camera = state.camera;
    const targetX = state.pointer.x * 0.28;
    const targetY = 0.1 + state.pointer.y * 0.16;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, targetX, 2.2, delta);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY, 2.2, delta);
    camera.lookAt(0, 0, 0);
  });
  return null;
}

export default function HeroScene() {
  return (
    <Canvas
      dpr={[1, 1.65]}
      camera={{ position: [0, 0.1, 8.2], fov: 36, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      style={{ width: '100%', height: '100%', background: 'transparent' }}
    >
      <Suspense fallback={null}>
        <ambientLight intensity={0.62} />
        <directionalLight position={[4, 5, 6]} intensity={2.5} color="#e2e5ff" />
        <pointLight position={[-4, 2, 3]} intensity={38} distance={13} color="#7c5cff" />
        <pointLight position={[4, -1.5, 3]} intensity={28} distance={13} color="#35d7ff" />
        <pointLight position={[1.5, 2.8, -2.5]} intensity={24} distance={10} color="#ff6bcb" />

        <Environment resolution={128} frames={1}>
          <Lightformer form="ring" intensity={5} color="#8b7cff" position={[0, 3, -3]} scale={[6, 6, 1]} />
          <Lightformer
            form="rect"
            intensity={4.5}
            color="#54e6ff"
            position={[-4, 0, 1]}
            rotation={[0, Math.PI / 2, 0]}
            scale={[8, 4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={3.5}
            color="#ff7dcc"
            position={[4, -1, 0]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={[6, 4, 1]}
          />
          <Lightformer
            form="rect"
            intensity={2.4}
            color="#ffffff"
            position={[0, 5, 2]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={[6, 3, 1]}
          />
        </Environment>

        <CameraRig />
        <StarField />
        <SignalCore />

        <Grid
          position={[0, -2.38, 0]}
          args={[24, 24]}
          cellSize={0.55}
          cellThickness={0.55}
          cellColor="#5648c8"
          sectionSize={2.75}
          sectionThickness={0.8}
          sectionColor="#2f9fbf"
          fadeDistance={13}
          fadeStrength={2}
          infiniteGrid
        />
      </Suspense>
    </Canvas>
  );
}
