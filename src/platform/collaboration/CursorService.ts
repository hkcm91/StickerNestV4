/**
 * StickerNest v5 - Cursor Service
 *
 * Manages real-time cursor synchronization across collaboration participants.
 * Handles cursor position broadcasting, throttling (60fps max), trail rendering,
 * and smooth interpolation for remote cursors.
 *
 * Uses Supabase Realtime broadcast for low-latency cursor updates.
 *
 * @module platform/collaboration/CursorService
 * @version 5.0.0
 */

import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabaseClient, isLocalDevMode } from '../../services/supabaseClient';
import type {
  ParticipantId,
  CursorPosition,
  CursorWithTrail,
  CursorRenderHint,
  ICursorService,
  CollaborationConfig,
  Participant,
} from './types';
import { getPresenceService, PresenceService } from './PresenceService';

// ============================================================================
// Constants
// ============================================================================

const LOG_PREFIX = '[CursorService]';

/** Default throttle for 60fps */
const DEFAULT_THROTTLE_MS = 16;

/** Default trail length in milliseconds */
const DEFAULT_TRAIL_LENGTH_MS = 500;

/** Maximum trail points to keep */
const MAX_TRAIL_POINTS = 30;

/** Cursor timeout - hide cursor after this many ms of inactivity */
const CURSOR_TIMEOUT_MS = 5000;

/** Interpolation smoothing factor (0-1, higher = smoother but more latency) */
const INTERPOLATION_FACTOR = 0.3;

// ============================================================================
// CursorService Class
// ============================================================================

/**
 * Cursor service implementation
 *
 * Manages cursor synchronization with throttled updates and
 * smooth interpolation for remote cursor rendering.
 */
export class CursorService implements ICursorService {
  private presenceService: PresenceService;
  private channel: RealtimeChannel | null = null;
  private canvasId: string | null = null;

  // Local cursor state
  private localCursor: CursorPosition | null = null;
  private lastBroadcastTime = 0;
  private pendingCursorUpdate: CursorPosition | null = null;
  private throttleTimeout: ReturnType<typeof setTimeout> | null = null;

  // Remote cursor state
  private remoteCursors: Map<ParticipantId, CursorWithTrail> = new Map();
  private cursorRenderHints: Map<ParticipantId, CursorRenderHint> = new Map();
  private cursorTimeouts: Map<ParticipantId, ReturnType<typeof setTimeout>> = new Map();

  // Configuration
  private throttleMs: number;
  private trailEnabled = true;
  private trailLengthMs: number;

  // Interpolation state for smooth rendering
  private interpolatedPositions: Map<ParticipantId, CursorPosition> = new Map();
  private animationFrameId: number | null = null;

  // Event listeners
  private cursorMovedCallbacks: Set<(participantId: ParticipantId, cursor: CursorRenderHint) => void> = new Set();
  private cursorHiddenCallbacks: Set<(participantId: ParticipantId) => void> = new Set();

  constructor(
    presenceService?: PresenceService,
    config?: Partial<CollaborationConfig>
  ) {
    this.presenceService = presenceService || getPresenceService();
    this.throttleMs = config?.cursorThrottleMs ?? DEFAULT_THROTTLE_MS;
    // Use type assertion to access sessionConfig's cursorTrailLength
    const sessionConfig = (config as Record<string, unknown>)?.sessionConfig as { cursorTrailLength?: number } | undefined;
    this.trailLengthMs = sessionConfig?.cursorTrailLength ?? DEFAULT_TRAIL_LENGTH_MS;

    // Subscribe to presence events to track participants
    this.presenceService.onParticipantJoined(this.handleParticipantJoined.bind(this));
    this.presenceService.onParticipantLeft(this.handleParticipantLeft.bind(this));
  }

  // ============================================================================
  // Initialization
  // ============================================================================

