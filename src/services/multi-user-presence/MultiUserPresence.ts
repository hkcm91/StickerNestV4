/**
 * Multi-User Presence
 * ===================
 * Multiplayer VR with avatars, voice, and shared state
 */

// ============================================================================
// Types
// ============================================================================

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Quaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface UserAvatar {
  id: string;
  displayName: string;
  avatarUrl?: string;
  color: string;
  headPosition: Vector3;
  headRotation: Quaternion;
  leftHandPosition?: Vector3;
  leftHandRotation?: Quaternion;
  rightHandPosition?: Vector3;
  rightHandRotation?: Quaternion;
  bodyPosition?: Vector3;
  bodyRotation?: Quaternion;
  expression?: AvatarExpression;
  gesture?: string;
  isSpeaking: boolean;
  voiceLevel: number;
}

export type AvatarExpression =
  | 'neutral'
  | 'happy'
  | 'surprised'
  | 'thinking'
  | 'focused';

export interface UserPresenceState {
  id: string;
  status: PresenceStatus;
  roomId: string | null;
  lastSeen: number;
  focusedObject?: string;
  selectedObjects?: string[];
  cursorPosition?: Vector3;
}

export type PresenceStatus =
  | 'online'
  | 'away'
  | 'busy'
  | 'invisible'
  | 'offline';

export interface Room {
  id: string;
  name: string;
  ownerId: string;
  maxUsers: number;
  currentUsers: string[];
  isPublic: boolean;
  password?: string;
  metadata?: Record<string, unknown>;
}

export interface SharedObject {
  id: string;
  type: string;
  ownerId: string;
  lockedBy?: string;
  position: Vector3;
  rotation: Quaternion;
  scale: Vector3;
  data: Record<string, unknown>;
  lastModified: number;
  version: number;
}

export interface SyncMessage {
  type: SyncMessageType;
  senderId: string;
  timestamp: number;
  payload: unknown;
}

export type SyncMessageType =
  | 'avatar_update'
  | 'presence_update'
  | 'object_create'
  | 'object_update'
  | 'object_delete'
  | 'object_lock'
  | 'object_unlock'
  | 'chat_message'
  | 'voice_state'
  | 'room_join'
  | 'room_leave'
  | 'custom';

export interface VoiceConfig {
  enabled: boolean;
  spatialAudio: boolean;
  maxDistance: number;
  falloffCurve: 'linear' | 'exponential' | 'logarithmic';
  noiseGate: number;
  echoCancellation: boolean;
  noiseSuppression: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  timestamp: number;
  type: 'text' | 'emoji' | 'system';
}

export type PresenceEventType =
  | 'connected'
  | 'disconnected'
  | 'userJoined'
  | 'userLeft'
  | 'avatarUpdated'
  | 'presenceUpdated'
  | 'objectCreated'
  | 'objectUpdated'
  | 'objectDeleted'
  | 'objectLocked'
  | 'objectUnlocked'
  | 'chatReceived'
  | 'voiceStateChanged'
  | 'error';

export interface PresenceEvent {
  type: PresenceEventType;
  timestamp: number;
  userId?: string;
  avatar?: UserAvatar;
  presence?: UserPresenceState;
  object?: SharedObject;
  message?: ChatMessage;
  error?: string;
}

// ============================================================================
// Configuration
// ============================================================================

export interface PresenceConfig {
  serverUrl: string;
  avatarUpdateRate: number;    // Hz
  presenceUpdateRate: number;  // Hz
  objectSyncRate: number;      // Hz
  reconnectAttempts: number;
  reconnectDelay: number;      // ms
  voice: VoiceConfig;
}

const defaultConfig: PresenceConfig = {
  serverUrl: '',
  avatarUpdateRate: 30,
  presenceUpdateRate: 2,
  objectSyncRate: 20,
  reconnectAttempts: 5,
  reconnectDelay: 2000,
  voice: {
    enabled: true,
    spatialAudio: true,
    maxDistance: 10,
    falloffCurve: 'exponential',
    noiseGate: 0.01,
    echoCancellation: true,
    noiseSuppression: true,
  },
};

