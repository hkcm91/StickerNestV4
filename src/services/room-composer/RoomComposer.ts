/**
 * Room Composer
 * =============
 * Modular VR room system for StickerNest
 *
 * Features:
 * - Scene loading and unloading
 * - Theme/skin swapping
 * - Lighting presets
 * - Room templates
 * - Decoration system
 * - Performance budgeting per room
 * - Async loading with progress
 * - Real-time asset loading via Poly Haven API
 * - Automatic budget management
 * - Smart caching of 3D assets
 * - Progressive loading with visual feedback
 */

import { EventEmitter } from 'events';
import polyHavenApi from '../polyHavenApi';

// =============================================================================
// TYPES
// =============================================================================

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Color {
  r: number;
  g: number;
  b: number;
}

export interface RoomBounds {
  width: number;
  height: number;
  depth: number;
  center: Vector3;
}

export interface LightConfig {
  id: string;
  type: 'ambient' | 'directional' | 'point' | 'spot';
  color: Color;
  intensity: number;
  position?: Vector3;
  target?: Vector3;
  castShadow?: boolean;
  decay?: number;
  distance?: number;
  angle?: number;
  penumbra?: number;
}

export interface LightingPreset {
  id: string;
  name: string;
  description?: string;
  lights: LightConfig[];
  ambientColor: Color;
  ambientIntensity: number;
  fogEnabled?: boolean;
  fogColor?: Color;
  fogNear?: number;
  fogFar?: number;
  environmentMap?: string;
  environmentIntensity?: number;
}

export interface MaterialOverride {
  targetMaterial: string;
  color?: Color;
  roughness?: number;
  metalness?: number;
  emissive?: Color;
  emissiveIntensity?: number;
  opacity?: number;
  map?: string;
}

export interface RoomTheme {
  id: string;
  name: string;
  description?: string;
  lightingPreset: string;
  materialOverrides: MaterialOverride[];
  skybox?: string;
  floorTexture?: string;
  wallTexture?: string;
  accentColor: Color;
  cssVariables?: Record<string, string>;
}

export interface DecorationSlot {
  id: string;
  name: string;
  position: Vector3;
  rotation: Vector3;
  allowedCategories: string[];
  defaultDecoration?: string;
  scale?: Vector3;
}

export interface Decoration {
  id: string;
  name: string;
  category: string;
  modelUrl?: string;
  polyHavenId?: string; // If set, modelUrl is fetched from API
  thumbnailUrl?: string;
  scale?: Vector3;
  interactable?: boolean;
  budget: number; // Performance cost
}

export interface RoomTemplate {
  id: string;
  name: string;
  description?: string;
  thumbnailUrl?: string;
  modelUrl?: string;
  polyHavenId?: string; // If set, modelUrl is fetched from API
  bounds: RoomBounds;
  defaultTheme: string;
  defaultLighting: string;
  decorationSlots: DecorationSlot[];
  widgetAnchors: Array<{
    id: string;
    position: Vector3;
    rotation: Vector3;
    size: { width: number; height: number };
  }>;
  spawnPoint: Vector3;
  spawnRotation: number;
  performanceBudget: {
    maxTriangles: number;
    maxDrawCalls: number;
    maxTextures: number;
    maxLights: number;
  };
  tags: string[];
}

export interface RoomInstance {
  id: string;
  templateId: string;
  name: string;
  theme: RoomTheme;
  lighting: LightingPreset;
  decorations: Map<string, string>; // slotId -> decorationId
  widgetPlacements: Map<string, string>; // anchorId -> widgetId
  customProperties: Record<string, unknown>;
  loadState: 'unloaded' | 'loading' | 'loaded' | 'error';
  loadProgress: number;
  currentBudget: {
    triangles: number;
    drawCalls: number;
    textures: number;
    lights: number;
  };
}

export interface LoadProgress {
  phase: 'model' | 'textures' | 'decorations' | 'lighting' | 'complete';
  progress: number; // 0-1
  message: string;
}

