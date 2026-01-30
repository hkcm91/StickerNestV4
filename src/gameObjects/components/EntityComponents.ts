/**
 * StickerNest - Entity Components
 *
 * Components that bridge canvas entities (vectors, text, images, etc.)
 * into the GameObject component system. These allow all renderable
 * objects to share a unified transform and participate in the scene hierarchy.
 *
 * @module EntityComponents
 * @version 1.0.0
 */

import { Component, RegisterComponent } from '../Component';
import type { IGameObject } from '../../types/gameObject';
import type { Transform } from '../../types/transform';
import { isTransform3D } from '../../types/transform';
import { eventBus } from '../../runtime/EventBus';
import type {
  CanvasEntity,
  CanvasVectorEntity,
  CanvasTextEntity,
  CanvasImageEntity,
  Canvas3DEntity,
  CanvasEntityType,
  ButtonShadow,
} from '../../types/canvasEntity';

// ============================================================================
// BASE ENTITY COMPONENT
// ============================================================================

/**
 * Base configuration for all entity components
 */
export interface EntityComponentConfig {
  /** Canvas ID to place the entity on */
  canvasId?: string;
  /** Whether to auto-sync transform */
  syncTransform?: boolean;
  /** Initial width */
  width?: number;
  /** Initial height */
  height?: number;
  /** Z-index for rendering */
  zIndex?: number;
  /** Opacity (0-1) */
  opacity?: number;
  /** Whether entity is locked */
  locked?: boolean;
  /** Whether entity is visible */
  visible?: boolean;
}

/**
 * Base component for all canvas entity types
 */
export abstract class EntityComponent extends Component {
  /** Canvas ID */
  public canvasId: string;

  /** Entity instance ID (created on start) */
  protected _entityInstanceId: string | null = null;

  /** Whether to automatically sync transform */
  protected syncTransform: boolean;

  /** Entity dimensions */
  protected width: number;
  protected height: number;

  /** Z-index for rendering */
  protected zIndex: number;

  /** Opacity */
  protected opacity: number;

  /** Lock state */
  protected locked: boolean;

  /** Visibility state */
  protected visible: boolean;

  /** Unsubscribe functions */
  protected unsubscribers: (() => void)[] = [];

  /** Entity type discriminator */
  abstract readonly entityType: CanvasEntityType;

  constructor(name: string, config: EntityComponentConfig = {}) {
    super(name);
    this.canvasId = config.canvasId ?? 'default';
    this.syncTransform = config.syncTransform ?? true;
    this.width = config.width ?? 100;
    this.height = config.height ?? 100;
    this.zIndex = config.zIndex ?? 0;
    this.opacity = config.opacity ?? 1;
    this.locked = config.locked ?? false;
    this.visible = config.visible ?? true;
  }

  /** Get the entity instance ID */
  get entityInstanceId(): string | null {
    return this._entityInstanceId;
  }

  override onAttach(gameObject: IGameObject): void {
    this._entityInstanceId = `entity-${gameObject.id}-${this.id.slice(0, 8)}`;
  }

  override onTransformChanged(
    _previousTransform: Transform,
    newTransform: Transform
  ): void {
    if (!this.syncTransform || !this._entityInstanceId) return;

    const position = this.extractPosition(newTransform);
    const rotation = this.extractRotation(newTransform);

    eventBus.emitSimple('entityComponent:updateTransform', {
      entityInstanceId: this._entityInstanceId,
      entityType: this.entityType,
      position,
      rotation,
    });
  }

  override destroy(): void {
    this.unsubscribers.forEach((unsub) => unsub());
    this.unsubscribers = [];

    if (this._entityInstanceId) {
      eventBus.emitSimple('entityComponent:destroy', {
        entityInstanceId: this._entityInstanceId,
        entityType: this.entityType,
      });
    }

    this._entityInstanceId = null;
  }

  /** Update visibility */
  setVisible(visible: boolean): void {
    this.visible = visible;
    if (this._entityInstanceId) {
      eventBus.emitSimple('entityComponent:updateVisibility', {
        entityInstanceId: this._entityInstanceId,
        visible,
      });
    }
  }

  /** Update lock state */
  setLocked(locked: boolean): void {
    this.locked = locked;
    if (this._entityInstanceId) {
      eventBus.emitSimple('entityComponent:updateLocked', {
        entityInstanceId: this._entityInstanceId,
        locked,
      });
    }
  }

  /** Update dimensions */
  setDimensions(width: number, height: number): void {
    this.width = width;
    this.height = height;
    if (this._entityInstanceId) {
      eventBus.emitSimple('entityComponent:updateDimensions', {
        entityInstanceId: this._entityInstanceId,
        width,
        height,
      });
    }
  }

  /** Update z-index */
  setZIndex(zIndex: number): void {
    this.zIndex = zIndex;
    if (this._entityInstanceId) {
      eventBus.emitSimple('entityComponent:updateZIndex', {
        entityInstanceId: this._entityInstanceId,
        zIndex,
      });
    }
  }