// ============================================================================
// Multi-User Presence Class
// ============================================================================

type EventCallback = (event: PresenceEvent) => void;

export class MultiUserPresence {
  private config: PresenceConfig;
  private localUserId: string | null = null;
  private localAvatar: UserAvatar | null = null;
  private localPresence: UserPresenceState | null = null;
  private currentRoom: Room | null = null;

  private remoteAvatars: Map<string, UserAvatar> = new Map();
  private remotePresence: Map<string, UserPresenceState> = new Map();
  private sharedObjects: Map<string, SharedObject> = new Map();
  private chatHistory: ChatMessage[] = [];

  private eventListeners: Map<PresenceEventType, Set<EventCallback>> = new Map();
  private socket: WebSocket | null = null;
  private isConnected: boolean = false;
  private reconnectCount: number = 0;

  private avatarUpdateInterval: number | null = null;
  private presenceUpdateInterval: number | null = null;
  private objectSyncInterval: number | null = null;

  private audioContext: AudioContext | null = null;
  private localStream: MediaStream | null = null;
  private voiceNodes: Map<string, { source: MediaStreamAudioSourceNode; panner: PannerNode }> = new Map();

  constructor(config?: Partial<PresenceConfig>) {
    this.config = { ...defaultConfig, ...config };
  }

  // --------------------------------------------------------------------------
  // Connection
  // --------------------------------------------------------------------------

  async connect(userId: string, displayName: string, serverUrl?: string): Promise<boolean> {
    if (serverUrl) this.config.serverUrl = serverUrl;
    if (!this.config.serverUrl) {
      console.error('[MultiUserPresence] No server URL provided');
      return false;
    }

    this.localUserId = userId;
    this.localAvatar = this.createDefaultAvatar(userId, displayName);
    this.localPresence = {
      id: userId,
      status: 'online',
      roomId: null,
      lastSeen: Date.now(),
    };

    try {
      await this.connectWebSocket();
      await this.initializeVoice();
      this.startSyncLoops();

      this.emit({
        type: 'connected',
        timestamp: Date.now(),
        userId,
      });

      return true;
    } catch (error) {
      console.error('[MultiUserPresence] Connection failed:', error);
      return false;
    }
  }

  private async connectWebSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket = new WebSocket(this.config.serverUrl);

      this.socket.onopen = () => {
        this.isConnected = true;
        this.reconnectCount = 0;
        resolve();
      };

      this.socket.onclose = () => {
        this.isConnected = false;
        this.handleDisconnect();
      };

      this.socket.onerror = (error) => {
        reject(error);
      };

