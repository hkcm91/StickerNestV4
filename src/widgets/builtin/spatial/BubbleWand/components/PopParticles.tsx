/**
 * BubbleWand Widget - Pop Particles Component
 *
 * Renders the particle burst effect when bubbles pop.
 * Particles are small iridescent droplets that fade and fall.
 */

import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PopParticle } from '../types';

interface PopParticleProps {
  particle: PopParticle;
}

function PopParticleMesh({ particle }: PopParticleProps) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (!meshRef.current) return;
    meshRef.current.position.copy(particle.position);
    meshRef.current.scale.setScalar(particle.size);
  });

  // Calculate opacity based on age
  const opacity = 1 - particle.age / particle.maxAge;
  const color = new THREE.Color().setHSL(particle.hue, 0.9, 0.7);

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={opacity * 0.8}
        depthWrite={false}
      />
    </mesh>
  );
}

interface PopParticlesProps {
  particles: PopParticle[];
}

/**
 * Renders all active pop particles.
 */
export function PopParticles({ particles }: PopParticlesProps) {
  if (particles.length === 0) return null;

  return (
    <group name="pop-particles">
      {particles.map((particle) => (
        <PopParticleMesh key={particle.id} particle={particle} />
      ))}
    </group>
  );
}

export default PopParticles;