  protected extractPosition(transform: Transform): { x: number; y: number } {
    if (isTransform3D(transform)) {
      return { x: transform.position.x, y: transform.position.y };
    }
    return { ...transform.position };
  }

  protected extractRotation(transform: Transform): number {
    if (isTransform3D(transform)) {
      return transform.rotation.z;
    }
    return transform.rotation;
  }

  /** Create the entity-specific data for emission */
  protected abstract createEntityData(): Partial<CanvasEntity>;
}

// ============================================================================
// VECTOR COMPONENT
// ============================================================================

/**
 * Configuration for VectorComponent
 */
export interface VectorComponentConfig extends EntityComponentConfig {
  /** Shape type */
  shapeType?: CanvasVectorEntity['shapeType'];
  /** Fill color */
  fill?: string;
  /** Fill opacity */
  fillOpacity?: number;
  /** Stroke color */
  stroke?: string;
  /** Stroke width */
  strokeWidth?: number;
  /** Corner radius */
  cornerRadius?: number;
  /** Number of sides (for polygon) */
  sides?: number;
  /** Number of points (for star) */
  points?: number;
  /** Inner radius ratio (for star) */
  innerRadius?: number;
  /** SVG path data (for custom shape) */
  pathData?: string;
}

/**
 * VectorComponent - Vector shape entity component
 */
@RegisterComponent({
  type: 'vector',
  displayName: 'Vector Shape',
  category: 'rendering',
  description: 'Renders a vector shape (rectangle, ellipse, polygon, etc.)',
})
export class VectorComponent extends EntityComponent {
  static override readonly TYPE = 'vector';
  readonly entityType: CanvasEntityType = 'vector';

  public shapeType: CanvasVectorEntity['shapeType'];
  public fill: string;
  public fillOpacity: number;
  public stroke: string;
  public strokeWidth: number;
  public cornerRadius: number;
  public sides?: number;
  public points?: number;
  public innerRadius?: number;
  public pathData?: string;

  constructor(config: VectorComponentConfig = {}) {
    super(`Vector:${config.shapeType ?? 'rectangle'}`, config);

    this.shapeType = config.shapeType ?? 'rectangle';
    this.fill = config.fill ?? '#8b5cf6';
    this.fillOpacity = config.fillOpacity ?? 1;
    this.stroke = config.stroke ?? '#ffffff';
    this.strokeWidth = config.strokeWidth ?? 0;
    this.cornerRadius = config.cornerRadius ?? 0;
    this.sides = config.sides;
    this.points = config.points;
    this.innerRadius = config.innerRadius;
    this.pathData = config.pathData;
  }

  override async start(): Promise<void> {
    if (!this.gameObject || !this._entityInstanceId) return;

    const transform = this.gameObject.worldTransform;
    const position = this.extractPosition(transform);
    const rotation = this.extractRotation(transform);

    eventBus.emitSimple('entityComponent:create', {
      entityType: this.entityType,
      entityData: {
        ...this.createEntityData(),
        id: this._entityInstanceId,
        x: position.x,
        y: position.y,
        rotation,
      },
      gameObjectId: this.gameObject.id,
      canvasId: this.canvasId,
    });
  }

  protected createEntityData(): Partial<CanvasVectorEntity> {
    return {
      type: 'vector',
      shapeType: this.shapeType,
      fill: this.fill,
      fillOpacity: this.fillOpacity,
      stroke: this.stroke,
      strokeWidth: this.strokeWidth,
      cornerRadius: this.cornerRadius,
      sides: this.sides,
      points: this.points,
      innerRadius: this.innerRadius,
      pathData: this.pathData,
      width: this.width,
      height: this.height,
      zIndex: this.zIndex,
      opacity: this.opacity,
      locked: this.locked,
      visible: this.visible,
    };
  }

  /** Update fill color */
  setFill(fill: string): void {
    this.fill = fill;
    this.emitUpdate({ fill });
  }

  /** Update stroke */
  setStroke(stroke: string, width?: number): void {
    this.stroke = stroke;
    if (width !== undefined) this.strokeWidth = width;
    this.emitUpdate({ stroke, strokeWidth: this.strokeWidth });
  }

  private emitUpdate(patch: Partial<CanvasVectorEntity>): void {
    if (!this._entityInstanceId) return;
    eventBus.emitSimple('entityComponent:update', {
      entityInstanceId: this._entityInstanceId,
      entityType: this.entityType,
      patch,
    });
  }
}

// ============================================================================
// TEXT COMPONENT
// ============================================================================

/**
 * Configuration for TextComponent
 */
export interface TextEntityComponentConfig extends EntityComponentConfig {
  /** Text content */
  content?: string;
  /** Font family */
  fontFamily?: string;
  /** Font size */
  fontSize?: number;
  /** Font weight */
  fontWeight?: number | 'normal' | 'bold';
  /** Text color */
  color?: string;
  /** Text alignment */
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  /** Line height */
  lineHeight?: number;
  /** Letter spacing */
  letterSpacing?: number;
}

