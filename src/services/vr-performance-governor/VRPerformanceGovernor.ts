/**
 * VR Performance Governor
 * =======================
 * Adaptive performance management for Quest VR
 * Handles LOD, textures, animations, object budgets, FPS, and battery
 */

// ============================================================================
// Types
// ============================================================================

export type PerformanceTier = 'ultra' | 'high' | 'medium' | 'low' | 'potato';

export interface PerformanceMetrics {
  fps: number;
  frameTime: number;        // ms
  gpuTime: number;          // ms (estimated)
  cpuTime: number;          // ms (estimated)
  memoryUsage: number;      // MB
  drawCalls: number;
  triangles: number;
  textureMemory: number;    // MB
  activeObjects: number;
  visibleObjects: number;
}

export interface BatteryState {
  level: number;            // 0-1
  charging: boolean;
  dischargeRate: number;    // % per hour (estimated)
  estimatedMinutes: number;
}

export interface PerformanceBudget {
  targetFps: number;
  minFps: number;
  maxDrawCalls: number;
  maxTriangles: number;
  maxTextureMemory: number; // MB
  maxActiveObjects: number;
}

export interface LODConfig {
  enabled: boolean;
  distances: number[];      // LOD switch distances in meters
  bias: number;             // -1 to 1, negative = higher quality
  aggressiveMode: boolean;  // Force lower LODs when struggling
}

export interface TextureConfig {
  maxResolution: number;    // Max texture dimension
  anisotropy: number;       // 1-16
  mipmapBias: number;       // Negative = sharper, positive = blurrier
  compression: 'none' | 'etc2' | 'astc';
}

export interface AnimationConfig {
  enabled: boolean;
  maxConcurrent: number;
  cullingDistance: number;  // meters
  updateRate: number;       // Hz, lower = less CPU
  ikEnabled: boolean;
}

export interface RenderConfig {
  resolution: number;       // 0.5 - 2.0 render scale
  foveatedRendering: boolean;
  foveationLevel: number;   // 0-4
  msaa: number;             // 0, 2, 4
  shadows: boolean;
  shadowResolution: number;
  reflections: boolean;
  postProcessing: boolean;
  bloom: boolean;
  ssao: boolean;
}

export interface PerformanceProfile {
  name: string;
  tier: PerformanceTier;
  budget: PerformanceBudget;
  lod: LODConfig;
  textures: TextureConfig;
  animations: AnimationConfig;
  render: RenderConfig;
}

export interface GovernorConfig {
  enabled: boolean;
  autoAdjust: boolean;
  measurementWindow: number;  // ms
  adjustmentCooldown: number; // ms
  batteryAware: boolean;
  lowBatteryThreshold: number;
  criticalBatteryThreshold: number;
}

export interface TrackedObject {
  id: string;
  type: 'mesh' | 'widget' | 'decoration' | 'effect';
  priority: number;         // 0-10, higher = more important
  triangles: number;
  textureSize: number;      // MB
  hasAnimation: boolean;
  currentLOD: number;
  distance: number;
  visible: boolean;
  lastUpdate: number;
}

export type PerformanceEventType =
  | 'metricsUpdated'
  | 'profileChanged'
  | 'budgetExceeded'
  | 'fpsDropped'
  | 'fpsRecovered'
  | 'batteryLow'
  | 'batteryCritical'
  | 'objectCulled'
  | 'lodChanged'
  | 'qualityAdjusted';

export interface PerformanceEvent {
  type: PerformanceEventType;
  timestamp: number;
  metrics?: PerformanceMetrics;
  profile?: PerformanceProfile;
  battery?: BatteryState;
  objectId?: string;
  details?: Record<string, unknown>;
}

// ============================================================================
// Performance Profiles
// ============================================================================