export interface RoomTransition {
  type: 'fade' | 'slide' | 'portal' | 'instant';
  duration: number;
  easing?: string;
}

export type RoomEvent =
  | 'room:loading'
  | 'room:loaded'
  | 'room:unloaded'
  | 'room:error'
  | 'room:progress'
  | 'theme:changed'
  | 'lighting:changed'
  | 'decoration:placed'
  | 'decoration:removed'
  | 'transition:start'
  | 'transition:end'
  | 'budget:warning'
  | 'budget:exceeded';

// =============================================================================
// BUILT-IN PRESETS
// =============================================================================

export const LightingPresets: Record<string, LightingPreset> = {
  cozyEvening: {
    id: 'cozyEvening',
    name: 'Cozy Evening',
    description: 'Warm, inviting atmosphere',
    lights: [
      { id: 'main', type: 'point', color: { r: 1, g: 0.85, b: 0.7 }, intensity: 0.8, position: { x: 0, y: 2.5, z: 0 } },
      { id: 'accent1', type: 'point', color: { r: 1, g: 0.6, b: 0.4 }, intensity: 0.3, position: { x: -2, y: 1.5, z: -2 } },
      { id: 'accent2', type: 'point', color: { r: 0.8, g: 0.7, b: 1 }, intensity: 0.2, position: { x: 2, y: 1.5, z: 2 } },
    ],
    ambientColor: { r: 0.15, g: 0.1, b: 0.2 },
    ambientIntensity: 0.3,
    fogEnabled: true,
    fogColor: { r: 0.05, g: 0.03, b: 0.08 },
    fogNear: 5,
    fogFar: 20,
  },

  brightWorkspace: {
    id: 'brightWorkspace',
    name: 'Bright Workspace',
    description: 'Clean, productive environment',
    lights: [
      { id: 'sun', type: 'directional', color: { r: 1, g: 0.98, b: 0.95 }, intensity: 1.2, position: { x: 5, y: 10, z: 5 }, castShadow: true },
      { id: 'fill', type: 'ambient', color: { r: 0.9, g: 0.95, b: 1 }, intensity: 0.4 },
    ],
    ambientColor: { r: 0.9, g: 0.95, b: 1 },
    ambientIntensity: 0.5,
  },

  neonNight: {
    id: 'neonNight',
    name: 'Neon Night',
    description: 'Cyberpunk-inspired lighting',
    lights: [
      { id: 'pink', type: 'point', color: { r: 1, g: 0.2, b: 0.6 }, intensity: 1.0, position: { x: -3, y: 2, z: 0 } },
      { id: 'blue', type: 'point', color: { r: 0.2, g: 0.4, b: 1 }, intensity: 1.0, position: { x: 3, y: 2, z: 0 } },
      { id: 'purple', type: 'spot', color: { r: 0.6, g: 0.2, b: 1 }, intensity: 0.8, position: { x: 0, y: 3, z: -2 }, angle: 0.5 },
    ],
    ambientColor: { r: 0.05, g: 0.02, b: 0.1 },
    ambientIntensity: 0.2,
    fogEnabled: true,
    fogColor: { r: 0.02, g: 0.01, b: 0.05 },
    fogNear: 2,
    fogFar: 15,
  },

  naturalDaylight: {
    id: 'naturalDaylight',
    name: 'Natural Daylight',
    description: 'Soft, natural illumination',
    lights: [
      { id: 'sun', type: 'directional', color: { r: 1, g: 0.95, b: 0.9 }, intensity: 1.0, position: { x: 3, y: 8, z: 4 }, castShadow: true },
      { id: 'sky', type: 'ambient', color: { r: 0.7, g: 0.85, b: 1 }, intensity: 0.6 },
    ],
    ambientColor: { r: 0.8, g: 0.9, b: 1 },
    ambientIntensity: 0.4,
    environmentMap: 'sky_hdri',
    environmentIntensity: 0.3,
  },

  focusMode: {
    id: 'focusMode',
    name: 'Focus Mode',
    description: 'Minimal distractions',
    lights: [
      { id: 'spot', type: 'spot', color: { r: 1, g: 0.95, b: 0.9 }, intensity: 1.5, position: { x: 0, y: 3, z: 0 }, angle: 0.6, penumbra: 0.5 },
    ],
    ambientColor: { r: 0.1, g: 0.1, b: 0.15 },
    ambientIntensity: 0.15,
    fogEnabled: true,
    fogColor: { r: 0.02, g: 0.02, b: 0.03 },
    fogNear: 3,
    fogFar: 10,
  },
};

