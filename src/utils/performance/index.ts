/**
 * StickerNest - Performance Optimization Utilities
 *
 * Central export for all VR/AR performance optimization tools.
 */

// LOD (Level of Detail) System
export {
  LODModel,
  useLOD,
  useLODGroup,
  createLODConfig,
  setLODBudget,
  getLODBudget,
  updateLODUsage,
  isOverBudget,
  VR_LOD_DISTANCES,
  type LODConfig,
  type LODLevel,
  type LODModelProps,
  type UseLODOptions,
} from '../lod';

// GPU Instancing
export {
  InstancedModel,
  InstancedGLTF,
  useInstanceManager,
  useMergedGeometry,
  useBatchGroups,
  type InstanceData,
  type InstancedModelProps,
  type InstancedGLTFProps,
  type BatchGroup,
} from '../instancing';

// Texture Optimization
export {
  detectDeviceTier,
  getTextureLimits,
  loadOptimizedTexture,
  calculateTextureMemory,
  formatBytes,
  useOptimizedTexture,
  texturePool,
  preloadTextures,
  TEXTURE_LIMITS,
  type DeviceTier,
  type OptimizedTextureOptions,
} from '../textureOptimization';

// Occlusion Culling
export {
  DistanceCulled,
  AutoCulledGroup,
  useFrustumCulling,
  useDistanceCulling,
  useVisibilityManager,
  useCullingStats,
  visibilityManager,
  type DistanceCulledProps,
  type AutoCulledGroupProps,
} from '../occlusionCulling';

// Performance budgets for different device tiers
export const PERFORMANCE_BUDGETS = {
  vr: {
    quest: { maxTriangles: 50000, maxDrawCalls: 100, maxTextures: 512 },
    pcvr: { maxTriangles: 150000, maxDrawCalls: 200, maxTextures: 2048 },
  },
  ar: {
    mobile: { maxTriangles: 30000, maxDrawCalls: 75, maxTextures: 256 },
  },
  desktop: {
    low: { maxTriangles: 100000, maxDrawCalls: 200, maxTextures: 1024 },
    medium: { maxTriangles: 300000, maxDrawCalls: 400, maxTextures: 2048 },
    high: { maxTriangles: 1000000, maxDrawCalls: 800, maxTextures: 4096 },
  },
} as const;

// Quick setup for VR optimization
export function enableVROptimizations() {
  setLODBudget(50000, 100);
  console.log('[Performance] VR optimizations enabled: 50K triangles, 100 draw calls budget');
}

// Quick setup for AR optimization
export function enableAROptimizations() {
  setLODBudget(30000, 75);
  console.log('[Performance] AR optimizations enabled: 30K triangles, 75 draw calls budget');
}

// Quick setup for desktop optimization
export function enableDesktopOptimizations(tier: 'low' | 'medium' | 'high' = 'medium') {
  const budget = PERFORMANCE_BUDGETS.desktop[tier];
  setLODBudget(budget.maxTriangles, budget.maxDrawCalls);
  console.log(`[Performance] Desktop (${tier}) optimizations enabled: ${budget.maxTriangles} triangles, ${budget.maxDrawCalls} draw calls budget`);
}
