/**
 * StickerNest v5 - Presence Service
 *
 * Manages user presence in collaboration sessions.
 * Handles joining/leaving sessions, broadcasting presence updates,
 * tracking active participants, and heartbeat management.
 *
 * Uses Supabase Realtime for WebSocket transport.
 *
 * @module platform/collaboration/PresenceService
 * @version 5.0.0
 */

import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabaseClient, isLocalDevMode } from '../../services/supabaseClient';
import type { PlatformResult, PlatformError } from '../types';
import type {
  SessionId,
  ParticipantId,
  CollaborationSession,
  SessionConfig,
  Participant,
  ParticipantUser,
  ParticipantRole,
  ParticipantConnectionState,
  PresenceState,
  DeviceInfo,
  CollaborationConfig,
  IPresenceService,
} from './types';
import {
  generateSessionId,
  getParticipantColor,
  DEFAULT_SESSION_CONFIG,
  DEFAULT_PRESENCE_STATE,
} from './types';

// ============================================================================
// Constants
// ============================================================================

const LOG_PREFIX = '[PresenceService]';

/**
 * Error codes specific to presence operations
 */
export const PRESENCE_ERROR_CODES = {
  NOT_CONNECTED: 'PRESENCE_NOT_CONNECTED',
  ALREADY_IN_SESSION: 'PRESENCE_ALREADY_IN_SESSION',
  NOT_IN_SESSION: 'PRESENCE_NOT_IN_SESSION',
  SESSION_FULL: 'PRESENCE_SESSION_FULL',
  AUTH_REQUIRED: 'PRESENCE_AUTH_REQUIRED',
  CONNECTION_FAILED: 'PRESENCE_CONNECTION_FAILED',
  TIMEOUT: 'PRESENCE_TIMEOUT',
} as const;

// ============================================================================
// Helpers
// ============================================================================

/**
 * Create a platform error
 */
function createError(code: string, message: string, recoverable = true): PlatformError {
  return { code, message, recoverable };
}

/**
 * Detect device information
 */
function detectDeviceInfo(): DeviceInfo {
  if (typeof window === 'undefined') {
    return { type: 'unknown' };
  }

  const ua = navigator.userAgent.toLowerCase();
  let type: DeviceInfo['type'] = 'desktop';

  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    type = 'tablet';
  } else if (/mobile|iphone|ipod|android.*mobile|windows.*phone|blackberry/i.test(ua)) {
    type = 'mobile';
  }

  return {
    type,
    browser: detectBrowser(ua),
    os: detectOS(ua),
    screenWidth: window.screen?.width,
    screenHeight: window.screen?.height,
  };
}

function detectBrowser(ua: string): string {
  if (ua.includes('firefox')) return 'Firefox';
  if (ua.includes('edg')) return 'Edge';
  if (ua.includes('chrome')) return 'Chrome';
  if (ua.includes('safari')) return 'Safari';
  if (ua.includes('opera') || ua.includes('opr')) return 'Opera';
  return 'Unknown';
}

function detectOS(ua: string): string {
  if (ua.includes('win')) return 'Windows';
  if (ua.includes('mac')) return 'macOS';
  if (ua.includes('linux')) return 'Linux';
  if (ua.includes('android')) return 'Android';
  if (ua.includes('iphone') || ua.includes('ipad')) return 'iOS';
  return 'Unknown';
}

/**
 * Generate a unique participant ID
 */
