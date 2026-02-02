/**
 * StickerNest v2 - Presence Tab Synchronization
 *
 * Uses BroadcastChannel API for cross-tab presence synchronization:
 * - Coordinates which tab holds the primary WebSocket connection
 * - Syncs presence state (cursors, selections) across tabs
 * - Prevents duplicate connections from the same user
 * - Handles tab visibility changes and leader election
 *
 * Version: 1.0.0
 */

import { getTabId, getIdentity } from './IdentityManager';

// ============================================
// Types
// ============================================

export type PresenceSyncMessageType =
  | 'presence:ping'
  | 'presence:pong'
  | 'presence:leader-claim'
  | 'presence:leader-ack'
  | 'presence:state-update'
  | 'presence:cursor-update'
  | 'presence:selection-update'
  | 'presence:tab-leave'
  | 'presence:online-users';

export interface PresenceSyncMessage {
  type: PresenceSyncMessageType;
  tabId: string;
  deviceId: string;
  timestamp: number;
  payload?: unknown;
}

export interface CursorUpdate {
  userId: string;
  canvasId: string;
  position: { x: number; y: number };
  displayName: string;
  color: string;
}

export interface SelectionUpdate {
  userId: string;
  canvasId: string;
  widgetIds: string[];
  bounds?: { x: number; y: number; width: number; height: number };
}

export interface OnlineUsersUpdate {
  userIds: string[];
}

// ============================================
// Constants
// ============================================

const CHANNEL_NAME = 'stickernest_presence_sync';
const LEADER_ELECTION_TIMEOUT = 500; // ms
const HEARTBEAT_INTERVAL = 5000; // ms
const STALE_TAB_TIMEOUT = 15000; // ms

// ============================================
// PresenceTabSync Class
// ============================================

class PresenceTabSyncClass {
  private channel: BroadcastChannel | null = null;
  private tabId: string = '';
  private deviceId: string = '';
  private isLeader: boolean = false;
  private leaderTabId: string | null = null;
  private knownTabs: Map<string, number> = new Map(); // tabId -> lastSeen
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private leaderElectionTimeout: ReturnType<typeof setTimeout> | null = null;
  private initialized: boolean = false;

  // Event handlers
  private leaderChangeHandlers: Set<(isLeader: boolean) => void> = new Set();
  private cursorUpdateHandlers: Set<(update: CursorUpdate) => void> = new Set();
  private selectionUpdateHandlers: Set<(update: SelectionUpdate) => void> = new Set();
  private onlineUsersHandlers: Set<(update: OnlineUsersUpdate) => void> = new Set();
  private tabCountChangeHandlers: Set<(count: number) => void> = new Set();

  /**
   * Check if BroadcastChannel is supported
   */
  static isSupported(): boolean {
    return typeof BroadcastChannel !== 'undefined';
  }

  /**
   * Initialize the tab sync
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      console.warn('[PresenceTabSync] Already initialized');
      return;
    }

    if (!PresenceTabSyncClass.isSupported()) {
      console.warn('[PresenceTabSync] BroadcastChannel not supported');
      return;
    }

    // Get identity
    const identity = getIdentity();
    this.tabId = getTabId();
    this.deviceId = identity.deviceId;

    // Create channel
    this.channel = new BroadcastChannel(CHANNEL_NAME);
    this.channel.onmessage = this.handleMessage.bind(this);

    // Track this tab
    this.knownTabs.set(this.tabId, Date.now());

    // Start heartbeat
    this.startHeartbeat();

    // Setup visibility change handler
    document.addEventListener('visibilitychange', this.handleVisibilityChange.bind(this));

    // Setup beforeunload handler
    window.addEventListener('beforeunload', this.handleUnload.bind(this));

    // Announce presence and start leader election
    this.sendMessage({ type: 'presence:ping' });
    this.startLeaderElection();

    this.initialized = true;
    console.log('[PresenceTabSync] Initialized, tabId:', this.tabId);
  }

  /**
   * Shutdown the tab sync
   */
  shutdown(): void {
    if (!this.initialized) return;

    // Announce departure
    this.sendMessage({ type: 'presence:tab-leave' });

    // Clear intervals
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }

    if (this.leaderElectionTimeout) {
      clearTimeout(this.leaderElectionTimeout);
      this.leaderElectionTimeout = null;
    }

