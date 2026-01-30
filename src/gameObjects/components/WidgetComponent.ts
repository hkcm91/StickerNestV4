/**
 * StickerNest - WidgetComponent
 *
 * Adapter component that bridges existing StickerNest widgets into the
 * GameObject component system. This allows you to attach any existing
 * widget to a GameObject and have it automatically sync transforms.
 *
 * KEY BENEFIT: No more manual position syncing between widgets!
 * The WidgetComponent reads the GameObject's transform and updates
 * the widget instance automatically.
 *
 * @example
 * ```typescript
 * // Create a game object with a sprite widget
 * const enemy = manager.create({ name: 'Goblin', tags: ['enemy'] });
 *
 * // Add a widget as a component (sprite rendering)
 * enemy.addComponent(new WidgetComponent({
 *   widgetDefId: 'builtin.image-sticker',
 *   state: { src: '/assets/goblin.png' }
 * }));
 *
 * // Add physics (will share the same transform!)
 * enemy.addComponent(new PhysicsComponent({ mass: 1 }));
 *
 * // When physics moves the GameObject, the widget automatically updates
 * ```
 *
 * @module WidgetComponent
 * @version 1.0.0
 */

import { Component, RegisterComponent } from '../Component';
import type { IGameObject } from '../../types/gameObject';
import type { Transform, Transform2D, Transform3D } from '../../types/transform';
import { isTransform2D, isTransform3D } from '../../types/transform';
import { eventBus } from '../../runtime/EventBus';

// ============================================================================
// TYPES
// ============================================================================

/**
 * Configuration for WidgetComponent
 */
export interface WidgetComponentConfig {
  /** Widget definition ID (e.g., 'builtin.image-sticker') */
  widgetDefId: string;

  /** Canvas ID to place the widget on */
  canvasId?: string;

  /** Initial widget state */
  state?: Record<string, unknown>;

  /** Initial widget settings */
  settings?: Record<string, unknown>;

  /** Width of the widget (pixels) */
  width?: number;

  /** Height of the widget (pixels) */
  height?: number;

  /** Whether the widget should auto-sync transform */
  syncTransform?: boolean;

  /** Z-index for rendering order */
  zIndex?: number;
}

/**
 * Interface for widget instance (minimal required interface)
 */
interface WidgetInstanceLike {
  id: string;
  widgetDefId: string;
  canvasId: string;
  position: { x: number; y: number };
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
  state: Record<string, unknown>;
}

// ============================================================================
// WIDGET COMPONENT
// ============================================================================

/**
 * WidgetComponent - Bridges existing widgets into the component system
 *
 * Features:
 * - Automatic transform syncing (GameObject transform → Widget position)
 * - State management passthrough
 * - Event bus integration
 * - Cleanup on destroy
 */
@RegisterComponent({
  type: 'widget',
  displayName: 'Widget',
  category: 'rendering',
  description: 'Attaches an existing StickerNest widget to a GameObject',
})
export class WidgetComponent extends Component {
  static override readonly TYPE = 'widget';

  /** Widget definition ID */
  public readonly widgetDefId: string;

  /** Canvas ID */
  public canvasId: string;

  /** Widget instance ID (created on start) */
  private _widgetInstanceId: string | null = null;

  /** Whether to automatically sync transform */
  private syncTransform: boolean;

  /** Widget dimensions */
  private width: number;
  private height: number;

  /** Z-index for rendering */
  private zIndex: number;

  /** Initial state */
  private initialState: Record<string, unknown>;

  /** Initial settings */
  private initialSettings: Record<string, unknown>;

  /** Unsubscribe functions for event listeners */
  private unsubscribers: (() => void)[] = [];

  constructor(config: WidgetComponentConfig) {
    super(`Widget:${config.widgetDefId}`);

    this.widgetDefId = config.widgetDefId;
    this.canvasId = config.canvasId ?? 'default';
    this.syncTransform = config.syncTransform ?? true;
    this.width = config.width ?? 100;
    this.height = config.height ?? 100;
    this.zIndex = config.zIndex ?? 0;
    this.initialState = config.state ?? {};
    this.initialSettings = config.settings ?? {};
  }

  /** Get the widget instance ID */
  get widgetInstanceId(): string | null {
    return this._widgetInstanceId;
  }

  // === LIFECYCLE ===