/**
 * TextEntityComponent - Text entity component
 */
@RegisterComponent({
  type: 'text-entity',
  displayName: 'Text',
  category: 'rendering',
  description: 'Renders text on the canvas',
})
export class TextEntityComponent extends EntityComponent {
  static override readonly TYPE = 'text-entity';
  readonly entityType: CanvasEntityType = 'text';

  public content: string;
  public fontFamily: string;
  public fontSize: number;
  public fontWeight: number | 'normal' | 'bold';
  public color: string;
  public textAlign: 'left' | 'center' | 'right' | 'justify';
  public lineHeight: number;
  public letterSpacing: number;

  constructor(config: TextEntityComponentConfig = {}) {
    super(`Text:${(config.content ?? 'Text').slice(0, 20)}`, config);

    this.content = config.content ?? 'Text';
    this.fontFamily = config.fontFamily ?? 'Inter, system-ui, sans-serif';
    this.fontSize = config.fontSize ?? 24;
    this.fontWeight = config.fontWeight ?? 'normal';
    this.color = config.color ?? '#1f2937';
    this.textAlign = config.textAlign ?? 'left';
    this.lineHeight = config.lineHeight ?? 1.5;
    this.letterSpacing = config.letterSpacing ?? 0;
  }

  override async start(): Promise<void> {
    if (!this.gameObject || !this._entityInstanceId) return;

    const transform = this.gameObject.worldTransform;
    const position = this.extractPosition(transform);
    const rotation = this.extractRotation(transform);

    eventBus.emitSimple('entityComponent:create', {
      entityType: this.entityType,
      entityData: {
        ...this.createEntityData(),
        id: this._entityInstanceId,
        x: position.x,
        y: position.y,
        rotation,
      },
      gameObjectId: this.gameObject.id,
      canvasId: this.canvasId,
    });
  }

  protected createEntityData(): Partial<CanvasTextEntity> {
    return {
      type: 'text',
      content: this.content,
      fontFamily: this.fontFamily,
      fontSize: this.fontSize,
      fontWeight: this.fontWeight,
      color: this.color,
      textAlign: this.textAlign,
      lineHeight: this.lineHeight,
      letterSpacing: this.letterSpacing,
      width: this.width,
      height: this.height,
      zIndex: this.zIndex,
      opacity: this.opacity,
      locked: this.locked,
      visible: this.visible,
    };
  }

  /** Update text content */
  setContent(content: string): void {
    this.content = content;
    this.emitUpdate({ content });
  }

  /** Update font size */
  setFontSize(fontSize: number): void {
    this.fontSize = fontSize;
    this.emitUpdate({ fontSize });
  }

  /** Update text color */
  setColor(color: string): void {
    this.color = color;
    this.emitUpdate({ color });
  }

  private emitUpdate(patch: Partial<CanvasTextEntity>): void {
    if (!this._entityInstanceId) return;
    eventBus.emitSimple('entityComponent:update', {
      entityInstanceId: this._entityInstanceId,
      entityType: this.entityType,
      patch,
    });
  }
}

// ============================================================================
// IMAGE COMPONENT
// ============================================================================

/**
 * Configuration for ImageComponent
 */
export interface ImageComponentConfig extends EntityComponentConfig {
  /** Image source URL */
  src: string;
  /** Alt text */
  alt?: string;
  /** Object fit mode */
  objectFit?: 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';
  /** Border radius */
  borderRadius?: number;
  /** Flip horizontally */
  flipX?: boolean;
  /** Flip vertically */
  flipY?: boolean;
}

/**
 * ImageComponent - Image entity component
 */
@RegisterComponent({
  type: 'image',
  displayName: 'Image',
  category: 'rendering',
  description: 'Renders an image on the canvas',
})
export class ImageComponent extends EntityComponent {
  static override readonly TYPE = 'image';
  readonly entityType: CanvasEntityType = 'image';

  public src: string;
  public alt: string;
  public objectFit: 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';
  public borderRadius: number;
  public flipX: boolean;
  public flipY: boolean;

  constructor(config: ImageComponentConfig) {
    super(`Image:${config.src.split('/').pop() ?? 'image'}`, config);

    this.src = config.src;
    this.alt = config.alt ?? '';
    this.objectFit = config.objectFit ?? 'contain';
    this.borderRadius = config.borderRadius ?? 0;
    this.flipX = config.flipX ?? false;
    this.flipY = config.flipY ?? false;
  }

  override async start(): Promise<void> {
    if (!this.gameObject || !this._entityInstanceId) return;

    const transform = this.gameObject.worldTransform;
    const position = this.extractPosition(transform);
    const rotation = this.extractRotation(transform);

    eventBus.emitSimple('entityComponent:create', {
      entityType: this.entityType,
      entityData: {
        ...this.createEntityData(),
        id: this._entityInstanceId,
        x: position.x,
        y: position.y,
        rotation,
      },
      gameObjectId: this.gameObject.id,
      canvasId: this.canvasId,
    });
  }

