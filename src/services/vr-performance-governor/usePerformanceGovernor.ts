/**
 * VR Performance Governor React Hooks
 * ====================================
 * Hooks for adaptive VR performance management
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  getPerformanceGovernor,
  PerformanceProfiles,
  type PerformanceMetrics,
  type PerformanceTier,
  type PerformanceProfile,
  type BatteryState,
  type TrackedObject,
  type PerformanceEvent,
} from './VRPerformanceGovernor';

/**
 * Main hook for performance governor
 */
export function usePerformanceGovernor() {
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [profile, setProfile] = useState<PerformanceProfile | null>(null);
  const [battery, setBattery] = useState<BatteryState | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const governor = useMemo(() => getPerformanceGovernor(), []);

  useEffect(() => {
    const handleMetrics = (event: PerformanceEvent) => {
      if (event.metrics) setMetrics(event.metrics);
    };

    const handleProfile = (event: PerformanceEvent) => {
      if (event.profile) setProfile(event.profile);
    };

    const handleBattery = (event: PerformanceEvent) => {
      if (event.battery) setBattery(event.battery);
    };

    governor.on('metricsUpdated', handleMetrics);
    governor.on('profileChanged', handleProfile);
    governor.on('batteryLow', handleBattery);
    governor.on('batteryCritical', handleBattery);

    // Get initial state
    setProfile(governor.getProfile());
    setBattery(governor.getBatteryState());

    return () => {
      governor.off('metricsUpdated', handleMetrics);
      governor.off('profileChanged', handleProfile);
      governor.off('batteryLow', handleBattery);
      governor.off('batteryCritical', handleBattery);
    };
  }, [governor]);

  const start = useCallback(() => {
    governor.start();
    setIsRunning(true);
  }, [governor]);

  const stop = useCallback(() => {
    governor.stop();
    setIsRunning(false);
  }, [governor]);

  const setTier = useCallback((tier: PerformanceTier) => {
    governor.setProfile(tier);
  }, [governor]);

  const trackObject = useCallback((
    object: Omit<TrackedObject, 'currentLOD' | 'distance' | 'visible' | 'lastUpdate'>
  ) => {
    governor.trackObject(object);
  }, [governor]);

  const untrackObject = useCallback((id: string) => {
    governor.untrackObject(id);
  }, [governor]);

  return {
    // State
    metrics,
    profile,
    battery,
    isRunning,

    // Actions
    start,
    stop,
    setTier,
    trackObject,
    untrackObject,

    // Profiles
    availableProfiles: PerformanceProfiles,
  };
}

/**
 * Hook for FPS monitoring and alerts
 */
export function useFPSMonitor() {
  const [fps, setFps] = useState(72);
  const [frameTime, setFrameTime] = useState(13.9);
  const [isDropping, setIsDropping] = useState(false);
  const [history, setHistory] = useState<number[]>([]);

  const governor = useMemo(() => getPerformanceGovernor(), []);

  useEffect(() => {
    const handleMetrics = (event: PerformanceEvent) => {
      if (event.metrics) {
        setFps(event.metrics.fps);
        setFrameTime(event.metrics.frameTime);
        setHistory(prev => [...prev.slice(-59), event.metrics!.fps]);
      }
    };

    const handleDrop = () => setIsDropping(true);
    const handleRecover = () => setIsDropping(false);

    governor.on('metricsUpdated', handleMetrics);
    governor.on('fpsDropped', handleDrop);
    governor.on('fpsRecovered', handleRecover);

    return () => {
      governor.off('metricsUpdated', handleMetrics);
      governor.off('fpsDropped', handleDrop);
      governor.off('fpsRecovered', handleRecover);
    };
  }, [governor]);

  const averageFps = history.length > 0
    ? Math.round(history.reduce((a, b) => a + b, 0) / history.length)
    : fps;

  const minFps = history.length > 0 ? Math.min(...history) : fps;
  const maxFps = history.length > 0 ? Math.max(...history) : fps;

  return {
    fps,
    frameTime,
    isDropping,
    averageFps,
    minFps,
    maxFps,
    history,
  };
}

/**
 * Hook for battery-aware performance
 */
