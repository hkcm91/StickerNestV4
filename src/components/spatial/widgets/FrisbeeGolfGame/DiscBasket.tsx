/**
 * DiscBasket - Disc Golf Target Basket
 *
 * A realistic disc golf basket with:
 * - Pole, cage, and chain assembly
 * - Animated chains that react to hits
 * - Collision detection zones
 * - Catch detection (disc in basket)
 * - Visual feedback on hits
 */

import React, { useRef, useState, useCallback, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { BasketConfig, BasketCollision, BasketHitType } from './types';
import { DEFAULT_BASKET_CONFIG } from './types';

// ============================================================================
// Constants
// ============================================================================

/** Basket geometry dimensions */
const BASKET_GEOMETRY = {
  poleRadius: 0.025,
  poleHeight: 0.85,
  cageTopRadius: 0.33,
  cageBottomRadius: 0.28,
  cageHeight: 0.25,
  basketDepth: 0.15,
  chainAttachRadius: 0.28,
};

/** Chain animation parameters */
const CHAIN_ANIMATION = {
  swingSpeed: 8,
  swingDecay: 3,
  maxSwingAngle: 0.4,
  linkSize: 0.015,
  linksPerChain: 12,
};

// ============================================================================
// Chain Component
// ============================================================================

interface ChainProps {
  index: number;
  totalChains: number;
  length: number;
  color: string;
  swingIntensity: number;
  swingPhase: number;
}

function Chain({ index, totalChains, length, color, swingIntensity, swingPhase }: ChainProps) {
  const chainRef = useRef<THREE.Group>(null);

  // Calculate chain position around the circle
  const angle = (index / totalChains) * Math.PI * 2;
  const x = Math.cos(angle) * BASKET_GEOMETRY.chainAttachRadius;
  const z = Math.sin(angle) * BASKET_GEOMETRY.chainAttachRadius;

  // Animate chain swing
  useFrame((state) => {
    if (!chainRef.current || swingIntensity < 0.01) return;

    const time = state.clock.elapsedTime;
    const swing = Math.sin(time * CHAIN_ANIMATION.swingSpeed + swingPhase + index * 0.5);
    const swingAngle = swing * swingIntensity * CHAIN_ANIMATION.maxSwingAngle;

    // Rotate chain around its attachment point
    chainRef.current.rotation.x = swingAngle * Math.cos(angle);
    chainRef.current.rotation.z = swingAngle * Math.sin(angle);
  });

  // Create chain links
  const links = useMemo(() => {
    const linkElements: JSX.Element[] = [];
    const linkHeight = length / CHAIN_ANIMATION.linksPerChain;

    for (let i = 0; i < CHAIN_ANIMATION.linksPerChain; i++) {
      const y = -i * linkHeight - linkHeight / 2;
      const isHorizontal = i % 2 === 0;

      linkElements.push(
        <mesh
          key={i}
          position={[0, y, 0]}
          rotation={isHorizontal ? [Math.PI / 2, 0, 0] : [0, 0, 0]}
        >
          <torusGeometry args={[CHAIN_ANIMATION.linkSize, CHAIN_ANIMATION.linkSize * 0.3, 8, 12]} />
          <meshStandardMaterial
            color={color}
            metalness={0.8}
            roughness={0.3}
          />
        </mesh>
      );
    }

    return linkElements;
  }, [length, color]);

  return (
    <group position={[x, BASKET_GEOMETRY.poleHeight, z]}>
      <group ref={chainRef}>
        {links}
      </group>
    </group>
  );
}

// ============================================================================
// Basket Cage Component
// ============================================================================

interface BasketCageProps {
  config: BasketConfig;
}

function BasketCage({ config }: BasketCageProps) {
  const { cageTopRadius, cageBottomRadius, cageHeight } = BASKET_GEOMETRY;

  return (
    <group position={[0, config.height - cageHeight / 2, 0]}>
      {/* Top ring */}
      <mesh position={[0, cageHeight / 2, 0]}>
        <torusGeometry args={[cageTopRadius, 0.01, 8, 32]} />
        <meshStandardMaterial color={config.basketColor} metalness={0.6} roughness={0.4} />
      </mesh>

      {/* Bottom ring */}
      <mesh position={[0, -cageHeight / 2, 0]}>
        <torusGeometry args={[cageBottomRadius, 0.008, 8, 32]} />
        <meshStandardMaterial color={config.basketColor} metalness={0.6} roughness={0.4} />
      </mesh>

      {/* Vertical bars */}
      {Array.from({ length: 18 }).map((_, i) => {
        const angle = (i / 18) * Math.PI * 2;
        const topX = Math.cos(angle) * cageTopRadius;
        const topZ = Math.sin(angle) * cageTopRadius;
        const bottomX = Math.cos(angle) * cageBottomRadius;
        const bottomZ = Math.sin(angle) * cageBottomRadius;

        // Calculate bar position and rotation
        const midX = (topX + bottomX) / 2;
        const midZ = (topZ + bottomZ) / 2;
        const barLength = Math.sqrt(
          Math.pow(topX - bottomX, 2) +
          Math.pow(cageHeight, 2) +
          Math.pow(topZ - bottomZ, 2)
        );

        const direction = new THREE.Vector3(
          bottomX - topX,
          -cageHeight,
          bottomZ - topZ
        ).normalize();

        const quaternion = new THREE.Quaternion();
        quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);

        return (
          <mesh
            key={i}
            position={[midX, 0, midZ]}
            quaternion={quaternion}
          >
            <cylinderGeometry args={[0.004, 0.004, barLength, 6]} />
            <meshStandardMaterial color={config.basketColor} metalness={0.6} roughness={0.4} />
          </mesh>
        );
      })}
    </group>
  );
}

