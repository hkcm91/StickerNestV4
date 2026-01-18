/**
 * Passthrough Mixer
 * =================
 * Quest passthrough/AR blending, occlusion, and environment mapping
 */

// ============================================================================
// Types
// ============================================================================

export interface PassthroughConfig {
  enabled: boolean;
  opacity: number;            // 0-1, how much real world shows through
  colorMode: PassthroughColorMode;
  brightness: number;         // -1 to 1
  contrast: number;           // -1 to 1
  saturation: number;         // 0 to 2
  edgeRendering: boolean;
  edgeColor?: string;
  posterization: number;      // 0 (none) to 1 (full)
}

export type PassthroughColorMode =
  | 'full_color'
  | 'grayscale'
  | 'sepia'
  | 'inverted'
  | 'stylized';

export interface OcclusionConfig {
  enabled: boolean;
  mode: OcclusionMode;
  softEdges: boolean;
  edgeFalloff: number;        // 0-1
  depthBias: number;          // Helps with Z-fighting
}

export type OcclusionMode =
  | 'none'
  | 'hard'               // Binary occlusion
  | 'soft'               // Depth-based soft edges
  | 'environmental';     // Uses environment mesh

export interface EnvironmentLightingConfig {
  enabled: boolean;
  intensity: number;          // 0-2
  colorInfluence: number;     // 0-1, how much real colors affect virtual
  shadowsFromReal: boolean;
  reflectionsFromReal: boolean;
  updateRate: number;         // Hz
}

export interface MixerPreset {
  name: string;
  passthrough: Partial<PassthroughConfig>;
  occlusion: Partial<OcclusionConfig>;
  environmentLighting: Partial<EnvironmentLightingConfig>;
}

export interface PassthroughRegion {
  id: string;
  type: 'window' | 'portal' | 'cutout' | 'full';
  shape: 'rectangle' | 'circle' | 'custom';
  position: { x: number; y: number; z: number };
  size: { width: number; height: number };
  rotation?: { x: number; y: number; z: number };
  opacity: number;
  feather: number;            // Edge softness
}

export interface DepthInfo {
  available: boolean;
  width: number;
  height: number;
  near: number;
  far: number;
  data?: Float32Array;
}

export interface EnvironmentMesh {
  available: boolean;
  vertices: Float32Array | null;
  indices: Uint32Array | null;
  lastUpdate: number;
}

export type MixerEventType =
  | 'configChanged'
  | 'passthroughToggled'
  | 'regionAdded'
  | 'regionRemoved'
  | 'occlusionModeChanged'
  | 'depthUpdated'
  | 'meshUpdated'
  | 'error';

export interface MixerEvent {
  type: MixerEventType;
  timestamp: number;
  config?: PassthroughConfig;
  region?: PassthroughRegion;
  depth?: DepthInfo;
  mesh?: EnvironmentMesh;
  error?: string;
}

// ============================================================================
// Presets
// ============================================================================

export const MixerPresets: Record<string, MixerPreset> = {
  fullVR: {
    name: 'Full VR',
    passthrough: { enabled: false, opacity: 0 },
    occlusion: { enabled: false },
    environmentLighting: { enabled: false },
  },

  fullAR: {
    name: 'Full AR',
    passthrough: { enabled: true, opacity: 1, colorMode: 'full_color' },
    occlusion: { enabled: true, mode: 'soft' },
    environmentLighting: { enabled: true, intensity: 1 },
  },

  mixedReality: {
    name: 'Mixed Reality',
    passthrough: { enabled: true, opacity: 0.5, colorMode: 'full_color' },
    occlusion: { enabled: true, mode: 'soft' },
    environmentLighting: { enabled: true, intensity: 0.7 },
  },

  portalMode: {
    name: 'Portal Mode',
    passthrough: { enabled: true, opacity: 0 },
    occlusion: { enabled: true, mode: 'hard' },
    environmentLighting: { enabled: false },
  },

  stylizedAR: {
    name: 'Stylized AR',
    passthrough: {
      enabled: true,
      opacity: 1,
      colorMode: 'stylized',
      edgeRendering: true,
      posterization: 0.5,
    },
    occlusion: { enabled: true, mode: 'hard' },
    environmentLighting: { enabled: false },
  },

  workspaceAR: {
    name: 'Workspace AR',
    passthrough: {
      enabled: true,
      opacity: 1,
      colorMode: 'grayscale',
      brightness: 0.2,
    },
    occlusion: { enabled: true, mode: 'environmental' },
    environmentLighting: { enabled: true, intensity: 0.5 },
  },

  nightMode: {
    name: 'Night Mode',
    passthrough: {
      enabled: true,
      opacity: 0.8,
      colorMode: 'inverted',
      brightness: -0.3,
    },
    occlusion: { enabled: true, mode: 'soft' },
    environmentLighting: { enabled: false },
  },
};

