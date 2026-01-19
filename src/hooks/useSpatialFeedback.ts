/**
 * useSpatialFeedback - Combined Sound + Haptics for 3D UI
 *
 * Industry-standard feedback patterns for VR/AR interfaces.
 * Combines audio feedback with controller haptics for
 * a polished, professional interaction experience.
 *
 * Follows Meta Quest and Apple Vision Pro interaction guidelines.
 */

import { useCallback, useRef, useMemo } from 'react';
import { useXRInputSourceState } from '@react-three/xr';
import {
  playHoverSound,
  playSelectSound,
  playPlaceSound,
  playCancelSound,
  initGameAudio,
} from '../utils/gameAudio';

// Haptic intensity presets (0-1)
const HAPTIC_INTENSITY = {
  HOVER: 0.15,      // Subtle pulse on hover
  SELECT: 0.5,      // Firm click on selection
  PLACE: 0.7,       // Strong confirmation on placement
  CANCEL: 0.3,      // Medium pulse on cancel
  DRAG: 0.1,        // Light continuous feedback while dragging
} as const;

// Haptic duration presets (ms)
const HAPTIC_DURATION = {
  HOVER: 15,
  SELECT: 40,
  PLACE: 60,
  CANCEL: 30,
  DRAG: 10,
} as const;

export interface SpatialFeedbackOptions {
  /** Enable haptic feedback (default: true) */
  enableHaptics?: boolean;
  /** Enable sound feedback (default: true) */
  enableSound?: boolean;
  /** Which hand(s) to trigger haptics on */
  hapticHand?: 'left' | 'right' | 'both';
}

export interface SpatialFeedback {
  /** Trigger hover feedback - subtle tick */
  hover: () => void;
  /** Trigger select/grab feedback - satisfying click */
  select: () => void;
  /** Trigger place/drop feedback - confirmation thunk */
  place: () => void;
  /** Trigger cancel feedback - soft descending tone */
  cancel: () => void;
  /** Trigger continuous drag feedback (call in useFrame) */
  drag: () => void;
  /** Initialize audio context (call on first user interaction) */
  init: () => void;
}

/**
 * Hook for combined sound + haptic feedback in 3D spatial interfaces.
 *
 * @example
 * ```tsx
 * function ModelCard3D({ onSelect }) {
 *   const feedback = useSpatialFeedback();
 *
 *   return (
 *     <mesh
 *       onPointerEnter={() => feedback.hover()}
 *       onClick={() => {
 *         feedback.select();
 *         onSelect();
 *       }}
 *     >
 *       ...
 *     </mesh>
 *   );
 * }
 * ```
 */
export function useSpatialFeedback(options: SpatialFeedbackOptions = {}): SpatialFeedback {
  const {
    enableHaptics = true,
    enableSound = true,
    hapticHand = 'both',
  } = options;

  const leftController = useXRInputSourceState('controller', 'left');
  const rightController = useXRInputSourceState('controller', 'right');

  // Throttle hover feedback to avoid spam
  const lastHoverTime = useRef(0);
  const HOVER_THROTTLE_MS = 50;

  // Trigger haptic on specified controller(s)
  const triggerHaptic = useCallback(
    (intensity: number, duration: number) => {
      if (!enableHaptics) return;

      const trigger = (controller: typeof leftController) => {
        const gamepad = controller?.inputSource?.gamepad;
        if (gamepad?.hapticActuators?.[0]) {
          try {
            gamepad.hapticActuators[0].pulse(intensity, duration);
          } catch {
            // Haptics not supported or failed silently
          }
        }
      };

      if (hapticHand === 'left' || hapticHand === 'both') {
        trigger(leftController);
      }
      if (hapticHand === 'right' || hapticHand === 'both') {
        trigger(rightController);
      }
    },
    [enableHaptics, hapticHand, leftController, rightController]
  );

  const hover = useCallback(() => {
    // Throttle hover feedback
    const now = Date.now();
    if (now - lastHoverTime.current < HOVER_THROTTLE_MS) return;
    lastHoverTime.current = now;

    if (enableSound) playHoverSound();
    triggerHaptic(HAPTIC_INTENSITY.HOVER, HAPTIC_DURATION.HOVER);
  }, [enableSound, triggerHaptic]);

  const select = useCallback(() => {
    if (enableSound) playSelectSound();
    triggerHaptic(HAPTIC_INTENSITY.SELECT, HAPTIC_DURATION.SELECT);
  }, [enableSound, triggerHaptic]);

  const place = useCallback(() => {
    if (enableSound) playPlaceSound();
    triggerHaptic(HAPTIC_INTENSITY.PLACE, HAPTIC_DURATION.PLACE);
  }, [enableSound, triggerHaptic]);

  const cancel = useCallback(() => {
    if (enableSound) playCancelSound();
    triggerHaptic(HAPTIC_INTENSITY.CANCEL, HAPTIC_DURATION.CANCEL);
  }, [enableSound, triggerHaptic]);

  const drag = useCallback(() => {
    // No sound for drag - just subtle haptic
    triggerHaptic(HAPTIC_INTENSITY.DRAG, HAPTIC_DURATION.DRAG);
  }, [triggerHaptic]);

  const init = useCallback(() => {
    initGameAudio();
  }, []);

  // Return a stable object reference to prevent re-renders
  return useMemo(
    () => ({
      hover,
      select,
      place,
      cancel,
      drag,
      init,
    }),
    [hover, select, place, cancel, drag, init]
  );
}

export default useSpatialFeedback;