  protected createEntityData(): Partial<CanvasImageEntity> {
    return {
      type: 'image',
      src: this.src,
      alt: this.alt,
      objectFit: this.objectFit,
      borderRadius: this.borderRadius,
      flipX: this.flipX,
      flipY: this.flipY,
      width: this.width,
      height: this.height,
      zIndex: this.zIndex,
      opacity: this.opacity,
      locked: this.locked,
      visible: this.visible,
      naturalWidth: 0,
      naturalHeight: 0,
    };
  }

  /** Update image source */
  setSrc(src: string): void {
    this.src = src;
    this.emitUpdate({ src });
  }

  /** Update object fit */
  setObjectFit(objectFit: CanvasImageEntity['objectFit']): void {
    this.objectFit = objectFit;
    this.emitUpdate({ objectFit });
  }

  private emitUpdate(patch: Partial<CanvasImageEntity>): void {
    if (!this._entityInstanceId) return;
    eventBus.emitSimple('entityComponent:update', {
      entityInstanceId: this._entityInstanceId,
      entityType: this.entityType,
      patch,
    });
  }
}

// ============================================================================
// OBJECT 3D COMPONENT
// ============================================================================

/**
 * Configuration for Object3DComponent
 */
export interface Object3DComponentConfig extends EntityComponentConfig {
  /** Primitive type */
  primitiveType?: Canvas3DEntity['primitiveType'];
  /** Depth */
  depth?: number;
  /** Color */
  color?: string;
  /** Material type */
  materialType?: Canvas3DEntity['materialType'];
  /** Metalness */
  metalness?: number;
  /** Roughness */
  roughness?: number;
  /** Model URL (for custom models) */
  modelUrl?: string;
  /** Texture URL */
  textureUrl?: string;
}

/**
 * Object3DComponent - 3D object entity component
 */
@RegisterComponent({
  type: 'object3d',
  displayName: '3D Object',
  category: 'rendering',
  description: 'Renders a 3D object on the canvas',
})
export class Object3DComponent extends EntityComponent {
  static override readonly TYPE = 'object3d';
  readonly entityType: CanvasEntityType = 'object3d';

  public primitiveType: Canvas3DEntity['primitiveType'];
  public depth: number;
  public color: string;
  public materialType: Canvas3DEntity['materialType'];
  public metalness: number;
  public roughness: number;
  public modelUrl?: string;
  public textureUrl?: string;

  constructor(config: Object3DComponentConfig = {}) {
    super(`3D:${config.primitiveType ?? 'cube'}`, config);

    this.primitiveType = config.primitiveType ?? 'cube';
    this.depth = config.depth ?? 100;
    this.color = config.color ?? '#8b5cf6';
    this.materialType = config.materialType ?? 'standard';
    this.metalness = config.metalness ?? 0.1;
    this.roughness = config.roughness ?? 0.5;
    this.modelUrl = config.modelUrl;
    this.textureUrl = config.textureUrl;
  }

  override async start(): Promise<void> {
    if (!this.gameObject || !this._entityInstanceId) return;

    const transform = this.gameObject.worldTransform;
    const position = this.extractPosition(transform);
    const rotation = this.extractRotation(transform);

    eventBus.emitSimple('entityComponent:create', {
      entityType: this.entityType,
      entityData: {
        ...this.createEntityData(),
        id: this._entityInstanceId,
        x: position.x,
        y: position.y,
        rotation,
      },
      gameObjectId: this.gameObject.id,
      canvasId: this.canvasId,
    });
  }

  protected createEntityData(): Partial<Canvas3DEntity> {
    return {
      type: 'object3d',
      primitiveType: this.primitiveType,
      depth: this.depth,
      color: this.color,
      materialType: this.materialType,
      metalness: this.metalness,
      roughness: this.roughness,
      modelUrl: this.modelUrl,
      textureUrl: this.textureUrl,
      width: this.width,
      height: this.height,
      zIndex: this.zIndex,
      opacity: this.opacity,
      locked: this.locked,
      visible: this.visible,
      rotation3D: { x: 0, y: 0, z: 0 },
      scale3D: { x: 1, y: 1, z: 1 },
      castShadow: true,
      receiveShadow: true,
    };
  }

  /** Update color */
  setColor(color: string): void {
    this.color = color;
    this.emitUpdate({ color });
  }

  /** Update material */
  setMaterial(type: Canvas3DEntity['materialType']): void {
    this.materialType = type;
    this.emitUpdate({ materialType: type });
  }

  private emitUpdate(patch: Partial<Canvas3DEntity>): void {
    if (!this._entityInstanceId) return;
    eventBus.emitSimple('entityComponent:update', {
      entityInstanceId: this._entityInstanceId,
      entityType: this.entityType,
      patch,
    });
  }
}

