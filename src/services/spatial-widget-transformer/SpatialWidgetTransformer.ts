/**
 * Spatial Widget Transformer
 * ==========================
 * Transforms 2D StickerNest widgets into 3D VR objects
 *
 * Handles:
 * - 2D → 3D widget wrapping
 * - State synchronization between 2D and 3D versions
 * - Input remapping (mouse → ray, click → pinch)
 * - Event bus passthrough
 * - Rendering shell swap (DOM ↔ Three.js)
 */

import { EventEmitter } from 'events';

// =============================================================================
// TYPES
// =============================================================================

export type WidgetRenderMode = '2d' | '3d' | 'hybrid';

export interface SpatialTransform {
  position: [number, number, number];
  rotation: [number, number, number]; // euler angles
  scale: [number, number, number];
}

export interface Widget2DState {
  id: string;
  type: string;
  domElement: HTMLElement | null;
  bounds: { x: number; y: number; width: number; height: number };
  zIndex: number;
  visible: boolean;
  data: Record<string, unknown>;
}

export interface Widget3DState extends SpatialTransform {
  id: string;
  type: string;
  mesh: unknown; // Three.js Mesh reference
  textureNeedsUpdate: boolean;
  interactionDistance: number;
  lookAtCamera: boolean;
  curvedSurface: boolean;
  curveRadius: number;
}

export interface SpatialWidgetConfig {
  // Rendering
  defaultWidth: number; // meters
  defaultHeight: number; // meters
  pixelsPerMeter: number; // texture resolution
  curveRadius: number; // for curved panels

  // Interaction
  interactionDistance: number; // how close to interact
  lookAtCamera: boolean; // billboard behavior
  grabbable: boolean;
  resizable: boolean;

  // Performance
  updateOnlyWhenVisible: boolean;
  maxTextureSize: number;
  lodLevels: number;
}

export interface InputMapping {
  // Mouse → Ray
  mouseMove: 'ray:move';
  mouseDown: 'ray:select:start';
  mouseUp: 'ray:select:end';
  click: 'ray:select';
  doubleClick: 'ray:select:double';
  wheel: 'ray:scroll';

  // Touch → Pinch
  touchStart: 'pinch:start';
  touchEnd: 'pinch:end';
  touchMove: 'pinch:move';

  // Keyboard → Controller buttons
  enter: 'controller:a';
  escape: 'controller:b';
  space: 'controller:trigger';
}

export type SpatialWidgetEvent =
  | 'widget:created'
  | 'widget:destroyed'
  | 'widget:transform'
  | 'widget:state'
  | 'widget:focus'
  | 'widget:blur'
  | 'widget:interact'
  | 'mode:change';

// =============================================================================
// SPATIAL WIDGET CLASS
// =============================================================================

export class SpatialWidget {
  readonly id: string;
  readonly type: string;

  private _2dState: Widget2DState;
  private _3dState: Widget3DState;
  private _config: SpatialWidgetConfig;
  private _canvas: HTMLCanvasElement | null = null;
  private _ctx: CanvasRenderingContext2D | null = null;
  private _renderMode: WidgetRenderMode = '2d';

  constructor(
    id: string,
    type: string,
    config: Partial<SpatialWidgetConfig> = {}
  ) {
    this.id = id;
    this.type = type;

    this._config = {
      defaultWidth: 0.4,
      defaultHeight: 0.3,
      pixelsPerMeter: 1000,
      curveRadius: 2,
      interactionDistance: 0.5,
      lookAtCamera: false,
      grabbable: true,
      resizable: true,
      updateOnlyWhenVisible: true,
      maxTextureSize: 2048,
      lodLevels: 2,
      ...config,
    };

    this._2dState = {
      id,
      type,
      domElement: null,
      bounds: { x: 0, y: 0, width: 400, height: 300 },
      zIndex: 0,
      visible: true,
      data: {},
    };

    this._3dState = {
      id,
      type,
      position: [0, 1.5, -1],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      mesh: null,
      textureNeedsUpdate: true,
      interactionDistance: this._config.interactionDistance,
      lookAtCamera: this._config.lookAtCamera,
      curvedSurface: false,
      curveRadius: this._config.curveRadius,
    };
  }

  // ===========================================================================
  // GETTERS
  // ===========================================================================

  get config(): SpatialWidgetConfig {
    return { ...this._config };
  }