export function useBatteryPerformance() {
  const [battery, setBattery] = useState<BatteryState>({
    level: 1,
    charging: false,
    dischargeRate: 0,
    estimatedMinutes: 999,
  });
  const [isLow, setIsLow] = useState(false);
  const [isCritical, setIsCritical] = useState(false);

  const governor = useMemo(() => getPerformanceGovernor(), []);

  useEffect(() => {
    const handleLow = (event: PerformanceEvent) => {
      if (event.battery) {
        setBattery(event.battery);
        setIsLow(true);
      }
    };

    const handleCritical = (event: PerformanceEvent) => {
      if (event.battery) {
        setBattery(event.battery);
        setIsCritical(true);
        setIsLow(true);
      }
    };

    governor.on('batteryLow', handleLow);
    governor.on('batteryCritical', handleCritical);

    // Get initial state
    setBattery(governor.getBatteryState());

    return () => {
      governor.off('batteryLow', handleLow);
      governor.off('batteryCritical', handleCritical);
    };
  }, [governor]);

  const batteryPercent = Math.round(battery.level * 100);
  const timeRemaining = battery.estimatedMinutes;

  return {
    battery,
    batteryPercent,
    timeRemaining,
    isCharging: battery.charging,
    isLow,
    isCritical,
  };
}

/**
 * Hook for LOD management
 */
export function useLODManager() {
  const [lodChanges, setLodChanges] = useState<Array<{
    objectId: string;
    oldLOD: number;
    newLOD: number;
    timestamp: number;
  }>>([]);

  const governor = useMemo(() => getPerformanceGovernor(), []);

  useEffect(() => {
    const handleLodChange = (event: PerformanceEvent) => {
      if (event.objectId && event.details) {
        setLodChanges(prev => [...prev.slice(-99), {
          objectId: event.objectId!,
          oldLOD: event.details!.oldLOD as number,
          newLOD: event.details!.newLOD as number,
          timestamp: event.timestamp,
        }]);
      }
    };

    governor.on('lodChanged', handleLodChange);

    return () => {
      governor.off('lodChanged', handleLodChange);
    };
  }, [governor]);

  const updateObjectDistance = useCallback((id: string, distance: number) => {
    governor.updateObjectDistance(id, distance);
  }, [governor]);

  return {
    lodChanges,
    updateObjectDistance,
  };
}

/**
 * Hook for object culling
 */
export function useObjectCulling() {
  const [culledObjects, setCulledObjects] = useState<string[]>([]);

  const governor = useMemo(() => getPerformanceGovernor(), []);

  useEffect(() => {
    const handleCull = (event: PerformanceEvent) => {
      if (event.objectId) {
        setCulledObjects(prev => [...prev, event.objectId!]);
      }
    };

    governor.on('objectCulled', handleCull);

    return () => {
      governor.off('objectCulled', handleCull);
    };
  }, [governor]);

  const cullObject = useCallback((id: string) => {
    governor.cullObject(id);
  }, [governor]);

  const uncullObject = useCallback((id: string) => {
    governor.uncullObject(id);
    setCulledObjects(prev => prev.filter(o => o !== id));
  }, [governor]);

  const cullDistant = useCallback((maxDistance: number) => {
    return governor.cullDistantObjects(maxDistance);
  }, [governor]);

  const cullLowPriority = useCallback((minPriority: number) => {
    return governor.cullLowPriorityObjects(minPriority);
  }, [governor]);

  return {
    culledObjects,
    cullObject,
    uncullObject,
    cullDistant,
    cullLowPriority,
  };
}

/**
 * Hook for performance budget tracking
 */
export function usePerformanceBudget() {
  const { metrics, profile } = usePerformanceGovernor();

  const budget = profile?.budget;

  const drawCallUsage = budget && metrics
    ? (metrics.drawCalls / budget.maxDrawCalls) * 100
    : 0;

  const triangleUsage = budget && metrics
    ? (metrics.triangles / budget.maxTriangles) * 100
    : 0;

  const textureUsage = budget && metrics
    ? (metrics.textureMemory / budget.maxTextureMemory) * 100
    : 0;

  const objectUsage = budget && metrics
    ? (metrics.activeObjects / budget.maxActiveObjects) * 100
    : 0;

  const isOverBudget = drawCallUsage > 100 ||
    triangleUsage > 100 ||
    textureUsage > 100 ||
    objectUsage > 100;

  const worstCategory = Math.max(drawCallUsage, triangleUsage, textureUsage, objectUsage);

  return {
    budget,
    metrics,
    drawCallUsage: Math.round(drawCallUsage),
    triangleUsage: Math.round(triangleUsage),
    textureUsage: Math.round(textureUsage),
    objectUsage: Math.round(objectUsage),
    isOverBudget,
    worstUsage: Math.round(worstCategory),
  };
}