// ============================================================================
// LOTTIE COMPONENT
// ============================================================================

/**
 * Configuration for LottieComponent
 */
export interface LottieComponentConfig extends EntityComponentConfig {
  /** Lottie animation source URL or JSON data */
  src: string;
  /** Whether to autoplay */
  autoplay?: boolean;
  /** Whether to loop */
  loop?: boolean;
  /** Playback speed */
  speed?: number;
}

/**
 * LottieComponent - Lottie animation entity component
 */
@RegisterComponent({
  type: 'lottie',
  displayName: 'Lottie Animation',
  category: 'rendering',
  description: 'Renders a Lottie animation on the canvas',
})
export class LottieComponent extends EntityComponent {
  static override readonly TYPE = 'lottie';
  readonly entityType: CanvasEntityType = 'image'; // Rendered as image type

  public src: string;
  public autoplay: boolean;
  public loop: boolean;
  public speed: number;

  constructor(config: LottieComponentConfig) {
    super(`Lottie:${config.src.split('/').pop() ?? 'animation'}`, config);

    this.src = config.src;
    this.autoplay = config.autoplay ?? true;
    this.loop = config.loop ?? true;
    this.speed = config.speed ?? 1;
  }

  override async start(): Promise<void> {
    if (!this.gameObject || !this._entityInstanceId) return;

    const transform = this.gameObject.worldTransform;
    const position = this.extractPosition(transform);
    const rotation = this.extractRotation(transform);

    // Emit as a special lottie entity type
    eventBus.emitSimple('entityComponent:create', {
      entityType: 'lottie',
      entityData: {
        ...this.createEntityData(),
        id: this._entityInstanceId,
        x: position.x,
        y: position.y,
        rotation,
      },
      gameObjectId: this.gameObject.id,
      canvasId: this.canvasId,
    });
  }

  protected createEntityData(): Record<string, unknown> {
    return {
      type: 'lottie',
      src: this.src,
      autoplay: this.autoplay,
      loop: this.loop,
      speed: this.speed,
      width: this.width,
      height: this.height,
      zIndex: this.zIndex,
      opacity: this.opacity,
      locked: this.locked,
      visible: this.visible,
    };
  }

  /** Play the animation */
  play(): void {
    eventBus.emitSimple('lottie:play', { entityInstanceId: this._entityInstanceId });
  }

  /** Pause the animation */
  pause(): void {
    eventBus.emitSimple('lottie:pause', { entityInstanceId: this._entityInstanceId });
  }

  /** Stop the animation */
  stop(): void {
    eventBus.emitSimple('lottie:stop', { entityInstanceId: this._entityInstanceId });
  }

  /** Set playback speed */
  setSpeed(speed: number): void {
    this.speed = speed;
    eventBus.emitSimple('lottie:setSpeed', {
      entityInstanceId: this._entityInstanceId,
      speed,
    });
  }
}

// ============================================================================
// AUDIO COMPONENT
// ============================================================================

/**
 * Configuration for AudioComponent
 */
export interface AudioComponentConfig extends EntityComponentConfig {
  /** Audio source URL */
  src: string;
  /** Volume (0-1) */
  volume?: number;
  /** Whether to autoplay */
  autoplay?: boolean;
  /** Whether to loop */
  loop?: boolean;
  /** Whether audio is muted */
  muted?: boolean;
}

/**
 * AudioComponent - Audio entity component
 */
@RegisterComponent({
  type: 'audio',
  displayName: 'Audio',
  category: 'media',
  description: 'Plays audio and optionally shows a visualizer',
})
export class AudioComponent extends EntityComponent {
  static override readonly TYPE = 'audio';
  readonly entityType: CanvasEntityType = 'image'; // Visual representation

  public src: string;
  public volume: number;
  public autoplay: boolean;
  public loop: boolean;
  public muted: boolean;

  constructor(config: AudioComponentConfig) {
    super(`Audio:${config.src.split('/').pop() ?? 'audio'}`, config);

    this.src = config.src;
    this.volume = config.volume ?? 1;
    this.autoplay = config.autoplay ?? false;
    this.loop = config.loop ?? false;
    this.muted = config.muted ?? false;
  }

  override async start(): Promise<void> {
    if (!this.gameObject || !this._entityInstanceId) return;

    const transform = this.gameObject.worldTransform;
    const position = this.extractPosition(transform);
    const rotation = this.extractRotation(transform);

    eventBus.emitSimple('entityComponent:create', {
      entityType: 'audio',
      entityData: {
        ...this.createEntityData(),
        id: this._entityInstanceId,
        x: position.x,
        y: position.y,
        rotation,
      },
      gameObjectId: this.gameObject.id,
      canvasId: this.canvasId,
    });
  }