// ============================================================================
// Basket Tray Component
// ============================================================================

interface BasketTrayProps {
  config: BasketConfig;
}

function BasketTray({ config }: BasketTrayProps) {
  const { cageBottomRadius, basketDepth, cageHeight } = BASKET_GEOMETRY;
  const trayY = config.height - cageHeight - basketDepth / 2;

  return (
    <group position={[0, trayY, 0]}>
      {/* Tray mesh (catches discs) */}
      <mesh>
        <cylinderGeometry args={[cageBottomRadius, cageBottomRadius * 0.8, basketDepth, 24, 1, true]} />
        <meshStandardMaterial
          color={config.basketColor}
          metalness={0.5}
          roughness={0.5}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Tray bottom */}
      <mesh position={[0, -basketDepth / 2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0, cageBottomRadius * 0.8, 24]} />
        <meshStandardMaterial
          color={config.basketColor}
          metalness={0.5}
          roughness={0.5}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Support ring */}
      <mesh position={[0, basketDepth / 2, 0]}>
        <torusGeometry args={[cageBottomRadius, 0.008, 8, 32]} />
        <meshStandardMaterial color={config.basketColor} metalness={0.6} roughness={0.4} />
      </mesh>
    </group>
  );
}

// ============================================================================
// Main DiscBasket Component
// ============================================================================

export interface DiscBasketProps {
  config?: BasketConfig;
  position?: [number, number, number];
  /** Called when disc enters basket zone */
  onDiscEnter?: (collision: BasketCollision) => void;
  /** Enable hit detection */
  hitDetectionEnabled?: boolean;
  /** Current disc position for collision checking */
  discPosition?: THREE.Vector3;
  /** Current disc velocity for collision response */
  discVelocity?: THREE.Vector3;
}