export const DefaultThemes: Record<string, RoomTheme> = {
  stickernestDefault: {
    id: 'stickernestDefault',
    name: 'StickerNest Default',
    lightingPreset: 'cozyEvening',
    materialOverrides: [],
    accentColor: { r: 0.545, g: 0.361, b: 0.965 }, // #8b5cf6
    cssVariables: {
      '--sn-accent-primary': '#8b5cf6',
      '--sn-bg-primary': '#0f0f19',
      '--sn-bg-secondary': '#1a1a2e',
    },
  },

  darkMinimal: {
    id: 'darkMinimal',
    name: 'Dark Minimal',
    lightingPreset: 'focusMode',
    materialOverrides: [
      { targetMaterial: 'floor', color: { r: 0.05, g: 0.05, b: 0.08 }, roughness: 0.9 },
      { targetMaterial: 'walls', color: { r: 0.08, g: 0.08, b: 0.12 }, roughness: 0.95 },
    ],
    accentColor: { r: 0.4, g: 0.8, b: 1 },
    cssVariables: {
      '--sn-accent-primary': '#66ccff',
    },
  },

  warmStudy: {
    id: 'warmStudy',
    name: 'Warm Study',
    lightingPreset: 'cozyEvening',
    materialOverrides: [
      { targetMaterial: 'floor', color: { r: 0.3, g: 0.2, b: 0.15 }, roughness: 0.7 },
      { targetMaterial: 'walls', color: { r: 0.9, g: 0.85, b: 0.75 }, roughness: 0.8 },
    ],
    accentColor: { r: 0.9, g: 0.6, b: 0.3 },
  },

  cyberspace: {
    id: 'cyberspace',
    name: 'Cyberspace',
    lightingPreset: 'neonNight',
    materialOverrides: [
      { targetMaterial: 'floor', color: { r: 0.02, g: 0.02, b: 0.05 }, roughness: 0.2, metalness: 0.8 },
      { targetMaterial: 'walls', emissive: { r: 0.1, g: 0.05, b: 0.2 }, emissiveIntensity: 0.3 },
    ],
    accentColor: { r: 1, g: 0.2, b: 0.8 },
    cssVariables: {
      '--sn-accent-primary': '#ff33cc',
    },
  },
};

export const DefaultTemplates: Record<string, RoomTemplate> = {
  modernStudio: {
    id: 'modernStudio',
    name: 'Modern Studio',
    description: 'A clean, modern photography studio setup',
    polyHavenId: 'BarberShopChair_01', // Using this as a test prop since full rooms are scarce
    bounds: { width: 10, height: 4, depth: 10, center: { x: 0, y: 2, z: 0 } },
    defaultTheme: 'stickernestDefault',
    defaultLighting: 'brightWorkspace',
    decorationSlots: [
      {
        id: 'center_prop',
        name: 'Center Prop',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        allowedCategories: ['furniture', 'props'],
        defaultDecoration: 'vintage_camera'
      }
    ],
    widgetAnchors: [],
    spawnPoint: { x: 0, y: 0, z: 5 },
    spawnRotation: 0,
    performanceBudget: {
      maxTriangles: 100000,
      maxDrawCalls: 50,
      maxTextures: 20,
      maxLights: 4,
    },
    tags: ['studio', 'modern'],
  }
};

export const DefaultDecorations: Record<string, Decoration> = {
  vintage_camera: {
    id: 'vintage_camera',
    name: 'Vintage Camera',
    category: 'props',
    polyHavenId: 'Camera_01',
    budget: 5000,
  }
};