  protected createEntityData(): Record<string, unknown> {
    return {
      type: 'audio',
      src: this.src,
      volume: this.volume,
      autoplay: this.autoplay,
      loop: this.loop,
      muted: this.muted,
      width: this.width,
      height: this.height,
      zIndex: this.zIndex,
      opacity: this.opacity,
      locked: this.locked,
      visible: this.visible,
    };
  }

  /** Play audio */
  play(): void {
    eventBus.emitSimple('audio:play', { entityInstanceId: this._entityInstanceId });
  }

  /** Pause audio */
  pause(): void {
    eventBus.emitSimple('audio:pause', { entityInstanceId: this._entityInstanceId });
  }

  /** Set volume */
  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    eventBus.emitSimple('audio:setVolume', {
      entityInstanceId: this._entityInstanceId,
      volume: this.volume,
    });
  }

  /** Toggle mute */
  setMuted(muted: boolean): void {
    this.muted = muted;
    eventBus.emitSimple('audio:setMuted', {
      entityInstanceId: this._entityInstanceId,
      muted,
    });
  }
}

// ============================================================================
// VIDEO COMPONENT
// ============================================================================

/**
 * Configuration for VideoComponent
 */
export interface VideoComponentConfig extends EntityComponentConfig {
  /** Video source URL */
  src: string;
  /** Poster image URL */
  poster?: string;
  /** Volume (0-1) */
  volume?: number;
  /** Whether to autoplay */
  autoplay?: boolean;
  /** Whether to loop */
  loop?: boolean;
  /** Whether video is muted */
  muted?: boolean;
  /** Whether to show controls */
  controls?: boolean;
}

/**
 * VideoComponent - Video entity component
 */
@RegisterComponent({
  type: 'video',
  displayName: 'Video',
  category: 'media',
  description: 'Renders video on the canvas',
})
export class VideoComponent extends EntityComponent {
  static override readonly TYPE = 'video';
  readonly entityType: CanvasEntityType = 'image'; // Visual representation

  public src: string;
  public poster?: string;
  public volume: number;
  public autoplay: boolean;
  public loop: boolean;
  public muted: boolean;
  public controls: boolean;

  constructor(config: VideoComponentConfig) {
    super(`Video:${config.src.split('/').pop() ?? 'video'}`, config);

    this.src = config.src;
    this.poster = config.poster;
    this.volume = config.volume ?? 1;
    this.autoplay = config.autoplay ?? false;
    this.loop = config.loop ?? false;
    this.muted = config.muted ?? false;
    this.controls = config.controls ?? true;
  }

  override async start(): Promise<void> {
    if (!this.gameObject || !this._entityInstanceId) return;

    const transform = this.gameObject.worldTransform;
    const position = this.extractPosition(transform);
    const rotation = this.extractRotation(transform);

    eventBus.emitSimple('entityComponent:create', {
      entityType: 'video',
      entityData: {
        ...this.createEntityData(),
        id: this._entityInstanceId,
        x: position.x,
        y: position.y,
        rotation,
      },
      gameObjectId: this.gameObject.id,
      canvasId: this.canvasId,
    });
  }

  protected createEntityData(): Record<string, unknown> {
    return {
      type: 'video',
      src: this.src,
      poster: this.poster,
      volume: this.volume,
      autoplay: this.autoplay,
      loop: this.loop,
      muted: this.muted,
      controls: this.controls,
      width: this.width,
      height: this.height,
      zIndex: this.zIndex,
      opacity: this.opacity,
      locked: this.locked,
      visible: this.visible,
    };
  }

  /** Play video */
  play(): void {
    eventBus.emitSimple('video:play', { entityInstanceId: this._entityInstanceId });
  }

  /** Pause video */
  pause(): void {
    eventBus.emitSimple('video:pause', { entityInstanceId: this._entityInstanceId });
  }

  /** Set volume */
  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    eventBus.emitSimple('video:setVolume', {
      entityInstanceId: this._entityInstanceId,
      volume: this.volume,
    });
  }

  /** Seek to time */
  seek(time: number): void {
    eventBus.emitSimple('video:seek', {
      entityInstanceId: this._entityInstanceId,
      time,
    });
  }
}

// ============================================================================
// GIF COMPONENT
// ============================================================================

/**
 * Configuration for GifComponent
 */
export interface GifComponentConfig extends EntityComponentConfig {
  /** GIF source URL */
  src: string;
  /** Whether to autoplay */
  autoplay?: boolean;
  /** Playback speed */
  speed?: number;
}

/**
 * GifComponent - Animated GIF entity component
 */
@RegisterComponent({
  type: 'gif',
  displayName: 'GIF',
  category: 'rendering',
  description: 'Renders an animated GIF on the canvas',
})
export class GifComponent extends EntityComponent {
  static override readonly TYPE = 'gif';
  readonly entityType: CanvasEntityType = 'image';

  public src: string;
  public autoplay: boolean;
  public speed: number;