  /**
   * Initialize cursor service for a canvas
   */
  async initialize(canvasId: string): Promise<void> {
    if (this.canvasId === canvasId) return;

    // Cleanup previous channel
    await this.cleanup();

    this.canvasId = canvasId;

    // In local dev mode, don't connect to Supabase
    if (isLocalDevMode || !supabaseClient) {
      console.log(`${LOG_PREFIX} Local dev mode - cursor sync disabled`);
      return;
    }

    // Subscribe to cursor channel
    const channelName = `cursors:${canvasId}`;

    this.channel = supabaseClient.channel(channelName);

    this.channel
      .on('broadcast', { event: 'cursor:move' }, (payload: { payload: Record<string, unknown> }) => {
        this.handleRemoteCursorMove(payload);
      })
      .on('broadcast', { event: 'cursor:hide' }, (payload: { payload: Record<string, unknown> }) => {
        this.handleRemoteCursorHide(payload);
      });

    await this.channel.subscribe();

    // Start interpolation loop
    this.startInterpolationLoop();

    console.log(`${LOG_PREFIX} Initialized for canvas ${canvasId}`);
  }

  // ============================================================================
  // Local Cursor Broadcasting
  // ============================================================================

  /**
   * Update and broadcast local cursor position
   */
  updateCursor(position: CursorPosition): void {
    this.localCursor = position;

    // Throttle broadcasts
    const now = Date.now();
    const elapsed = now - this.lastBroadcastTime;

    if (elapsed >= this.throttleMs) {
      this.broadcastCursor(position);
      this.lastBroadcastTime = now;
      this.pendingCursorUpdate = null;
    } else {
      // Queue for later broadcast
      this.pendingCursorUpdate = position;

      if (!this.throttleTimeout) {
        this.throttleTimeout = setTimeout(() => {
          if (this.pendingCursorUpdate) {
            this.broadcastCursor(this.pendingCursorUpdate);
            this.lastBroadcastTime = Date.now();
            this.pendingCursorUpdate = null;
          }
          this.throttleTimeout = null;
        }, this.throttleMs - elapsed);
      }
    }

    // Update presence state
    this.presenceService.updatePresence({
      cursor: position,
    });
  }

  /**
   * Hide the local cursor (e.g., mouse left canvas)
   */
  hideCursor(): void {
    this.localCursor = null;

    // Clear pending updates
    if (this.throttleTimeout) {
      clearTimeout(this.throttleTimeout);
      this.throttleTimeout = null;
    }
    this.pendingCursorUpdate = null;

    // Broadcast hide
    this.broadcastCursorHide();

    // Update presence state
    this.presenceService.updatePresence({
      cursor: null,
    });
  }

  /**
   * Broadcast cursor position to other participants
   */
  private broadcastCursor(position: CursorPosition): void {
    if (!this.channel) return;

    const localParticipant = this.presenceService.getLocalParticipant();
    if (!localParticipant) return;

    this.channel.send({
      type: 'broadcast',
      event: 'cursor:move',
      payload: {
        participantId: localParticipant.id,
        position,
        displayName: localParticipant.user?.displayName || localParticipant.user?.username || 'Anonymous',
        color: localParticipant.color,
        tool: localParticipant.presence.activeTool,
      },
    });
  }

  /**
   * Broadcast cursor hide to other participants
   */
  private broadcastCursorHide(): void {
    if (!this.channel) return;

    const localParticipant = this.presenceService.getLocalParticipant();
    if (!localParticipant) return;

    this.channel.send({
      type: 'broadcast',
      event: 'cursor:hide',
      payload: {
        participantId: localParticipant.id,
      },
    });
  }

  // ============================================================================
  // Remote Cursor Handling
  // ============================================================================