// ============================================================================
// Passthrough Mixer Class
// ============================================================================

type EventCallback = (event: MixerEvent) => void;

export class PassthroughMixer {
  private passthroughConfig: PassthroughConfig;
  private occlusionConfig: OcclusionConfig;
  private lightingConfig: EnvironmentLightingConfig;
  private regions: Map<string, PassthroughRegion> = new Map();
  private eventListeners: Map<MixerEventType, Set<EventCallback>> = new Map();

  private xrSession: XRSession | null = null;
  private depthInfo: DepthInfo;
  private environmentMesh: EnvironmentMesh;
  private isSupported: boolean = false;
  private lightingUpdateInterval: number | null = null;

  constructor() {
    this.passthroughConfig = {
      enabled: false,
      opacity: 1,
      colorMode: 'full_color',
      brightness: 0,
      contrast: 0,
      saturation: 1,
      edgeRendering: false,
      posterization: 0,
    };

    this.occlusionConfig = {
      enabled: false,
      mode: 'none',
      softEdges: true,
      edgeFalloff: 0.1,
      depthBias: 0.001,
    };

    this.lightingConfig = {
      enabled: false,
      intensity: 1,
      colorInfluence: 0.5,
      shadowsFromReal: false,
      reflectionsFromReal: false,
      updateRate: 10,
    };

    this.depthInfo = {
      available: false,
      width: 0,
      height: 0,
      near: 0.1,
      far: 10,
    };

    this.environmentMesh = {
      available: false,
      vertices: null,
      indices: null,
      lastUpdate: 0,
    };
  }

  // --------------------------------------------------------------------------
  // Initialization
  // --------------------------------------------------------------------------

  async initialize(session: XRSession): Promise<boolean> {
    this.xrSession = session;

    // Check for passthrough support
    this.isSupported = this.checkPassthroughSupport(session);

    if (!this.isSupported) {
      console.warn('[PassthroughMixer] Passthrough not supported in this session');
      return false;
    }

    // Request depth sensing if available
    await this.initializeDepthSensing();

    // Request mesh detection if available
    await this.initializeMeshDetection();

    return true;
  }

  private checkPassthroughSupport(session: XRSession): boolean {
    // Check for Quest passthrough features
    const features = (session as XRSession & { enabledFeatures?: string[] }).enabledFeatures || [];
    return features.includes('passthrough') ||
           features.includes('local-floor') ||
           session.environmentBlendMode === 'additive';
  }

  private async initializeDepthSensing(): Promise<void> {
    if (!this.xrSession) return;

    try {
      // WebXR Depth Sensing Module support check
      const depthUsage = (this.xrSession as XRSession & { depthUsage?: string }).depthUsage;
      if (depthUsage) {
        this.depthInfo.available = true;
      }
    } catch {
      console.warn('[PassthroughMixer] Depth sensing not available');
    }
  }

  private async initializeMeshDetection(): Promise<void> {
    if (!this.xrSession) return;

    try {
      // WebXR Mesh Detection Module support check
      const worldSensingState = (this.xrSession as XRSession & { worldSensingState?: unknown }).worldSensingState;
      if (worldSensingState) {
        this.environmentMesh.available = true;
      }
    } catch {
      console.warn('[PassthroughMixer] Mesh detection not available');
    }
  }

  // --------------------------------------------------------------------------
  // Passthrough Control
  // --------------------------------------------------------------------------

  setPassthroughEnabled(enabled: boolean): void {
    this.passthroughConfig.enabled = enabled;
    this.applyPassthroughConfig();
    this.emit({
      type: 'passthroughToggled',
      timestamp: Date.now(),
      config: { ...this.passthroughConfig },
    });
  }

  setPassthroughOpacity(opacity: number): void {
    this.passthroughConfig.opacity = Math.max(0, Math.min(1, opacity));
    this.applyPassthroughConfig();
  }

  setPassthroughColorMode(mode: PassthroughColorMode): void {
    this.passthroughConfig.colorMode = mode;
    this.applyPassthroughConfig();
  }

  setPassthroughAdjustments(
    brightness?: number,
    contrast?: number,
    saturation?: number
  ): void {
    if (brightness !== undefined) {
      this.passthroughConfig.brightness = Math.max(-1, Math.min(1, brightness));
    }
    if (contrast !== undefined) {
      this.passthroughConfig.contrast = Math.max(-1, Math.min(1, contrast));
    }
    if (saturation !== undefined) {
      this.passthroughConfig.saturation = Math.max(0, Math.min(2, saturation));
    }
    this.applyPassthroughConfig();
  }

