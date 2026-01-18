/**
 * VR Performance Governor
 * =======================
 * Adaptive performance management for Quest VR
 */

export {
  VRPerformanceGovernor,
  getPerformanceGovernor,
  disposePerformanceGovernor,
  PerformanceProfiles,
} from './VRPerformanceGovernor';

export type {
  PerformanceTier,
  PerformanceMetrics,
  BatteryState,
  PerformanceBudget,
  LODConfig,
  TextureConfig,
  AnimationConfig,
  RenderConfig,
  PerformanceProfile,
  GovernorConfig,
  TrackedObject,
  PerformanceEventType,
  PerformanceEvent,
} from './VRPerformanceGovernor';

export {
  usePerformanceGovernor,
  useFPSMonitor,
  useBatteryPerformance,
  useLODManager,
  useObjectCulling,
  usePerformanceBudget,
} from './usePerformanceGovernor';