  /**
   * Handle incoming cursor move from remote participant
   */
  private handleRemoteCursorMove(payload: { payload: Record<string, unknown> }): void {
    const data = payload.payload;
    const participantId = data.participantId as ParticipantId;
    const position = data.position as CursorPosition;
    const displayName = data.displayName as string;
    const color = data.color as string;
    const tool = data.tool as string | undefined;

    // Don't process our own cursor
    const localParticipant = this.presenceService.getLocalParticipant();
    if (participantId === localParticipant?.id) return;

    // Get or create cursor state
    let cursorState = this.remoteCursors.get(participantId);
    if (!cursorState) {
      cursorState = {
        current: position,
        trail: [],
      };
      this.remoteCursors.set(participantId, cursorState);
    }

    // Add current position to trail before updating
    if (this.trailEnabled) {
      cursorState.trail.push(cursorState.current);
      // Trim trail to max points
      while (cursorState.trail.length > MAX_TRAIL_POINTS) {
        cursorState.trail.shift();
      }
      // Remove old trail points
      const cutoffTime = Date.now() - this.trailLengthMs;
      cursorState.trail = cursorState.trail.filter((p) => p.timestamp > cutoffTime);
    }

    // Update current position
    cursorState.current = position;

    // Update render hint
    const renderHint: CursorRenderHint = {
      participantId,
      displayName,
      color,
      position,
      trail: this.trailEnabled ? [...cursorState.trail] : undefined,
      isMoving: true,
      toolIcon: tool,
    };
    this.cursorRenderHints.set(participantId, renderHint);

    // Reset timeout
    this.resetCursorTimeout(participantId);

    // Notify listeners
    this.cursorMovedCallbacks.forEach((cb) => cb(participantId, renderHint));
  }

  /**
   * Handle incoming cursor hide from remote participant
   */
  private handleRemoteCursorHide(payload: { payload: Record<string, unknown> }): void {
    const data = payload.payload;
    const participantId = data.participantId as ParticipantId;

    this.hiddenRemoteCursor(participantId);
  }

  /**
   * Mark a remote cursor as hidden
   */
  private hiddenRemoteCursor(participantId: ParticipantId): void {
    this.remoteCursors.delete(participantId);
    this.cursorRenderHints.delete(participantId);
    this.interpolatedPositions.delete(participantId);

    // Clear timeout
    const timeout = this.cursorTimeouts.get(participantId);
    if (timeout) {
      clearTimeout(timeout);
      this.cursorTimeouts.delete(participantId);
    }

    // Notify listeners
    this.cursorHiddenCallbacks.forEach((cb) => cb(participantId));
  }

  /**
   * Reset cursor timeout
   */
  private resetCursorTimeout(participantId: ParticipantId): void {
    // Clear existing timeout
    const existing = this.cursorTimeouts.get(participantId);
    if (existing) {
      clearTimeout(existing);
    }

    // Set new timeout
    const timeout = setTimeout(() => {
      this.hiddenRemoteCursor(participantId);
    }, CURSOR_TIMEOUT_MS);

    this.cursorTimeouts.set(participantId, timeout);
  }

  // ============================================================================
  // Interpolation for Smooth Rendering
  // ============================================================================

  /**
   * Start the interpolation animation loop
   */
  private startInterpolationLoop(): void {
    if (this.animationFrameId !== null) return;

    const interpolate = () => {
      this.interpolateCursors();
      this.animationFrameId = requestAnimationFrame(interpolate);
    };

    this.animationFrameId = requestAnimationFrame(interpolate);
  }

