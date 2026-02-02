/**
 * StickerNest Widget Lab - Activity Store
 *
 * Zustand store for tracking port activity, node processing state,
 * and data packet animations in the node graph.
 */

import { create } from 'zustand';

// =============================================================================
// TYPES
// =============================================================================

export interface PortActivity {
  timestamp: number;
  dataType?: string;
  dataSize?: 'small' | 'medium' | 'large';
}

export interface DataPacket {
  id: string;
  connectionId: string;
  fromNodeId: string;
  toNodeId: string;
  progress: number; // 0-1
  dataType?: string;
  size: 'small' | 'medium' | 'large';
  startTime: number;
  duration: number;
}

interface ActivityState {
  // Port activity tracking
  portActivity: Map<string, PortActivity>; // key: `${nodeId}:${portId}`

  // Active/processing nodes
  activeNodes: Set<string>;

  // Data packets in flight
  packets: DataPacket[];

  // Actions
  recordPortActivity: (nodeId: string, portId: string, dataType?: string, dataSize?: 'small' | 'medium' | 'large') => void;
  isPortActive: (nodeId: string, portId: string, windowMs?: number) => boolean;
  getPortActivity: (nodeId: string, portId: string) => PortActivity | undefined;

  setNodeActive: (nodeId: string, active: boolean) => void;
  isNodeActive: (nodeId: string) => boolean;

  addPacket: (packet: Omit<DataPacket, 'id' | 'startTime' | 'progress'>) => string;
  updatePacketProgress: (packetId: string, progress: number) => void;
  removePacket: (packetId: string) => void;
  getPacketsForConnection: (connectionId: string) => DataPacket[];

  // Cleanup
  cleanupOldActivity: (maxAgeMs?: number) => void;
  reset: () => void;
}

// =============================================================================
// STORE
// =============================================================================

const generateId = () => `packet-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

export const useActivityStore = create<ActivityState>((set, get) => ({
  portActivity: new Map(),
  activeNodes: new Set(),
  packets: [],

  recordPortActivity: (nodeId, portId, dataType, dataSize = 'medium') => {
    const key = `${nodeId}:${portId}`;
    const activity: PortActivity = {
      timestamp: Date.now(),
      dataType,
      dataSize,
    };

    set((state) => {
      const newMap = new Map(state.portActivity);
      newMap.set(key, activity);
      return { portActivity: newMap };
    });
  },

  isPortActive: (nodeId, portId, windowMs = 500) => {
    const key = `${nodeId}:${portId}`;
    const activity = get().portActivity.get(key);
    if (!activity) return false;
    return Date.now() - activity.timestamp < windowMs;
  },

  getPortActivity: (nodeId, portId) => {
    const key = `${nodeId}:${portId}`;
    return get().portActivity.get(key);
  },

  setNodeActive: (nodeId, active) => {
    set((state) => {
      const newSet = new Set(state.activeNodes);
      if (active) {
        newSet.add(nodeId);
      } else {
        newSet.delete(nodeId);
      }
      return { activeNodes: newSet };
    });
  },

  isNodeActive: (nodeId) => {
    return get().activeNodes.has(nodeId);
  },

  addPacket: (packetData) => {
    const id = generateId();
    const packet: DataPacket = {
      ...packetData,
      id,
      startTime: Date.now(),
      progress: 0,
    };

    set((state) => ({
      packets: [...state.packets, packet],
    }));

    return id;
  },

  updatePacketProgress: (packetId, progress) => {
    set((state) => ({
      packets: state.packets.map((p) =>
        p.id === packetId ? { ...p, progress: Math.min(1, Math.max(0, progress)) } : p
      ),
    }));
  },

  removePacket: (packetId) => {
    set((state) => ({
      packets: state.packets.filter((p) => p.id !== packetId),
    }));
  },

  getPacketsForConnection: (connectionId) => {
    return get().packets.filter((p) => p.connectionId === connectionId);
  },

  cleanupOldActivity: (maxAgeMs = 5000) => {
    const now = Date.now();

    set((state) => {
      const newMap = new Map(state.portActivity);
      for (const [key, activity] of newMap) {
        if (now - activity.timestamp > maxAgeMs) {
          newMap.delete(key);
        }
      }

      // Remove completed packets
      const activePackets = state.packets.filter((p) => p.progress < 1);

      return {
        portActivity: newMap,
        packets: activePackets,
      };
    });
  },

  reset: () => {
    set({
      portActivity: new Map(),
      activeNodes: new Set(),
      packets: [],
    });
  },
}));

// =============================================================================
// UTILITY HOOKS
// =============================================================================

/**
 * Hook to trigger a port ripple effect
 */
export const useTriggerPortRipple = () => {
  const recordPortActivity = useActivityStore((s) => s.recordPortActivity);

  return (nodeId: string, portId: string, dataType?: string, dataSize?: 'small' | 'medium' | 'large') => {
    recordPortActivity(nodeId, portId, dataType, dataSize);
  };
};

/**
 * Hook to send a data packet along a connection
 */
export const useSendDataPacket = () => {
  const { addPacket, updatePacketProgress, removePacket, recordPortActivity } = useActivityStore.getState();

  return (
    connectionId: string,
    fromNodeId: string,
    toNodeId: string,
    options?: {
      dataType?: string;
      size?: 'small' | 'medium' | 'large';
      duration?: number;
    }
  ) => {
    const duration = options?.duration ?? 1000;
    const size = options?.size ?? 'medium';

    // Record activity on source port
    recordPortActivity(fromNodeId, 'out', options?.dataType, size);

    // Add packet
    const packetId = addPacket({
      connectionId,
      fromNodeId,
      toNodeId,
      dataType: options?.dataType,
      size,
      duration,
    });

    // Animate packet
    const startTime = performance.now();

    const animate = () => {
      const elapsed = performance.now() - startTime;
      const progress = Math.min(1, elapsed / duration);

      updatePacketProgress(packetId, progress);

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        // Record activity on target port when packet arrives
        recordPortActivity(toNodeId, 'in', options?.dataType, size);

        // Remove packet after a short delay
        setTimeout(() => {
          removePacket(packetId);
        }, 100);
      }
    };

    requestAnimationFrame(animate);

    return packetId;
  };
};

export default useActivityStore;