  get state2D(): Widget2DState {
    return { ...this._2dState };
  }

  get state3D(): Widget3DState {
    return { ...this._3dState };
  }

  get renderMode(): WidgetRenderMode {
    return this._renderMode;
  }

  get position(): [number, number, number] {
    return [...this._3dState.position];
  }

  get rotation(): [number, number, number] {
    return [...this._3dState.rotation];
  }

  get scale(): [number, number, number] {
    return [...this._3dState.scale];
  }

  // ===========================================================================
  // SETTERS
  // ===========================================================================

  setPosition(x: number, y: number, z: number): void {
    this._3dState.position = [x, y, z];
  }

  setRotation(x: number, y: number, z: number): void {
    this._3dState.rotation = [x, y, z];
  }

  setScale(x: number, y: number, z: number): void {
    this._3dState.scale = [x, y, z];
  }

  setTransform(transform: Partial<SpatialTransform>): void {
    if (transform.position) this._3dState.position = [...transform.position];
    if (transform.rotation) this._3dState.rotation = [...transform.rotation];
    if (transform.scale) this._3dState.scale = [...transform.scale];
  }

  // ===========================================================================
  // DOM BINDING
  // ===========================================================================

  bindDomElement(element: HTMLElement): void {
    this._2dState.domElement = element;
    this._2dState.bounds = element.getBoundingClientRect();
  }

  unbindDomElement(): void {
    this._2dState.domElement = null;
  }

  // ===========================================================================
  // TEXTURE GENERATION
  // ===========================================================================

  createTextureCanvas(): HTMLCanvasElement {
    if (this._canvas) return this._canvas;

    const width = Math.min(
      this._2dState.bounds.width * (window.devicePixelRatio || 1),
      this._config.maxTextureSize
    );
    const height = Math.min(
      this._2dState.bounds.height * (window.devicePixelRatio || 1),
      this._config.maxTextureSize
    );

    this._canvas = document.createElement('canvas');
    this._canvas.width = width;
    this._canvas.height = height;
    this._ctx = this._canvas.getContext('2d');

    return this._canvas;
  }

  async updateTexture(): Promise<HTMLCanvasElement | null> {
    if (!this._2dState.domElement || !this._ctx || !this._canvas) {
      return null;
    }

    // Use html2canvas or similar to render DOM to canvas
    // For now, we'll create a placeholder
    this._ctx.fillStyle = '#1a1a2e';
    this._ctx.fillRect(0, 0, this._canvas.width, this._canvas.height);

    this._ctx.strokeStyle = '#8b5cf6';
    this._ctx.lineWidth = 2;
    this._ctx.strokeRect(0, 0, this._canvas.width, this._canvas.height);

    this._ctx.fillStyle = '#e2e8f0';
    this._ctx.font = '24px sans-serif';
    this._ctx.textAlign = 'center';
    this._ctx.fillText(
      this.type,
      this._canvas.width / 2,
      this._canvas.height / 2
    );

    this._3dState.textureNeedsUpdate = false;
    return this._canvas;
  }

  // ===========================================================================
  // MODE SWITCHING
  // ===========================================================================

  setRenderMode(mode: WidgetRenderMode): void {
    this._renderMode = mode;

    if (mode === '3d') {
      // Hide DOM, show 3D
      if (this._2dState.domElement) {
        this._2dState.domElement.style.display = 'none';
      }
    } else if (mode === '2d') {
      // Show DOM, hide 3D
      if (this._2dState.domElement) {
        this._2dState.domElement.style.display = '';
      }
    }
    // 'hybrid' shows both
  }

  // ===========================================================================
  // STATE SYNC
  // ===========================================================================

  updateData(data: Record<string, unknown>): void {
    this._2dState.data = { ...this._2dState.data, ...data };
    this._3dState.textureNeedsUpdate = true;
  }

  getData(): Record<string, unknown> {
    return { ...this._2dState.data };
  }

  // ===========================================================================
  // CLEANUP
  // ===========================================================================

  dispose(): void {
    this._canvas = null;
    this._ctx = null;
    this._2dState.domElement = null;
    this._3dState.mesh = null;
  }
}

// =============================================================================
// SPATIAL WIDGET TRANSFORMER SERVICE
// =============================================================================

export class SpatialWidgetTransformer extends EventEmitter {
  private widgets: Map<string, SpatialWidget> = new Map();
  private currentMode: WidgetRenderMode = '2d';
  private inputMappings: InputMapping;