  setEdgeRendering(enabled: boolean, color?: string): void {
    this.passthroughConfig.edgeRendering = enabled;
    if (color) this.passthroughConfig.edgeColor = color;
    this.applyPassthroughConfig();
  }

  getPassthroughConfig(): PassthroughConfig {
    return { ...this.passthroughConfig };
  }

  private applyPassthroughConfig(): void {
    if (!this.xrSession || !this.isSupported) return;

    // Apply passthrough settings via WebXR extensions
    // Note: Actual implementation depends on browser/runtime support
    // This is the interface layer

    this.emit({
      type: 'configChanged',
      timestamp: Date.now(),
      config: { ...this.passthroughConfig },
    });
  }

  // --------------------------------------------------------------------------
  // Occlusion Control
  // --------------------------------------------------------------------------

  setOcclusionEnabled(enabled: boolean): void {
    this.occlusionConfig.enabled = enabled;
    this.applyOcclusionConfig();
  }

  setOcclusionMode(mode: OcclusionMode): void {
    this.occlusionConfig.mode = mode;
    this.applyOcclusionConfig();
    this.emit({
      type: 'occlusionModeChanged',
      timestamp: Date.now(),
    });
  }

  setSoftEdges(enabled: boolean, falloff?: number): void {
    this.occlusionConfig.softEdges = enabled;
    if (falloff !== undefined) {
      this.occlusionConfig.edgeFalloff = Math.max(0, Math.min(1, falloff));
    }
    this.applyOcclusionConfig();
  }

  getOcclusionConfig(): OcclusionConfig {
    return { ...this.occlusionConfig };
  }

  private applyOcclusionConfig(): void {
    if (!this.xrSession) return;
    // Apply occlusion settings to render pipeline
  }

  // --------------------------------------------------------------------------
  // Environment Lighting
  // --------------------------------------------------------------------------

  setEnvironmentLightingEnabled(enabled: boolean): void {
    this.lightingConfig.enabled = enabled;

    if (enabled) {
      this.startLightingUpdates();
    } else {
      this.stopLightingUpdates();
    }
  }

  setLightingIntensity(intensity: number): void {
    this.lightingConfig.intensity = Math.max(0, Math.min(2, intensity));
  }

  setColorInfluence(influence: number): void {
    this.lightingConfig.colorInfluence = Math.max(0, Math.min(1, influence));
  }

  getEnvironmentLightingConfig(): EnvironmentLightingConfig {
    return { ...this.lightingConfig };
  }

  private startLightingUpdates(): void {
    if (this.lightingUpdateInterval) return;

    const interval = 1000 / this.lightingConfig.updateRate;
    this.lightingUpdateInterval = window.setInterval(() => {
      this.sampleEnvironmentLighting();
    }, interval);
  }

  private stopLightingUpdates(): void {
    if (this.lightingUpdateInterval) {
      clearInterval(this.lightingUpdateInterval);
      this.lightingUpdateInterval = null;
    }
  }

  private sampleEnvironmentLighting(): void {
    // In a real implementation, this would sample the passthrough camera
    // and extract dominant lighting information
  }

  // --------------------------------------------------------------------------
  // Passthrough Regions (Portals/Windows)
  // --------------------------------------------------------------------------

