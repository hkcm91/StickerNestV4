/**
 * StickerNest - Unified Game Loop Coordinator
 *
 * Replaces the independent RAF loops in GameObjectManager and MapEntitySystem
 * with a single, deterministic loop that runs subsystems in a fixed order.
 *
 * Phase execution order (each frame):
 *   1. inputPolling    - Gamepad polling, buffered keyboard events
 *   2. entityMovement  - MapEntitySystem movement & pathfinding, animations
 *   3. triggerZones    - Collision / trigger zone checks
 *   4. fogOfWar        - Fog-of-war visibility updates
 *   5. cameraFollow    - Camera tracking for followed entities
 *   6. render          - Signal the viewport to repaint
 *
 * Subsystems register callbacks into phases rather than running their own RAF.
 * This guarantees deterministic ordering and a single source of delta-time.
 *
 * @module GameLoop
 * @version 1.0.0
 */

import { eventBus } from './EventBus';

// ============================================================================
// Types
// ============================================================================

/** The six ordered phases of every frame. */
export type GameLoopPhase =
  | 'inputPolling'
  | 'entityMovement'
  | 'triggerZones'
  | 'fogOfWar'
  | 'cameraFollow'
  | 'render';

/** Deterministic execution order for phases. */
const PHASE_ORDER: readonly GameLoopPhase[] = [
  'inputPolling',
  'entityMovement',
  'triggerZones',
  'fogOfWar',
  'cameraFollow',
  'render',
] as const;

/**
 * Callback invoked once per frame during its registered phase.
 *
 * @param deltaTime  - Seconds since last frame (capped, never > MAX_DELTA)
 * @param frameCount - Monotonically increasing frame counter
 */
export type PhaseCallback = (deltaTime: number, frameCount: number) => void;

/** Internal bookkeeping for a registered phase callback. */
interface PhaseEntry {
  /** Caller-provided identifier so the same system can unregister later. */
  id: string;
  /** Which phase this callback runs in. */
  phase: GameLoopPhase;
  /** The function to invoke. */
  callback: PhaseCallback;
  /**
   * Priority within the phase. Lower numbers execute first.
   * Default is 0. Ties are broken by insertion order.
   */
  priority: number;
}

/** Per-phase timing gathered every frame. */
export interface PhaseTiming {
  phase: GameLoopPhase;
  /** Duration in milliseconds. */
  durationMs: number;
}

/** Aggregate timing stats exposed to consumers. */
export interface GameLoopStats {
  /** Smoothed frames-per-second (exponential moving average). */
  fps: number;
  /** Raw frame time of the most recent frame in milliseconds. */
  frameTimeMs: number;
  /** Per-phase durations for the most recent frame. */
  phaseDurations: Readonly<Record<GameLoopPhase, number>>;
  /** Total frames since the loop was last started. */
  frameCount: number;
}

/** Snapshot of the loop's current state, useful for React consumers. */
export interface GameLoopState {
  isRunning: boolean;
  isPaused: boolean;
  fps: number;
  frameCount: number;
  frameTimeMs: number;
}

// ============================================================================
// Constants
// ============================================================================

/**
 * Maximum delta time in seconds. Any frame that takes longer than this
 * (e.g. after a tab switch) will be clamped to prevent the "spiral of death"
 * where physics accumulates a huge backlog.
 */
const MAX_DELTA_SECONDS = 0.1; // 100 ms

/** EMA smoothing factor for FPS calculation (higher = more responsive). */
const FPS_SMOOTHING = 0.05;

// ============================================================================
// GameLoop Singleton
// ============================================================================

export class GameLoop {
  // --- Singleton -----------------------------------------------------------
  private static instance: GameLoop | null = null;

  static getInstance(): GameLoop {
    if (!GameLoop.instance) {
      GameLoop.instance = new GameLoop();
    }
    return GameLoop.instance;
  }

  /** Reset the singleton (for testing). */
  static resetInstance(): void {
    if (GameLoop.instance) {
      GameLoop.instance.stop();
      GameLoop.instance.clearAllPhases();
    }
    GameLoop.instance = null;
  }

  // --- Internal state ------------------------------------------------------

  /** All registered phase entries, keyed by their caller-provided id. */
  private entries: Map<string, PhaseEntry> = new Map();

  /**
   * Pre-sorted callback lists per phase, rebuilt whenever entries change.
   * Avoids sorting every frame.
   */
  private sortedPhaseCallbacks: Map<GameLoopPhase, PhaseEntry[]> = new Map();

  /** Whether the sorted cache is stale and needs rebuilding. */
  private dirty: boolean = true;