  constructor() {
    super();

    this.inputMappings = {
      mouseMove: 'ray:move',
      mouseDown: 'ray:select:start',
      mouseUp: 'ray:select:end',
      click: 'ray:select',
      doubleClick: 'ray:select:double',
      wheel: 'ray:scroll',
      touchStart: 'pinch:start',
      touchEnd: 'pinch:end',
      touchMove: 'pinch:move',
      enter: 'controller:a',
      escape: 'controller:b',
      space: 'controller:trigger',
    };
  }

  // ===========================================================================
  // WIDGET MANAGEMENT
  // ===========================================================================

  createWidget(
    id: string,
    type: string,
    config?: Partial<SpatialWidgetConfig>
  ): SpatialWidget {
    if (this.widgets.has(id)) {
      throw new Error(`Widget with id "${id}" already exists`);
    }

    const widget = new SpatialWidget(id, type, config);
    this.widgets.set(id, widget);
    widget.setRenderMode(this.currentMode);

    this.emit('widget:created', { id, type, widget });
    return widget;
  }

  getWidget(id: string): SpatialWidget | undefined {
    return this.widgets.get(id);
  }

  getAllWidgets(): SpatialWidget[] {
    return Array.from(this.widgets.values());
  }

  destroyWidget(id: string): boolean {
    const widget = this.widgets.get(id);
    if (!widget) return false;

    widget.dispose();
    this.widgets.delete(id);
    this.emit('widget:destroyed', { id });
    return true;
  }

  // ===========================================================================
  // MODE MANAGEMENT
  // ===========================================================================

  setMode(mode: WidgetRenderMode): void {
    if (this.currentMode === mode) return;

    this.currentMode = mode;

    for (const widget of this.widgets.values()) {
      widget.setRenderMode(mode);
    }

    this.emit('mode:change', { mode });
  }

  getMode(): WidgetRenderMode {
    return this.currentMode;
  }

  // ===========================================================================
  // INPUT MAPPING
  // ===========================================================================

  mapInput(
    domEvent: MouseEvent | TouchEvent | KeyboardEvent,
    widgetId?: string
  ): { action: string; payload: unknown } | null {
    const eventType = domEvent.type;

    if (domEvent instanceof MouseEvent) {
      switch (eventType) {
        case 'mousemove':
          return {
            action: this.inputMappings.mouseMove,
            payload: {
              x: domEvent.clientX,
              y: domEvent.clientY,
              widgetId,
            },
          };
        case 'mousedown':
          return {
            action: this.inputMappings.mouseDown,
            payload: { button: domEvent.button, widgetId },
          };
        case 'mouseup':
          return {
            action: this.inputMappings.mouseUp,
            payload: { button: domEvent.button, widgetId },
          };
        case 'click':
          return {
            action: this.inputMappings.click,
            payload: { widgetId },
          };
        case 'dblclick':
          return {
            action: this.inputMappings.doubleClick,
            payload: { widgetId },
          };
        case 'wheel':
          const wheelEvent = domEvent as unknown as WheelEvent;
          return {
            action: this.inputMappings.wheel,
            payload: { deltaY: wheelEvent.deltaY, widgetId },
          };
      }
    }

    if (domEvent instanceof TouchEvent) {
      switch (eventType) {
        case 'touchstart':
          return {
            action: this.inputMappings.touchStart,
            payload: {
              touches: Array.from(domEvent.touches).map((t) => ({
                x: t.clientX,
                y: t.clientY,
              })),
              widgetId,
            },
          };
        case 'touchend':
          return {
            action: this.inputMappings.touchEnd,
            payload: { widgetId },
          };
        case 'touchmove':
          return {
            action: this.inputMappings.touchMove,
            payload: {
              touches: Array.from(domEvent.touches).map((t) => ({
                x: t.clientX,
                y: t.clientY,
              })),
              widgetId,
            },
          };
      }
    }

    if (domEvent instanceof KeyboardEvent) {
      switch (domEvent.key) {
        case 'Enter':
          return {
            action: this.inputMappings.enter,
            payload: { widgetId },
          };
        case 'Escape':
          return {
            action: this.inputMappings.escape,
            payload: { widgetId },
          };
        case ' ':
          return {
            action: this.inputMappings.space,
            payload: { widgetId },
          };
      }
    }

    return null;
  }