  override onAttach(gameObject: IGameObject): void {
    // Generate widget instance ID based on GameObject
    this._widgetInstanceId = `widget-${gameObject.id}-${this.id.slice(0, 8)}`;
  }

  override async start(): Promise<void> {
    if (!this.gameObject || !this._widgetInstanceId) return;

    // Create the widget instance
    const transform = this.gameObject.worldTransform;
    const position = this.extractPosition(transform);
    const rotation = this.extractRotation(transform);

    const widgetInstance: WidgetInstanceLike = {
      id: this._widgetInstanceId,
      widgetDefId: this.widgetDefId,
      canvasId: this.canvasId,
      position,
      width: this.width,
      height: this.height,
      rotation,
      zIndex: this.zIndex,
      state: { ...this.initialState },
    };

    // Emit event to request widget creation
    eventBus.emitSimple('widgetComponent:create', {
      widgetInstance,
      gameObjectId: this.gameObject.id,
      settings: this.initialSettings,
    });

    // Subscribe to widget events
    this.setupWidgetEventListeners();
  }

  override onTransformChanged(
    _previousTransform: Transform,
    newTransform: Transform
  ): void {
    if (!this.syncTransform || !this._widgetInstanceId) return;

    // Sync transform to widget
    const position = this.extractPosition(newTransform);
    const rotation = this.extractRotation(newTransform);

    eventBus.emitSimple('widgetComponent:updateTransform', {
      widgetInstanceId: this._widgetInstanceId,
      position,
      rotation,
    });
  }

  override destroy(): void {
    // Cleanup event listeners
    this.unsubscribers.forEach((unsub) => unsub());
    this.unsubscribers = [];

    // Request widget destruction
    if (this._widgetInstanceId) {
      eventBus.emitSimple('widgetComponent:destroy', {
        widgetInstanceId: this._widgetInstanceId,
      });
    }

    this._widgetInstanceId = null;
  }

  // === PUBLIC API ===

  /**
   * Get widget state
   */
  getState<T = Record<string, unknown>>(): T | null {
    // This would need to be integrated with the actual widget state system
    // For now, return initial state
    return this.initialState as T;
  }

  /**
   * Set widget state
   */
  setState(patch: Record<string, unknown>): void {
    if (!this._widgetInstanceId) return;

    eventBus.emitSimple('widgetComponent:setState', {
      widgetInstanceId: this._widgetInstanceId,
      patch,
    });
  }

  /**
   * Emit an event from the widget
   */
  emitWidgetEvent(eventType: string, payload?: unknown): void {
    if (!this._widgetInstanceId) return;

    eventBus.emitSimple(`widget:${this._widgetInstanceId}:${eventType}`, payload);
  }

  /**
   * Listen to a widget event
   */
  onWidgetEvent(
    eventType: string,
    handler: (payload: unknown) => void
  ): () => void {
    if (!this._widgetInstanceId) {
      return () => {};
    }

    const eventName = `widget:${this._widgetInstanceId}:${eventType}`;
    eventBus.onSimple(eventName, handler);

    const unsubscribe = () => eventBus.off(eventName, handler);
    this.unsubscribers.push(unsubscribe);

    return unsubscribe;
  }

  /**
   * Update widget dimensions
   */
  setDimensions(width: number, height: number): void {
    this.width = width;
    this.height = height;

    if (this._widgetInstanceId) {
      eventBus.emitSimple('widgetComponent:updateDimensions', {
        widgetInstanceId: this._widgetInstanceId,
        width,
        height,
      });
    }
  }

  /**
   * Update z-index
   */
  setZIndex(zIndex: number): void {
    this.zIndex = zIndex;

    if (this._widgetInstanceId) {
      eventBus.emitSimple('widgetComponent:updateZIndex', {
        widgetInstanceId: this._widgetInstanceId,
        zIndex,
      });
    }
  }

  // === PRIVATE HELPERS ===