  constructor(config: GifComponentConfig) {
    super(`GIF:${config.src.split('/').pop() ?? 'animation'}`, config);

    this.src = config.src;
    this.autoplay = config.autoplay ?? true;
    this.speed = config.speed ?? 1;
  }

  override async start(): Promise<void> {
    if (!this.gameObject || !this._entityInstanceId) return;

    const transform = this.gameObject.worldTransform;
    const position = this.extractPosition(transform);
    const rotation = this.extractRotation(transform);

    eventBus.emitSimple('entityComponent:create', {
      entityType: 'gif',
      entityData: {
        ...this.createEntityData(),
        id: this._entityInstanceId,
        x: position.x,
        y: position.y,
        rotation,
      },
      gameObjectId: this.gameObject.id,
      canvasId: this.canvasId,
    });
  }

  protected createEntityData(): Record<string, unknown> {
    return {
      type: 'gif',
      src: this.src,
      autoplay: this.autoplay,
      speed: this.speed,
      width: this.width,
      height: this.height,
      zIndex: this.zIndex,
      opacity: this.opacity,
      locked: this.locked,
      visible: this.visible,
    };
  }

  /** Play the GIF */
  play(): void {
    eventBus.emitSimple('gif:play', { entityInstanceId: this._entityInstanceId });
  }

  /** Pause the GIF */
  pause(): void {
    eventBus.emitSimple('gif:pause', { entityInstanceId: this._entityInstanceId });
  }
}

// ============================================================================
// BUTTON COMPONENT
// ============================================================================

/**
 * Configuration for ButtonComponent
 */
export interface ButtonComponentConfig extends EntityComponentConfig {
  /** Button label text */
  label?: string;
  /** Button variant */
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  /** Click handler event name */
  onClickEvent?: string;
  /** Whether button is disabled */
  disabled?: boolean;
  /** Icon name (optional) */
  icon?: string;
  /** Link URL (optional) */
  href?: string;
  /** Open link in new tab */
  openInNewTab?: boolean;
  /** Rel attribute for links */
  rel?: string;
  /** Accessible label */
  ariaLabel?: string;
  /** Background color */
  backgroundColor?: string;
  /** Text color */
  textColor?: string;
  /** Border color */
  borderColor?: string;
  /** Border width */
  borderWidth?: number;
  /** Border radius */
  borderRadius?: number;
  /** Font family */
  fontFamily?: string;
  /** Font size */
  fontSize?: number;
  /** Font weight */
  fontWeight?: number | 'normal' | 'bold';
  /** Text alignment */
  textAlign?: 'left' | 'center' | 'right';
  /** Letter spacing */
  letterSpacing?: number;
  /** Text transform */
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  /** Text decoration */
  textDecoration?: 'none' | 'underline' | 'line-through' | string;
  /** Horizontal padding */
  paddingX?: number;
  /** Vertical padding */
  paddingY?: number;
  /** Optional image source */
  imageSrc?: string;
  /** Image fit */
  imageFit?: 'cover' | 'contain' | 'none';
  /** Hover background color */
  hoverBackgroundColor?: string;
  /** Hover text color */
  hoverTextColor?: string;
  /** Hover border color */
  hoverBorderColor?: string;
  /** Active background color */
  activeBackgroundColor?: string;
  /** Active text color */
  activeTextColor?: string;
  /** Active border color */
  activeBorderColor?: string;
  /** Button shadow */
  shadow?: ButtonShadow;
}

/**
 * ButtonComponent - Interactive button entity component
 */
@RegisterComponent({
  type: 'button',
  displayName: 'Button',
  category: 'interactive',
  description: 'Renders an interactive button on the canvas',
})
export class ButtonComponent extends EntityComponent {
  static override readonly TYPE = 'button';
  readonly entityType: CanvasEntityType = 'button';

  public label: string;
  public variant: 'primary' | 'secondary' | 'outline' | 'ghost';
  public onClickEvent?: string;
  public disabled: boolean;
  public icon?: string;
  public href?: string;
  public openInNewTab: boolean;
  public rel?: string;
  public ariaLabel?: string;
  public backgroundColor: string;
  public textColor: string;
  public borderColor: string;
  public borderWidth: number;
  public borderRadius: number;
  public fontFamily: string;
  public fontSize: number;
  public fontWeight: number | 'normal' | 'bold';
  public textAlign: 'left' | 'center' | 'right';
  public letterSpacing: number;
  public textTransform: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  public textDecoration: 'none' | 'underline' | 'line-through' | string;
  public paddingX: number;
  public paddingY: number;
  public imageSrc?: string;
  public imageFit: 'cover' | 'contain' | 'none';
  public hoverBackgroundColor?: string;
  public hoverTextColor?: string;
  public hoverBorderColor?: string;
  public activeBackgroundColor?: string;
  public activeTextColor?: string;
  public activeBorderColor?: string;
  public shadow?: ButtonShadow;

