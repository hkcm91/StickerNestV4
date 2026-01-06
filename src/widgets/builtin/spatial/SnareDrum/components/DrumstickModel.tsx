/**
 * SnareDrum Widget - Drumstick 3D Model
 *
 * Realistic drumstick with:
 * - Tapered wooden body
 * - Rounded tip (acorn style)
 * - Wood grain texture simulation
 * - Subtle shoulder to tip taper
 */

import { useMemo, forwardRef } from 'react';
import * as THREE from 'three';
import { DRUMSTICK_DIMENSIONS, DRUM_COLORS, StickHand } from '../types';

interface DrumstickModelProps {
  hand: StickHand;
  /** Whether this stick is currently grabbed */
  isGrabbed?: boolean;
  /** Highlight color when grabbed */
  grabHighlight?: boolean;
}

export const DrumstickModel = forwardRef<THREE.Group, DrumstickModelProps>(
  function DrumstickModel({ hand, isGrabbed = false, grabHighlight = false }, ref) {
    const {
      length,
      shoulderDiameter,
      tipDiameter,
      tipLength,
      taperLength,
    } = DRUMSTICK_DIMENSIONS;

    // Create materials
    const woodMaterial = useMemo(() => {
      const mat = new THREE.MeshStandardMaterial({
        color: DRUM_COLORS.stick,
        metalness: 0.0,
        roughness: 0.7,
      });

      // Add subtle emissive when grabbed for visual feedback
      if (grabHighlight && isGrabbed) {
        mat.emissive = new THREE.Color(0x332200);
        mat.emissiveIntensity = 0.2;
      }

      return mat;
    }, [isGrabbed, grabHighlight]);

    const tipMaterial = useMemo(() => new THREE.MeshStandardMaterial({
      color: DRUM_COLORS.stickTip,
      metalness: 0.0,
      roughness: 0.6,
    }), []);

    // Calculate segment lengths
    const buttLength = length - taperLength - tipLength;
    const buttCenter = length / 2 - buttLength / 2;
    const taperCenter = buttCenter - buttLength / 2 - taperLength / 2;
    const tipCenter = taperCenter - taperLength / 2 - tipLength / 2;

    return (
      <group ref={ref}>
        {/* Butt end (back of stick, thickest part) */}
        <mesh position={[0, 0, buttCenter]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry
            args={[
              shoulderDiameter / 2,      // Top radius (shoulder)
              shoulderDiameter / 2 * 1.05, // Bottom radius (slightly wider butt)
              buttLength,
              16,
              1,
            ]}
          />
          <primitive object={woodMaterial} attach="material" />
        </mesh>

        {/* Taper section (shoulder to tip taper) */}
        <mesh position={[0, 0, taperCenter]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry
            args={[
              tipDiameter / 2 * 1.2,    // Top (near tip)
              shoulderDiameter / 2,      // Bottom (shoulder)
              taperLength,
              16,
              1,
            ]}
          />
          <primitive object={woodMaterial} attach="material" />
        </mesh>

        {/* Tip section (acorn/barrel tip) */}
        <group position={[0, 0, tipCenter]}>
          {/* Tip neck */}
          <mesh position={[0, 0, tipLength / 4]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry
              args={[
                tipDiameter / 2,
                tipDiameter / 2 * 1.2,
                tipLength / 2,
                12,
                1,
              ]}
            />
            <primitive object={tipMaterial} attach="material" />
          </mesh>

          {/* Tip ball (acorn shape) */}
          <mesh position={[0, 0, -tipLength / 4]}>
            <sphereGeometry args={[tipDiameter / 2 * 1.1, 16, 12]} />
            <primitive object={tipMaterial} attach="material" />
          </mesh>
        </group>

        {/* Subtle grip indication rings (laser etched look) */}
        {[0.12, 0.14, 0.16].map((offset, i) => (
          <mesh key={`ring-${i}`} position={[0, 0, length / 2 - offset]}>
            <torusGeometry args={[shoulderDiameter / 2 * 1.02, 0.0005, 8, 24]} />
            <meshStandardMaterial
              color="#8b7355"
              metalness={0.1}
              roughness={0.5}
            />
          </mesh>
        ))}

        {/* Invisible collision capsule for hit detection */}
        <mesh visible={false} name="stick-collider">
          <capsuleGeometry args={[tipDiameter / 2 * 1.5, length * 0.15, 4, 8]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
      </group>
    );
  }
);

export default DrumstickModel;