// =============================================================================
// ROOM COMPOSER SERVICE
// =============================================================================

export class RoomComposer extends EventEmitter {
  private templates: Map<string, RoomTemplate> = new Map();
  private themes: Map<string, RoomTheme> = new Map();
  private lightingPresets: Map<string, LightingPreset> = new Map();
  private decorations: Map<string, Decoration> = new Map();
  private rooms: Map<string, RoomInstance> = new Map();

  private activeRoom: RoomInstance | null = null;
  private isTransitioning: boolean = false;

  constructor() {
    super();
    this.loadBuiltInPresets();
  }

  private loadBuiltInPresets(): void {
    // Load lighting presets
    for (const [id, preset] of Object.entries(LightingPresets)) {
      this.lightingPresets.set(id, preset);
    }

    // Load themes
    for (const [id, theme] of Object.entries(DefaultThemes)) {
      this.themes.set(id, theme);
    }

    // Load templates
    for (const [id, template] of Object.entries(DefaultTemplates)) {
      this.templates.set(id, template);
    }

    // Load decorations
    for (const [id, decoration] of Object.entries(DefaultDecorations)) {
      this.decorations.set(id, decoration);
    }
  }

  /**
   * Initialize a default room if none exists
   */
  async initDefaultRoom(): Promise<RoomInstance | null> {
    if (this.activeRoom) return this.activeRoom;

    // Create and load default room
    const room = this.createRoom('modernStudio', 'My Studio');
    if (room) {
      this.activeRoom = room; // Set as active immediately so renderer picks it up
      // Trigger async load
      this.loadRoom(room.id).catch(console.error);
      return room;
    }
    return null;
  }

  // ===========================================================================
  // TEMPLATE MANAGEMENT
  // ===========================================================================

  registerTemplate(template: RoomTemplate): void {
    this.templates.set(template.id, template);
  }

  unregisterTemplate(id: string): boolean {
    return this.templates.delete(id);
  }

  getTemplate(id: string): RoomTemplate | undefined {
    return this.templates.get(id);
  }

  getAllTemplates(): RoomTemplate[] {
    return Array.from(this.templates.values());
  }

  getTemplatesByTag(tag: string): RoomTemplate[] {
    return Array.from(this.templates.values()).filter(t => t.tags.includes(tag));
  }

  // ===========================================================================
  // THEME MANAGEMENT
  // ===========================================================================

  registerTheme(theme: RoomTheme): void {
    this.themes.set(theme.id, theme);
  }

  getTheme(id: string): RoomTheme | undefined {
    return this.themes.get(id);
  }

  getAllThemes(): RoomTheme[] {
    return Array.from(this.themes.values());
  }

  // ===========================================================================
  // LIGHTING MANAGEMENT
  // ===========================================================================

  registerLightingPreset(preset: LightingPreset): void {
    this.lightingPresets.set(preset.id, preset);
  }

  getLightingPreset(id: string): LightingPreset | undefined {
    return this.lightingPresets.get(id);
  }

  getAllLightingPresets(): LightingPreset[] {
    return Array.from(this.lightingPresets.values());
  }

  // ===========================================================================
  // DECORATION MANAGEMENT
  // ===========================================================================

  registerDecoration(decoration: Decoration): void {
    this.decorations.set(decoration.id, decoration);
  }

  getDecoration(id: string): Decoration | undefined {
    return this.decorations.get(id);
  }

  getDecorationsByCategory(category: string): Decoration[] {
    return Array.from(this.decorations.values()).filter(d => d.category === category);
  }

  // ===========================================================================
  // ROOM INSTANCE MANAGEMENT
  // ===========================================================================

