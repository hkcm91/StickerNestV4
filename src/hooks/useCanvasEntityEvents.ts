/**
 * StickerNest v2 - Canvas Entity Events Hook
 *
 * Listens for canvas:add-* events and creates corresponding canvas entities.
 * This bridges the tool system with the entity rendering system.
 */

import { useEffect, useCallback } from 'react';
import type { EventBus } from '../runtime/EventBus';
import { useCanvasEntityStore } from '../state/useCanvasEntityStore';
import { useToolStore } from '../state/useToolStore';
import type {
  VectorShapeType,
  FillType,
  GradientStop,
  ShapeShadow,
  StrokeLinecap,
  StrokeLinejoin,
  ArrowEndStyle,
} from '../types/entities';
import type { ButtonShadow } from '../types/canvasEntity';

// ============================================================================
// Types
// ============================================================================

interface UseCanvasEntityEventsOptions {
  /** EventBus instance */
  eventBus: EventBus | null;
  /** Canvas ID */
  canvasId: string;
  /** Whether event handling is enabled */
  enabled?: boolean;
}

/** Shape event payload from useToolCanvasInteraction or widgets */
interface ShapeEventPayload {
  type: VectorShapeType;
  svg?: string;
  fill?: { enabled: boolean; color: string; type?: FillType };
  fillType?: FillType;
  gradientStops?: GradientStop[];
  gradientAngle?: number;
  gradientCenter?: { x: number; y: number };
  stroke?: { enabled: boolean; color: string; width: number };
  strokeDasharray?: string;
  strokeLinecap?: StrokeLinecap;
  strokeLinejoin?: StrokeLinejoin;
  cornerRadius?: number;
  opacity?: number;
  shadow?: ShapeShadow;
  sides?: number;
  points?: number;
  innerRadius?: number;
  arrowHead?: ArrowEndStyle;
  arrowTail?: ArrowEndStyle;
  position?: { x: number; y: number };
}

/** Text event payload from useToolCanvasInteraction or widgets */
interface TextEventPayload {
  content: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number | 'normal' | 'bold';
  color?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  letterSpacing?: number;
  lineHeight?: number;
  textTransform?: string;
  fontStyle?: string;
  textDecoration?: string;
  position?: { x: number; y: number };
}

/** Image event payload from useToolCanvasInteraction or widgets */
interface ImageEventPayload {
  src: string;
  naturalWidth?: number;
  naturalHeight?: number;
  objectFit?: 'contain' | 'cover' | 'fill' | 'none' | 'scale-down';
  opacity?: number;
  borderRadius?: number;
  mask?: string;
  filters?: {
    brightness?: number;
    contrast?: number;
    saturation?: number;
    blur?: number;
    grayscale?: number;
  };
  shadow?: { enabled: boolean; blur: number };
  position?: { x: number; y: number };
}

/** Button event payload from useToolCanvasInteraction or widgets */
interface ButtonEventPayload {
  label: string;
  href?: string;
  openInNewTab?: boolean;
  rel?: string;
  ariaLabel?: string;
  disabled?: boolean;
  backgroundColor?: string;
  textColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number | 'normal' | 'bold';
  textAlign?: 'left' | 'center' | 'right';
  letterSpacing?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  textDecoration?: 'none' | 'underline' | 'line-through' | string;
  paddingX?: number;
  paddingY?: number;
  imageSrc?: string;
  imageFit?: 'cover' | 'contain' | 'none';
  hoverBackgroundColor?: string;
  hoverTextColor?: string;
  hoverBorderColor?: string;
  activeBackgroundColor?: string;
  activeTextColor?: string;
  activeBorderColor?: string;
  shadow?: ButtonShadow;
  position?: { x: number; y: number };
}

/** Default position for entities created without position (center of viewport) */
const DEFAULT_POSITION = { x: 400, y: 300 };

// ============================================================================
// Hook
// ============================================================================