  // ===========================================================================
  // 3D RAY INPUT
  // ===========================================================================

  processRayInput(
    rayOrigin: [number, number, number],
    rayDirection: [number, number, number],
    action: 'hover' | 'select' | 'squeeze'
  ): { widgetId: string; hitPoint: [number, number, number] } | null {
    // Raycast against all 3D widgets
    // Returns the first widget hit and the intersection point

    // This is a placeholder - actual raycasting would use Three.js
    for (const widget of this.widgets.values()) {
      if (widget.renderMode !== '3d' && widget.renderMode !== 'hybrid') {
        continue;
      }

      // Simple bounding box test (placeholder)
      const pos = widget.position;
      const dist = Math.sqrt(
        (rayOrigin[0] - pos[0]) ** 2 +
          (rayOrigin[1] - pos[1]) ** 2 +
          (rayOrigin[2] - pos[2]) ** 2
      );

      if (dist < widget.state3D.interactionDistance) {
        this.emit('widget:interact', {
          widgetId: widget.id,
          action,
          hitPoint: pos,
        });
        return { widgetId: widget.id, hitPoint: [...pos] };
      }
    }

    return null;
  }

  // ===========================================================================
  // HAND INPUT (Pinch)
  // ===========================================================================

  processHandInput(
    handPosition: [number, number, number],
    pinchStrength: number,
    handedness: 'left' | 'right'
  ): { widgetId: string; action: 'hover' | 'pinch' } | null {
    const PINCH_THRESHOLD = 0.7;

    for (const widget of this.widgets.values()) {
      if (widget.renderMode !== '3d' && widget.renderMode !== 'hybrid') {
        continue;
      }

      const pos = widget.position;
      const dist = Math.sqrt(
        (handPosition[0] - pos[0]) ** 2 +
          (handPosition[1] - pos[1]) ** 2 +
          (handPosition[2] - pos[2]) ** 2
      );

      if (dist < widget.state3D.interactionDistance) {
        const action = pinchStrength > PINCH_THRESHOLD ? 'pinch' : 'hover';

        this.emit('widget:interact', {
          widgetId: widget.id,
          action,
          handedness,
          pinchStrength,
        });

        return { widgetId: widget.id, action };
      }
    }

    return null;
  }

  // ===========================================================================
  // EVENT BUS PASSTHROUGH
  // ===========================================================================

  forwardEventToWidget(widgetId: string, event: string, payload: unknown): void {
    const widget = this.widgets.get(widgetId);
    if (!widget) return;

    // Forward to widget's DOM element if in 2D mode
    if (widget.state2D.domElement && widget.renderMode !== '3d') {
      const customEvent = new CustomEvent(event, { detail: payload });
      widget.state2D.domElement.dispatchEvent(customEvent);
    }

    // Also emit on transformer for 3D handling
    this.emit(`widget:${widgetId}:${event}`, payload);
  }

  // ===========================================================================
  // BATCH OPERATIONS
  // ===========================================================================

  getWidgetTransforms(): Array<{
    id: string;
    position: [number, number, number];
    rotation: [number, number, number];
    scale: [number, number, number];
  }> {
    return Array.from(this.widgets.values()).map((w) => ({
      id: w.id,
      position: w.position,
      rotation: w.rotation,
      scale: w.scale,
    }));
  }

  setWidgetTransforms(
    transforms: Array<{
      id: string;
      position?: [number, number, number];
      rotation?: [number, number, number];
      scale?: [number, number, number];
    }>
  ): void {
    for (const t of transforms) {
      const widget = this.widgets.get(t.id);
      if (widget) {
        widget.setTransform(t);
        this.emit('widget:transform', { id: t.id, transform: t });
      }
    }
  }

  // ===========================================================================
  // CLEANUP
  // ===========================================================================

  dispose(): void {
    for (const widget of this.widgets.values()) {
      widget.dispose();
    }
    this.widgets.clear();
    this.removeAllListeners();
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let transformerInstance: SpatialWidgetTransformer | null = null;

export function getSpatialWidgetTransformer(): SpatialWidgetTransformer {
  if (!transformerInstance) {
    transformerInstance = new SpatialWidgetTransformer();
  }
  return transformerInstance;
}

export function disposeSpatialWidgetTransformer(): void {
  if (transformerInstance) {
    transformerInstance.dispose();
    transformerInstance = null;
  }
}