export const PerformanceProfiles: Record<PerformanceTier, PerformanceProfile> = {
  ultra: {
    name: 'Ultra Quality',
    tier: 'ultra',
    budget: {
      targetFps: 90,
      minFps: 72,
      maxDrawCalls: 500,
      maxTriangles: 2000000,
      maxTextureMemory: 512,
      maxActiveObjects: 200,
    },
    lod: {
      enabled: true,
      distances: [5, 15, 30, 50],
      bias: -0.5,
      aggressiveMode: false,
    },
    textures: {
      maxResolution: 2048,
      anisotropy: 16,
      mipmapBias: -0.5,
      compression: 'astc',
    },
    animations: {
      enabled: true,
      maxConcurrent: 50,
      cullingDistance: 30,
      updateRate: 60,
      ikEnabled: true,
    },
    render: {
      resolution: 1.25,
      foveatedRendering: true,
      foveationLevel: 1,
      msaa: 4,
      shadows: true,
      shadowResolution: 2048,
      reflections: true,
      postProcessing: true,
      bloom: true,
      ssao: true,
    },
  },

  high: {
    name: 'High Quality',
    tier: 'high',
    budget: {
      targetFps: 72,
      minFps: 60,
      maxDrawCalls: 300,
      maxTriangles: 1000000,
      maxTextureMemory: 256,
      maxActiveObjects: 150,
    },
    lod: {
      enabled: true,
      distances: [4, 12, 25, 40],
      bias: 0,
      aggressiveMode: false,
    },
    textures: {
      maxResolution: 1024,
      anisotropy: 8,
      mipmapBias: 0,
      compression: 'astc',
    },
    animations: {
      enabled: true,
      maxConcurrent: 30,
      cullingDistance: 20,
      updateRate: 45,
      ikEnabled: true,
    },
    render: {
      resolution: 1.0,
      foveatedRendering: true,
      foveationLevel: 2,
      msaa: 4,
      shadows: true,
      shadowResolution: 1024,
      reflections: true,
      postProcessing: true,
      bloom: true,
      ssao: false,
    },
  },

  medium: {
    name: 'Medium Quality',
    tier: 'medium',
    budget: {
      targetFps: 72,
      minFps: 60,
      maxDrawCalls: 200,
      maxTriangles: 500000,
      maxTextureMemory: 128,
      maxActiveObjects: 100,
    },
    lod: {
      enabled: true,
      distances: [3, 10, 20, 30],
      bias: 0.5,
      aggressiveMode: false,
    },
    textures: {
      maxResolution: 512,
      anisotropy: 4,
      mipmapBias: 0.5,
      compression: 'etc2',
    },
    animations: {
      enabled: true,
      maxConcurrent: 20,
      cullingDistance: 15,
      updateRate: 30,
      ikEnabled: false,
    },
    render: {
      resolution: 0.9,
      foveatedRendering: true,
      foveationLevel: 3,
      msaa: 2,
      shadows: true,
      shadowResolution: 512,
      reflections: false,
      postProcessing: true,
      bloom: false,
      ssao: false,
    },
  },

  low: {
    name: 'Low Quality',
    tier: 'low',
    budget: {
      targetFps: 60,
      minFps: 45,
      maxDrawCalls: 100,
      maxTriangles: 250000,
      maxTextureMemory: 64,
      maxActiveObjects: 50,
    },
    lod: {
      enabled: true,
      distances: [2, 8, 15, 20],
      bias: 1,
      aggressiveMode: true,
    },
    textures: {
      maxResolution: 256,
      anisotropy: 2,
      mipmapBias: 1,
      compression: 'etc2',
    },
    animations: {
      enabled: true,
      maxConcurrent: 10,
      cullingDistance: 10,
      updateRate: 20,
      ikEnabled: false,
    },
    render: {
      resolution: 0.75,
      foveatedRendering: true,
      foveationLevel: 4,
      msaa: 0,
      shadows: false,
      shadowResolution: 256,
      reflections: false,
      postProcessing: false,
      bloom: false,
      ssao: false,
    },
  },

  potato: {
    name: 'Potato Mode',
    tier: 'potato',
    budget: {
      targetFps: 45,
      minFps: 30,
      maxDrawCalls: 50,
      maxTriangles: 100000,
      maxTextureMemory: 32,
      maxActiveObjects: 25,
    },
    lod: {
      enabled: true,
      distances: [1, 5, 10, 15],
      bias: 2,
      aggressiveMode: true,
    },
    textures: {
      maxResolution: 128,
      anisotropy: 1,
      mipmapBias: 2,
      compression: 'etc2',
    },
    animations: {
      enabled: false,
      maxConcurrent: 5,
      cullingDistance: 5,
      updateRate: 15,
      ikEnabled: false,
    },
    render: {
      resolution: 0.5,
      foveatedRendering: true,
      foveationLevel: 4,
      msaa: 0,
      shadows: false,
      shadowResolution: 128,
      reflections: false,
      postProcessing: false,
      bloom: false,
      ssao: false,
    },
  },
};

// ============================================================================
// VR Performance Governor Class
// ============================================================================

type EventCallback = (event: PerformanceEvent) => void;