    // Close channel
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }

    // Remove event listeners
    document.removeEventListener('visibilitychange', this.handleVisibilityChange.bind(this));
    window.removeEventListener('beforeunload', this.handleUnload.bind(this));

    // Clear handlers
    this.leaderChangeHandlers.clear();
    this.cursorUpdateHandlers.clear();
    this.selectionUpdateHandlers.clear();
    this.onlineUsersHandlers.clear();
    this.tabCountChangeHandlers.clear();

    this.initialized = false;
    console.log('[PresenceTabSync] Shutdown complete');
  }

  /**
   * Send a message to all tabs
   */
  private sendMessage(message: Omit<PresenceSyncMessage, 'tabId' | 'deviceId' | 'timestamp'>): void {
    if (!this.channel) return;

    const fullMessage: PresenceSyncMessage = {
      ...message,
      tabId: this.tabId,
      deviceId: this.deviceId,
      timestamp: Date.now(),
    };

    this.channel.postMessage(fullMessage);
  }

  /**
   * Handle incoming messages
   */
  private handleMessage(event: MessageEvent<PresenceSyncMessage>): void {
    const message = event.data;

    // Ignore messages from self
    if (message.tabId === this.tabId) return;

    // Update known tabs
    this.knownTabs.set(message.tabId, message.timestamp);

    switch (message.type) {
      case 'presence:ping':
        // Respond with pong
        this.sendMessage({ type: 'presence:pong' });
        break;

      case 'presence:pong':
        // Tab acknowledged, nothing to do
        break;

      case 'presence:leader-claim':
        // Another tab is claiming leadership
        if (this.isLeader) {
          // We're already leader, re-claim
          this.sendMessage({ type: 'presence:leader-claim' });
        } else if (!this.leaderTabId || message.tabId < this.leaderTabId) {
          // Accept this leader (lower tabId wins ties)
          this.leaderTabId = message.tabId;
          this.sendMessage({
            type: 'presence:leader-ack',
            payload: { leaderId: message.tabId },
          });
        }
        break;

      case 'presence:leader-ack':
        // Received acknowledgment of leadership
        const ack = message.payload as { leaderId: string };
        if (ack.leaderId === this.tabId) {
          this.setAsLeader(true);
        }
        break;

      case 'presence:cursor-update':
        // Forward cursor update to handlers
        const cursorUpdate = message.payload as CursorUpdate;
        this.cursorUpdateHandlers.forEach(h => h(cursorUpdate));
        break;

      case 'presence:selection-update':
        // Forward selection update to handlers
        const selectionUpdate = message.payload as SelectionUpdate;
        this.selectionUpdateHandlers.forEach(h => h(selectionUpdate));
        break;

      case 'presence:online-users':
        // Forward online users update to handlers
        const onlineUsersUpdate = message.payload as OnlineUsersUpdate;
        this.onlineUsersHandlers.forEach(h => h(onlineUsersUpdate));
        break;

      case 'presence:tab-leave':
        // Tab is leaving
        this.knownTabs.delete(message.tabId);
        this.notifyTabCountChange();

        // If leader left, start new election
        if (message.tabId === this.leaderTabId) {
          this.leaderTabId = null;
          this.startLeaderElection();
        }
        break;
    }
  }

  /**
   * Start leader election
   */
  private startLeaderElection(): void {
    if (this.leaderElectionTimeout) {
      clearTimeout(this.leaderElectionTimeout);
    }

    // Claim leadership
    this.sendMessage({ type: 'presence:leader-claim' });

    // Wait for responses
    this.leaderElectionTimeout = setTimeout(() => {
      // If no one objected, become leader
      if (!this.leaderTabId) {
        this.setAsLeader(true);
      }
    }, LEADER_ELECTION_TIMEOUT);
  }

  /**
   * Set this tab as leader or not
   */
  private setAsLeader(isLeader: boolean): void {
    if (this.isLeader === isLeader) return;

    this.isLeader = isLeader;
    if (isLeader) {
      this.leaderTabId = this.tabId;
      console.log('[PresenceTabSync] This tab is now the leader');
    } else {
      console.log('[PresenceTabSync] This tab is no longer the leader');
    }

    this.leaderChangeHandlers.forEach(h => h(isLeader));
  }

  /**
   * Start heartbeat to detect stale tabs
   */
  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      // Send ping
      this.sendMessage({ type: 'presence:ping' });

      // Cleanup stale tabs
      const now = Date.now();
      let changed = false;
      for (const [tabId, lastSeen] of this.knownTabs) {
        if (tabId !== this.tabId && now - lastSeen > STALE_TAB_TIMEOUT) {
          this.knownTabs.delete(tabId);
          changed = true;

          // If stale tab was leader, start new election
          if (tabId === this.leaderTabId) {
            this.leaderTabId = null;
            this.startLeaderElection();
          }
        }
      }

      if (changed) {
        this.notifyTabCountChange();
      }
    }, HEARTBEAT_INTERVAL);
  }

  /**
   * Handle visibility change
   */
  private handleVisibilityChange(): void {
    if (document.hidden) {
      // Tab became hidden - if we're leader, consider stepping down
      // For now, we keep leadership until explicitly taken
    } else {
      // Tab became visible - send ping to re-establish presence
      this.sendMessage({ type: 'presence:ping' });
    }
  }

  /**
   * Handle page unload
   */
  private handleUnload(): void {
    this.sendMessage({ type: 'presence:tab-leave' });
  }

  /**
   * Notify tab count change handlers
   */
  private notifyTabCountChange(): void {
    const count = this.knownTabs.size;
    this.tabCountChangeHandlers.forEach(h => h(count));
  }

  // ============================================
  // Public API
  // ============================================

  /**
   * Check if this tab is the leader
   */
  isLeaderTab(): boolean {
    return this.isLeader;
  }

  /**
   * Get the current leader tab ID
   */
  getLeaderTabId(): string | null {
    return this.leaderTabId;
  }

  /**
   * Get count of known tabs
   */
  getTabCount(): number {
    return this.knownTabs.size;
  }

  /**
   * Broadcast cursor update to all tabs
   */
  broadcastCursorUpdate(update: CursorUpdate): void {
    this.sendMessage({
      type: 'presence:cursor-update',
      payload: update,
    });
  }

  /**
   * Broadcast selection update to all tabs
   */
  broadcastSelectionUpdate(update: SelectionUpdate): void {
    this.sendMessage({
      type: 'presence:selection-update',
      payload: update,
    });
  }

  /**
   * Broadcast online users list to all tabs
   */
  broadcastOnlineUsers(userIds: string[]): void {
    this.sendMessage({
      type: 'presence:online-users',
      payload: { userIds },
    });
  }

  // ============================================
  // Event Subscriptions
  // ============================================

  /**
   * Subscribe to leader change events
   */
  onLeaderChange(handler: (isLeader: boolean) => void): () => void {
    this.leaderChangeHandlers.add(handler);
    // Immediately call with current state
    handler(this.isLeader);
    return () => this.leaderChangeHandlers.delete(handler);
  }

  /**
   * Subscribe to cursor updates from other tabs
   */
  onCursorUpdate(handler: (update: CursorUpdate) => void): () => void {
    this.cursorUpdateHandlers.add(handler);
    return () => this.cursorUpdateHandlers.delete(handler);
  }

  /**
   * Subscribe to selection updates from other tabs
   */
  onSelectionUpdate(handler: (update: SelectionUpdate) => void): () => void {
    this.selectionUpdateHandlers.add(handler);
    return () => this.selectionUpdateHandlers.delete(handler);
  }

  /**
   * Subscribe to online users updates
   */
  onOnlineUsersUpdate(handler: (update: OnlineUsersUpdate) => void): () => void {
    this.onlineUsersHandlers.add(handler);
    return () => this.onlineUsersHandlers.delete(handler);
  }

  /**
   * Subscribe to tab count changes
   */
  onTabCountChange(handler: (count: number) => void): () => void {
    this.tabCountChangeHandlers.add(handler);
    // Immediately call with current count
    handler(this.knownTabs.size);
    return () => this.tabCountChangeHandlers.delete(handler);
  }
}

// ============================================
// Singleton Export
// ============================================

export const PresenceTabSync = new PresenceTabSyncClass();

/**
 * Initialize presence tab sync
 */
export async function initializePresenceTabSync(): Promise<void> {
  await PresenceTabSync.initialize();
}

/**
 * Shutdown presence tab sync
 */
export function shutdownPresenceTabSync(): void {
  PresenceTabSync.shutdown();
}

export default PresenceTabSync;