  /** Whether the RAF loop is actively ticking. */
  private running: boolean = false;

  /** Whether ticking is temporarily suspended (loop still runs, but skips work). */
  private paused: boolean = false;

  /** The id returned by requestAnimationFrame so we can cancel. */
  private rafId: number | null = null;

  /** High-resolution timestamp of the previous frame. */
  private lastTimestamp: number = 0;

  /** Monotonically increasing frame counter (resets on start). */
  private _frameCount: number = 0;

  /** Exponentially smoothed FPS. */
  private smoothedFps: number = 0;

  /** Raw frame time of the most recent frame (ms). */
  private lastFrameTimeMs: number = 0;

  /** Per-phase durations from the most recent frame (ms). */
  private lastPhaseDurations: Record<GameLoopPhase, number> = {
    inputPolling: 0,
    entityMovement: 0,
    triggerZones: 0,
    fogOfWar: 0,
    cameraFollow: 0,
    render: 0,
  };

  /** Listeners notified every frame with the latest stats. */
  private frameListeners: Set<(stats: GameLoopStats) => void> = new Set();

  // --- Constructor (private for singleton) ---------------------------------

  private constructor() {
    this.tick = this.tick.bind(this);
  }

  // =========================================================================
  // Phase registration
  // =========================================================================

  /**
   * Register a callback to be invoked during a specific phase each frame.
   *
   * @param id       Unique identifier for this registration (e.g. 'mapEntityMovement').
   *                 Registering with the same id again replaces the previous entry.
   * @param phase    Which phase to run in.
   * @param callback The function to call.
   * @param priority Lower numbers run first within the phase. Default 0.
   */
  registerPhase(
    id: string,
    phase: GameLoopPhase,
    callback: PhaseCallback,
    priority: number = 0,
  ): void {
    this.entries.set(id, { id, phase, callback, priority });
    this.dirty = true;
  }

  /**
   * Remove a previously registered phase callback.
   *
   * @param id The identifier used during registration.
   * @returns true if an entry was removed, false if the id was not found.
   */
  unregisterPhase(id: string): boolean {
    const removed = this.entries.delete(id);
    if (removed) {
      this.dirty = true;
    }
    return removed;
  }

  /** Remove all registered phase callbacks. */
  clearAllPhases(): void {
    this.entries.clear();
    this.sortedPhaseCallbacks.clear();
    this.dirty = true;
  }

  /** Get all currently registered phase entry ids. */
  getRegisteredIds(): string[] {
    return Array.from(this.entries.keys());
  }

  // =========================================================================
  // Frame listeners (lightweight, non-phase observers)
  // =========================================================================

  /**
   * Register a listener that receives timing stats after every frame.
   * Useful for HUD overlays, profiling tools, or React state sync.
   *
   * @returns An unsubscribe function.
   */
  onFrame(listener: (stats: GameLoopStats) => void): () => void {
    this.frameListeners.add(listener);
    return () => {
      this.frameListeners.delete(listener);
    };
  }

  // =========================================================================
  // Lifecycle
  // =========================================================================

  /** Start the loop. No-op if already running. */
  start(): void {
    if (this.running) return;

    this.running = true;
    this.paused = false;
    this._frameCount = 0;
    this.smoothedFps = 0;
    this.lastFrameTimeMs = 0;
    this.lastTimestamp = performance.now();

    // Reset phase durations
    for (const phase of PHASE_ORDER) {
      this.lastPhaseDurations[phase] = 0;
    }

    this.rafId = requestAnimationFrame(this.tick);

    eventBus.emitSimple('gameLoop:started', { timestamp: Date.now() });
  }

  /** Stop the loop entirely. Resets frame count. */
  stop(): void {
    if (!this.running) return;

    this.running = false;
    this.paused = false;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    eventBus.emitSimple('gameLoop:stopped', {
      timestamp: Date.now(),
      totalFrames: this._frameCount,
    });
  }

  /** Pause ticking. The RAF loop keeps running but phases are skipped. */
  pause(): void {
    if (!this.running || this.paused) return;
    this.paused = true;

    eventBus.emitSimple('gameLoop:paused', { timestamp: Date.now() });
  }

  /** Resume from a paused state. Resets the timestamp to avoid a huge delta spike. */
  resume(): void {
    if (!this.running || !this.paused) return;
    this.paused = false;
    this.lastTimestamp = performance.now();

    eventBus.emitSimple('gameLoop:resumed', { timestamp: Date.now() });
  }

  // =========================================================================
  // State accessors
  // =========================================================================

