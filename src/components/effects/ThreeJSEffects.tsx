import { useRef, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Sphere, MeshDistortMaterial, Stars, Sparkles, Trail } from '@react-three/drei';
import * as THREE from 'three';

export type ThreeJSEffectType = 
  | 'holographic'
  | 'energysphere'
  | 'portal'
  | 'starfield'
  | 'crystal'
  | 'blackhole'
  | 'galaxy';

interface ThreeJSEffectsProps {
  effect: ThreeJSEffectType;
  className?: string;
}

// Holographic Avatar Effect
function HolographicSphere() {
  const meshRef = useRef<THREE.Mesh>(null);
  
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.x = state.clock.elapsedTime * 0.3;
      meshRef.current.rotation.y = state.clock.elapsedTime * 0.2;
    }
  });

  return (
    <Sphere ref={meshRef} args={[1, 32, 32]}>
      <MeshDistortMaterial
        color="#00ffff"
        attach="material"
        distort={0.3}
        speed={2}
        roughness={0.2}
        metalness={0.8}
      />
    </Sphere>
  );
}

// Energy Sphere Effect
function EnergySphere() {
  const meshRef = useRef<THREE.Mesh>(null);
  const outerRef = useRef<THREE.Mesh>(null);
  
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.y = state.clock.elapsedTime * 0.5;
    }
    if (outerRef.current) {
      outerRef.current.rotation.y = -state.clock.elapsedTime * 0.3;
      outerRef.current.rotation.x = state.clock.elapsedTime * 0.2;
    }
  });

  return (
    <group>
      <Sphere ref={meshRef} args={[0.8, 32, 32]}>
        <meshStandardMaterial
          color="#ff00ff"
          emissive="#ff00ff"
          emissiveIntensity={0.5}
          transparent
          opacity={0.8}
        />
      </Sphere>
      <Sphere ref={outerRef} args={[1.2, 32, 32]}>
        <meshStandardMaterial
          color="#00ffff"
          emissive="#00ffff"
          emissiveIntensity={0.3}
          transparent
          opacity={0.3}
          wireframe
        />
      </Sphere>
      <Sparkles count={100} scale={3} size={2} speed={0.4} />
    </group>
  );
}

// Portal Effect
function Portal() {
  const meshRef = useRef<THREE.Mesh>(null);
  
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.z = state.clock.elapsedTime * 2;
    }
  });

  return (
    <group>
      <mesh ref={meshRef}>
        <torusGeometry args={[1, 0.3, 16, 100]} />
        <meshStandardMaterial
          color="#8b00ff"
          emissive="#8b00ff"
          emissiveIntensity={1}
        />
      </mesh>
      <Sparkles count={200} scale={4} size={3} speed={0.6} color="#ff00ff" />
    </group>
  );
}

// Crystal Effect
function Crystal() {
  const meshRef = useRef<THREE.Mesh>(null);
  
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.x = state.clock.elapsedTime * 0.3;
      meshRef.current.rotation.y = state.clock.elapsedTime * 0.5;
    }
  });

  return (
    <mesh ref={meshRef}>
      <octahedronGeometry args={[1, 0]} />
      <meshPhysicalMaterial
        color="#00ffff"
        metalness={0.9}
        roughness={0.1}
        transparent
        opacity={0.9}
        transmission={0.5}
        thickness={0.5}
      />
    </mesh>
  );
}

// Galaxy Effect
function Galaxy() {
  const points = useRef<THREE.Points>(null);
  
  useFrame((state) => {
    if (points.current) {
      points.current.rotation.y = state.clock.elapsedTime * 0.05;
    }
  });

  const particlesCount = 5000;
  const positions = new Float32Array(particlesCount * 3);
  const colors = new Float32Array(particlesCount * 3);

  for (let i = 0; i < particlesCount; i++) {
    const i3 = i * 3;
    const radius = Math.random() * 3;
    const spinAngle = radius * 2;
    const branchAngle = ((i % 3) / 3) * Math.PI * 2;

    positions[i3] = Math.cos(branchAngle + spinAngle) * radius;
    positions[i3 + 1] = (Math.random() - 0.5) * 0.3;
    positions[i3 + 2] = Math.sin(branchAngle + spinAngle) * radius;

    const mixedColor = new THREE.Color();
    mixedColor.setHSL(Math.random(), 1, 0.5);
    colors[i3] = mixedColor.r;
    colors[i3 + 1] = mixedColor.g;
    colors[i3 + 2] = mixedColor.b;
  }

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
          count={particlesCount}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-color"
          args={[colors, 3]}
          count={particlesCount}
          array={colors}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.02}
        sizeAttenuation
        depthWrite={false}
        vertexColors
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

// Black Hole Effect
function BlackHole() {
  const meshRef = useRef<THREE.Mesh>(null);
  
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.z = state.clock.elapsedTime * 0.5;
    }
  });

  return (
    <group>
      <mesh ref={meshRef}>
        <torusGeometry args={[1.2, 0.05, 16, 100]} />
        <meshStandardMaterial
          color="#ff00ff"
          emissive="#ff00ff"
          emissiveIntensity={2}
        />
      </mesh>
      <Sphere args={[0.5, 32, 32]}>
        <meshStandardMaterial color="#000000" />
      </Sphere>
      <Sparkles count={300} scale={3} size={1} speed={2} />
    </group>
  );
}

export default function ThreeJSEffects({ effect, className = '' }: ThreeJSEffectsProps) {
  return (
    <div className={`absolute inset-0 pointer-events-none ${className}`} style={{ width: '100%', height: '100%', minHeight: '100px' }}>
      <Canvas 
        camera={{ position: [0, 0, 5], fov: 45 }}
        style={{ width: '100%', height: '100%' }}
        gl={{ alpha: true, antialias: true }}
        dpr={[1, 2]}
      >
        <ambientLight intensity={0.5} />
        <pointLight position={[10, 10, 10]} intensity={1} />
        
        {effect === 'holographic' && <HolographicSphere />}
        {effect === 'energysphere' && <EnergySphere />}
        {effect === 'portal' && <Portal />}
        {effect === 'starfield' && <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />}
        {effect === 'crystal' && <Crystal />}
        {effect === 'blackhole' && <BlackHole />}
        {effect === 'galaxy' && <Galaxy />}
      </Canvas>
    </div>
  );
}