export class VRPerformanceGovernor {
  private config: GovernorConfig;
  private currentProfile: PerformanceProfile;
  private metrics: PerformanceMetrics;
  private battery: BatteryState;
  private trackedObjects: Map<string, TrackedObject> = new Map();
  private eventListeners: Map<PerformanceEventType, Set<EventCallback>> = new Map();

  private frameTimestamps: number[] = [];
  private lastAdjustment: number = 0;
  private measurementStartTime: number = 0;
  private animationFrameId: number | null = null;
  private isRunning: boolean = false;

  constructor(config?: Partial<GovernorConfig>) {
    this.config = {
      enabled: true,
      autoAdjust: true,
      measurementWindow: 1000,
      adjustmentCooldown: 3000,
      batteryAware: true,
      lowBatteryThreshold: 0.2,
      criticalBatteryThreshold: 0.1,
      ...config,
    };

    this.currentProfile = PerformanceProfiles.medium;

    this.metrics = {
      fps: 72,
      frameTime: 13.9,
      gpuTime: 8,
      cpuTime: 5,
      memoryUsage: 0,
      drawCalls: 0,
      triangles: 0,
      textureMemory: 0,
      activeObjects: 0,
      visibleObjects: 0,
    };

    this.battery = {
      level: 1,
      charging: false,
      dischargeRate: 0,
      estimatedMinutes: 999,
    };
  }

