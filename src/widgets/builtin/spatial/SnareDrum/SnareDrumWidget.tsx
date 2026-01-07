/**
 * SnareDrum Widget - Main Component
 *
 * A realistic VR snare drum with:
 * - Two independently grabbable drumsticks
 * - Position-aware hit detection (center, mid, edge, rim)
 * - Velocity-sensitive dynamics
 * - Realistic haptic feedback on hits
 * - Procedural audio synthesis with positional variation
 *
 * Grab the sticks with grip buttons and strike the drum!
 */

import { useRef, useState, useCallback, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useXR } from '@react-three/xr';
import * as THREE from 'three';

import { DrumModel, DrumstickModel, HitZoneVisualizer } from './components';
import { useDrumstickGrab } from './hooks/useDrumstickGrab';
import { DrumSounds, playDrumHit } from './audio';
import {
  SnareDrumProps,
  DrumHit,
  DrumHitZone,
  DrumArticulation,
  StickHand,
  DRUM_DIMENSIONS,
  HIT_ZONE_THRESHOLDS,
  MIN_HIT_VELOCITY,
  MAX_HIT_VELOCITY,
  HIT_COOLDOWN,
  RIM_HEIGHT_THRESHOLD,
  HIT_DIRECTION_THRESHOLD,
  HIT_RESET_DISTANCE,
  DRUM_HAPTIC_PATTERNS,
  DEFAULT_PHYSICS_CONFIG,
  DEFAULT_AUDIO_CONFIG,
  HapticSequence,
} from './types';

// ID counter for unique hit IDs
let hitIdCounter = 0;