function generateParticipantId(): ParticipantId {
  return `part_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

// ============================================================================
// PresenceService Class
// ============================================================================

/**
 * Presence service implementation
 *
 * Manages participant presence in collaboration sessions using
 * Supabase Realtime channels for WebSocket communication.
 */
export class PresenceService implements IPresenceService {
  private config: CollaborationConfig;
  private channel: RealtimeChannel | null = null;
  private session: CollaborationSession | null = null;
  private localParticipant: Participant | null = null;
  private participants: Map<ParticipantId, Participant> = new Map();

  // Heartbeat management
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private lastPresenceUpdate: number = 0;
  private presenceThrottleMs: number;

  // Event listeners
  private participantJoinedCallbacks: Set<(participant: Participant) => void> = new Set();
  private participantLeftCallbacks: Set<(participantId: ParticipantId) => void> = new Set();
  private presenceUpdatedCallbacks: Set<(participantId: ParticipantId, presence: PresenceState) => void> = new Set();

  // Connection state
  private connectionState: ParticipantConnectionState = 'disconnected';
  private reconnectAttempts = 0;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor(config: Partial<CollaborationConfig> = {}) {
    this.config = {
      cursorThrottleMs: 16,
      presenceIntervalMs: 2000,
      heartbeatIntervalMs: 30000,
      maxReconnectAttempts: 10,
      reconnectDelayMs: 1000,
      conflictStrategy: 'last-write-wins',
      enableOfflineSupport: true,
      undoHistorySize: 100,
      ...config,
    };
    this.presenceThrottleMs = this.config.presenceIntervalMs;
  }

  // ============================================================================
  // Session Management
  // ============================================================================

  /**
   * Join a collaboration session for a canvas
   */
  async joinSession(
    canvasId: string,
    user: ParticipantUser
  ): Promise<PlatformResult<Participant>> {
    // Check if already in a session
    if (this.session !== null) {
      return {
        success: false,
        error: createError(
          PRESENCE_ERROR_CODES.ALREADY_IN_SESSION,
          'Already in a collaboration session. Leave the current session first.'
        ),
      };
    }

    // Handle local dev mode
    if (isLocalDevMode || !supabaseClient) {
      console.log(`${LOG_PREFIX} Local dev mode - simulating session join`);
      return this.simulateJoinSession(canvasId, user);
    }

    try {
      this.connectionState = 'connecting';

      // Create local participant
      const participantId = generateParticipantId();
      const now = new Date().toISOString();

      this.localParticipant = {
        id: participantId,
        user,
        role: 'editor', // Will be determined by server
        color: getParticipantColor(0),
        connectionState: 'connecting',
        joinedAt: now,
        lastActivityAt: now,
        lastHeartbeatAt: now,
        presence: { ...DEFAULT_PRESENCE_STATE },
        device: detectDeviceInfo(),
        isLocal: true,
      };

      // Create session
      const sessionId = generateSessionId();
      this.session = {
        id: sessionId,
        canvasId,
        ownerId: user.id,
        createdAt: now,
        lastActivityAt: now,
        config: { ...DEFAULT_SESSION_CONFIG },
        participants: new Map(),
        state: 'active',
      };

      // Subscribe to Supabase Realtime channel
      const channelName = `collaboration:${canvasId}`;

      this.channel = supabaseClient
        .channel(channelName, {
          config: {
            presence: {
              key: participantId,
            },
          },
        })
        .on('presence', { event: 'sync' }, () => {
          this.handlePresenceSync();
        })
        .on('presence', { event: 'join' }, ({ key, newPresences }) => {
          this.handlePresenceJoin(key, newPresences);
        })
        .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
          this.handlePresenceLeave(key, leftPresences);
        })
        .on('broadcast', { event: 'presence:update' }, (payload: { payload: Record<string, unknown> }) => {
          this.handlePresenceUpdate(payload);
        });

      // Subscribe and track presence
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Connection timeout'));
        }, 10000);

        this.channel!.subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            clearTimeout(timeout);

            // Track our presence
            await this.channel!.track({
              participantId,
              user,
              presence: this.localParticipant!.presence,
              device: this.localParticipant!.device,
              joinedAt: now,
            });

            resolve();
          } else if (status === 'CHANNEL_ERROR') {
            clearTimeout(timeout);
            reject(new Error('Channel subscription failed'));
          }
        });
      });

      // Update connection state
      this.connectionState = 'connected';
      this.localParticipant.connectionState = 'connected';
      this.reconnectAttempts = 0;

      // Add local participant to session
      this.participants.set(participantId, this.localParticipant);
      this.session.participants = this.participants;

      // Start heartbeat
      this.startHeartbeat();

      console.log(`${LOG_PREFIX} Joined session for canvas ${canvasId}`);

      return { success: true, data: this.localParticipant };
    } catch (error) {
      console.error(`${LOG_PREFIX} Failed to join session:`, error);

      // Clean up on failure
      this.cleanup();

      return {
        success: false,
        error: createError(
          PRESENCE_ERROR_CODES.CONNECTION_FAILED,
          error instanceof Error ? error.message : 'Failed to join session'
        ),
      };
    }
  }

  /**
   * Leave the current collaboration session
   */
  async leaveSession(): Promise<PlatformResult<void>> {
    if (!this.session) {
      return {
        success: false,
        error: createError(
          PRESENCE_ERROR_CODES.NOT_IN_SESSION,
          'Not currently in a collaboration session'
        ),
      };
    }

    try {
      // Untrack presence and unsubscribe
      if (this.channel) {
        await this.channel.untrack();
        supabaseClient?.removeChannel(this.channel);
        this.channel = null;
      }

      // Cleanup
      this.cleanup();

      console.log(`${LOG_PREFIX} Left session`);

      return { success: true };
    } catch (error) {
      console.error(`${LOG_PREFIX} Error leaving session:`, error);

      // Force cleanup even on error
      this.cleanup();

      return { success: true }; // Still return success since we're leaving anyway
    }
  }

  /**
   * Get the current session
   */
  getSession(): CollaborationSession | null {
    return this.session;
  }

  /**
   * Get all participants
   */
  getParticipants(): Participant[] {
    return Array.from(this.participants.values());
  }

  /**
   * Get a specific participant
   */
  getParticipant(id: ParticipantId): Participant | undefined {
    return this.participants.get(id);
  }

  /**
   * Get the local participant
   */
  getLocalParticipant(): Participant | null {
    return this.localParticipant;
  }

  /**
   * Get connection state
   */
  getConnectionState(): ParticipantConnectionState {
    return this.connectionState;
  }

  // ============================================================================
  // Presence Updates
  // ============================================================================

  /**
   * Update local presence state
   */
  updatePresence(presence: Partial<PresenceState>): void {
    if (!this.localParticipant || !this.session) {
      console.warn(`${LOG_PREFIX} Cannot update presence - not in session`);
      return;
    }

    // Throttle updates
    const now = Date.now();
    if (now - this.lastPresenceUpdate < this.presenceThrottleMs) {
      return;
    }
    this.lastPresenceUpdate = now;

    // Update local state
    this.localParticipant.presence = {
      ...this.localParticipant.presence,
      ...presence,
    };
    this.localParticipant.lastActivityAt = new Date().toISOString();

    // Broadcast update
    this.broadcastPresenceUpdate();
  }

  /**
   * Set presence status
   */
  setStatus(status: PresenceState['status']): void {
    this.updatePresence({ status });
  }

  /**
   * Broadcast presence update to other participants
   */
  private broadcastPresenceUpdate(): void {
    if (!this.channel || !this.localParticipant) return;

    this.channel.send({
      type: 'broadcast',
      event: 'presence:update',
      payload: {
        participantId: this.localParticipant.id,
        presence: this.localParticipant.presence,
        timestamp: Date.now(),
      },
    });
  }

  // ============================================================================
  // Heartbeat
  // ============================================================================

  /**
   * Start heartbeat interval
   */
  startHeartbeat(): void {
    this.stopHeartbeat();

    this.heartbeatInterval = setInterval(() => {
      this.sendHeartbeat();
    }, this.config.heartbeatIntervalMs);
  }

  /**
   * Stop heartbeat interval
   */
  stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /**
   * Send heartbeat
   */
  private sendHeartbeat(): void {
    if (!this.channel || !this.localParticipant) return;

    const now = new Date().toISOString();
    this.localParticipant.lastHeartbeatAt = now;

    // Update presence tracking
    this.channel.track({
      participantId: this.localParticipant.id,
      user: this.localParticipant.user,
      presence: this.localParticipant.presence,
      device: this.localParticipant.device,
      joinedAt: this.localParticipant.joinedAt,
      lastHeartbeatAt: now,
    }).catch((err) => {
      console.warn(`${LOG_PREFIX} Heartbeat failed:`, err);
    });
  }

  // ============================================================================
  // Event Handlers
  // ============================================================================

  /**
   * Handle presence sync from Supabase
   */
  private handlePresenceSync(): void {
    if (!this.channel) return;

    const presenceState = this.channel.presenceState();

    // Update participants from presence state
    for (const [key, presences] of Object.entries(presenceState)) {
      if (Array.isArray(presences) && presences.length > 0) {
        const presence = presences[0] as Record<string, unknown>;
        this.updateParticipantFromPresence(key, presence);
      }
    }
  }

  /**
   * Handle participant join
   */
  private handlePresenceJoin(
    key: string,
    newPresences: Array<Record<string, unknown>>
  ): void {
    if (newPresences.length === 0) return;

    const presence = newPresences[0];
    const participantId = (presence.participantId as string) || key;

    // Don't process our own join
    if (participantId === this.localParticipant?.id) return;

    const participant = this.createParticipantFromPresence(participantId, presence);
    this.participants.set(participantId, participant);

    // Notify listeners
    this.participantJoinedCallbacks.forEach((cb) => cb(participant));

    console.log(`${LOG_PREFIX} Participant joined: ${participant.user?.displayName || participantId}`);
  }

  /**
   * Handle participant leave
   */
  private handlePresenceLeave(
    key: string,
    leftPresences: Array<Record<string, unknown>>
  ): void {
    if (leftPresences.length === 0) return;

    const presence = leftPresences[0];
    const participantId = (presence.participantId as string) || key;

    // Don't process our own leave
    if (participantId === this.localParticipant?.id) return;

    const participant = this.participants.get(participantId);
    if (participant) {
      this.participants.delete(participantId);

      // Notify listeners
      this.participantLeftCallbacks.forEach((cb) => cb(participantId));

      console.log(`${LOG_PREFIX} Participant left: ${participant.user?.displayName || participantId}`);
    }
  }

  /**
   * Handle presence update broadcast
   */
  private handlePresenceUpdate(payload: { payload: Record<string, unknown> }): void {
    const data = payload.payload;
    const participantId = data.participantId as ParticipantId;
    const presence = data.presence as PresenceState;

    // Don't process our own updates
    if (participantId === this.localParticipant?.id) return;

    const participant = this.participants.get(participantId);
    if (participant) {
      participant.presence = presence;
      participant.lastActivityAt = new Date().toISOString();

      // Notify listeners
      this.presenceUpdatedCallbacks.forEach((cb) => cb(participantId, presence));
    }
  }

  /**
   * Create a participant from presence data
   */
  private createParticipantFromPresence(
    participantId: ParticipantId,
    presence: Record<string, unknown>
  ): Participant {
    const user = presence.user as ParticipantUser | null;
    const now = new Date().toISOString();

    return {
      id: participantId,
      user,
      role: 'viewer' as ParticipantRole,
      color: getParticipantColor(this.participants.size),
      connectionState: 'connected',
      joinedAt: (presence.joinedAt as string) || now,
      lastActivityAt: now,
      lastHeartbeatAt: (presence.lastHeartbeatAt as string) || now,
      presence: (presence.presence as PresenceState) || { ...DEFAULT_PRESENCE_STATE },
      device: (presence.device as DeviceInfo) || { type: 'unknown' },
      isLocal: false,
    };
  }

  /**
   * Update an existing participant from presence data
   */
  private updateParticipantFromPresence(
    key: string,
    presence: Record<string, unknown>
  ): void {
    const participantId = (presence.participantId as string) || key;

    // Don't update local participant this way
    if (participantId === this.localParticipant?.id) return;

    let participant = this.participants.get(participantId);

    if (!participant) {
      participant = this.createParticipantFromPresence(participantId, presence);
      this.participants.set(participantId, participant);
    } else {
      participant.presence = (presence.presence as PresenceState) || participant.presence;
      participant.lastHeartbeatAt = (presence.lastHeartbeatAt as string) || participant.lastHeartbeatAt;
      participant.lastActivityAt = new Date().toISOString();
    }
  }

  // ============================================================================
  // Event Subscriptions
  // ============================================================================

  /**
   * Subscribe to participant joined events
   */
  onParticipantJoined(callback: (participant: Participant) => void): () => void {
    this.participantJoinedCallbacks.add(callback);
    return () => this.participantJoinedCallbacks.delete(callback);
  }

  /**
   * Subscribe to participant left events
   */
  onParticipantLeft(callback: (participantId: ParticipantId) => void): () => void {
    this.participantLeftCallbacks.add(callback);
    return () => this.participantLeftCallbacks.delete(callback);
  }

  /**
   * Subscribe to presence updated events
   */
  onPresenceUpdated(
    callback: (participantId: ParticipantId, presence: PresenceState) => void
  ): () => void {
    this.presenceUpdatedCallbacks.add(callback);
    return () => this.presenceUpdatedCallbacks.delete(callback);
  }

  // ============================================================================
  // Local Dev Mode Simulation
  // ============================================================================

  /**
   * Simulate joining a session in local dev mode
   */
  private simulateJoinSession(
    canvasId: string,
    user: ParticipantUser
  ): PlatformResult<Participant> {
    const participantId = generateParticipantId();
    const sessionId = generateSessionId();
    const now = new Date().toISOString();

    this.localParticipant = {
      id: participantId,
      user,
      role: 'owner',
      color: getParticipantColor(0),
      connectionState: 'connected',
      joinedAt: now,
      lastActivityAt: now,
      lastHeartbeatAt: now,
      presence: { ...DEFAULT_PRESENCE_STATE },
      device: detectDeviceInfo(),
      isLocal: true,
    };

    this.session = {
      id: sessionId,
      canvasId,
      ownerId: user.id,
      createdAt: now,
      lastActivityAt: now,
      config: { ...DEFAULT_SESSION_CONFIG },
      participants: new Map([[participantId, this.localParticipant]]),
      state: 'active',
    };

    this.participants.set(participantId, this.localParticipant);
    this.connectionState = 'connected';

    return { success: true, data: this.localParticipant };
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  /**
   * Clean up resources
   */
  private cleanup(): void {
    this.stopHeartbeat();

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    this.session = null;
    this.localParticipant = null;
    this.participants.clear();
    this.connectionState = 'disconnected';
    this.reconnectAttempts = 0;
  }

  /**
   * Dispose the service
   */
  dispose(): void {
    this.leaveSession().catch(() => {
      // Ignore errors during dispose
    });

    this.participantJoinedCallbacks.clear();
    this.participantLeftCallbacks.clear();
    this.presenceUpdatedCallbacks.clear();
  }
}

// ============================================================================
// Singleton Management
// ============================================================================

let presenceServiceInstance: PresenceService | null = null;

/**
 * Get the presence service singleton
 */
export function getPresenceService(config?: Partial<CollaborationConfig>): PresenceService {
  if (!presenceServiceInstance) {
    presenceServiceInstance = new PresenceService(config);
  }
  return presenceServiceInstance;
}

/**
 * Reset the presence service singleton (for testing)
 */
export function resetPresenceService(): void {
  if (presenceServiceInstance) {
    presenceServiceInstance.dispose();
    presenceServiceInstance = null;
  }
}
