/**
 * Multi-User Presence React Hooks
 * ================================
 * Hooks for multiplayer VR features
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  getMultiUserPresence,
  type UserAvatar,
  type UserPresenceState,
  type PresenceStatus,
  type AvatarExpression,
  type Room,
  type SharedObject,
  type ChatMessage,
  type Vector3,
  type Quaternion,
  type PresenceEvent,
} from './MultiUserPresence';

/**
 * Main hook for multi-user presence
 */
export function useMultiUserPresence() {
  const [isConnected, setIsConnected] = useState(false);
  const [localAvatar, setLocalAvatar] = useState<UserAvatar | null>(null);
  const [remoteAvatars, setRemoteAvatars] = useState<UserAvatar[]>([]);
  const [currentRoom, setCurrentRoom] = useState<Room | null>(null);

  const presence = useMemo(() => getMultiUserPresence(), []);

  useEffect(() => {
    const handleConnected = () => {
      setIsConnected(true);
      setLocalAvatar(presence.getLocalAvatar());
    };

    const handleDisconnected = () => {
      setIsConnected(false);
    };

    const handleAvatarUpdated = () => {
      setRemoteAvatars(presence.getRemoteAvatars());
    };

    const handleUserJoined = () => {
      setRemoteAvatars(presence.getRemoteAvatars());
    };

    const handleUserLeft = () => {
      setRemoteAvatars(presence.getRemoteAvatars());
    };

    presence.on('connected', handleConnected);
    presence.on('disconnected', handleDisconnected);
    presence.on('avatarUpdated', handleAvatarUpdated);
    presence.on('userJoined', handleUserJoined);
    presence.on('userLeft', handleUserLeft);

    return () => {
      presence.off('connected', handleConnected);
      presence.off('disconnected', handleDisconnected);
      presence.off('avatarUpdated', handleAvatarUpdated);
      presence.off('userJoined', handleUserJoined);
      presence.off('userLeft', handleUserLeft);
    };
  }, [presence]);

  const connect = useCallback(async (userId: string, displayName: string, serverUrl?: string) => {
    return presence.connect(userId, displayName, serverUrl);
  }, [presence]);

  const disconnect = useCallback(() => {
    presence.disconnect();
  }, [presence]);

  const createRoom = useCallback(async (name: string, options?: {
    maxUsers?: number;
    isPublic?: boolean;
    password?: string;
  }) => {
    const room = await presence.createRoom(name, options);
    setCurrentRoom(room);
    return room;
  }, [presence]);

  const joinRoom = useCallback(async (roomId: string, password?: string) => {
    const success = await presence.joinRoom(roomId, password);
    if (success) {
      setCurrentRoom(presence.getCurrentRoom());
    }
    return success;
  }, [presence]);

  const leaveRoom = useCallback(() => {
    presence.leaveRoom();
    setCurrentRoom(null);
  }, [presence]);

  return {
    // State
    isConnected,
    localAvatar,
    remoteAvatars,
    currentRoom,
    userCount: remoteAvatars.length + (localAvatar ? 1 : 0),

    // Actions
    connect,
    disconnect,
    createRoom,
    joinRoom,
    leaveRoom,
  };
}

/**
 * Hook for local avatar management
 */
export function useLocalAvatar() {
  const presence = useMemo(() => getMultiUserPresence(), []);

  const setHeadPose = useCallback((position: Vector3, rotation: Quaternion) => {
    presence.setHeadPose(position, rotation);
  }, [presence]);

  const setHandPoses = useCallback((
    leftPosition?: Vector3,
    leftRotation?: Quaternion,
    rightPosition?: Vector3,
    rightRotation?: Quaternion
  ) => {
    presence.setHandPoses(leftPosition, leftRotation, rightPosition, rightRotation);
  }, [presence]);

  const setExpression = useCallback((expression: AvatarExpression) => {
    presence.setExpression(expression);
  }, [presence]);

  const setGesture = useCallback((gesture: string | undefined) => {
    presence.setGesture(gesture);
  }, [presence]);

  const updateAvatar = useCallback((updates: Partial<UserAvatar>) => {
    presence.updateLocalAvatar(updates);
  }, [presence]);

  return {
    setHeadPose,
    setHandPoses,
    setExpression,
    setGesture,
    updateAvatar,
    getAvatar: () => presence.getLocalAvatar(),
  };
}