export function DiscBasket({
  config = DEFAULT_BASKET_CONFIG,
  position,
  onDiscEnter,
  hitDetectionEnabled = true,
  discPosition,
  discVelocity,
}: DiscBasketProps) {
  const groupRef = useRef<THREE.Group>(null);

  // Chain animation state
  const [chainSwing, setChainSwing] = useState(0);
  const [swingPhase, setSwingPhase] = useState(0);
  const chainSwingRef = useRef(0);

  // Hit flash effect
  const [hitFlash, setHitFlash] = useState(false);

  // Decay chain swing over time
  useFrame((_, delta) => {
    if (chainSwingRef.current > 0.01) {
      chainSwingRef.current *= Math.exp(-CHAIN_ANIMATION.swingDecay * delta);
      setChainSwing(chainSwingRef.current);
    }
  });

  /**
   * Trigger chain animation on hit
   */
  const triggerChainHit = useCallback((intensity: number = 1) => {
    chainSwingRef.current = Math.min(1, chainSwingRef.current + intensity);
    setSwingPhase(Math.random() * Math.PI * 2);

    // Flash effect
    setHitFlash(true);
    setTimeout(() => setHitFlash(false), 150);
  }, []);

  /**
   * Check for disc collision with basket
   */
  const checkCollision = useCallback((
    discPos: THREE.Vector3,
    discVel: THREE.Vector3
  ): BasketCollision | null => {
    const basketPos = position
      ? new THREE.Vector3(...position)
      : config.position.clone();

    // Relative position
    const relPos = discPos.clone().sub(basketPos);

    // Horizontal distance from center
    const horizontalDist = Math.sqrt(relPos.x ** 2 + relPos.z ** 2);

    // Check chain zone (top of basket)
    const chainZoneY = config.height;
    const chainZoneRadius = BASKET_GEOMETRY.chainAttachRadius + 0.1;

    if (
      relPos.y >= chainZoneY - 0.2 &&
      relPos.y <= chainZoneY + 0.1 &&
      horizontalDist <= chainZoneRadius
    ) {
      // Check if disc is moving toward basket
      const velTowardCenter = -discVel.clone().normalize().dot(relPos.clone().normalize());

      if (velTowardCenter > 0 || discVel.length() < 2) {
        return {
          hitType: 'chains',
          hitPoint: discPos.clone(),
          caught: discVel.length() < 5 && horizontalDist < config.catchRadius,
        };
      }
    }

    // Check basket/tray zone
    const trayTop = config.height - BASKET_GEOMETRY.cageHeight;
    const trayBottom = trayTop - BASKET_GEOMETRY.basketDepth;

    if (
      relPos.y >= trayBottom &&
      relPos.y <= trayTop &&
      horizontalDist <= BASKET_GEOMETRY.cageBottomRadius
    ) {
      return {
        hitType: 'basket',
        hitPoint: discPos.clone(),
        caught: true,
      };
    }

    // Check pole collision
    if (
      relPos.y >= 0 &&
      relPos.y <= config.height &&
      horizontalDist <= BASKET_GEOMETRY.poleRadius * 2
    ) {
      return {
        hitType: 'pole',
        hitPoint: discPos.clone(),
        caught: false,
      };
    }

    return null;
  }, [config, position]);

  // Run collision detection when disc position updates
  useEffect(() => {
    if (!hitDetectionEnabled || !discPosition || !discVelocity) return;

    const collision = checkCollision(discPosition, discVelocity);

    if (collision) {
      // Trigger visual feedback
      if (collision.hitType === 'chains') {
        triggerChainHit(Math.min(1, discVelocity.length() / 10));
      }

      onDiscEnter?.(collision);
    }
  }, [hitDetectionEnabled, discPosition, discVelocity, checkCollision, triggerChainHit, onDiscEnter]);

  // Calculate actual position
  const actualPosition = position || [config.position.x, config.position.y, config.position.z];

  return (
    <group ref={groupRef} position={actualPosition} name="disc-basket">
      {/* Main pole */}
      <mesh position={[0, BASKET_GEOMETRY.poleHeight / 2, 0]}>
        <cylinderGeometry args={[
          BASKET_GEOMETRY.poleRadius,
          BASKET_GEOMETRY.poleRadius,
          BASKET_GEOMETRY.poleHeight,
          16
        ]} />
        <meshStandardMaterial
          color={config.poleColor}
          metalness={0.7}
          roughness={0.3}
        />
      </mesh>

      {/* Top cap */}
      <mesh position={[0, config.height + 0.02, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.04, 16]} />
        <meshStandardMaterial
          color={config.basketColor}
          metalness={0.6}
          roughness={0.4}
        />
      </mesh>

      {/* Chains */}
      {Array.from({ length: config.chainCount }).map((_, i) => (
        <Chain
          key={i}
          index={i}
          totalChains={config.chainCount}
          length={config.chainLength}
          color={config.chainColor}
          swingIntensity={chainSwing}
          swingPhase={swingPhase}
        />
      ))}

      {/* Cage */}
      <BasketCage config={config} />

      {/* Tray */}
      <BasketTray config={config} />

      {/* Hit flash effect */}
      {hitFlash && (
        <pointLight
          color="#fbbf24"
          intensity={2}
          distance={2}
          position={[0, config.height * 0.7, 0]}
        />
      )}

      {/* Collision visualization (debug) */}
      {/* Uncomment for debugging
      <mesh position={[0, config.height, 0]} visible={false}>
        <sphereGeometry args={[config.catchRadius, 16, 16]} />
        <meshBasicMaterial color="green" transparent opacity={0.2} wireframe />
      </mesh>
      */}
    </group>
  );
}

export default DiscBasket;
