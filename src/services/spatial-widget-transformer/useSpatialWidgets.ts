/**
 * React Hook for Spatial Widget Transformer
 * ==========================================
 * Provides React integration for transforming 2D widgets to 3D
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  SpatialWidgetTransformer,
  SpatialWidget,
  SpatialWidgetConfig,
  WidgetRenderMode,
  getSpatialWidgetTransformer,
} from './SpatialWidgetTransformer';

// =============================================================================
// HOOK: useSpatialWidgets
// =============================================================================

export interface UseSpatialWidgetsReturn {
  // State
  widgets: SpatialWidget[];
  mode: WidgetRenderMode;

  // Actions
  createWidget: (
    id: string,
    type: string,
    config?: Partial<SpatialWidgetConfig>
  ) => SpatialWidget;
  getWidget: (id: string) => SpatialWidget | undefined;
  destroyWidget: (id: string) => boolean;
  setMode: (mode: WidgetRenderMode) => void;

  // Transform actions
  setWidgetPosition: (id: string, x: number, y: number, z: number) => void;
  setWidgetRotation: (id: string, x: number, y: number, z: number) => void;
  setWidgetScale: (id: string, x: number, y: number, z: number) => void;

  // Raw access
  transformer: SpatialWidgetTransformer;
}

export function useSpatialWidgets(): UseSpatialWidgetsReturn {
  const transformer = useRef(getSpatialWidgetTransformer());
  const [widgets, setWidgets] = useState<SpatialWidget[]>([]);
  const [mode, setModeState] = useState<WidgetRenderMode>('2d');

  // Sync widgets state
  useEffect(() => {
    const updateWidgets = () => {
      setWidgets(transformer.current.getAllWidgets());
    };

    const t = transformer.current;
    t.on('widget:created', updateWidgets);
    t.on('widget:destroyed', updateWidgets);
    t.on('mode:change', ({ mode }: { mode: WidgetRenderMode }) => {
      setModeState(mode);
    });

    // Initial sync
    updateWidgets();
    setModeState(t.getMode());

    return () => {
      t.off('widget:created', updateWidgets);
      t.off('widget:destroyed', updateWidgets);
    };
  }, []);

  // Actions
  const createWidget = useCallback(
    (id: string, type: string, config?: Partial<SpatialWidgetConfig>) => {
      return transformer.current.createWidget(id, type, config);
    },
    []
  );

  const getWidget = useCallback((id: string) => {
    return transformer.current.getWidget(id);
  }, []);

  const destroyWidget = useCallback((id: string) => {
    return transformer.current.destroyWidget(id);
  }, []);

  const setMode = useCallback((newMode: WidgetRenderMode) => {
    transformer.current.setMode(newMode);
  }, []);

  const setWidgetPosition = useCallback(
    (id: string, x: number, y: number, z: number) => {
      const widget = transformer.current.getWidget(id);
      if (widget) {
        widget.setPosition(x, y, z);
        transformer.current.emit('widget:transform', {
          id,
          transform: { position: [x, y, z] },
        });
      }
    },
    []
  );

  const setWidgetRotation = useCallback(
    (id: string, x: number, y: number, z: number) => {
      const widget = transformer.current.getWidget(id);
      if (widget) {
        widget.setRotation(x, y, z);
        transformer.current.emit('widget:transform', {
          id,
          transform: { rotation: [x, y, z] },
        });
      }
    },
    []
  );

  const setWidgetScale = useCallback(
    (id: string, x: number, y: number, z: number) => {
      const widget = transformer.current.getWidget(id);
      if (widget) {
        widget.setScale(x, y, z);
        transformer.current.emit('widget:transform', {
          id,
          transform: { scale: [x, y, z] },
        });
      }
    },
    []
  );

  return {
    widgets,
    mode,
    createWidget,
    getWidget,
    destroyWidget,
    setMode,
    setWidgetPosition,
    setWidgetRotation,
    setWidgetScale,
    transformer: transformer.current,
  };
}

// =============================================================================
// HOOK: useSpatialWidget (single widget)
// =============================================================================

export interface UseSpatialWidgetOptions {
  id: string;
  type: string;
  config?: Partial<SpatialWidgetConfig>;
  initialPosition?: [number, number, number];
  initialRotation?: [number, number, number];
  autoCreate?: boolean;
}

export interface UseSpatialWidgetReturn {
  widget: SpatialWidget | null;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  setPosition: (x: number, y: number, z: number) => void;
  setRotation: (x: number, y: number, z: number) => void;
  setScale: (x: number, y: number, z: number) => void;
  bindDomRef: (element: HTMLElement | null) => void;
}

export function useSpatialWidget(
  options: UseSpatialWidgetOptions
): UseSpatialWidgetReturn {
  const transformer = useRef(getSpatialWidgetTransformer());
  const [widget, setWidget] = useState<SpatialWidget | null>(null);
  const [position, setPositionState] = useState<[number, number, number]>(
    options.initialPosition || [0, 1.5, -1]
  );
  const [rotation, setRotationState] = useState<[number, number, number]>(
    options.initialRotation || [0, 0, 0]
  );
  const [scale, setScaleState] = useState<[number, number, number]>([1, 1, 1]);

  // Create or get widget
  useEffect(() => {
    const { id, type, config, autoCreate = true } = options;

    let w = transformer.current.getWidget(id);
    if (!w && autoCreate) {
      w = transformer.current.createWidget(id, type, config);
      if (options.initialPosition) {
        w.setPosition(...options.initialPosition);
      }
      if (options.initialRotation) {
        w.setRotation(...options.initialRotation);
      }
    }

    setWidget(w || null);

    if (w) {
      setPositionState(w.position);
      setRotationState(w.rotation);
      setScaleState(w.scale);
    }

    // Listen for transforms
    const handleTransform = ({
      id: widgetId,
      transform,
    }: {
      id: string;
      transform: {
        position?: [number, number, number];
        rotation?: [number, number, number];
        scale?: [number, number, number];
      };
    }) => {
      if (widgetId !== id) return;
      if (transform.position) setPositionState(transform.position);
      if (transform.rotation) setRotationState(transform.rotation);
      if (transform.scale) setScaleState(transform.scale);
    };

    transformer.current.on('widget:transform', handleTransform);

    return () => {
      transformer.current.off('widget:transform', handleTransform);
    };
  }, [options.id, options.type, options.autoCreate]);

  // Actions
  const setPosition = useCallback(
    (x: number, y: number, z: number) => {
      if (widget) {
        widget.setPosition(x, y, z);
        setPositionState([x, y, z]);
      }
    },
    [widget]
  );

  const setRotation = useCallback(
    (x: number, y: number, z: number) => {
      if (widget) {
        widget.setRotation(x, y, z);
        setRotationState([x, y, z]);
      }
    },
    [widget]
  );

  const setScale = useCallback(
    (x: number, y: number, z: number) => {
      if (widget) {
        widget.setScale(x, y, z);
        setScaleState([x, y, z]);
      }
    },
    [widget]
  );

  const bindDomRef = useCallback(
    (element: HTMLElement | null) => {
      if (widget && element) {
        widget.bindDomElement(element);
      } else if (widget) {
        widget.unbindDomElement();
      }
    },
    [widget]
  );

  return {
    widget,
    position,
    rotation,
    scale,
    setPosition,
    setRotation,
    setScale,
    bindDomRef,
  };
}

// =============================================================================
// HOOK: useSpatialMode
// =============================================================================

export function useSpatialMode() {
  const transformer = useRef(getSpatialWidgetTransformer());
  const [mode, setModeState] = useState<WidgetRenderMode>(
    transformer.current.getMode()
  );

  useEffect(() => {
    const handleModeChange = ({ mode }: { mode: WidgetRenderMode }) => {
      setModeState(mode);
    };

    transformer.current.on('mode:change', handleModeChange);
    return () => {
      transformer.current.off('mode:change', handleModeChange);
    };
  }, []);

  const setMode = useCallback((newMode: WidgetRenderMode) => {
    transformer.current.setMode(newMode);
  }, []);

  const toggle = useCallback(() => {
    const current = transformer.current.getMode();
    const next = current === '2d' ? '3d' : '2d';
    transformer.current.setMode(next);
  }, []);

  return {
    mode,
    setMode,
    toggle,
    is2D: mode === '2d',
    is3D: mode === '3d',
    isHybrid: mode === 'hybrid',
  };
}