export function useCanvasEntityEvents({
  eventBus,
  canvasId,
  enabled = true,
}: UseCanvasEntityEventsOptions) {
  const createVector = useCanvasEntityStore((s) => s.createVector);
  const createText = useCanvasEntityStore((s) => s.createText);
  const createButton = useCanvasEntityStore((s) => s.createButton);
  const createImage = useCanvasEntityStore((s) => s.createImage);
  const selectEntity = useCanvasEntityStore((s) => s.selectEntity);
  const deselectAll = useCanvasEntityStore((s) => s.deselectAll);
  const updateEntity = useCanvasEntityStore((s) => s.updateEntity);
  const removeEntity = useCanvasEntityStore((s) => s.removeEntity);

  const shapeDefaults = useToolStore((s) => s.shapeDefaults);
  const textDefaults = useToolStore((s) => s.textDefaults);
  const buttonDefaults = useToolStore((s) => s.buttonDefaults);

  // ============================================================================
  // Event Handlers
  // ============================================================================

  /** Handle canvas:add-shape event */
  const handleAddShape = useCallback(
    (payload: ShapeEventPayload) => {
      if (!enabled) return;

      // Use provided position or default to center
      const position = payload.position || DEFAULT_POSITION;

      // Create vector entity with defaults merged with payload
      const entity = createVector({
        x: position.x,
        y: position.y,
        width: 100,
        height: 100,
        shapeType: payload.type,
        fill: payload.fill?.color || shapeDefaults.fill,
        fillOpacity: payload.fill?.enabled !== false ? shapeDefaults.fillOpacity : 0,
        fillType: payload.fillType || payload.fill?.type || 'solid',
        gradientStops: payload.gradientStops,
        gradientAngle: payload.gradientAngle,
        gradientCenter: payload.gradientCenter,
        stroke: payload.stroke?.color || shapeDefaults.stroke,
        strokeWidth: payload.stroke?.enabled ? (payload.stroke.width || shapeDefaults.strokeWidth) : 0,
        strokeOpacity: shapeDefaults.strokeOpacity,
        strokeDasharray: payload.strokeDasharray,
        strokeLinecap: payload.strokeLinecap,
        strokeLinejoin: payload.strokeLinejoin,
        cornerRadius: payload.cornerRadius || shapeDefaults.cornerRadius,
        opacity: payload.opacity !== undefined ? payload.opacity / 100 : 1,
        shadow: payload.shadow,
        sides: payload.sides,
        points: payload.points,
        innerRadius: payload.innerRadius,
        arrowHead: payload.arrowHead,
        arrowTail: payload.arrowTail,
      });

      // Select the newly created entity
      deselectAll();
      selectEntity(entity.id);

      console.log('[CanvasEntityEvents] Created shape:', entity.id, payload.type);
    },
    [enabled, createVector, selectEntity, deselectAll, shapeDefaults]
  );

  /** Handle canvas:add-text event */
  const handleAddText = useCallback(
    (payload: TextEventPayload) => {
      if (!enabled) return;

      // Use provided position or default to center
      const position = payload.position || DEFAULT_POSITION;

      // Create text entity with defaults merged with payload
      const entity = createText({
        x: position.x,
        y: position.y,
        width: 200,
        height: 50,
        content: payload.content || 'Click to edit',
        fontFamily: payload.fontFamily || textDefaults.fontFamily,
        fontSize: payload.fontSize || textDefaults.fontSize,
        fontWeight: payload.fontWeight || textDefaults.fontWeight,
        color: payload.color || textDefaults.color,
        textAlign: payload.textAlign || textDefaults.textAlign,
        letterSpacing: payload.letterSpacing,
        lineHeight: payload.lineHeight,
      });

      // Select the newly created entity
      deselectAll();
      selectEntity(entity.id);

      console.log('[CanvasEntityEvents] Created text:', entity.id);
    },
    [enabled, createText, selectEntity, deselectAll, textDefaults]
  );

  /** Handle canvas:add-image event */
  const handleAddImage = useCallback(
    (payload: ImageEventPayload) => {
      if (!enabled) return;

      // Use provided position or default to center
      const position = payload.position || DEFAULT_POSITION;

      // Calculate dimensions preserving aspect ratio
      const maxSize = 300;
      let width = payload.naturalWidth || 200;
      let height = payload.naturalHeight || 200;

      if (width > maxSize || height > maxSize) {
        const ratio = Math.min(maxSize / width, maxSize / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      // Create image entity with all properties from widgets
      const entity = createImage(payload.src, {
        x: position.x - width / 2,
        y: position.y - height / 2,
        width,
        height,
        naturalWidth: payload.naturalWidth || width,
        naturalHeight: payload.naturalHeight || height,
        objectFit: payload.objectFit || 'contain',
        opacity: payload.opacity !== undefined ? payload.opacity / 100 : 1,
        borderRadius: payload.borderRadius || 0,
        filters: payload.filters,
      });

      // Select the newly created entity
      deselectAll();
      selectEntity(entity.id);

      console.log('[CanvasEntityEvents] Created image:', entity.id);
    },
    [enabled, createImage, selectEntity, deselectAll]
  );

  /** Handle canvas:add-button event */
  const handleAddButton = useCallback(
    (payload: ButtonEventPayload) => {
      if (!enabled) return;

      const position = payload.position || DEFAULT_POSITION;

      const entity = createButton({
        x: position.x,
        y: position.y,
        width: 160,
        height: 48,
        label: payload.label || buttonDefaults.label,
        href: payload.href ?? buttonDefaults.href,
        openInNewTab: payload.openInNewTab ?? buttonDefaults.openInNewTab,
        rel: payload.rel ?? buttonDefaults.rel,
        ariaLabel: payload.ariaLabel ?? buttonDefaults.ariaLabel,
        disabled: payload.disabled ?? buttonDefaults.disabled,
        backgroundColor: payload.backgroundColor || buttonDefaults.backgroundColor,
        textColor: payload.textColor || buttonDefaults.textColor,
        borderColor: payload.borderColor || buttonDefaults.borderColor,
        borderWidth: payload.borderWidth ?? buttonDefaults.borderWidth,
        borderRadius: payload.borderRadius ?? buttonDefaults.borderRadius,
        fontFamily: payload.fontFamily || buttonDefaults.fontFamily,
        fontSize: payload.fontSize || buttonDefaults.fontSize,
        fontWeight: payload.fontWeight || buttonDefaults.fontWeight,
        textAlign: payload.textAlign || buttonDefaults.textAlign,
        letterSpacing: payload.letterSpacing ?? buttonDefaults.letterSpacing,
        textTransform: payload.textTransform ?? buttonDefaults.textTransform,
        textDecoration: payload.textDecoration ?? buttonDefaults.textDecoration,
        paddingX: payload.paddingX ?? buttonDefaults.paddingX,
        paddingY: payload.paddingY ?? buttonDefaults.paddingY,
        imageSrc: payload.imageSrc ?? buttonDefaults.imageSrc,
        imageFit: payload.imageFit || buttonDefaults.imageFit,
        hoverBackgroundColor: payload.hoverBackgroundColor ?? buttonDefaults.hoverBackgroundColor,
        hoverTextColor: payload.hoverTextColor ?? buttonDefaults.hoverTextColor,
        hoverBorderColor: payload.hoverBorderColor ?? buttonDefaults.hoverBorderColor,
        activeBackgroundColor: payload.activeBackgroundColor ?? buttonDefaults.activeBackgroundColor,
        activeTextColor: payload.activeTextColor ?? buttonDefaults.activeTextColor,
        activeBorderColor: payload.activeBorderColor ?? buttonDefaults.activeBorderColor,
        shadow: payload.shadow ?? buttonDefaults.shadow,
      });

      deselectAll();
      selectEntity(entity.id);

      console.log('[CanvasEntityEvents] Created button:', entity.id);
    },
    [enabled, createButton, selectEntity, deselectAll, buttonDefaults]
  );

  /** Handle entity:update event */
  const handleEntityUpdate = useCallback(
    (payload: { entityId: string; updates: Record<string, unknown> }) => {
      if (!enabled) return;
      updateEntity(payload.entityId, payload.updates);
      console.log('[CanvasEntityEvents] Updated entity:', payload.entityId);
    },
    [enabled, updateEntity]
  );

  /** Handle entity:delete event */
  const handleEntityDelete = useCallback(
    (payload: { entityId: string }) => {
      if (!enabled) return;
      removeEntity(payload.entityId);
      console.log('[CanvasEntityEvents] Deleted entity:', payload.entityId);
    },
    [enabled, removeEntity]
  );

  /** Handle entity:select event */
  const handleEntitySelect = useCallback(
    (payload: { entityId: string; additive?: boolean }) => {
      if (!enabled) return;
      selectEntity(payload.entityId, payload.additive);
      console.log('[CanvasEntityEvents] Selected entity:', payload.entityId);
    },
    [enabled, selectEntity]
  );

  // ============================================================================
  // Event Subscription
  // ============================================================================

  useEffect(() => {
    console.log('[CanvasEntityEvents] Effect running:', {
      hasEventBus: !!eventBus,
      eventBusId: eventBus?.id,
      enabled,
      canvasId,
    });

    if (!eventBus || !enabled) {
      console.log('[CanvasEntityEvents] Skipping subscription:', { hasEventBus: !!eventBus, enabled });
      return;
    }

    // Subscribe to canvas events using wildcard listener
    const unsubscribe = eventBus.on('*', (event) => {
      // Only process canvas-scoped events or events without scope that match our types
      const isCanvasEvent = event.scope === 'canvas' || event.type.startsWith('canvas:') || event.type.startsWith('entity:');
      if (!isCanvasEvent) return;

      switch (event.type) {
        case 'canvas:add-shape':
          console.log('[CanvasEntityEvents] Received canvas:add-shape event:', event.payload);
          handleAddShape(event.payload as ShapeEventPayload);
          break;
        case 'canvas:add-text':
          console.log('[CanvasEntityEvents] Received canvas:add-text event:', event.payload);
          handleAddText(event.payload as TextEventPayload);
          break;
        case 'canvas:add-image':
          console.log('[CanvasEntityEvents] Received canvas:add-image event:', event.payload);
          handleAddImage(event.payload as ImageEventPayload);
          break;
        case 'canvas:add-button':
          console.log('[CanvasEntityEvents] Received canvas:add-button event:', event.payload);
          handleAddButton(event.payload as ButtonEventPayload);
          break;
        case 'entity:update':
          handleEntityUpdate(event.payload as { entityId: string; updates: Record<string, unknown> });
          break;
        case 'entity:delete':
          handleEntityDelete(event.payload as { entityId: string });
          break;
        case 'entity:select':
          handleEntitySelect(event.payload as { entityId: string; additive?: boolean });
          break;
      }
    });

    console.log('[CanvasEntityEvents] ✅ Subscribed to canvas events for:', canvasId, 'EventBus:', eventBus.id);

    return () => {
      unsubscribe();
      console.log('[CanvasEntityEvents] Unsubscribed from canvas events');
    };
  }, [
    eventBus,
    enabled,
    canvasId,
    handleAddShape,
    handleAddText,
    handleAddImage,
    handleAddButton,
    handleEntityUpdate,
    handleEntityDelete,
    handleEntitySelect,
  ]);

  // ============================================================================
  // Return Values
  // ============================================================================

  return {
    // Expose handlers for direct calls (useful for testing or bypassing events)
    addShape: handleAddShape,
    addText: handleAddText,
    addImage: handleAddImage,
    addButton: handleAddButton,
    updateEntity: handleEntityUpdate,
    deleteEntity: handleEntityDelete,
    selectEntity: handleEntitySelect,
  };
}

export default useCanvasEntityEvents;
