/**
 * StickerNest - useGameLoop Hook
 *
 * React hook for interacting with the unified GameLoop singleton.
 *
 * Provides:
 * - Reactive state: isRunning, isPaused, fps, frameCount, frameTimeMs
 * - Lifecycle controls: start, stop, pause, resume
 * - Phase registration: registerPhase (auto-cleaned on unmount)
 * - Per-frame callback: onFrame (auto-cleaned on unmount)
 *
 * State is updated every N frames (configurable) to avoid overwhelming
 * React with 60 re-renders per second.
 *
 * @module useGameLoop
 * @version 1.0.0
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  GameLoop,
  type GameLoopPhase,
  type GameLoopState,
  type GameLoopStats,
  type PhaseCallback,
} from '../runtime/GameLoop';

// ============================================================================
// Types
// ============================================================================

export interface UseGameLoopOptions {
  /**
   * How often (in frames) the React state should be synced with the loop.
   * Lower values give more responsive stats but cost more renders.
   * Default: 10 (roughly 6 updates/sec at 60 fps).
   */
  stateSyncInterval?: number;
}

export interface UseGameLoopReturn {
  /** Whether the loop is currently ticking. */
  isRunning: boolean;
  /** Whether the loop is paused (still ticking internally, but phases are skipped). */
  isPaused: boolean;
  /** Smoothed frames per second. */
  fps: number;
  /** Total frames since the last start(). */
  frameCount: number;
  /** Raw frame time of the most recent frame in milliseconds. */
  frameTimeMs: number;

  /** Start the game loop. */
  start: () => void;
  /** Stop the game loop. */
  stop: () => void;
  /** Pause the game loop. */
  pause: () => void;
  /** Resume the game loop from a paused state. */
  resume: () => void;

  /**
   * Register a callback for a specific phase of the loop.
   * Returns an unregister function. Also auto-cleaned on unmount.
   *
   * @param id       Unique identifier for this registration.
   * @param phase    Which phase to run in.
   * @param callback The function to call each frame during this phase.
   * @param priority Lower numbers execute first. Default 0.
   */
  registerPhase: (
    id: string,
    phase: GameLoopPhase,
    callback: PhaseCallback,
    priority?: number,
  ) => () => void;

  /**
   * Subscribe to every frame's timing stats.
   * Returns an unsubscribe function. Also auto-cleaned on unmount.
   */
  onFrame: (listener: (stats: GameLoopStats) => void) => () => void;

  /** Direct access to the GameLoop singleton for advanced use. */
  gameLoop: GameLoop;
}

// ============================================================================
// Hook
// ============================================================================

/**
 * React hook for the unified GameLoop.
 *
 * @example
 * ```tsx
 * function GameHUD() {
 *   const { isRunning, fps, frameCount, start, stop } = useGameLoop();
 *
 *   return (
 *     <div>
 *       <p>FPS: {fps.toFixed(1)}</p>
 *       <p>Frames: {frameCount}</p>
 *       <button onClick={isRunning ? stop : start}>
 *         {isRunning ? 'Stop' : 'Start'}
 *       </button>
 *     </div>
 *   );
 * }
 * ```
 *
 * @example
 * ```tsx
 * function EntityUpdater() {
 *   const { registerPhase } = useGameLoop();
 *
 *   useEffect(() => {
 *     const unregister = registerPhase(
 *       'myEntityUpdate',
 *       'entityMovement',
 *       (dt, frame) => {
 *         // Move entities each frame
 *       },
 *       10, // priority
 *     );
 *     return unregister;
 *   }, [registerPhase]);
 *
 *   return null;
 * }
 * ```
 */
export function useGameLoop(options?: UseGameLoopOptions): UseGameLoopReturn {
  const syncInterval = options?.stateSyncInterval ?? 10;

  const gameLoop = GameLoop.getInstance();

  // ---- Reactive state ----------------------------------------------------
  const [state, setState] = useState<GameLoopState>(() => gameLoop.getState());

  // Track registrations made through this hook so we can clean them all up.
  const registeredIdsRef = useRef<Set<string>>(new Set());
  const frameUnsubs = useRef<Set<() => void>>(new Set());

  // ---- Sync state on a frame-listener (throttled) -------------------------
  useEffect(() => {
    let frameCounter = 0;

    const unsub = gameLoop.onFrame(() => {
      frameCounter++;
      if (frameCounter >= syncInterval) {
        frameCounter = 0;
        setState(gameLoop.getState());
      }
    });

    return () => {
      unsub();
    };
  }, [gameLoop, syncInterval]);

  // Also sync when lifecycle methods are called so the UI updates immediately.
  const syncState = useCallback(() => {
    setState(gameLoop.getState());
  }, [gameLoop]);

  // ---- Lifecycle controls -------------------------------------------------
  const start = useCallback(() => {
    gameLoop.start();
    syncState();
  }, [gameLoop, syncState]);

  const stop = useCallback(() => {
    gameLoop.stop();
    syncState();
  }, [gameLoop, syncState]);

  const pause = useCallback(() => {
    gameLoop.pause();
    syncState();
  }, [gameLoop, syncState]);

  const resume = useCallback(() => {
    gameLoop.resume();
    syncState();
  }, [gameLoop, syncState]);

  // ---- Phase registration (with auto-cleanup) ----------------------------
  const registerPhase = useCallback(
    (
      id: string,
      phase: GameLoopPhase,
      callback: PhaseCallback,
      priority: number = 0,
    ): (() => void) => {
      gameLoop.registerPhase(id, phase, callback, priority);
      registeredIdsRef.current.add(id);

      return () => {
        gameLoop.unregisterPhase(id);
        registeredIdsRef.current.delete(id);
      };
    },
    [gameLoop],
  );

  // ---- Frame listener (with auto-cleanup) --------------------------------
  const onFrame = useCallback(
    (listener: (stats: GameLoopStats) => void): (() => void) => {
      const unsub = gameLoop.onFrame(listener);
      frameUnsubs.current.add(unsub);

      return () => {
        unsub();
        frameUnsubs.current.delete(unsub);
      };
    },
    [gameLoop],
  );

  // ---- Cleanup on unmount ------------------------------------------------
  useEffect(() => {
    // Capture refs for cleanup closure
    const ids = registeredIdsRef.current;
    const unsubs = frameUnsubs.current;

    return () => {
      // Unregister all phases this hook instance registered
      for (const id of ids) {
        gameLoop.unregisterPhase(id);
      }
      ids.clear();

      // Unsubscribe all frame listeners this hook instance registered
      for (const unsub of unsubs) {
        unsub();
      }
      unsubs.clear();
    };
  }, [gameLoop]);

  return {
    isRunning: state.isRunning,
    isPaused: state.isPaused,
    fps: state.fps,
    frameCount: state.frameCount,
    frameTimeMs: state.frameTimeMs,
    start,
    stop,
    pause,
    resume,
    registerPhase,
    onFrame,
    gameLoop,
  };
}

export default useGameLoop;