export function SnareDrum3D({
  position = [0, 0.9, -0.5],
  rotation = [Math.PI * 0.15, 0, 0], // Tilted toward user (positive X tips top toward user)
  scale = 1,
  enableHaptics = true,
  enableSounds = true,
  volume = 0.7,
  physicsConfig: physicsConfigOverride,
  audioConfig: audioConfigOverride,
  showHitZones = false,
  onHit,
  onStickGrab,
}: SnareDrumProps) {
  const { camera } = useThree();
  const xrSession = useXR((state) => state.session);

  // Refs
  const drumGroupRef = useRef<THREE.Group>(null);
  const leftStickGroupRef = useRef<THREE.Group>(null);
  const rightStickGroupRef = useRef<THREE.Group>(null);

  // State
  const [hitIntensity, setHitIntensity] = useState(0);
  const [lastHitPosition, setLastHitPosition] = useState<THREE.Vector2 | null>(null);

  // Configs
  const physicsConfig = { ...DEFAULT_PHYSICS_CONFIG, ...physicsConfigOverride };
  const audioConfig = { ...DEFAULT_AUDIO_CONFIG, ...audioConfigOverride, volume };

  // Track last hit time per stick to prevent double hits
  const lastHitTimeRef = useRef<{ left: number; right: number }>({ left: 0, right: 0 });

  // Track previous stick positions for velocity-based hit detection
  const prevTipPosRef = useRef<{ left: THREE.Vector3; right: THREE.Vector3 }>({
    left: new THREE.Vector3(),
    right: new THREE.Vector3(),
  });

  // Track arming state for each stick (must lift stick to re-arm)
  const isArmedRef = useRef<{ left: boolean; right: boolean }>({ left: true, right: true });

  // Drumstick grab hook
  const {
    leftStick,
    rightStick,
    leftRefs,
    rightRefs,
    triggerHaptic,
  } = useDrumstickGrab({
    enabled: true,
    enableHaptics,
    grabRadius: 0.15,
    onGrabChange: (hand, isGrabbed) => {
      if (enableSounds) {
        if (isGrabbed) {
          DrumSounds.playStickGrab();
        } else {
          DrumSounds.playStickRelease();
        }
      }
      onStickGrab?.(hand, isGrabbed);
    },
  });

  // Initialize audio
  useEffect(() => {
    if (enableSounds) {
      DrumSounds.init();
      DrumSounds.setConfig(audioConfig);
    }
    return () => {
      DrumSounds.setEnabled(false);
    };
  }, [enableSounds]);

  // Update audio config when it changes
  useEffect(() => {
    DrumSounds.setConfig(audioConfig);
    DrumSounds.setEnabled(enableSounds);
  }, [audioConfig, enableSounds]);

  // Get drum head position and normal in world space
  const getDrumHeadInfo = useCallback(() => {
    if (!drumGroupRef.current) return null;

    const drumWorldPos = new THREE.Vector3();
    const drumWorldQuat = new THREE.Quaternion();
    drumGroupRef.current.getWorldPosition(drumWorldPos);
    drumGroupRef.current.getWorldQuaternion(drumWorldQuat);

    // Head is at top of drum
    const headCenter = new THREE.Vector3(0, DRUM_DIMENSIONS.depth / 2 * scale, 0);
    headCenter.applyQuaternion(drumWorldQuat);
    headCenter.add(drumWorldPos);

    // Normal points up from head
    const headNormal = new THREE.Vector3(0, 1, 0);
    headNormal.applyQuaternion(drumWorldQuat);

    return { center: headCenter, normal: headNormal, quaternion: drumWorldQuat };
  }, [scale]);

  // Determine hit zone from position on head
  const getHitZone = useCallback((
    localPos: THREE.Vector2,
    heightAboveHead: number
  ): { zone: DrumHitZone; radialPosition: number } => {
    const radialPosition = localPos.length() / (DRUM_DIMENSIONS.radius * scale);

    // Check for rim hit (above head surface)
    if (heightAboveHead > RIM_HEIGHT_THRESHOLD) {
      if (radialPosition > HIT_ZONE_THRESHOLDS.edge) {
        return { zone: 'rim', radialPosition };
      }
    }

    // Zone based on radial position
    if (radialPosition <= HIT_ZONE_THRESHOLDS.center) {
      return { zone: 'center', radialPosition };
    } else if (radialPosition <= HIT_ZONE_THRESHOLDS.mid) {
      return { zone: 'mid', radialPosition };
    } else if (radialPosition <= HIT_ZONE_THRESHOLDS.edge) {
      return { zone: 'edge', radialPosition };
    } else if (radialPosition <= HIT_ZONE_THRESHOLDS.rim) {
      return { zone: 'rim', radialPosition };
    } else {
      return { zone: 'shell', radialPosition };
    }
  }, [scale]);

  // Determine articulation based on hit characteristics
  const getArticulation = useCallback((
    zone: DrumHitZone,
    velocity: number,
    heightAboveHead: number
  ): DrumArticulation => {
    // Ghost note if very soft
    if (velocity < 0.15) {
      return 'ghost';
    }

    // Rimshot if hitting rim and head simultaneously
    if (zone === 'rim' && heightAboveHead < RIM_HEIGHT_THRESHOLD * 2) {
      return 'rimshot';
    }

    // Rimclick if hitting just the rim from above
    if (zone === 'rim' && heightAboveHead > RIM_HEIGHT_THRESHOLD * 2) {
      return 'rimclick';
    }

    return 'hit';
  }, []);

  // Get haptic pattern based on hit characteristics
  const getHitHapticPattern = useCallback((
    velocity: number,
    articulation: DrumArticulation
  ): HapticSequence => {
    if (articulation === 'rimshot') {
      return DRUM_HAPTIC_PATTERNS.rimshot;
    }
    if (articulation === 'rimclick') {
      return DRUM_HAPTIC_PATTERNS.rimclick;
    }
    if (velocity < 0.3) {
      return DRUM_HAPTIC_PATTERNS.hitLight;
    }
    if (velocity > 0.7) {
      return DRUM_HAPTIC_PATTERNS.hitHard;
    }
    return DRUM_HAPTIC_PATTERNS.hitMedium;
  }, []);

  // Process a drum hit
  const processHit = useCallback((
    hand: StickHand,
    tipPosition: THREE.Vector3,
    velocity: number
  ) => {
    const now = performance.now() / 1000;
    const lastHitTime = lastHitTimeRef.current[hand];

    // Cooldown check
    if (now - lastHitTime < HIT_COOLDOWN) {
      return;
    }

    const headInfo = getDrumHeadInfo();
    if (!headInfo) return;

    // Calculate position relative to drum head
    const toTip = tipPosition.clone().sub(headInfo.center);
    const heightAboveHead = toTip.dot(headInfo.normal);

    // Only register hits if tip is at or below head level (with small tolerance)
    if (heightAboveHead > 0.02) {
      return;
    }

    // Project position onto head plane
    const onHead = toTip.clone().sub(headInfo.normal.clone().multiplyScalar(heightAboveHead));

    // Convert to local 2D coordinates
    // Create local coordinate system on drum head
    const drumRight = new THREE.Vector3(1, 0, 0).applyQuaternion(headInfo.quaternion);
    const drumForward = new THREE.Vector3(0, 0, 1).applyQuaternion(headInfo.quaternion);

    const localX = onHead.dot(drumRight);
    const localZ = onHead.dot(drumForward);
    const localPos = new THREE.Vector2(localX, localZ);

    // Normalize local position to drum radius
    const normalizedLocal = localPos.clone().divideScalar(DRUM_DIMENSIONS.radius * scale);

    // Get hit zone and articulation
    const { zone, radialPosition } = getHitZone(localPos, Math.abs(heightAboveHead));

    // Skip if hitting outside the drum
    if (radialPosition > 1.3) {
      return;
    }

    // Normalize velocity to 0-1 range
    const normalizedVelocity = Math.min(1, Math.max(0,
      (velocity - MIN_HIT_VELOCITY) / (MAX_HIT_VELOCITY - MIN_HIT_VELOCITY)
    ));

    const articulation = getArticulation(zone, normalizedVelocity, Math.abs(heightAboveHead));

    // Create hit object
    const hit: DrumHit = {
      id: `hit-${++hitIdCounter}-${Date.now()}`,
      zone,
      articulation,
      velocity: normalizedVelocity,
      position: tipPosition.clone(),
      localPosition: normalizedLocal,
      stickHand: hand,
      timestamp: now,
      radialPosition,
    };

    // Update last hit time
    lastHitTimeRef.current[hand] = now;

    // Play sound
    if (enableSounds) {
      playDrumHit(hit);
    }

    // Trigger haptics
    if (enableHaptics) {
      const pattern = getHitHapticPattern(normalizedVelocity, articulation);
      triggerHaptic(hand, pattern);
    }

    // Visual feedback
    setHitIntensity(normalizedVelocity);
    setLastHitPosition(normalizedLocal);

    // Callback
    onHit?.(hit);
  }, [
    getDrumHeadInfo,
    getHitZone,
    getArticulation,
    getHitHapticPattern,
    enableSounds,
    enableHaptics,
    triggerHaptic,
    onHit,
    scale,
  ]);

  // Interpolated hit detection for fast movements that might skip frames
  const detectInterpolatedHit = useCallback((
    prevPos: THREE.Vector3,
    currPos: THREE.Vector3,
    headInfo: { center: THREE.Vector3; normal: THREE.Vector3 }
  ): THREE.Vector3 | null => {
    const distance = prevPos.distanceTo(currPos);
    if (distance < 0.005) return null; // No significant movement

    const steps = Math.max(1, Math.ceil(distance / 0.01)); // 1cm steps

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const interpolatedPos = prevPos.clone().lerp(currPos, t);
      const dist = interpolatedPos.clone().sub(headInfo.center).dot(headInfo.normal);

      // Check if this interpolated point is at/below head (relaxed lower bound)
      if (dist <= 0.02 && dist > -0.1) {
        return interpolatedPos;
      }
    }
    return null;
  }, []);

  // Main update loop - hit detection
  useFrame((state, delta) => {
    const headInfo = getDrumHeadInfo();
    if (!headInfo) return;

    // Decay hit intensity for visual feedback
    setHitIntensity((prev) => Math.max(0, prev - delta * 8));

    // Process each stick
    const processStick = (
      hand: StickHand,
      tipPosition: THREE.Vector3,
      velocity: number,
      prevTipPos: THREE.Vector3
    ) => {
      // Skip if velocity too low
      if (velocity < MIN_HIT_VELOCITY) {
        prevTipPos.copy(tipPosition);
        return;
      }

      // Check re-arming (must lift stick above threshold)
      const currentDist = tipPosition.clone().sub(headInfo.center).dot(headInfo.normal);
      if (!isArmedRef.current[hand]) {
        if (currentDist > HIT_RESET_DISTANCE) {
          isArmedRef.current[hand] = true;
        }
        prevTipPos.copy(tipPosition);
        return;
      }

      // Calculate movement toward drum head
      const movementDir = tipPosition.clone().sub(prevTipPos);
      const movementLength = movementDir.length();
      if (movementLength > 0.001) {
        movementDir.normalize();
      }
      const movementTowardHead = movementDir.dot(headInfo.normal.clone().negate());

      let didHit = false;

      // Only process if moving toward the drum (using configurable threshold)
      if (movementTowardHead > HIT_DIRECTION_THRESHOLD) {
        // For fast movements (velocity > 1.0 m/s), use interpolation to catch skipped frames
        if (velocity > 1.0) {
          const hitPoint = detectInterpolatedHit(prevTipPos, tipPosition, headInfo);
          if (hitPoint) {
            processHit(hand, hitPoint, velocity);
            didHit = true;
          }
        }

        // Standard plane crossing check if interpolation didn't catch it
        if (!didHit) {
          const prevDist = prevTipPos.clone().sub(headInfo.center).dot(headInfo.normal);

          // Crossed from above to at/below head (with wider tolerance)
          if (prevDist > -0.01 && currentDist <= 0.02) {
            processHit(hand, tipPosition, velocity);
            didHit = true;
          }
        }

        if (didHit) {
          isArmedRef.current[hand] = false;
        }
      }

      // Store for next frame
      prevTipPos.copy(tipPosition);
    };

    // Process left stick
    processStick(
      'left',
      leftRefs.tipPosition.current,
      leftRefs.velocity.current,
      prevTipPosRef.current.left
    );

    // Process right stick
    processStick(
      'right',
      rightRefs.tipPosition.current,
      rightRefs.velocity.current,
      prevTipPosRef.current.right
    );
  });

  return (
    <group>
      {/* Drum */}
      <group
        ref={drumGroupRef}
        position={position}
        rotation={rotation}
      >
        <DrumModel
          scale={scale}
          snareOn={physicsConfig.snareOn}
          hitIntensity={hitIntensity}
          hitPosition={lastHitPosition ?? undefined}
        />
        <HitZoneVisualizer
          visible={showHitZones}
          opacity={0.25}
        />
      </group>

      {/* Left Drumstick */}
      <group
        ref={leftStickGroupRef}
        position={leftStick.position.toArray()}
        quaternion={leftStick.rotation}
      >
        <DrumstickModel
          hand="left"
          isGrabbed={leftStick.isGrabbed}
          grabHighlight={true}
        />
      </group>

      {/* Right Drumstick */}
      <group
        ref={rightStickGroupRef}
        position={rightStick.position.toArray()}
        quaternion={rightStick.rotation}
      >
        <DrumstickModel
          hand="right"
          isGrabbed={rightStick.isGrabbed}
          grabHighlight={true}
        />
      </group>

      {/* Ambient lighting for realistic materials */}
      <ambientLight intensity={0.4} />
      <directionalLight
        position={[2, 3, 1]}
        intensity={0.8}
        castShadow
      />
      <pointLight
        position={[-1, 2, -1]}
        intensity={0.3}
        color="#ffeedd"
      />
    </group>
  );
}

export default SnareDrum3D;
