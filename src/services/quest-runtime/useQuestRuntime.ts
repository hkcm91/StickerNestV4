/**
 * React Hook for Quest Runtime Bridge
 * ====================================
 * Provides React integration for WebXR on Quest
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  QuestRuntimeBridge,
  getQuestRuntime,
  QuestCapabilities,
  ControllerState,
  HandState,
  SessionOptions,
  HapticOptions,
  HandednessType,
  QuestEventType,
} from './QuestRuntimeBridge';

// =============================================================================
// HOOK: useQuestRuntime
// =============================================================================

export interface UseQuestRuntimeReturn {
  // State
  isSupported: boolean;
  isSessionActive: boolean;
  capabilities: QuestCapabilities | null;
  leftController: ControllerState | null;
  rightController: ControllerState | null;
  leftHand: HandState | null;
  rightHand: HandState | null;
  passthroughEnabled: boolean;

  // Actions
  startSession: (options?: Partial<SessionOptions>) => Promise<void>;
  endSession: () => Promise<void>;
  triggerHaptic: (options: HapticOptions) => Promise<void>;
  togglePassthrough: (enabled: boolean) => Promise<void>;
  resetReferenceSpace: () => Promise<void>;

  // Raw access
  bridge: QuestRuntimeBridge;
  session: XRSession | null;
  referenceSpace: XRReferenceSpace | null;
}

export function useQuestRuntime(): UseQuestRuntimeReturn {
  const bridge = useRef(getQuestRuntime());

  const [isSupported, setIsSupported] = useState(false);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [capabilities, setCapabilities] = useState<QuestCapabilities | null>(null);
  const [leftController, setLeftController] = useState<ControllerState | null>(null);
  const [rightController, setRightController] = useState<ControllerState | null>(null);
  const [leftHand, setLeftHand] = useState<HandState | null>(null);
  const [rightHand, setRightHand] = useState<HandState | null>(null);
  const [passthroughEnabled, setPassthroughEnabled] = useState(false);

  // Check capabilities on mount
  useEffect(() => {
    bridge.current.checkCapabilities().then((caps) => {
      setCapabilities(caps);
      setIsSupported(caps.supportsVR || caps.supportsAR);
    });
  }, []);

  // Subscribe to events
  useEffect(() => {
    const b = bridge.current;

    const handleSessionStart = () => setIsSessionActive(true);
    const handleSessionEnd = () => {
      setIsSessionActive(false);
      setLeftController(null);
      setRightController(null);
      setLeftHand(null);
      setRightHand(null);
    };

    const handleControllerUpdate = ({ handedness, controller }: {
      handedness: HandednessType;
      controller: ControllerState;
    }) => {
      if (handedness === 'left') {
        setLeftController({ ...controller });
      } else if (handedness === 'right') {
        setRightController({ ...controller });
      }
    };

    const handleHandUpdate = ({ handedness, hand }: {
      handedness: HandednessType;
      hand: HandState;
    }) => {
      if (handedness === 'left') {
        setLeftHand({ ...hand });
      } else if (handedness === 'right') {
        setRightHand({ ...hand });
      }
    };

    const handlePassthroughToggle = ({ enabled }: { enabled: boolean }) => {
      setPassthroughEnabled(enabled);
    };

    b.on('session:start', handleSessionStart);
    b.on('session:end', handleSessionEnd);
    b.on('controller:update', handleControllerUpdate);
    b.on('hand:update', handleHandUpdate);
    b.on('passthrough:toggle', handlePassthroughToggle);

    return () => {
      b.off('session:start', handleSessionStart);
      b.off('session:end', handleSessionEnd);
      b.off('controller:update', handleControllerUpdate);
      b.off('hand:update', handleHandUpdate);
      b.off('passthrough:toggle', handlePassthroughToggle);
    };
  }, []);

  // Actions
  const startSession = useCallback(async (options?: Partial<SessionOptions>) => {
    const defaultOptions: SessionOptions = {
      mode: 'immersive-vr',
      requiredFeatures: ['local-floor'],
      optionalFeatures: ['bounded-floor', 'hand-tracking'],
      enableHandTracking: true,
      ...options,
    };
    await bridge.current.startSession(defaultOptions);
  }, []);

  const endSession = useCallback(async () => {
    await bridge.current.endSession();
  }, []);

  const triggerHaptic = useCallback(async (options: HapticOptions) => {
    await bridge.current.triggerHaptic(options);
  }, []);

  const togglePassthrough = useCallback(async (enabled: boolean) => {
    await bridge.current.togglePassthrough(enabled);
  }, []);

  const resetReferenceSpace = useCallback(async () => {
    await bridge.current.resetReferenceSpace();
  }, []);

  return {
    isSupported,
    isSessionActive,
    capabilities,
    leftController,
    rightController,
    leftHand,
    rightHand,
    passthroughEnabled,
    startSession,
    endSession,
    triggerHaptic,
    togglePassthrough,
    resetReferenceSpace,
    bridge: bridge.current,
    session: bridge.current.session,
    referenceSpace: bridge.current.referenceSpace,
  };
}

// =============================================================================
// HOOK: useQuestInput
// =============================================================================

export interface UseQuestInputOptions {
  onTrigger?: (handedness: HandednessType) => void;
  onGrip?: (handedness: HandednessType) => void;
  onPinchStart?: (handedness: HandednessType) => void;
  onPinchEnd?: (handedness: HandednessType) => void;
  onGripStart?: (handedness: HandednessType) => void;
  onGripEnd?: (handedness: HandednessType) => void;
  onThumbstick?: (handedness: HandednessType, x: number, y: number) => void;
  onAButton?: () => void;
  onBButton?: () => void;
}

export function useQuestInput(options: UseQuestInputOptions): void {
  const bridge = useRef(getQuestRuntime());
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const b = bridge.current;

    const handleSelect = ({ handedness }: { handedness: HandednessType }) => {
      optionsRef.current.onTrigger?.(handedness);
    };

    const handleSqueeze = ({ handedness }: { handedness: HandednessType }) => {
      optionsRef.current.onGrip?.(handedness);
    };

    const handlePinchStart = ({ handedness }: { handedness: HandednessType }) => {
      optionsRef.current.onPinchStart?.(handedness);
    };

    const handlePinchEnd = ({ handedness }: { handedness: HandednessType }) => {
      optionsRef.current.onPinchEnd?.(handedness);
    };

    const handleGripStart = ({ handedness }: { handedness: HandednessType }) => {
      optionsRef.current.onGripStart?.(handedness);
    };

    const handleGripEnd = ({ handedness }: { handedness: HandednessType }) => {
      optionsRef.current.onGripEnd?.(handedness);
    };

    const handleControllerUpdate = ({ handedness, controller }: {
      handedness: HandednessType;
      controller: ControllerState;
    }) => {
      const { x, y } = controller.buttons.thumbstick;
      if (Math.abs(x) > 0.1 || Math.abs(y) > 0.1) {
        optionsRef.current.onThumbstick?.(handedness, x, y);
      }

      if (handedness === 'right') {
        if (controller.buttons.a.pressed) {
          optionsRef.current.onAButton?.();
        }
        if (controller.buttons.b.pressed) {
          optionsRef.current.onBButton?.();
        }
      }
    };

    b.on('input:select', handleSelect);
    b.on('input:squeeze', handleSqueeze);
    b.on('hand:pinch:start', handlePinchStart);
    b.on('hand:pinch:end', handlePinchEnd);
    b.on('hand:grip:start', handleGripStart);
    b.on('hand:grip:end', handleGripEnd);
    b.on('controller:update', handleControllerUpdate);

    return () => {
      b.off('input:select', handleSelect);
      b.off('input:squeeze', handleSqueeze);
      b.off('hand:pinch:start', handlePinchStart);
      b.off('hand:pinch:end', handlePinchEnd);
      b.off('hand:grip:start', handleGripStart);
      b.off('hand:grip:end', handleGripEnd);
      b.off('controller:update', handleControllerUpdate);
    };
  }, []);
}

// =============================================================================
// HOOK: useQuestHaptics
// =============================================================================

export function useQuestHaptics() {
  const bridge = useRef(getQuestRuntime());

  const click = useCallback((handedness: HandednessType = 'right') => {
    bridge.current.triggerHaptic({
      handedness,
      intensity: 0.5,
      duration: 50,
      pattern: 'click',
    });
  }, []);

  const buzz = useCallback((handedness: HandednessType = 'right', intensity = 0.3) => {
    bridge.current.triggerHaptic({
      handedness,
      intensity,
      duration: 100,
      pattern: 'buzz',
    });
  }, []);

  const pulse = useCallback((handedness: HandednessType = 'right') => {
    bridge.current.triggerHaptic({
      handedness,
      intensity: 0.7,
      duration: 200,
      pattern: 'pulse',
    });
  }, []);

  const custom = useCallback((options: HapticOptions) => {
    bridge.current.triggerHaptic(options);
  }, []);

  return { click, buzz, pulse, custom };
}