  // --------------------------------------------------------------------------
  // Lifecycle
  // --------------------------------------------------------------------------

  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.measurementStartTime = performance.now();
    this.frameTimestamps = [];
    this.monitorLoop();
    this.startBatteryMonitoring();
  }

  stop(): void {
    this.isRunning = false;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  dispose(): void {
    this.stop();
    this.trackedObjects.clear();
    this.eventListeners.clear();
  }

  // --------------------------------------------------------------------------
  // Profile Management
  // --------------------------------------------------------------------------

  setProfile(tier: PerformanceTier): void {
    const profile = PerformanceProfiles[tier];
    if (profile && profile !== this.currentProfile) {
      this.currentProfile = profile;
      this.applyProfile(profile);
      this.emit({
        type: 'profileChanged',
        timestamp: Date.now(),
        profile,
      });
    }
  }

  getProfile(): PerformanceProfile {
    return { ...this.currentProfile };
  }

  setCustomProfile(profile: Partial<PerformanceProfile>): void {
    this.currentProfile = {
      ...this.currentProfile,
      ...profile,
    };
    this.applyProfile(this.currentProfile);
  }

  private applyProfile(profile: PerformanceProfile): void {
    // Apply LOD settings to all tracked objects
    this.trackedObjects.forEach(obj => {
      this.updateObjectLOD(obj);
    });

    // Emit quality adjusted event
    this.emit({
      type: 'qualityAdjusted',
      timestamp: Date.now(),
      profile,
      details: {
        lod: profile.lod,
        render: profile.render,
        animations: profile.animations,
      },
    });
  }

  // --------------------------------------------------------------------------
  // Object Tracking
  // --------------------------------------------------------------------------

  trackObject(object: Omit<TrackedObject, 'currentLOD' | 'distance' | 'visible' | 'lastUpdate'>): void {
    const tracked: TrackedObject = {
      ...object,
      currentLOD: 0,
      distance: 0,
      visible: true,
      lastUpdate: Date.now(),
    };
    this.trackedObjects.set(object.id, tracked);
    this.updateMetricsFromObjects();
  }

  untrackObject(id: string): void {
    this.trackedObjects.delete(id);
    this.updateMetricsFromObjects();
  }

  updateObjectDistance(id: string, distance: number): void {
    const obj = this.trackedObjects.get(id);
    if (obj) {
      obj.distance = distance;
      this.updateObjectLOD(obj);
    }
  }

  private updateObjectLOD(obj: TrackedObject): void {
    const lodConfig = this.currentProfile.lod;
    if (!lodConfig.enabled) return;

    const distances = lodConfig.distances;
    const adjustedDistance = obj.distance * (1 + lodConfig.bias * 0.5);

    let newLOD = 0;
    for (let i = 0; i < distances.length; i++) {
      if (adjustedDistance > distances[i]) {
        newLOD = i + 1;
      }
    }

    // In aggressive mode, push to higher LODs
    if (lodConfig.aggressiveMode && this.metrics.fps < this.currentProfile.budget.minFps) {
      newLOD = Math.min(newLOD + 1, distances.length);
    }

    if (newLOD !== obj.currentLOD) {
      const oldLOD = obj.currentLOD;
      obj.currentLOD = newLOD;
      obj.lastUpdate = Date.now();

      this.emit({
        type: 'lodChanged',
        timestamp: Date.now(),
        objectId: obj.id,
        details: { oldLOD, newLOD, distance: obj.distance },
      });
    }
  }

  // --------------------------------------------------------------------------
  // Performance Monitoring
  // --------------------------------------------------------------------------

  private monitorLoop(): void {
    if (!this.isRunning) return;

    const now = performance.now();
    this.frameTimestamps.push(now);

    // Keep only timestamps within measurement window
    const windowStart = now - this.config.measurementWindow;
    this.frameTimestamps = this.frameTimestamps.filter(t => t > windowStart);

    // Calculate FPS
    if (this.frameTimestamps.length > 1) {
      const duration = this.frameTimestamps[this.frameTimestamps.length - 1] - this.frameTimestamps[0];
      this.metrics.fps = Math.round((this.frameTimestamps.length - 1) / (duration / 1000));
      this.metrics.frameTime = duration / (this.frameTimestamps.length - 1);
    }

    // Check for performance issues
    this.checkPerformance();

    // Auto-adjust if enabled
    if (this.config.autoAdjust) {
      this.autoAdjustQuality();
    }

    // Emit metrics update
    this.emit({
      type: 'metricsUpdated',
      timestamp: Date.now(),
      metrics: { ...this.metrics },
    });

    this.animationFrameId = requestAnimationFrame(() => this.monitorLoop());
  }

  private checkPerformance(): void {
    const budget = this.currentProfile.budget;

    // Check FPS
    if (this.metrics.fps < budget.minFps) {
      this.emit({
        type: 'fpsDropped',
        timestamp: Date.now(),
        metrics: { ...this.metrics },
        details: { targetFps: budget.targetFps, minFps: budget.minFps },
      });
    }

    // Check budget
    if (
      this.metrics.drawCalls > budget.maxDrawCalls ||
      this.metrics.triangles > budget.maxTriangles ||
      this.metrics.textureMemory > budget.maxTextureMemory ||
      this.metrics.activeObjects > budget.maxActiveObjects
    ) {
      this.emit({
        type: 'budgetExceeded',
        timestamp: Date.now(),
        metrics: { ...this.metrics },
        details: { budget },
      });
    }
  }

  private autoAdjustQuality(): void {
    const now = Date.now();
    if (now - this.lastAdjustment < this.config.adjustmentCooldown) return;

    const budget = this.currentProfile.budget;
    const tiers: PerformanceTier[] = ['ultra', 'high', 'medium', 'low', 'potato'];
    const currentIndex = tiers.indexOf(this.currentProfile.tier);

    // Downgrade if struggling
    if (this.metrics.fps < budget.minFps && currentIndex < tiers.length - 1) {
      this.setProfile(tiers[currentIndex + 1]);
      this.lastAdjustment = now;
      return;
    }

    // Upgrade if performing well
    if (this.metrics.fps > budget.targetFps * 1.1 && currentIndex > 0) {
      // Only upgrade if we've been stable for a while
      if (this.frameTimestamps.length >= 60) {
        this.setProfile(tiers[currentIndex - 1]);
        this.lastAdjustment = now;
      }
    }
  }

  private updateMetricsFromObjects(): void {
    let triangles = 0;
    let textureMemory = 0;
    let visibleCount = 0;

    this.trackedObjects.forEach(obj => {
      if (obj.visible) {
        // Estimate triangle reduction based on LOD
        const lodReduction = Math.pow(0.5, obj.currentLOD);
        triangles += obj.triangles * lodReduction;
        textureMemory += obj.textureSize;
        visibleCount++;
      }
    });

    this.metrics.triangles = Math.round(triangles);
    this.metrics.textureMemory = textureMemory;
    this.metrics.activeObjects = this.trackedObjects.size;
    this.metrics.visibleObjects = visibleCount;
  }

  // --------------------------------------------------------------------------
  // Battery Management
  // --------------------------------------------------------------------------

  private startBatteryMonitoring(): void {
    if (!this.config.batteryAware) return;

    // Use Battery Status API if available
    if ('getBattery' in navigator) {
      (navigator as unknown as { getBattery: () => Promise<BatteryManager> })
        .getBattery()
        .then((battery: BatteryManager) => {
          this.updateBatteryState(battery);

          battery.addEventListener('levelchange', () => this.updateBatteryState(battery));
          battery.addEventListener('chargingchange', () => this.updateBatteryState(battery));
        })
        .catch(() => {
          // Battery API not supported, use defaults
        });
    }
  }

  private updateBatteryState(battery: BatteryManager): void {
    const previousLevel = this.battery.level;

    this.battery = {
      level: battery.level,
      charging: battery.charging,
      dischargeRate: battery.dischargingTime > 0 ? (100 / (battery.dischargingTime / 3600)) : 0,
      estimatedMinutes: battery.dischargingTime > 0 ? Math.round(battery.dischargingTime / 60) : 999,
    };

    // Check thresholds
    if (!battery.charging) {
      if (battery.level <= this.config.criticalBatteryThreshold && previousLevel > this.config.criticalBatteryThreshold) {
        this.emit({
          type: 'batteryCritical',
          timestamp: Date.now(),
          battery: { ...this.battery },
        });
        // Force potato mode on critical battery
        this.setProfile('potato');
      } else if (battery.level <= this.config.lowBatteryThreshold && previousLevel > this.config.lowBatteryThreshold) {
        this.emit({
          type: 'batteryLow',
          timestamp: Date.now(),
          battery: { ...this.battery },
        });
        // Downgrade one tier on low battery
        const tiers: PerformanceTier[] = ['ultra', 'high', 'medium', 'low', 'potato'];
        const currentIndex = tiers.indexOf(this.currentProfile.tier);
        if (currentIndex < tiers.length - 1) {
          this.setProfile(tiers[currentIndex + 1]);
        }
      }
    }
  }

  getBatteryState(): BatteryState {
    return { ...this.battery };
  }

  // --------------------------------------------------------------------------
  // Culling
  // --------------------------------------------------------------------------

  cullObject(id: string): void {
    const obj = this.trackedObjects.get(id);
    if (obj && obj.visible) {
      obj.visible = false;
      this.updateMetricsFromObjects();
      this.emit({
        type: 'objectCulled',
        timestamp: Date.now(),
        objectId: id,
      });
    }
  }

  uncullObject(id: string): void {
    const obj = this.trackedObjects.get(id);
    if (obj && !obj.visible) {
      obj.visible = true;
      this.updateMetricsFromObjects();
    }
  }

  cullDistantObjects(maxDistance: number): string[] {
    const culled: string[] = [];
    this.trackedObjects.forEach(obj => {
      if (obj.distance > maxDistance && obj.visible) {
        this.cullObject(obj.id);
        culled.push(obj.id);
      }
    });
    return culled;
  }

  cullLowPriorityObjects(minPriority: number): string[] {
    const culled: string[] = [];
    this.trackedObjects.forEach(obj => {
      if (obj.priority < minPriority && obj.visible) {
        this.cullObject(obj.id);
        culled.push(obj.id);
      }
    });
    return culled;
  }

  // --------------------------------------------------------------------------
  // Metrics
  // --------------------------------------------------------------------------

  getMetrics(): PerformanceMetrics {
    return { ...this.metrics };
  }

  updateMetrics(partial: Partial<PerformanceMetrics>): void {
    this.metrics = { ...this.metrics, ...partial };
  }

  // --------------------------------------------------------------------------
  // Events
  // --------------------------------------------------------------------------

  on(event: PerformanceEventType, callback: EventCallback): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set());
    }
    this.eventListeners.get(event)!.add(callback);
  }

  off(event: PerformanceEventType, callback: EventCallback): void {
    this.eventListeners.get(event)?.delete(callback);
  }

  private emit(event: PerformanceEvent): void {
    this.eventListeners.get(event.type)?.forEach(cb => {
      try {
        cb(event);
      } catch (error) {
        console.error('[VRPerformanceGovernor] Event handler error:', error);
      }
    });
  }
}

// ============================================================================
// Battery Manager Interface (for TypeScript)
// ============================================================================

interface BatteryManager extends EventTarget {
  charging: boolean;
  chargingTime: number;
  dischargingTime: number;
  level: number;
}

// ============================================================================
// Singleton Instance
// ============================================================================

let governorInstance: VRPerformanceGovernor | null = null;

export function getPerformanceGovernor(config?: Partial<GovernorConfig>): VRPerformanceGovernor {
  if (!governorInstance) {
    governorInstance = new VRPerformanceGovernor(config);
  }
  return governorInstance;
}

export function disposePerformanceGovernor(): void {
  if (governorInstance) {
    governorInstance.dispose();
    governorInstance = null;
  }
}