  createRoom(
    templateId: string,
    name: string,
    options?: {
      themeId?: string;
      lightingId?: string;
    }
  ): RoomInstance | null {
    const template = this.templates.get(templateId);
    if (!template) {
      console.error(`Template not found: ${templateId}`);
      return null;
    }

    const themeId = options?.themeId || template.defaultTheme;
    const lightingId = options?.lightingId || template.defaultLighting;

    const theme = this.themes.get(themeId) || this.themes.get('stickernestDefault')!;
    const lighting = this.lightingPresets.get(lightingId) || this.lightingPresets.get('cozyEvening')!;

    const room: RoomInstance = {
      id: `room-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      templateId,
      name,
      theme,
      lighting,
      decorations: new Map(),
      widgetPlacements: new Map(),
      customProperties: {},
      loadState: 'unloaded',
      loadProgress: 0,
      currentBudget: {
        triangles: 0,
        drawCalls: 0,
        textures: 0,
        lights: lighting.lights.length,
      },
    };

    // Apply default decorations
    for (const slot of template.decorationSlots) {
      if (slot.defaultDecoration) {
        room.decorations.set(slot.id, slot.defaultDecoration);
      }
    }

    this.rooms.set(room.id, room);
    return room;
  }

  getRoom(id: string): RoomInstance | undefined {
    return this.rooms.get(id);
  }

  getAllRooms(): RoomInstance[] {
    return Array.from(this.rooms.values());
  }

  deleteRoom(id: string): boolean {
    const room = this.rooms.get(id);
    if (!room) return false;

    if (this.activeRoom?.id === id) {
      this.activeRoom = null;
    }

    return this.rooms.delete(id);
  }

  // ===========================================================================
  // ROOM LOADING
  // ===========================================================================

  async loadRoom(
    roomId: string,
    transition?: RoomTransition
  ): Promise<boolean> {
    const room = this.rooms.get(roomId);
    if (!room) {
      console.error(`Room not found: ${roomId}`);
      return false;
    }

    if (this.isTransitioning) {
      console.warn('Transition already in progress');
      return false;
    }

    const template = this.templates.get(room.templateId);
    if (!template) {
      console.error(`Template not found: ${room.templateId}`);
      return false;
    }

    // Start transition if there's an active room
    if (this.activeRoom && transition) {
      this.isTransitioning = true;
      this.emit('transition:start', {
        from: this.activeRoom.id,
        to: roomId,
        transition,
      });

      await this.performTransitionOut(transition);
    }

    // Unload previous room
    if (this.activeRoom) {
      await this.unloadRoom(this.activeRoom.id);
    }

    // Load new room
    room.loadState = 'loading';
    room.loadProgress = 0;
    this.emit('room:loading', { roomId });

    try {
      // Phase 1: Load model
      this.emitProgress(room, 'model', 0, 'Loading room model...');
      await this.loadRoomModel(room, template);
      this.emitProgress(room, 'model', 1, 'Room model loaded');

      // Phase 2: Load textures
      this.emitProgress(room, 'textures', 0, 'Loading textures...');
      await this.loadTextures(room, template);
      this.emitProgress(room, 'textures', 1, 'Textures loaded');

      // Phase 3: Load decorations
      this.emitProgress(room, 'decorations', 0, 'Loading decorations...');
      await this.loadDecorations(room, template);
      this.emitProgress(room, 'decorations', 1, 'Decorations loaded');

      // Phase 4: Setup lighting
      this.emitProgress(room, 'lighting', 0, 'Setting up lighting...');
      await this.setupLighting(room);
      this.emitProgress(room, 'lighting', 1, 'Lighting ready');

      // Complete
      room.loadState = 'loaded';
      room.loadProgress = 1;
      this.activeRoom = room;

      this.emitProgress(room, 'complete', 1, 'Room loaded');
      this.emit('room:loaded', { roomId, room });

      // Complete transition
      if (transition) {
        await this.performTransitionIn(transition);
        this.isTransitioning = false;
        this.emit('transition:end', { roomId });
      }

      return true;
    } catch (error) {
      room.loadState = 'error';
      this.emit('room:error', { roomId, error });
      this.isTransitioning = false;
      return false;
    }
  }

  private emitProgress(room: RoomInstance, phase: LoadProgress['phase'], progress: number, message: string): void {
    const phaseWeights = { model: 0.4, textures: 0.2, decorations: 0.2, lighting: 0.1, complete: 0.1 };
    const phaseStarts = { model: 0, textures: 0.4, decorations: 0.6, lighting: 0.8, complete: 0.9 };

    room.loadProgress = phaseStarts[phase] + progress * phaseWeights[phase];

    this.emit('room:progress', {
      roomId: room.id,
      phase,
      progress,
      totalProgress: room.loadProgress,
      message,
    } as LoadProgress & { roomId: string; totalProgress: number });
  }

  private async loadRoomModel(room: RoomInstance, template: RoomTemplate): Promise<void> {
    // If template has a Poly Haven ID, fetch the model URL
    if (template.polyHavenId) {
      try {
        const url = await polyHavenApi.getModelDownloadUrl(template.polyHavenId);
        if (url) {
          // Store the resolved URL in the room instance's custom properties for the renderer
          room.customProperties.modelUrl = url;
        } else {
          throw new Error(`Could not find model for ${template.polyHavenId}`);
        }
      } catch (error) {
        console.error(`Failed to load room model ${template.polyHavenId}:`, error);
        // Fallback to basic modelUrl if available
        if (template.modelUrl) {
          room.customProperties.modelUrl = template.modelUrl;
        }
      }
    } else if (template.modelUrl) {
      room.customProperties.modelUrl = template.modelUrl;
    }

    // Update budget tracking (estimated)
    room.currentBudget.triangles += 50000;
    room.currentBudget.drawCalls += 10;

    this.checkBudget(room, template);
  }

  private async loadTextures(room: RoomInstance, template: RoomTemplate): Promise<void> {
    const { theme } = room;

    // Load theme-specific textures if needed
    if (theme.floorTexture) {
      // Logic to pre-fetch texture would go here
    }

    room.currentBudget.textures += 5;
  }

  private async loadDecorations(room: RoomInstance, template: RoomTemplate): Promise<void> {
    const loadPromises: Promise<void>[] = [];

    for (const [slotId, decorationId] of room.decorations) {
      const decoration = this.decorations.get(decorationId);
      if (decoration) {
        // Resolve Poly Haven ID if needed
        const loadTask = async () => {
          if (decoration.polyHavenId) {
            const url = await polyHavenApi.getModelDownloadUrl(decoration.polyHavenId);
            if (url) {
              // Store resolved URL for this decoration slot in custom properties
              if (!room.customProperties.resolvedDecorations) {
                room.customProperties.resolvedDecorations = {};
              }
              (room.customProperties.resolvedDecorations as Record<string, string>)[decorationId] = url;
            }
          }
        };

        loadPromises.push(loadTask());

        room.currentBudget.triangles += decoration.budget;
        room.currentBudget.drawCalls += 1;
      }
    }

    await Promise.all(loadPromises);
    this.checkBudget(room, template);
  }

  private async setupLighting(room: RoomInstance): Promise<void> {
    // Apply lighting preset to the store?
    // In a real implementation, this might emit an event for the renderer
    room.currentBudget.lights = room.lighting.lights.length;
  }

  private async performTransitionOut(transition: RoomTransition): Promise<void> {
    // Wait for animation frame or duration
    return new Promise(resolve => setTimeout(resolve, transition.duration));
  }

  private async performTransitionIn(transition: RoomTransition): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, transition.duration));
  }



  private checkBudget(room: RoomInstance, template: RoomTemplate): void {
    const budget = template.performanceBudget;

    if (room.currentBudget.triangles > budget.maxTriangles * 0.9) {
      this.emit('budget:warning', {
        roomId: room.id,
        metric: 'triangles',
        current: room.currentBudget.triangles,
        max: budget.maxTriangles,
      });
    }

    if (room.currentBudget.triangles > budget.maxTriangles) {
      this.emit('budget:exceeded', {
        roomId: room.id,
        metric: 'triangles',
        current: room.currentBudget.triangles,
        max: budget.maxTriangles,
      });
    }
  }

  async unloadRoom(roomId: string): Promise<void> {
    const room = this.rooms.get(roomId);
    if (!room) return;

    room.loadState = 'unloaded';
    room.loadProgress = 0;
    room.currentBudget = { triangles: 0, drawCalls: 0, textures: 0, lights: 0 };

    if (this.activeRoom?.id === roomId) {
      this.activeRoom = null;
    }

    this.emit('room:unloaded', { roomId });
  }

  // ===========================================================================
  // THEME & LIGHTING CHANGES
  // ===========================================================================

  async changeTheme(roomId: string, themeId: string): Promise<boolean> {
    const room = this.rooms.get(roomId);
    const theme = this.themes.get(themeId);

    if (!room || !theme) return false;

    room.theme = theme;

    // Also update lighting if theme specifies one
    const lightingPreset = this.lightingPresets.get(theme.lightingPreset);
    if (lightingPreset) {
      room.lighting = lightingPreset;
      room.currentBudget.lights = lightingPreset.lights.length;
    }

    this.emit('theme:changed', { roomId, themeId, theme });
    return true;
  }

  async changeLighting(roomId: string, lightingId: string): Promise<boolean> {
    const room = this.rooms.get(roomId);
    const lighting = this.lightingPresets.get(lightingId);

    if (!room || !lighting) return false;

    room.lighting = lighting;
    room.currentBudget.lights = lighting.lights.length;

    this.emit('lighting:changed', { roomId, lightingId, lighting });
    return true;
  }

  // ===========================================================================
  // DECORATION PLACEMENT
  // ===========================================================================

  placeDecoration(roomId: string, slotId: string, decorationId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room) return false;

    const template = this.templates.get(room.templateId);
    if (!template) return false;

    const slot = template.decorationSlots.find(s => s.id === slotId);
    if (!slot) return false;

    const decoration = this.decorations.get(decorationId);
    if (!decoration) return false;

    // Check category compatibility
    if (!slot.allowedCategories.includes(decoration.category)) {
      console.warn(`Decoration category ${decoration.category} not allowed in slot ${slotId}`);
      return false;
    }

    // Remove old decoration budget
    const oldDecorationId = room.decorations.get(slotId);
    if (oldDecorationId) {
      const oldDecoration = this.decorations.get(oldDecorationId);
      if (oldDecoration) {
        room.currentBudget.triangles -= oldDecoration.budget;
        room.currentBudget.drawCalls -= 1;
      }
    }

    // Add new decoration
    room.decorations.set(slotId, decorationId);
    room.currentBudget.triangles += decoration.budget;
    room.currentBudget.drawCalls += 1;

    this.checkBudget(room, template);
    this.emit('decoration:placed', { roomId, slotId, decorationId });

    return true;
  }

  removeDecoration(roomId: string, slotId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room) return false;

    const decorationId = room.decorations.get(slotId);
    if (!decorationId) return false;

    const decoration = this.decorations.get(decorationId);
    if (decoration) {
      room.currentBudget.triangles -= decoration.budget;
      room.currentBudget.drawCalls -= 1;
    }

    room.decorations.delete(slotId);
    this.emit('decoration:removed', { roomId, slotId });

    return true;
  }

  // ===========================================================================
  // ACTIVE ROOM
  // ===========================================================================

  getActiveRoom(): RoomInstance | null {
    return this.activeRoom;
  }

  getActiveTemplate(): RoomTemplate | null {
    if (!this.activeRoom) return null;
    return this.templates.get(this.activeRoom.templateId) || null;
  }

  // ===========================================================================
  // CLEANUP
  // ===========================================================================

  dispose(): void {
    this.rooms.clear();
    this.templates.clear();
    this.themes.clear();
    this.lightingPresets.clear();
    this.decorations.clear();
    this.activeRoom = null;
    this.removeAllListeners();
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let composerInstance: RoomComposer | null = null;

export function getRoomComposer(): RoomComposer {
  if (!composerInstance) {
    composerInstance = new RoomComposer();
  }
  return composerInstance;
}

export function disposeRoomComposer(): void {
  if (composerInstance) {
    composerInstance.dispose();
    composerInstance = null;
  }
}
