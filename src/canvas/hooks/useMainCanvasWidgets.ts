/**
 * useMainCanvasWidgets
 * Widget CRUD operations and persistence for MainCanvas
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import type { WidgetInstance, WidgetResizeMode } from '../../types/domain';
import type { EventBus } from '../../runtime/EventBus';

export interface UseMainCanvasWidgetsOptions {
  canvasId: string;
  initialWidgets?: WidgetInstance[];
  autoSaveInterval?: number;
  onWidgetAdd?: (widget: WidgetInstance) => void;
  onWidgetRemove?: (widgetId: string) => void;
  eventBus?: EventBus | null;
}

export function useMainCanvasWidgets(options: UseMainCanvasWidgetsOptions) {
  const {
    canvasId,
    initialWidgets,
    autoSaveInterval = 30000,
    onWidgetAdd,
    onWidgetRemove,
    eventBus,
  } = options;

  const [widgets, setWidgets] = useState<WidgetInstance[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Track the last loaded widget IDs to prevent flickering from reference changes
  // This prevents re-setting widgets when initialWidgets is a new array with same content
  const lastLoadedWidgetIdsRef = useRef<string | null>(null);
  const hasLoadedInitialRef = useRef(false);

  const normalizeResizeMode = (mode?: WidgetResizeMode): WidgetResizeMode => {
    if (mode === 'crop') return 'layout';
    return mode || 'proportional';
  };

  const deriveScale = (width: number, contentWidth: number, existingScale?: number): number => {
    if (typeof existingScale === 'number' && !Number.isNaN(existingScale)) return existingScale;
    if (contentWidth <= 0) return 1;
    return width / contentWidth;
  };

  // Helper to normalize widgets with defaults
  const normalizeWidgets = useCallback((widgetList: WidgetInstance[]) => {
    return widgetList.map((w: WidgetInstance) => ({
      ...w,
      canvasId,
      position: w.position || { x: 100, y: 100 },
      width: w.width || 300,
      height: w.height || 200,
      scaleMode: w.scaleMode || 'contain',
      resizeMode: normalizeResizeMode(w.resizeMode),
      contentSize: w.contentSize || { width: w.width || 300, height: w.height || 200 },
      scale: deriveScale(
        w.width || 300,
        (w.contentSize?.width ?? w.width ?? 300),
        w.scale
      ),
    }));
  }, [canvasId]);

  // Load widgets from localStorage or initial prop
  // CRITICAL: Only re-run when widget IDs actually change, not just array reference
  // This prevents flickering in fullscreen preview mode where initialWidgets is
  // passed as a prop that gets recreated on each render
  useEffect(() => {
    if (initialWidgets && initialWidgets.length > 0) {
      // Create a stable key from widget IDs to compare
      const widgetIdsKey = initialWidgets.map(w => w.id).sort().join(',');

      // Skip if we've already loaded these exact widgets
      if (lastLoadedWidgetIdsRef.current === widgetIdsKey) {
        return;
      }

      lastLoadedWidgetIdsRef.current = widgetIdsKey;
      hasLoadedInitialRef.current = true;
      setWidgets(normalizeWidgets(initialWidgets));
      return;
    }

    // Only load from localStorage if we haven't loaded initial widgets
    // and haven't already loaded from storage for this canvas
    if (hasLoadedInitialRef.current) {
      return;
    }

    const key = `stickernest-canvas-${canvasId}`;
    const stored = localStorage.getItem(key);
    if (stored) {
      try {
        const data = JSON.parse(stored);
        if (data.widgets) {
          hasLoadedInitialRef.current = true;
          setWidgets(normalizeWidgets(data.widgets));
        }
      } catch (e) {
        console.error('[useMainCanvasWidgets] Failed to load:', e);
      }
    }
  }, [canvasId, initialWidgets, normalizeWidgets]);

  // Save function
  const saveCanvas = useCallback(async (properties?: Record<string, unknown>) => {
    const key = `stickernest-canvas-${canvasId}`;

    let existingData: Record<string, unknown> = {};
    try {
      const stored = localStorage.getItem(key);
      if (stored) existingData = JSON.parse(stored);
    } catch { /* Ignore */ }

    const data = {
      ...existingData,
      canvas: {
        ...(existingData.canvas as Record<string, unknown> || {}),
        id: canvasId,
        properties,
      },
      widgets,
    };

    localStorage.setItem(key, JSON.stringify(data));
    setHasUnsavedChanges(false);
  }, [canvasId, widgets]);

  // Auto-save
  useEffect(() => {
    if (!autoSaveInterval || !hasUnsavedChanges) return;
    const timer = setTimeout(() => saveCanvas(), autoSaveInterval);
    return () => clearTimeout(timer);
  }, [hasUnsavedChanges, autoSaveInterval, saveCanvas]);

  // Mark unsaved on widget change
  useEffect(() => setHasUnsavedChanges(true), [widgets]);

  // Listen for content size changes from widgets
  // When a widget reports its actual content size, update the widget's contentSize
  // This enables proper scaling to fit content within the widget frame
  useEffect(() => {
    if (!eventBus) return;

    const unsub = eventBus.on('widget:contentSizeChanged', (event) => {
      const { widgetInstanceId, contentSize } = event.payload as {
        widgetInstanceId: string;
        contentSize: { width: number; height: number };
      };

      setWidgets(prev => prev.map(w =>
        w.id === widgetInstanceId
          ? { ...w, contentSize }
          : w
      ));
    });

    return unsub;
  }, [eventBus]);

  // CRUD operations
  const addWidget = useCallback((data: Omit<WidgetInstance, 'id' | 'canvasId'>): string => {
    const id = `widget-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const contentSize = data.contentSize || { width: data.width, height: data.height };
    const widget: WidgetInstance = {
      ...data,
      id,
      canvasId,
      scaleMode: data.scaleMode || 'contain',
      resizeMode: normalizeResizeMode(data.resizeMode),
      contentSize,
      scale: deriveScale(data.width, contentSize.width, data.scale),
    };
    setWidgets(prev => [...prev, widget]);
    onWidgetAdd?.(widget);
    return id;
  }, [canvasId, onWidgetAdd]);

  /**
   * Add a widget with a specific ID (for paste/duplicate operations).
   * Unlike addWidget, this preserves the widget's existing ID.
   */
  const addWidgetWithId = useCallback((widget: WidgetInstance): string => {
    const contentSize = widget.contentSize || { width: widget.width, height: widget.height };
    const normalizedWidget: WidgetInstance = {
      ...widget,
      canvasId,
      scaleMode: widget.scaleMode || 'contain',
      resizeMode: normalizeResizeMode(widget.resizeMode),
      contentSize,
      scale: deriveScale(widget.width, contentSize.width, widget.scale),
    };
    setWidgets(prev => [...prev, normalizedWidget]);
    onWidgetAdd?.(normalizedWidget);
    return widget.id;
  }, [canvasId, onWidgetAdd]);

  const removeWidget = useCallback((widgetId: string) => {
    setWidgets(prev => prev.filter(w => w.id !== widgetId));
    setSelectedIds(prev => { const n = new Set(prev); n.delete(widgetId); return n; });
    onWidgetRemove?.(widgetId);
  }, [onWidgetRemove]);

  const updateWidget = useCallback((widgetId: string, updates: Partial<WidgetInstance>) => {
    setWidgets(prev => prev.map(w =>
      w.id === widgetId ? { ...w, ...updates } : w
    ));
    setHasUnsavedChanges(true);
  }, []);

  // Selection
  const handleSelect = useCallback((id: string, additive: boolean) => {
    setSelectedIds(prev => {
      const next = new Set(additive ? prev : []);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  const deselectAll = useCallback(() => setSelectedIds(new Set()), []);

  const selectMultiple = useCallback((ids: string[]) => {
    setSelectedIds(new Set(ids));
  }, []);

  /**
   * Send entity data to a widget's input port via the standard widget:input mechanism.
   * This is the generic way to send data to any widget that declares an input port.
   *
   * @param targetWidgetId - The instance ID of the target widget
   * @param portName - The input port name (e.g., 'entity.add')
   * @param value - The data to send to the port
   */
  const sendToWidgetInput = useCallback((
    targetWidgetId: string,
    portName: string,
    value: unknown
  ) => {
    if (!eventBus) {
      console.warn('[useMainCanvasWidgets] No eventBus available for sendToWidgetInput');
      return;
    }

    eventBus.emit({
      type: 'widget:input',
      scope: 'canvas',
      payload: {
        targetWidgetId,
        portName,
        value,
      },
    });

    console.log(`[useMainCanvasWidgets] Sent to ${targetWidgetId}:${portName}`, value);
  }, [eventBus]);

  /**
   * Convert a widget instance to entity data format for sending to other widgets.
   */
  const widgetToEntityData = useCallback((widget: WidgetInstance) => ({
    type: 'widget' as const,
    id: widget.id,
    widgetDefId: widget.widgetDefId,
    name: widget.name || widget.widgetDefId.split('.').pop() || 'Widget',
    width: widget.width,
    height: widget.height,
    position: { x: widget.position.x, y: widget.position.y },
    rotation: widget.rotation,
    opacity: widget.opacity,
    source: 'canvas' as const,
  }), []);

  return {
    widgets,
    setWidgets,
    selectedIds,
    setSelectedIds,
    hasUnsavedChanges,
    addWidget,
    addWidgetWithId,
    removeWidget,
    updateWidget,
    handleSelect,
    deselectAll,
    selectMultiple,
    saveCanvas,
    sendToWidgetInput,
    widgetToEntityData,
  };
}
