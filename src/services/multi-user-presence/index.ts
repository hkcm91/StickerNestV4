/**
 * Multi-User Presence
 * ===================
 * Multiplayer VR with avatars, voice, and shared state
 */

export {
  MultiUserPresence,
  getMultiUserPresence,
  disposeMultiUserPresence,
} from './MultiUserPresence';

export type {
  Vector3,
  Quaternion,
  UserAvatar,
  AvatarExpression,
  UserPresenceState,
  PresenceStatus,
  Room,
  SharedObject,
  SyncMessage,
  SyncMessageType,
  VoiceConfig,
  ChatMessage,
  PresenceEventType,
  PresenceEvent,
  PresenceConfig,
} from './MultiUserPresence';

export {
  useMultiUserPresence,
  useLocalAvatar,
  useRemoteAvatars,
  usePresenceStatus,
  useSharedObjects,
  useMultiUserChat,
  useVoiceChat,
  useProximityAwareness,
} from './useMultiUser';