  constructor(config: ButtonComponentConfig = {}) {
    super(`Button:${config.label ?? 'Button'}`, config);

    this.label = config.label ?? 'Button';
    this.variant = config.variant ?? 'primary';
    this.onClickEvent = config.onClickEvent;
    this.disabled = config.disabled ?? false;
    this.icon = config.icon;
    this.href = config.href;
    this.openInNewTab = config.openInNewTab ?? true;
    this.rel = config.rel ?? 'noopener noreferrer';
    this.ariaLabel = config.ariaLabel;
    this.backgroundColor = config.backgroundColor ?? '#8b5cf6';
    this.textColor = config.textColor ?? '#ffffff';
    this.borderColor = config.borderColor ?? '#8b5cf6';
    this.borderWidth = config.borderWidth ?? 0;
    this.borderRadius = config.borderRadius ?? 10;
    this.fontFamily = config.fontFamily ?? 'Inter, system-ui, sans-serif';
    this.fontSize = config.fontSize ?? 16;
    this.fontWeight = config.fontWeight ?? 600;
    this.textAlign = config.textAlign ?? 'center';
    this.letterSpacing = config.letterSpacing ?? 0;
    this.textTransform = config.textTransform ?? 'none';
    this.textDecoration = config.textDecoration ?? 'none';
    this.paddingX = config.paddingX ?? 16;
    this.paddingY = config.paddingY ?? 10;
    this.imageSrc = config.imageSrc;
    this.imageFit = config.imageFit ?? 'cover';
    this.hoverBackgroundColor = config.hoverBackgroundColor;
    this.hoverTextColor = config.hoverTextColor;
    this.hoverBorderColor = config.hoverBorderColor;
    this.activeBackgroundColor = config.activeBackgroundColor;
    this.activeTextColor = config.activeTextColor;
    this.activeBorderColor = config.activeBorderColor;
    this.shadow = config.shadow;
    this.width = config.width ?? 120;
    this.height = config.height ?? 40;
  }

  override async start(): Promise<void> {
    if (!this.gameObject || !this._entityInstanceId) return;

    const transform = this.gameObject.worldTransform;
    const position = this.extractPosition(transform);
    const rotation = this.extractRotation(transform);

    eventBus.emitSimple('entityComponent:create', {
      entityType: 'button',
      entityData: {
        ...this.createEntityData(),
        id: this._entityInstanceId,
        x: position.x,
        y: position.y,
        rotation,
      },
      gameObjectId: this.gameObject.id,
      canvasId: this.canvasId,
    });

    // Listen for click events
    const clickHandler = () => {
      if (!this.disabled && this.onClickEvent) {
        eventBus.emitSimple(this.onClickEvent, {
          gameObjectId: this.gameObject?.id,
          buttonId: this._entityInstanceId,
        });
      }
    };

    const unsubscribeClick = eventBus.onSimple(`button:${this._entityInstanceId}:click`, clickHandler);
    this.unsubscribers.push(unsubscribeClick);
  }

  protected createEntityData(): Record<string, unknown> {
    return {
      type: 'button',
      label: this.label,
      variant: this.variant,
      disabled: this.disabled,
      icon: this.icon,
      href: this.href,
      openInNewTab: this.openInNewTab,
      rel: this.rel,
      ariaLabel: this.ariaLabel,
      backgroundColor: this.backgroundColor,
      textColor: this.textColor,
      borderColor: this.borderColor,
      borderWidth: this.borderWidth,
      borderRadius: this.borderRadius,
      fontFamily: this.fontFamily,
      fontSize: this.fontSize,
      fontWeight: this.fontWeight,
      textAlign: this.textAlign,
      letterSpacing: this.letterSpacing,
      textTransform: this.textTransform,
      textDecoration: this.textDecoration,
      paddingX: this.paddingX,
      paddingY: this.paddingY,
      imageSrc: this.imageSrc,
      imageFit: this.imageFit,
      hoverBackgroundColor: this.hoverBackgroundColor,
      hoverTextColor: this.hoverTextColor,
      hoverBorderColor: this.hoverBorderColor,
      activeBackgroundColor: this.activeBackgroundColor,
      activeTextColor: this.activeTextColor,
      activeBorderColor: this.activeBorderColor,
      shadow: this.shadow,
      width: this.width,
      height: this.height,
      zIndex: this.zIndex,
      opacity: this.opacity,
      locked: this.locked,
      visible: this.visible,
    };
  }

  /** Update button label */
  setLabel(label: string): void {
    this.label = label;
    this.emitUpdate({ label });
  }

  /** Set disabled state */
  setDisabled(disabled: boolean): void {
    this.disabled = disabled;
    this.emitUpdate({ disabled });
  }

  private emitUpdate(patch: Record<string, unknown>): void {
    if (!this._entityInstanceId) return;
    eventBus.emitSimple('entityComponent:update', {
      entityInstanceId: this._entityInstanceId,
      entityType: 'button',
      patch,
    });
  }
}