/**
 * Hook for remote avatars
 */
export function useRemoteAvatars() {
  const [avatars, setAvatars] = useState<UserAvatar[]>([]);

  const presence = useMemo(() => getMultiUserPresence(), []);

  useEffect(() => {
    const handleUpdate = () => {
      setAvatars(presence.getRemoteAvatars());
    };

    presence.on('avatarUpdated', handleUpdate);
    presence.on('userJoined', handleUpdate);
    presence.on('userLeft', handleUpdate);

    // Get initial state
    setAvatars(presence.getRemoteAvatars());

    return () => {
      presence.off('avatarUpdated', handleUpdate);
      presence.off('userJoined', handleUpdate);
      presence.off('userLeft', handleUpdate);
    };
  }, [presence]);

  const getAvatarById = useCallback((userId: string) => {
    return presence.getAvatarById(userId);
  }, [presence]);

  const getNearbyUsers = useCallback((maxDistance: number) => {
    return presence.getNearbyUsers(maxDistance);
  }, [presence]);

  const getDistanceToUser = useCallback((userId: string) => {
    return presence.getDistanceToUser(userId);
  }, [presence]);

  return {
    avatars,
    count: avatars.length,
    getAvatarById,
    getNearbyUsers,
    getDistanceToUser,
  };
}

/**
 * Hook for presence status
 */
export function usePresenceStatus() {
  const [localStatus, setLocalStatus] = useState<PresenceStatus>('online');
  const [remotePresence, setRemotePresence] = useState<UserPresenceState[]>([]);

  const presence = useMemo(() => getMultiUserPresence(), []);

  useEffect(() => {
    const handleUpdate = () => {
      setRemotePresence(presence.getRemotePresence());
    };

    presence.on('presenceUpdated', handleUpdate);

    return () => {
      presence.off('presenceUpdated', handleUpdate);
    };
  }, [presence]);

  const setStatus = useCallback((status: PresenceStatus) => {
    presence.setPresenceStatus(status);
    setLocalStatus(status);
  }, [presence]);

  const setFocusedObject = useCallback((objectId: string | undefined) => {
    presence.setFocusedObject(objectId);
  }, [presence]);

  const setSelectedObjects = useCallback((objectIds: string[]) => {
    presence.setSelectedObjects(objectIds);
  }, [presence]);

  const setCursorPosition = useCallback((position: Vector3 | undefined) => {
    presence.setCursorPosition(position);
  }, [presence]);

  return {
    localStatus,
    remotePresence,
    setStatus,
    setFocusedObject,
    setSelectedObjects,
    setCursorPosition,
  };
}

/**
 * Hook for shared objects
 */
export function useSharedObjects() {
  const [objects, setObjects] = useState<SharedObject[]>([]);

  const presence = useMemo(() => getMultiUserPresence(), []);

  useEffect(() => {
    const handleChange = () => {
      setObjects(presence.getSharedObjects());
    };

    presence.on('objectCreated', handleChange);
    presence.on('objectUpdated', handleChange);
    presence.on('objectDeleted', handleChange);
    presence.on('objectLocked', handleChange);
    presence.on('objectUnlocked', handleChange);

    // Get initial state
    setObjects(presence.getSharedObjects());

    return () => {
      presence.off('objectCreated', handleChange);
      presence.off('objectUpdated', handleChange);
      presence.off('objectDeleted', handleChange);
      presence.off('objectLocked', handleChange);
      presence.off('objectUnlocked', handleChange);
    };
  }, [presence]);

  const createObject = useCallback((
    type: string,
    position: Vector3,
    data?: Record<string, unknown>
  ) => {
    return presence.createSharedObject(type, position, data);
  }, [presence]);

  const updateObject = useCallback((
    objectId: string,
    updates: Partial<SharedObject>
  ) => {
    return presence.updateSharedObject(objectId, updates);
  }, [presence]);

  const deleteObject = useCallback((objectId: string) => {
    return presence.deleteSharedObject(objectId);
  }, [presence]);

  const lockObject = useCallback((objectId: string) => {
    return presence.lockObject(objectId);
  }, [presence]);

  const unlockObject = useCallback((objectId: string) => {
    return presence.unlockObject(objectId);
  }, [presence]);

  const getObject = useCallback((objectId: string) => {
    return presence.getSharedObject(objectId);
  }, [presence]);

  return {
    objects,
    count: objects.length,
    createObject,
    updateObject,
    deleteObject,
    lockObject,
    unlockObject,
    getObject,
  };
}