  get isRunning(): boolean {
    return this.running;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  get frameCount(): number {
    return this._frameCount;
  }

  get fps(): number {
    return this.smoothedFps;
  }

  get frameTimeMs(): number {
    return this.lastFrameTimeMs;
  }

  /** Get a snapshot of timing statistics. */
  getStats(): GameLoopStats {
    return {
      fps: this.smoothedFps,
      frameTimeMs: this.lastFrameTimeMs,
      phaseDurations: { ...this.lastPhaseDurations },
      frameCount: this._frameCount,
    };
  }

  /** Get a snapshot of the loop's running state. */
  getState(): GameLoopState {
    return {
      isRunning: this.running,
      isPaused: this.paused,
      fps: this.smoothedFps,
      frameCount: this._frameCount,
      frameTimeMs: this.lastFrameTimeMs,
    };
  }

  // =========================================================================
  // The core loop
  // =========================================================================

  /**
   * Single RAF callback. Computes delta, runs all phases in order,
   * updates stats, emits frame event, then schedules the next frame.
   */
  private tick(now: number): void {
    if (!this.running) return;

    // --- Delta time --------------------------------------------------------
    const rawDeltaMs = now - this.lastTimestamp;
    this.lastTimestamp = now;

    // Cap to prevent spiral-of-death on tab switches or debugger pauses
    const deltaMs = Math.min(rawDeltaMs, MAX_DELTA_SECONDS * 1000);
    const deltaSeconds = deltaMs / 1000;

    this.lastFrameTimeMs = deltaMs;

    // --- FPS (exponential moving average) ----------------------------------
    if (deltaMs > 0) {
      const instantFps = 1000 / deltaMs;
      if (this.smoothedFps === 0) {
        // Seed with the first sample
        this.smoothedFps = instantFps;
      } else {
        this.smoothedFps += FPS_SMOOTHING * (instantFps - this.smoothedFps);
      }
    }

    // --- Paused? Skip work but keep the loop alive -------------------------
    if (this.paused) {
      this.rafId = requestAnimationFrame(this.tick);
      return;
    }

    // --- Increment frame count ---------------------------------------------
    this._frameCount++;

    // --- Rebuild sorted caches if registrations changed --------------------
    if (this.dirty) {
      this.rebuildSortedCallbacks();
      this.dirty = false;
    }

    // --- Execute each phase in order ---------------------------------------
    for (const phase of PHASE_ORDER) {
      const phaseStart = performance.now();

      const entries = this.sortedPhaseCallbacks.get(phase);
      if (entries) {
        for (let i = 0; i < entries.length; i++) {
          try {
            entries[i].callback(deltaSeconds, this._frameCount);
          } catch (err) {
            console.error(
              `[GameLoop] Error in phase "${phase}" callback "${entries[i].id}":`,
              err,
            );
          }
        }
      }

      this.lastPhaseDurations[phase] = performance.now() - phaseStart;
    }

    // --- Notify frame listeners --------------------------------------------
    const stats = this.getStats();

    for (const listener of this.frameListeners) {
      try {
        listener(stats);
      } catch (err) {
        console.error('[GameLoop] Error in frame listener:', err);
      }
    }

    // --- Emit frame event --------------------------------------------------
    eventBus.emitSimple('gameLoop:frame', {
      frameCount: this._frameCount,
      deltaTime: deltaSeconds,
      fps: this.smoothedFps,
    });

    // --- Schedule next frame -----------------------------------------------
    this.rafId = requestAnimationFrame(this.tick);
  }

  // =========================================================================
  // Internal helpers
  // =========================================================================

  /**
   * Rebuild the per-phase sorted callback arrays from the entries map.
   * Called lazily (only when dirty) so registration batches are cheap.
   */
  private rebuildSortedCallbacks(): void {
    // Group entries by phase
    const grouped = new Map<GameLoopPhase, PhaseEntry[]>();
    for (const phase of PHASE_ORDER) {
      grouped.set(phase, []);
    }

    for (const entry of this.entries.values()) {
      const list = grouped.get(entry.phase);
      if (list) {
        list.push(entry);
      }
    }

    // Sort each group by priority (stable sort preserves insertion order for ties)
    for (const [phase, list] of grouped) {
      list.sort((a, b) => a.priority - b.priority);
      this.sortedPhaseCallbacks.set(phase, list);
    }
  }
}

// ============================================================================
// Convenience accessor
// ============================================================================

/** Shorthand for `GameLoop.getInstance()`. */
export function getGameLoop(): GameLoop {
  return GameLoop.getInstance();
}

export default GameLoop;
