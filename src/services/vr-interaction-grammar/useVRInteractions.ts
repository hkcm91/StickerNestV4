/**
 * React Hooks for VR Interaction Grammar
 * =======================================
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  VRInteractionGrammar,
  getVRInteractionGrammar,
  Interactable,
  InteractableConfig,
  InteractionType,
  SnapZone,
  Vector3,
  Quaternion,
  GrabState,
  ThrowData,
  HandednessType,
  GestureType,
} from './VRInteractionGrammar';

// =============================================================================
// HOOK: useVRInteractionGrammar
// =============================================================================

export function useVRInteractionGrammar() {
  const grammar = useRef(getVRInteractionGrammar());

  const registerInteractable = useCallback((config: InteractableConfig) => {
    return grammar.current.registerInteractable(config);
  }, []);

  const unregisterInteractable = useCallback((id: string) => {
    return grammar.current.unregisterInteractable(id);
  }, []);

  const registerSnapZone = useCallback((zone: SnapZone) => {
    grammar.current.registerSnapZone(zone);
  }, []);

  return {
    grammar: grammar.current,
    registerInteractable,
    unregisterInteractable,
    registerSnapZone,
  };
}

// =============================================================================
// HOOK: useInteractable
// =============================================================================

export interface UseInteractableOptions {
  id: string;
  interactions: InteractionType[];
  grabbable?: boolean;
  snappable?: boolean;
  resizable?: boolean;
  pokeable?: boolean;
  throwable?: boolean;
  onGrabStart?: (state: GrabState) => void;
  onGrabEnd?: (thrown: boolean, throwData?: ThrowData) => void;
  onHoverEnter?: (handedness: HandednessType) => void;
  onHoverExit?: (handedness: HandednessType) => void;
  onPoke?: () => void;
  onSnap?: (zoneId: string) => void;
}

export function useInteractable(options: UseInteractableOptions) {
  const grammar = useRef(getVRInteractionGrammar());
  const [isGrabbed, setIsGrabbed] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [grabbedBy, setGrabbedBy] = useState<HandednessType | null>(null);

  useEffect(() => {
    const config: InteractableConfig = {
      id: options.id,
      interactions: options.interactions,
      grabbable: options.grabbable,
      snappable: options.snappable,
      resizable: options.resizable,
      pokeable: options.pokeable,
      throwable: options.throwable,
    };

    grammar.current.registerInteractable(config);

    // Event handlers
    const handleGrabStart = (data: GrabState) => {
      if (data.objectId === options.id) {
        setIsGrabbed(true);
        setGrabbedBy(data.handedness);
        options.onGrabStart?.(data);
      }
    };

    const handleGrabEnd = (data: { objectId: string; thrown: boolean; throwData?: ThrowData }) => {
      if (data.objectId === options.id) {
        setIsGrabbed(false);
        setGrabbedBy(null);
        options.onGrabEnd?.(data.thrown, data.throwData);
      }
    };

    const handleHoverEnter = (data: { objectId: string; handedness: HandednessType }) => {
      if (data.objectId === options.id) {
        setIsHovered(true);
        options.onHoverEnter?.(data.handedness);
      }
    };

    const handleHoverExit = (data: { objectId: string; handedness: HandednessType }) => {
      if (data.objectId === options.id) {
        setIsHovered(false);
        options.onHoverExit?.(data.handedness);
      }
    };

    const handlePokeActivate = (data: { objectId: string }) => {
      if (data.objectId === options.id) {
        options.onPoke?.();
      }
    };

    const handleSnapAttach = (data: { objectId: string; zoneId: string }) => {
      if (data.objectId === options.id) {
        options.onSnap?.(data.zoneId);
      }
    };

    const g = grammar.current;
    g.on('grab:start', handleGrabStart);
    g.on('grab:end', handleGrabEnd);
    g.on('hover:enter', handleHoverEnter);
    g.on('hover:exit', handleHoverExit);
    g.on('poke:activate', handlePokeActivate);
    g.on('snap:attach', handleSnapAttach);

    return () => {
      grammar.current.unregisterInteractable(options.id);
      g.off('grab:start', handleGrabStart);
      g.off('grab:end', handleGrabEnd);
      g.off('hover:enter', handleHoverEnter);
      g.off('hover:exit', handleHoverExit);
      g.off('poke:activate', handlePokeActivate);
      g.off('snap:attach', handleSnapAttach);
    };
  }, [options.id]);

  return {
    isGrabbed,
    isHovered,
    grabbedBy,
    interactable: grammar.current.getInteractable(options.id),
  };
}

// =============================================================================
// HOOK: useGrabInteraction
// =============================================================================

export interface UseGrabOptions {
  onGrab?: (objectId: string, handedness: HandednessType) => void;
  onRelease?: (objectId: string, throwData?: ThrowData) => void;
}

export function useGrabInteraction(options: UseGrabOptions = {}) {
  const grammar = useRef(getVRInteractionGrammar());
  const [leftGrabbing, setLeftGrabbing] = useState<string | null>(null);
  const [rightGrabbing, setRightGrabbing] = useState<string | null>(null);

  useEffect(() => {
    const handleGrabStart = (data: GrabState) => {
      if (data.handedness === 'left') setLeftGrabbing(data.objectId);
      else if (data.handedness === 'right') setRightGrabbing(data.objectId);
      options.onGrab?.(data.objectId, data.handedness);
    };

    const handleGrabEnd = (data: { objectId: string; thrown: boolean; throwData?: ThrowData }) => {
      if (leftGrabbing === data.objectId) setLeftGrabbing(null);
      if (rightGrabbing === data.objectId) setRightGrabbing(null);
      options.onRelease?.(data.objectId, data.throwData);
    };

    const g = grammar.current;
    g.on('grab:start', handleGrabStart);
    g.on('grab:end', handleGrabEnd);

    return () => {
      g.off('grab:start', handleGrabStart);
      g.off('grab:end', handleGrabEnd);
    };
  }, [leftGrabbing, rightGrabbing]);

  const tryGrab = useCallback((
    handPosition: Vector3,
    handRotation: Quaternion,
    handedness: HandednessType
  ) => {
    return grammar.current.tryGrab(handPosition, handRotation, handedness);
  }, []);

  const updateGrab = useCallback((
    handPosition: Vector3,
    handRotation: Quaternion,
    handedness: HandednessType
  ) => {
    grammar.current.updateGrab(handPosition, handRotation, handedness);
  }, []);

  const releaseGrab = useCallback((handedness: HandednessType) => {
    return grammar.current.releaseGrab(handedness);
  }, []);

  return {
    leftGrabbing,
    rightGrabbing,
    isGrabbing: leftGrabbing !== null || rightGrabbing !== null,
    tryGrab,
    updateGrab,
    releaseGrab,
  };
}

// =============================================================================
// HOOK: useGestureDetection
// =============================================================================

export interface UseGestureOptions {
  onGesture?: (gesture: GestureType, handedness: HandednessType, confidence: number) => void;
  debounceMs?: number;
}

export function useGestureDetection(options: UseGestureOptions = {}) {
  const grammar = useRef(getVRInteractionGrammar());
  const [leftGesture, setLeftGesture] = useState<GestureType | null>(null);
  const [rightGesture, setRightGesture] = useState<GestureType | null>(null);
  const lastGestureTime = useRef<Map<string, number>>(new Map());
  const debounceMs = options.debounceMs ?? 200;

  useEffect(() => {
    const handleGesture = (data: {
      gesture: GestureType;
      handedness: HandednessType;
      confidence: number;
    }) => {
      const key = `${data.handedness}-${data.gesture}`;
      const now = Date.now();
      const lastTime = lastGestureTime.current.get(key) || 0;

      if (now - lastTime > debounceMs) {
        lastGestureTime.current.set(key, now);

        if (data.handedness === 'left') setLeftGesture(data.gesture);
        else if (data.handedness === 'right') setRightGesture(data.gesture);

        options.onGesture?.(data.gesture, data.handedness, data.confidence);
      }
    };

    grammar.current.on('gesture:detected', handleGesture);

    return () => {
      grammar.current.off('gesture:detected', handleGesture);
    };
  }, [debounceMs]);

  const detectGesture = useCallback((
    handJoints: Map<string, Vector3>,
    handedness: HandednessType
  ) => {
    return grammar.current.detectGesture(handJoints, handedness);
  }, []);

  return {
    leftGesture,
    rightGesture,
    detectGesture,
  };
}

// =============================================================================
// HOOK: useSnapZones
// =============================================================================

export function useSnapZones() {
  const grammar = useRef(getVRInteractionGrammar());
  const [snappedObjects, setSnappedObjects] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    const handleSnap = (data: { objectId: string; zoneId: string }) => {
      setSnappedObjects(prev => new Map(prev).set(data.zoneId, data.objectId));
    };

    const handleDetach = (data: { objectId: string; zoneId: string }) => {
      setSnappedObjects(prev => {
        const next = new Map(prev);
        next.delete(data.zoneId);
        return next;
      });
    };

    grammar.current.on('snap:attach', handleSnap);
    grammar.current.on('snap:detach', handleDetach);

    return () => {
      grammar.current.off('snap:attach', handleSnap);
      grammar.current.off('snap:detach', handleDetach);
    };
  }, []);

  const registerSnapZone = useCallback((zone: SnapZone) => {
    grammar.current.registerSnapZone(zone);
  }, []);

  const unregisterSnapZone = useCallback((id: string) => {
    grammar.current.unregisterSnapZone(id);
  }, []);

  return {
    snappedObjects,
    registerSnapZone,
    unregisterSnapZone,
    isZoneOccupied: (zoneId: string) => snappedObjects.has(zoneId),
    getOccupant: (zoneId: string) => snappedObjects.get(zoneId),
  };
}

// =============================================================================
// HOOK: useGazeInteraction
// =============================================================================

export interface UseGazeOptions {
  onGazeActivate?: (objectId: string) => void;
  onGazeProgress?: (objectId: string, progress: number) => void;
}

export function useGazeInteraction(options: UseGazeOptions = {}) {
  const grammar = useRef(getVRInteractionGrammar());
  const [gazeTarget, setGazeTarget] = useState<string | null>(null);
  const [gazeProgress, setGazeProgress] = useState(0);

  useEffect(() => {
    const handleEnter = (data: { objectId: string }) => {
      setGazeTarget(data.objectId);
      setGazeProgress(0);
    };

    const handleExit = () => {
      setGazeTarget(null);
      setGazeProgress(0);
    };

    const handleDwell = (data: { objectId: string; progress: number }) => {
      setGazeProgress(data.progress);
      options.onGazeProgress?.(data.objectId, data.progress);
    };

    const handleActivate = (data: { objectId: string }) => {
      options.onGazeActivate?.(data.objectId);
    };

    const g = grammar.current;
    g.on('gaze:enter', handleEnter);
    g.on('gaze:exit', handleExit);
    g.on('gaze:dwell', handleDwell);
    g.on('gaze:activate', handleActivate);

    return () => {
      g.off('gaze:enter', handleEnter);
      g.off('gaze:exit', handleExit);
      g.off('gaze:dwell', handleDwell);
      g.off('gaze:activate', handleActivate);
    };
  }, []);

  const updateGaze = useCallback((origin: Vector3, direction: Vector3) => {
    grammar.current.updateGaze(origin, direction);
  }, []);

  return {
    gazeTarget,
    gazeProgress,
    updateGaze,
  };
}