/**
 * Hook for chat
 */
export function useMultiUserChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const presence = useMemo(() => getMultiUserPresence(), []);

  useEffect(() => {
    const handleMessage = (event: PresenceEvent) => {
      if (event.message) {
        setMessages(prev => [...prev, event.message!]);
        setUnreadCount(prev => prev + 1);
      }
    };

    presence.on('chatReceived', handleMessage);

    // Get history
    setMessages(presence.getChatHistory());

    return () => {
      presence.off('chatReceived', handleMessage);
    };
  }, [presence]);

  const sendMessage = useCallback((content: string) => {
    presence.sendChatMessage(content, 'text');
  }, [presence]);

  const sendEmoji = useCallback((emoji: string) => {
    presence.sendChatMessage(emoji, 'emoji');
  }, [presence]);

  const markAsRead = useCallback(() => {
    setUnreadCount(0);
  }, []);

  const getHistory = useCallback((limit?: number) => {
    return presence.getChatHistory(limit);
  }, [presence]);

  return {
    messages,
    unreadCount,
    sendMessage,
    sendEmoji,
    markAsRead,
    getHistory,
  };
}

/**
 * Hook for voice chat
 */
export function useVoiceChat() {
  const [isEnabled, setIsEnabled] = useState(true);
  const [speakingUsers, setSpeakingUsers] = useState<string[]>([]);

  const presence = useMemo(() => getMultiUserPresence(), []);

  useEffect(() => {
    const handleAvatarUpdate = (event: PresenceEvent) => {
      if (event.avatar?.isSpeaking) {
        setSpeakingUsers(prev =>
          prev.includes(event.avatar!.id) ? prev : [...prev, event.avatar!.id]
        );
      } else if (event.avatar) {
        setSpeakingUsers(prev => prev.filter(id => id !== event.avatar!.id));
      }
    };

    presence.on('avatarUpdated', handleAvatarUpdate);

    return () => {
      presence.off('avatarUpdated', handleAvatarUpdate);
    };
  }, [presence]);

  const setVoiceEnabled = useCallback((enabled: boolean) => {
    presence.setVoiceEnabled(enabled);
    setIsEnabled(enabled);
  }, [presence]);

  const toggleVoice = useCallback(() => {
    const newState = !isEnabled;
    presence.setVoiceEnabled(newState);
    setIsEnabled(newState);
  }, [presence, isEnabled]);

  return {
    isEnabled,
    speakingUsers,
    setVoiceEnabled,
    toggleVoice,
  };
}

/**
 * Hook for user proximity awareness
 */
export function useProximityAwareness(updateInterval = 500) {
  const [nearbyUsers, setNearbyUsers] = useState<UserAvatar[]>([]);
  const [proximityRadius, setProximityRadius] = useState(5);

  const presence = useMemo(() => getMultiUserPresence(), []);

  useEffect(() => {
    const interval = setInterval(() => {
      setNearbyUsers(presence.getNearbyUsers(proximityRadius));
    }, updateInterval);

    return () => clearInterval(interval);
  }, [presence, proximityRadius, updateInterval]);

  const setRadius = useCallback((radius: number) => {
    setProximityRadius(radius);
  }, []);

  return {
    nearbyUsers,
    proximityRadius,
    setRadius,
    count: nearbyUsers.length,
  };
}
