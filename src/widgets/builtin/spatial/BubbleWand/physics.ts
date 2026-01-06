/**
 * BubbleWand Widget - Physics System
 *
 * Realistic bubble physics simulation including:
 * - Buoyancy and floating
 * - Wind/drift effects
 * - Wobble and surface distortion
 * - Bubble-bubble collisions
 * - Natural aging and popping
 */

import * as THREE from 'three';
import type { Bubble, BubblePhysicsConfig, PopParticle } from './types';
import {
  DEFAULT_PHYSICS_CONFIG,
  MIN_BUBBLE_RADIUS,
  MAX_BUBBLE_RADIUS,
  POP_PARTICLE_COUNT,
} from './types';

// ============================================================================
// Bubble Creation
// ============================================================================

let bubbleIdCounter = 0;

/**
 * Create a new bubble at the given position.
 */
export function createBubble(
  position: THREE.Vector3,
  wandVelocity: number,
  lifetime: number,
  sizeMultiplier: number = 1
): Bubble {
  // Size inversely proportional to velocity (slower = bigger bubbles)
  const velocityFactor = Math.max(0, 1 - wandVelocity / 2.0);
  const baseRadius = MIN_BUBBLE_RADIUS + velocityFactor * (MAX_BUBBLE_RADIUS - MIN_BUBBLE_RADIUS);
  const radius = baseRadius * sizeMultiplier;

  // Random offset from spawn point
  const offset = new THREE.Vector3(
    (Math.random() - 0.5) * 0.03,
    (Math.random() - 0.5) * 0.03,
    (Math.random() - 0.5) * 0.03
  );

  // Initial velocity - slight upward and random spread
  const initialVelocity = new THREE.Vector3(
    (Math.random() - 0.5) * 0.15,
    0.05 + Math.random() * 0.1,
    (Math.random() - 0.5) * 0.15
  );

  return {
    id: `bubble-${++bubbleIdCounter}-${Date.now()}`,
    position: position.clone().add(offset),
    velocity: initialVelocity,
    radius,
    age: 0,
    maxAge: lifetime + (Math.random() - 0.5) * 2,
    wobbleOffset: Math.random() * Math.PI * 2,
    wobbleSpeed: 1.5 + Math.random() * 2.5,
    hue: Math.random(),
    popped: false,
    popTime: 0,
    rotation: new THREE.Euler(
      Math.random() * Math.PI,
      Math.random() * Math.PI,
      Math.random() * Math.PI
    ),
    distortion: 0.9 + Math.random() * 0.2,
  };
}

// ============================================================================
// Bubble Physics Update
// ============================================================================

const _tempVec = new THREE.Vector3();

/**
 * Update bubble physics for a single frame.
 * Returns true if bubble should continue existing, false if it should be removed.
 */
export function updateBubble(
  bubble: Bubble,
  delta: number,
  time: number,
  config: BubblePhysicsConfig,
  allBubbles: Bubble[],
  playerPosition?: THREE.Vector3
): boolean {
  if (bubble.popped) return false;

  // Update age
  bubble.age += delta;

  // Check if too old
  if (bubble.age > bubble.maxAge) {
    return false;
  }

  // === Buoyancy (floating up) ===
  bubble.velocity.y += config.floatSpeed * delta;

  // === Wind/drift effects ===
  // Multi-frequency wind for more natural movement
  const windX =
    Math.sin(time * 0.3 + bubble.wobbleOffset) * 0.5 +
    Math.sin(time * 0.7 + bubble.wobbleOffset * 2) * 0.3;
  const windZ =
    Math.cos(time * 0.4 + bubble.wobbleOffset) * 0.5 +
    Math.cos(time * 0.9 + bubble.wobbleOffset * 1.5) * 0.3;

  bubble.velocity.x += windX * config.driftStrength * delta;
  bubble.velocity.z += windZ * config.driftStrength * delta;

  // === Air drag ===
  const drag = 1 - config.dragCoefficient;
  bubble.velocity.multiplyScalar(Math.pow(drag, delta * 60));

  // === Wobble motion ===
  const wobblePhase = time * bubble.wobbleSpeed + bubble.wobbleOffset;
  const wobbleX = Math.sin(wobblePhase) * config.wobbleAmplitude;
  const wobbleZ = Math.cos(wobblePhase * 1.3) * config.wobbleAmplitude;

  // === Update position ===
  _tempVec.copy(bubble.velocity).multiplyScalar(delta);
  bubble.position.add(_tempVec);
  bubble.position.x += wobbleX * delta * 10;
  bubble.position.z += wobbleZ * delta * 10;

  // === Update rotation (visual wobble) ===
  bubble.rotation.x += delta * bubble.wobbleSpeed * 0.3;
  bubble.rotation.y += delta * bubble.wobbleSpeed * 0.2;

  // === Update surface distortion ===
  bubble.distortion = 0.95 + Math.sin(time * bubble.wobbleSpeed * 2 + bubble.wobbleOffset) * 0.05;

  // === Boundary check ===
  const distFromOrigin = bubble.position.length();
  if (distFromOrigin > config.boundaryRadius) {
    return false; // Pop at boundary
  }

  // === Random pop chance (increases with age) ===
  const ageRatio = bubble.age / bubble.maxAge;
  const popChance = config.randomPopChance * (1 + ageRatio * 2);
  if (Math.random() < popChance * delta) {
    return false;
  }

  // === Player/hand collision ===
  if (playerPosition) {
    const distToPlayer = bubble.position.distanceTo(playerPosition);
    if (distToPlayer < bubble.radius + 0.08) {
      return false; // Pop on touch
    }
  }

  return true;
}