  /**
   * Stop the interpolation animation loop
   */
  private stopInterpolationLoop(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  /**
   * Interpolate cursor positions for smooth rendering
   */
  private interpolateCursors(): void {
    const entries = Array.from(this.remoteCursors.entries());
    for (let i = 0; i < entries.length; i++) {
      const [participantId, cursorState] = entries[i];
      let interpolated = this.interpolatedPositions.get(participantId);

      if (!interpolated) {
        // Initialize with current position
        interpolated = { ...cursorState.current };
        this.interpolatedPositions.set(participantId, interpolated);
      } else {
        // Lerp towards target
        interpolated.x += (cursorState.current.x - interpolated.x) * INTERPOLATION_FACTOR;
        interpolated.y += (cursorState.current.y - interpolated.y) * INTERPOLATION_FACTOR;
        interpolated.timestamp = Date.now();
      }

      // Update render hint with interpolated position
      const renderHint = this.cursorRenderHints.get(participantId);
      if (renderHint) {
        renderHint.position = interpolated;
        renderHint.isMoving =
          Math.abs(cursorState.current.x - interpolated.x) > 1 ||
          Math.abs(cursorState.current.y - interpolated.y) > 1;
      }
    }
  }

  // ============================================================================
  // Getters
  // ============================================================================

  /**
   * Get all cursor render hints
   */
  getCursors(): Map<ParticipantId, CursorRenderHint> {
    return new Map(this.cursorRenderHints);
  }

  /**
   * Get cursor for a specific participant
   */
  getCursor(participantId: ParticipantId): CursorRenderHint | undefined {
    return this.cursorRenderHints.get(participantId);
  }

  /**
   * Get local cursor position
   */
  getLocalCursor(): CursorPosition | null {
    return this.localCursor;
  }

  // ============================================================================
  // Event Subscriptions
  // ============================================================================

  /**
   * Subscribe to cursor moved events
   */
  onCursorMoved(
    callback: (participantId: ParticipantId, cursor: CursorRenderHint) => void
  ): () => void {
    this.cursorMovedCallbacks.add(callback);
    return () => this.cursorMovedCallbacks.delete(callback);
  }

  /**
   * Subscribe to cursor hidden events
   */
  onCursorHidden(callback: (participantId: ParticipantId) => void): () => void {
    this.cursorHiddenCallbacks.add(callback);
    return () => this.cursorHiddenCallbacks.delete(callback);
  }

  // ============================================================================
  // Configuration
  // ============================================================================

  /**
   * Set cursor update throttle
   */
  setThrottleMs(ms: number): void {
    this.throttleMs = Math.max(1, ms);
  }

  /**
   * Enable or disable cursor trails
   */
  setTrailEnabled(enabled: boolean): void {
    this.trailEnabled = enabled;

    // Clear trails if disabled
    if (!enabled) {
      const cursorStates = Array.from(this.remoteCursors.values());
      for (let i = 0; i < cursorStates.length; i++) {
        cursorStates[i].trail = [];
      }
    }
  }

  /**
   * Set trail length in milliseconds
   */
  setTrailLength(ms: number): void {
    this.trailLengthMs = Math.max(0, ms);
  }

  // ============================================================================
  // Participant Event Handlers
  // ============================================================================

  /**
   * Handle participant joined
   */
  private handleParticipantJoined(participant: Participant): void {
    // No action needed - cursor will appear when they move
    console.log(`${LOG_PREFIX} Participant joined, waiting for cursor: ${participant.id}`);
  }

  /**
   * Handle participant left
   */
  private handleParticipantLeft(participantId: ParticipantId): void {
    this.hiddenRemoteCursor(participantId);
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  /**
   * Clean up resources
   */
  private async cleanup(): Promise<void> {
    // Stop interpolation
    this.stopInterpolationLoop();

    // Clear throttle timeout
    if (this.throttleTimeout) {
      clearTimeout(this.throttleTimeout);
      this.throttleTimeout = null;
    }

    // Clear cursor timeouts
    const timeouts = Array.from(this.cursorTimeouts.values());
    for (let i = 0; i < timeouts.length; i++) {
      clearTimeout(timeouts[i]);
    }
    this.cursorTimeouts.clear();

    // Clear state
    this.remoteCursors.clear();
    this.cursorRenderHints.clear();
    this.interpolatedPositions.clear();
    this.localCursor = null;
    this.pendingCursorUpdate = null;

    // Unsubscribe from channel
    if (this.channel && supabaseClient) {
      await supabaseClient.removeChannel(this.channel);
      this.channel = null;
    }

    this.canvasId = null;
  }

  /**
   * Dispose the service
   */
  dispose(): void {
    this.cleanup().catch(() => {
      // Ignore errors during dispose
    });

    this.cursorMovedCallbacks.clear();
    this.cursorHiddenCallbacks.clear();
  }
}

// ============================================================================
// Singleton Management
// ============================================================================

let cursorServiceInstance: CursorService | null = null;

/**
 * Get the cursor service singleton
 */
export function getCursorService(
  presenceService?: PresenceService,
  config?: Partial<CollaborationConfig>
): CursorService {
  if (!cursorServiceInstance) {
    cursorServiceInstance = new CursorService(presenceService, config);
  }
  return cursorServiceInstance;
}

/**
 * Reset the cursor service singleton (for testing)
 */
export function resetCursorService(): void {
  if (cursorServiceInstance) {
    cursorServiceInstance.dispose();
    cursorServiceInstance = null;
  }
}