  private setupWidgetEventListeners(): void {
    if (!this._widgetInstanceId) return;

    // Listen for widget ready event
    const onReady = () => {
      eventBus.emitSimple('widgetComponent:ready', {
        widgetInstanceId: this._widgetInstanceId,
        gameObjectId: this.gameObject?.id,
      });
    };

    eventBus.onSimple(`widget:${this._widgetInstanceId}:ready`, onReady);
    this.unsubscribers.push(() =>
      eventBus.off(`widget:${this._widgetInstanceId}:ready`, onReady)
    );

    // Listen for widget error events
    const onError = (error: unknown) => {
      console.error(
        `[WidgetComponent] Widget ${this._widgetInstanceId} error:`,
        error
      );
    };

    eventBus.onSimple(`widget:${this._widgetInstanceId}:error`, onError);
    this.unsubscribers.push(() =>
      eventBus.off(`widget:${this._widgetInstanceId}:error`, onError)
    );
  }

  private extractPosition(transform: Transform): { x: number; y: number } {
    if (isTransform3D(transform)) {
      // Project 3D to 2D (simple orthographic projection)
      return {
        x: transform.position.x,
        y: transform.position.y,
      };
    }
    return { ...transform.position };
  }

  private extractRotation(transform: Transform): number {
    if (isTransform3D(transform)) {
      // Use Z rotation for 2D widgets
      return transform.rotation.z;
    }
    return transform.rotation;
  }
}

// ============================================================================
// SPRITE COMPONENT (CONVENIENCE ALIAS)
// ============================================================================

/**
 * Configuration for SpriteComponent (convenience wrapper)
 */
export interface SpriteComponentConfig {
  /** Image source URL */
  src: string;

  /** Canvas ID */
  canvasId?: string;

  /** Width in pixels */
  width?: number;

  /** Height in pixels */
  height?: number;

  /** Whether to sync transform */
  syncTransform?: boolean;

  /** Z-index */
  zIndex?: number;
}

/**
 * SpriteComponent - Convenience component for image sprites
 *
 * @example
 * ```typescript
 * const player = manager.create({ name: 'Player' });
 * player.addComponent(new SpriteComponent({
 *   src: '/assets/player.png',
 *   width: 64,
 *   height: 64
 * }));
 * ```
 */
@RegisterComponent({
  type: 'sprite',
  displayName: 'Sprite',
  category: 'rendering',
  description: 'Displays an image sprite attached to a GameObject',
})
export class SpriteComponent extends WidgetComponent {
  static override readonly TYPE = 'sprite';

  constructor(config: SpriteComponentConfig) {
    super({
      widgetDefId: 'builtin.image-sticker',
      canvasId: config.canvasId,
      width: config.width ?? 64,
      height: config.height ?? 64,
      syncTransform: config.syncTransform ?? true,
      zIndex: config.zIndex,
      state: {
        src: config.src,
      },
    });

    this.name = `Sprite:${config.src.split('/').pop()}`;
  }

  /** Get the sprite source URL */
  get src(): string {
    return this.getState<{ src: string }>()?.src ?? '';
  }

  /** Set the sprite source URL */
  set src(value: string) {
    this.setState({ src: value });
  }
}

// ============================================================================
// TEXT COMPONENT (CONVENIENCE ALIAS)
// ============================================================================

/**
 * Configuration for TextComponent
 */
export interface TextComponentConfig {
  /** Text content */
  text: string;

  /** Canvas ID */
  canvasId?: string;

  /** Font size */
  fontSize?: number;

  /** Font family */
  fontFamily?: string;

  /** Text color */
  color?: string;

  /** Width */
  width?: number;

  /** Height */
  height?: number;

  /** Z-index */
  zIndex?: number;
}

/**
 * TextComponent - Convenience component for text display
 */
@RegisterComponent({
  type: 'text',
  displayName: 'Text',
  category: 'rendering',
  description: 'Displays text attached to a GameObject',
})
export class TextComponent extends WidgetComponent {
  static override readonly TYPE = 'text';

  constructor(config: TextComponentConfig) {
    super({
      widgetDefId: 'builtin.basic-text',
      canvasId: config.canvasId,
      width: config.width ?? 200,
      height: config.height ?? 50,
      zIndex: config.zIndex,
      state: {
        content: config.text,
        fontSize: config.fontSize ?? 16,
        fontFamily: config.fontFamily ?? 'sans-serif',
        color: config.color ?? '#000000',
      },
    });

    this.name = `Text:${config.text.slice(0, 20)}`;
  }

  /** Get the text content */
  get text(): string {
    return this.getState<{ content: string }>()?.content ?? '';
  }

  /** Set the text content */
  set text(value: string) {
    this.setState({ content: value });
  }
}