  addRegion(region: Omit<PassthroughRegion, 'id'>): string {
    const id = `region_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const fullRegion: PassthroughRegion = { ...region, id };
    this.regions.set(id, fullRegion);

    this.emit({
      type: 'regionAdded',
      timestamp: Date.now(),
      region: fullRegion,
    });

    return id;
  }

  removeRegion(id: string): void {
    const region = this.regions.get(id);
    if (region) {
      this.regions.delete(id);
      this.emit({
        type: 'regionRemoved',
        timestamp: Date.now(),
        region,
      });
    }
  }

  updateRegion(id: string, updates: Partial<PassthroughRegion>): void {
    const region = this.regions.get(id);
    if (region) {
      Object.assign(region, updates);
    }
  }

  getRegions(): PassthroughRegion[] {
    return Array.from(this.regions.values());
  }

  clearRegions(): void {
    this.regions.forEach((_, id) => this.removeRegion(id));
  }

  // --------------------------------------------------------------------------
  // Presets
  // --------------------------------------------------------------------------

  applyPreset(presetName: string): void {
    const preset = MixerPresets[presetName];
    if (!preset) {
      console.warn(`[PassthroughMixer] Unknown preset: ${presetName}`);
      return;
    }

    if (preset.passthrough) {
      this.passthroughConfig = {
        ...this.passthroughConfig,
        ...preset.passthrough,
      };
      this.applyPassthroughConfig();
    }

    if (preset.occlusion) {
      this.occlusionConfig = {
        ...this.occlusionConfig,
        ...preset.occlusion,
      };
      this.applyOcclusionConfig();
    }

    if (preset.environmentLighting) {
      const wasEnabled = this.lightingConfig.enabled;
      this.lightingConfig = {
        ...this.lightingConfig,
        ...preset.environmentLighting,
      };

      if (this.lightingConfig.enabled !== wasEnabled) {
        if (this.lightingConfig.enabled) {
          this.startLightingUpdates();
        } else {
          this.stopLightingUpdates();
        }
      }
    }
  }

  getPresetNames(): string[] {
    return Object.keys(MixerPresets);
  }

  // --------------------------------------------------------------------------
  // Depth & Mesh Access
  // --------------------------------------------------------------------------

  getDepthInfo(): DepthInfo {
    return { ...this.depthInfo };
  }

  getEnvironmentMesh(): EnvironmentMesh {
    return {
      ...this.environmentMesh,
      vertices: this.environmentMesh.vertices ? new Float32Array(this.environmentMesh.vertices) : null,
      indices: this.environmentMesh.indices ? new Uint32Array(this.environmentMesh.indices) : null,
    };
  }

  requestDepthUpdate(): void {
    if (!this.depthInfo.available) return;
    // Request new depth data from XR session
    this.emit({
      type: 'depthUpdated',
      timestamp: Date.now(),
      depth: { ...this.depthInfo },
    });
  }

  requestMeshUpdate(): void {
    if (!this.environmentMesh.available) return;
    // Request new mesh data from XR session
    this.emit({
      type: 'meshUpdated',
      timestamp: Date.now(),
      mesh: this.getEnvironmentMesh(),
    });
  }

  // --------------------------------------------------------------------------
  // Blend Helpers
  // --------------------------------------------------------------------------

  /**
   * Calculate blend factor for a point based on regions
   */
  getBlendFactorAtPoint(x: number, y: number, z: number): number {
    if (!this.passthroughConfig.enabled) return 0;

    let maxBlend = this.passthroughConfig.opacity;

    this.regions.forEach(region => {
      // Check if point is within region
      const dx = x - region.position.x;
      const dy = y - region.position.y;
      const dz = z - region.position.z;

      let inRegion = false;
      let edgeFactor = 1;

      if (region.shape === 'rectangle') {
        const hw = region.size.width / 2;
        const hh = region.size.height / 2;
        inRegion = Math.abs(dx) < hw && Math.abs(dy) < hh && Math.abs(dz) < 0.1;

        if (inRegion && region.feather > 0) {
          const edgeX = Math.min(hw - Math.abs(dx), region.feather) / region.feather;
          const edgeY = Math.min(hh - Math.abs(dy), region.feather) / region.feather;
          edgeFactor = Math.min(edgeX, edgeY);
        }
      } else if (region.shape === 'circle') {
        const radius = region.size.width / 2;
        const dist = Math.sqrt(dx * dx + dy * dy);
        inRegion = dist < radius && Math.abs(dz) < 0.1;

        if (inRegion && region.feather > 0) {
          edgeFactor = Math.min((radius - dist) / region.feather, 1);
        }
      }

      if (inRegion) {
        const regionBlend = region.opacity * edgeFactor;
        maxBlend = Math.max(maxBlend, regionBlend);
      }
    });

    return maxBlend;
  }

  // --------------------------------------------------------------------------
  // Events
  // --------------------------------------------------------------------------

  on(event: MixerEventType, callback: EventCallback): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, new Set());
    }
    this.eventListeners.get(event)!.add(callback);
  }

  off(event: MixerEventType, callback: EventCallback): void {
    this.eventListeners.get(event)?.delete(callback);
  }

  private emit(event: MixerEvent): void {
    this.eventListeners.get(event.type)?.forEach(cb => {
      try {
        cb(event);
      } catch (error) {
        console.error('[PassthroughMixer] Event handler error:', error);
      }
    });
  }

  // --------------------------------------------------------------------------
  // Cleanup
  // --------------------------------------------------------------------------

  dispose(): void {
    this.stopLightingUpdates();
    this.regions.clear();
    this.eventListeners.clear();
    this.xrSession = null;
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let mixerInstance: PassthroughMixer | null = null;

export function getPassthroughMixer(): PassthroughMixer {
  if (!mixerInstance) {
    mixerInstance = new PassthroughMixer();
  }
  return mixerInstance;
}

export function disposePassthroughMixer(): void {
  if (mixerInstance) {
    mixerInstance.dispose();
    mixerInstance = null;
  }
}