      this.socket.onmessage = (event) => {
        this.handleMessage(JSON.parse(event.data));
      };
    });
  }

  private handleDisconnect(): void {
    this.emit({
      type: 'disconnected',
      timestamp: Date.now(),
    });

    // Attempt reconnection
    if (this.reconnectCount < this.config.reconnectAttempts) {
      this.reconnectCount++;
      setTimeout(() => {
        this.connectWebSocket().catch(() => {
          // Will trigger another reconnect attempt
        });
      }, this.config.reconnectDelay);
    }
  }

  disconnect(): void {
    this.stopSyncLoops();
    this.cleanupVoice();

    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }

    this.isConnected = false;
    this.remoteAvatars.clear();
    this.remotePresence.clear();
  }

  // --------------------------------------------------------------------------
  // Room Management
  // --------------------------------------------------------------------------

  async createRoom(name: string, options?: {
    maxUsers?: number;
    isPublic?: boolean;
    password?: string;
  }): Promise<Room | null> {
    if (!this.localUserId) return null;

    const room: Room = {
      id: `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name,
      ownerId: this.localUserId,
      maxUsers: options?.maxUsers || 8,
      currentUsers: [this.localUserId],
      isPublic: options?.isPublic ?? true,
      password: options?.password,
    };

    this.send({
      type: 'room_create',
      payload: room,
    });

    this.currentRoom = room;
    if (this.localPresence) {
      this.localPresence.roomId = room.id;
    }

    return room;
  }

  async joinRoom(roomId: string, password?: string): Promise<boolean> {
    if (!this.localUserId) return false;

    this.send({
      type: 'room_join',
      payload: { roomId, password, userId: this.localUserId },
    });

    // Wait for confirmation (simplified)
    return true;
  }

  leaveRoom(): void {
    if (this.currentRoom && this.localUserId) {
      this.send({
        type: 'room_leave',
        payload: {
          roomId: this.currentRoom.id,
          userId: this.localUserId,
        },
      });

      this.currentRoom = null;
      if (this.localPresence) {
        this.localPresence.roomId = null;
      }
    }
  }

  getCurrentRoom(): Room | null {
    return this.currentRoom;
  }

  // --------------------------------------------------------------------------
  // Avatar
  // --------------------------------------------------------------------------

  updateLocalAvatar(updates: Partial<UserAvatar>): void {
    if (this.localAvatar) {
      Object.assign(this.localAvatar, updates);
    }
  }

  setHeadPose(position: Vector3, rotation: Quaternion): void {
    if (this.localAvatar) {
      this.localAvatar.headPosition = position;
      this.localAvatar.headRotation = rotation;
    }
  }

  setHandPoses(
    leftPosition?: Vector3,
    leftRotation?: Quaternion,
    rightPosition?: Vector3,
    rightRotation?: Quaternion
  ): void {
    if (this.localAvatar) {
      if (leftPosition) this.localAvatar.leftHandPosition = leftPosition;
      if (leftRotation) this.localAvatar.leftHandRotation = leftRotation;
      if (rightPosition) this.localAvatar.rightHandPosition = rightPosition;
      if (rightRotation) this.localAvatar.rightHandRotation = rightRotation;
    }
  }

  setExpression(expression: AvatarExpression): void {
    if (this.localAvatar) {
      this.localAvatar.expression = expression;
    }
  }

  setGesture(gesture: string | undefined): void {
    if (this.localAvatar) {
      this.localAvatar.gesture = gesture;
    }
  }

  getLocalAvatar(): UserAvatar | null {
    return this.localAvatar ? { ...this.localAvatar } : null;
  }

  getRemoteAvatars(): UserAvatar[] {
    return Array.from(this.remoteAvatars.values()).map(a => ({ ...a }));
  }

  getAvatarById(userId: string): UserAvatar | null {
    if (userId === this.localUserId) return this.getLocalAvatar();
    return this.remoteAvatars.get(userId) || null;
  }

  private createDefaultAvatar(userId: string, displayName: string): UserAvatar {
    return {
      id: userId,
      displayName,
      color: this.generateUserColor(userId),
      headPosition: { x: 0, y: 1.6, z: 0 },
      headRotation: { x: 0, y: 0, z: 0, w: 1 },
      isSpeaking: false,
      voiceLevel: 0,
      expression: 'neutral',
    };
  }

  private generateUserColor(userId: string): string {
    // Generate consistent color from user ID
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
      hash = userId.charCodeAt(i) + ((hash << 5) - hash);
    }
    const hue = Math.abs(hash) % 360;
    return `hsl(${hue}, 70%, 60%)`;
  }

  // --------------------------------------------------------------------------
  // Presence
  // --------------------------------------------------------------------------

  setPresenceStatus(status: PresenceStatus): void {
    if (this.localPresence) {
      this.localPresence.status = status;
      this.localPresence.lastSeen = Date.now();
    }
  }

  setFocusedObject(objectId: string | undefined): void {
    if (this.localPresence) {
      this.localPresence.focusedObject = objectId;
    }
  }

  setSelectedObjects(objectIds: string[]): void {
    if (this.localPresence) {
      this.localPresence.selectedObjects = objectIds;
    }
  }

  setCursorPosition(position: Vector3 | undefined): void {
    if (this.localPresence) {
      this.localPresence.cursorPosition = position;
    }
  }

  getLocalPresence(): UserPresenceState | null {
    return this.localPresence ? { ...this.localPresence } : null;
  }

  getRemotePresence(): UserPresenceState[] {
    return Array.from(this.remotePresence.values()).map(p => ({ ...p }));
  }

  // --------------------------------------------------------------------------
  // Shared Objects
  // --------------------------------------------------------------------------

  createSharedObject(type: string, position: Vector3, data?: Record<string, unknown>): SharedObject | null {
    if (!this.localUserId) return null;

    const object: SharedObject = {
      id: `obj_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type,
      ownerId: this.localUserId,
      position,
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
      data: data || {},
      lastModified: Date.now(),
      version: 1,
    };

    this.sharedObjects.set(object.id, object);

    this.send({
      type: 'object_create',
      payload: object,
    });

    this.emit({
      type: 'objectCreated',
      timestamp: Date.now(),
      object,
    });

    return object;
  }

  updateSharedObject(objectId: string, updates: Partial<SharedObject>): boolean {
    const object = this.sharedObjects.get(objectId);
    if (!object) return false;

    // Check lock
    if (object.lockedBy && object.lockedBy !== this.localUserId) {
      return false;
    }

    Object.assign(object, updates, {
      lastModified: Date.now(),
      version: object.version + 1,
    });

    this.send({
      type: 'object_update',
      payload: { id: objectId, updates, version: object.version },
    });

    this.emit({
      type: 'objectUpdated',
      timestamp: Date.now(),
      object,
    });

    return true;
  }

  deleteSharedObject(objectId: string): boolean {
    const object = this.sharedObjects.get(objectId);
    if (!object) return false;

    // Check ownership or lock
    if (object.ownerId !== this.localUserId && object.lockedBy !== this.localUserId) {
      return false;
    }

    this.sharedObjects.delete(objectId);

    this.send({
      type: 'object_delete',
      payload: { id: objectId },
    });

    this.emit({
      type: 'objectDeleted',
      timestamp: Date.now(),
      object,
    });

    return true;
  }

  lockObject(objectId: string): boolean {
    const object = this.sharedObjects.get(objectId);
    if (!object || object.lockedBy) return false;

    object.lockedBy = this.localUserId!;

    this.send({
      type: 'object_lock',
      payload: { id: objectId, userId: this.localUserId },
    });

    this.emit({
      type: 'objectLocked',
      timestamp: Date.now(),
      object,
    });

    return true;
  }

  unlockObject(objectId: string): boolean {
    const object = this.sharedObjects.get(objectId);
    if (!object || object.lockedBy !== this.localUserId) return false;

    object.lockedBy = undefined;

    this.send({
      type: 'object_unlock',
      payload: { id: objectId },
    });

    this.emit({
      type: 'objectUnlocked',
      timestamp: Date.now(),
      object,
    });

    return true;
  }

  getSharedObjects(): SharedObject[] {
    return Array.from(this.sharedObjects.values()).map(o => ({ ...o }));
  }

  getSharedObject(id: string): SharedObject | null {
    return this.sharedObjects.get(id) || null;
  }

  // --------------------------------------------------------------------------
  // Chat
  // --------------------------------------------------------------------------

  sendChatMessage(content: string, type: 'text' | 'emoji' = 'text'): void {
    if (!this.localUserId || !this.localAvatar) return;

    const message: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      senderId: this.localUserId,
      senderName: this.localAvatar.displayName,
      content,
      timestamp: Date.now(),
      type,
    };

    this.chatHistory.push(message);

    this.send({
      type: 'chat_message',
      payload: message,
    });
  }

  getChatHistory(limit?: number): ChatMessage[] {
    const history = [...this.chatHistory];
    if (limit) {
      return history.slice(-limit);
    }
    return history;
  }

  // --------------------------------------------------------------------------
  // Voice
  // --------------------------------------------------------------------------

  private async initializeVoice(): Promise<void> {
    if (!this.config.voice.enabled) return;

    try {
      this.audioContext = new AudioContext();

      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: this.config.voice.echoCancellation,
          noiseSuppression: this.config.voice.noiseSuppression,
        },
      });

      // Set up audio analysis for speaking detection
      const analyser = this.audioContext.createAnalyser();
      const source = this.audioContext.createMediaStreamSource(this.localStream);
      source.connect(analyser);

      // Periodically check if speaking
      setInterval(() => {
        if (this.localAvatar && analyser) {
          const data = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(data);
          const average = data.reduce((a, b) => a + b) / data.length;
          const normalized = average / 255;

          this.localAvatar.voiceLevel = normalized;
          this.localAvatar.isSpeaking = normalized > this.config.voice.noiseGate;
        }
      }, 50);
    } catch (error) {
      console.warn('[MultiUserPresence] Voice initialization failed:', error);
    }
  }

  private cleanupVoice(): void {
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }

    this.voiceNodes.forEach(node => {
      node.source.disconnect();
      node.panner.disconnect();
    });
    this.voiceNodes.clear();

    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
  }

  setVoiceEnabled(enabled: boolean): void {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach(track => {
        track.enabled = enabled;
      });
    }
    this.config.voice.enabled = enabled;
  }

  isVoiceEnabled(): boolean {
    return this.config.voice.enabled;
  }

  // --------------------------------------------------------------------------
  // Sync Loops
  // --------------------------------------------------------------------------

  private startSyncLoops(): void {
    // Avatar updates
    this.avatarUpdateInterval = window.setInterval(() => {
      if (this.localAvatar) {
        this.send({
          type: 'avatar_update',
          payload: this.localAvatar,
        });
      }
    }, 1000 / this.config.avatarUpdateRate);

    // Presence updates
    this.presenceUpdateInterval = window.setInterval(() => {
      if (this.localPresence) {
        this.localPresence.lastSeen = Date.now();
        this.send({
          type: 'presence_update',
          payload: this.localPresence,
        });
      }
    }, 1000 / this.config.presenceUpdateRate);
  }

  private stopSyncLoops(): void {
    if (this.avatarUpdateInterval) {
      clearInterval(this.avatarUpdateInterval);
      this.avatarUpdateInterval = null;
    }
    if (this.presenceUpdateInterval) {
      clearInterval(this.presenceUpdateInterval);
      this.presenceUpdateInterval = null;
    }
    if (this.objectSyncInterval) {
      clearInterval(this.objectSyncInterval);
      this.objectSyncInterval = null;
    }
  }

  // --------------------------------------------------------------------------
  // Message Handling
  // --------------------------------------------------------------------------

  private send(message: { type: string; payload: unknown }): void {
    if (this.socket && this.isConnected) {
      this.socket.send(JSON.stringify({
        ...message,
        senderId: this.localUserId,
        timestamp: Date.now(),
      }));
    }
  }

  private handleMessage(message: SyncMessage): void {
    switch (message.type) {
      case 'avatar_update':
        this.handleAvatarUpdate(message.senderId, message.payload as UserAvatar);
        break;

      case 'presence_update':
        this.handlePresenceUpdate(message.senderId, message.payload as UserPresenceState);
        break;

      case 'object_create':
      case 'object_update':
        this.handleObjectUpdate(message.payload as SharedObject);
        break;

      case 'object_delete':
        this.handleObjectDelete((message.payload as { id: string }).id);
        break;

      case 'chat_message':
        this.handleChatMessage(message.payload as ChatMessage);
        break;

      case 'room_join':
        this.handleUserJoined(message.senderId);
        break;

      case 'room_leave':
        this.handleUserLeft(message.senderId);
        break;
    }
  }

  private handleAvatarUpdate(userId: string, avatar: UserAvatar): void {
    if (userId === this.localUserId) return;

    this.remoteAvatars.set(userId, avatar);
    this.updateSpatialAudio(userId, avatar);

    this.emit({
      type: 'avatarUpdated',
      timestamp: Date.now(),
      userId,
      avatar,
    });
  }

  private handlePresenceUpdate(userId: string, presence: UserPresenceState): void {
    if (userId === this.localUserId) return;

    this.remotePresence.set(userId, presence);

    this.emit({
      type: 'presenceUpdated',
      timestamp: Date.now(),
      userId,
      presence,
    });
  }

  private handleObjectUpdate(object: SharedObject): void {
    const existing = this.sharedObjects.get(object.id);
    if (existing && existing.version >= object.version) return;

    this.sharedObjects.set(object.id, object);

    this.emit({
      type: existing ? 'objectUpdated' : 'objectCreated',
      timestamp: Date.now(),
      object,
    });
  }

  private handleObjectDelete(objectId: string): void {
    const object = this.sharedObjects.get(objectId);
    if (object) {
      this.sharedObjects.delete(objectId);
      this.emit({
        type: 'objectDeleted',
        timestamp: Date.now(),
        object,
      });
    }
  }

  private handleChatMessage(message: ChatMessage): void {
    this.chatHistory.push(message);

    this.emit({
      type: 'chatReceived',
      timestamp: Date.now(),
      message,
    });
  }

  private handleUserJoined(userId: string): void {
    this.emit({
      type: 'userJoined',
      timestamp: Date.now(),
      userId,
    });
  }

  private handleUserLeft(userId: string): void {
    this.remoteAvatars.delete(userId);
    this.remotePresence.delete(userId);
    this.cleanupUserVoice(userId);

    this.emit({
      type: 'userLeft',
      timestamp: Date.now(),
      userId,
    });
  }

  // --------------------------------------------------------------------------
  // Spatial Audio
  // --------------------------------------------------------------------------

  private updateSpatialAudio(userId: string, avatar: UserAvatar): void {
    if (!this.audioContext || !this.config.voice.spatialAudio) return;

    let voiceNode = this.voiceNodes.get(userId);
    if (!voiceNode) return;

    // Update panner position
    const panner = voiceNode.panner;
    panner.positionX.setValueAtTime(avatar.headPosition.x, this.audioContext.currentTime);
    panner.positionY.setValueAtTime(avatar.headPosition.y, this.audioContext.currentTime);
    panner.positionZ.setValueAtTime(avatar.headPosition.z, this.audioContext.currentTime);
  }

  private cleanupUserVoice(userId: string): void {
    const voiceNode = this.voiceNodes.get(userId);
    if (voiceNode) {
      voiceNode.source.disconnect();
      voiceNode.panner.disconnect();
      this.voiceNodes.delete(userId);
    }
  }

  // --------------------------------------------------------------------------
  // Proximity Helpers
  // --------------------------------------------------------------------------

  getNearbyUsers(maxDistance: number): UserAvatar[] {
    if (!this.localAvatar) return [];

    const localPos = this.localAvatar.headPosition;

    return this.getRemoteAvatars().filter(avatar => {
      const dx = avatar.headPosition.x - localPos.x;
      const dy = avatar.headPosition.y - localPos.y;
      const dz = avatar.headPosition.z - localPos.z;
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
      return distance <= maxDistance;
    });
  }

  getDistanceToUser(userId: string): number | null {
    if (!this.localAvatar) return null;

    const remote = this.remoteAvatars.get(userId);
    if (!remote) return null;

    const dx = remote.headPosition.x - this.localAvatar.headPosition.x;
    const dy = remote.headPosition.y - this.localAvatar.headPosition.y;
    const dz = remote.headPosition.z - this.localAvatar.headPosition.z;

    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  // --------------------------------------------------------------------------
  // Events
  // --------------------------------------------------------------------------

  on(event: PresenceEventType, callback: EventCallback): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set());
    }
    this.eventListeners.get(event)!.add(callback);
  }

  off(event: PresenceEventType, callback: EventCallback): void {
    this.eventListeners.get(event)?.delete(callback);
  }

  private emit(event: PresenceEvent): void {
    this.eventListeners.get(event.type)?.forEach(cb => {
      try {
        cb(event);
      } catch (error) {
        console.error('[MultiUserPresence] Event handler error:', error);
      }
    });
  }

  // --------------------------------------------------------------------------
  // Cleanup
  // --------------------------------------------------------------------------

  dispose(): void {
    this.disconnect();
    this.eventListeners.clear();
    this.sharedObjects.clear();
    this.chatHistory = [];
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let presenceInstance: MultiUserPresence | null = null;

export function getMultiUserPresence(config?: Partial<PresenceConfig>): MultiUserPresence {
  if (!presenceInstance) {
    presenceInstance = new MultiUserPresence(config);
  }
  return presenceInstance;
}

export function disposeMultiUserPresence(): void {
  if (presenceInstance) {
    presenceInstance.dispose();
    presenceInstance = null;
  }
}