/**
 * Process bubble-bubble collisions.
 * Returns array of bubble IDs that should pop.
 */
export function processBubbleCollisions(
  bubbles: Bubble[],
  config: BubblePhysicsConfig
): string[] {
  if (!config.enableCollisions) return [];

  const poppedIds: string[] = [];

  for (let i = 0; i < bubbles.length; i++) {
    const a = bubbles[i];
    if (a.popped) continue;

    for (let j = i + 1; j < bubbles.length; j++) {
      const b = bubbles[j];
      if (b.popped) continue;

      const distance = a.position.distanceTo(b.position);
      const minDist = (a.radius + b.radius) * 0.7; // Slight overlap before pop

      if (distance < minDist) {
        // Pop the smaller bubble, or both if similar size
        if (Math.abs(a.radius - b.radius) < 0.01) {
          // Similar size - both have chance to pop
          if (Math.random() < 0.5) {
            poppedIds.push(a.id);
          } else {
            poppedIds.push(b.id);
          }
        } else if (a.radius < b.radius) {
          poppedIds.push(a.id);
        } else {
          poppedIds.push(b.id);
        }
      }
    }
  }

  return poppedIds;
}

// ============================================================================
// Pop Particle Physics
// ============================================================================

let particleIdCounter = 0;

/**
 * Create pop particles when a bubble pops.
 */
export function createPopParticles(bubble: Bubble): PopParticle[] {
  const particles: PopParticle[] = [];

  for (let i = 0; i < POP_PARTICLE_COUNT; i++) {
    const angle = (i / POP_PARTICLE_COUNT) * Math.PI * 2;
    const elevation = (Math.random() - 0.5) * Math.PI;
    const speed = 0.3 + Math.random() * 0.5;

    particles.push({
      id: `particle-${++particleIdCounter}-${i}`,
      position: bubble.position.clone(),
      velocity: new THREE.Vector3(
        Math.cos(angle) * Math.cos(elevation) * speed,
        Math.sin(elevation) * speed + 0.2,
        Math.sin(angle) * Math.cos(elevation) * speed
      ),
      age: 0,
      maxAge: 0.3 + Math.random() * 0.2,
      size: bubble.radius * 0.08,
      hue: bubble.hue,
    });
  }

  return particles;
}

/**
 * Update pop particle physics.
 * Returns true if particle should continue existing.
 */
export function updatePopParticle(particle: PopParticle, delta: number): boolean {
  particle.age += delta;

  if (particle.age > particle.maxAge) {
    return false;
  }

  // Gravity
  particle.velocity.y -= 3.0 * delta;

  // Update position
  _tempVec.copy(particle.velocity).multiplyScalar(delta);
  particle.position.add(_tempVec);

  // Shrink over time
  const lifeRatio = particle.age / particle.maxAge;
  particle.size *= 1 - lifeRatio * delta * 2;

  return true;
}

// ============================================================================
// Spawn Rate Calculation
// ============================================================================

/**
 * Calculate how many bubbles to spawn based on wand velocity.
 * Higher velocity = more bubbles.
 */
export function calculateSpawnCount(
  velocity: number,
  spawnRateMultiplier: number,
  delta: number
): number {
  if (velocity < 0.05) return 0;

  // Base spawn rate scales with velocity
  const velocityFactor = Math.min(1, velocity / 1.5);
  const baseRate = velocityFactor * 20 * spawnRateMultiplier;

  // Use probability to handle fractional spawns
  const expectedSpawns = baseRate * delta;

  // Always spawn at least occasionally when moving fast
  if (velocity > 0.3 && Math.random() < 0.3) {
    return Math.ceil(expectedSpawns);
  }

  // Random number of spawns based on expected rate
  let count = Math.floor(expectedSpawns);
  if (Math.random() < expectedSpawns - count) {
    count++;
  }

  return Math.min(count, 5); // Cap per-frame spawns
}

// ============================================================================
// Merged Physics Config
// ============================================================================

/**
 * Merge user config with defaults.
 */
export function mergePhysicsConfig(
  userConfig?: Partial<BubblePhysicsConfig>
): BubblePhysicsConfig {
  if (!userConfig) return { ...DEFAULT_PHYSICS_CONFIG };

  return {
    ...DEFAULT_PHYSICS_CONFIG,
    ...userConfig,
  };
}
