/**
 * StickerNest v2 - Stable Widget Runtime API
 *
 * This module defines the OFFICIAL, STABLE API contract for all widgets.
 * All widgets (built-in, AI-generated, third-party) must use this API.
 *
 * VERSION: 1.0.0
 *
 * @module WidgetAPI
 */

// Re-export types from extracted modules
export {
  WIDGET_API_VERSION,
  type ParentToWidgetMessageType,
  type WidgetToParentMessageType,
  type ParentToWidgetMessage,
  type WidgetToParentMessage,
  type LifecycleEventType,
  type LifecycleEvent,
  type ResizeEventData,
  type LifecycleHandler,
  type WidgetInitContext
} from './WidgetAPITypes';

export {
  type CapabilityAccessLevel,
  type StorageCapability,
  type NetworkCapability,
  type NetworkFetchOptions,
  type NetworkResponse,
  type SettingsCapability,
  type CanvasCapability,
  type WidgetCapabilities
} from './WidgetCapabilityTypes';

export {
  WidgetAPIHost,
  type WidgetAPIHostConfig
} from './WidgetAPIHost';

// Re-export the IWidgetAPI interface
export type { IWidgetAPI } from './WidgetAPIInterface';

// Import for local use
import { WIDGET_API_VERSION } from './WidgetAPITypes';

// ============================================================================
// WIDGET SDK SCRIPT GENERATOR
// ============================================================================

/**
 * Generates the widget-side SDK script that is injected into widget iframes.
 * This creates the window.WidgetAPI object that widgets use.
 *
 * NOTE: This is a self-contained script template that must remain as a single
 * string to be injected into iframe contexts. Do not split this function.
 */
export function generateWidgetSDKScript(instanceId: string, assetBaseUrl: string): string {
  return `
(function() {
  'use strict';

  const WIDGET_API_VERSION = '${WIDGET_API_VERSION}';
  const instanceId = '${instanceId}';
  const assetBaseUrl = '${assetBaseUrl}';

  // Internal state
  let widgetState = {};
  let isInitialized = false;
  let initContext = null;
  const availableCapabilities = new Set();

  // Event handlers
  const lifecycleHandlers = {
    mount: new Set(),
    destroy: new Set(),
    resize: new Set(),
    'visibility-change': new Set(),
    focus: new Set(),
    blur: new Set()
  };
  const eventHandlers = new Map();
  const inputHandlers = new Map();
  const stateChangeHandlers = new Set();

  // Pending capability requests
  const pendingCapabilityRequests = new Map();
  let capabilityRequestId = 0;

  // Pending API requests
  const pendingApiRequests = new Map();
  let apiRequestId = 0;

  // Post message to parent
  function postToParent(type, payload) {
    const message = {
      type: type,
      instanceId: instanceId,
      payload: payload,
      timestamp: Date.now()
    };
    console.log('[WidgetAPI] 📨 postToParent:', { type: type, hasParent: window.parent !== window });
    window.parent.postMessage(message, '*');
  }

  // Create unsubscribe function
  function createUnsub(set, handler) {
    return function() {
      set.delete(handler);
    };
  }

  // Deep clone utility
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  // Storage capability implementation
  const storageCapability = {
    get: function(key) {
      return new Promise(function(resolve) {
        const reqId = ++capabilityRequestId;
        pendingCapabilityRequests.set(reqId, resolve);
        postToParent('CAPABILITY_REQUEST', {
          capability: 'storage',
          action: 'get',
          requestId: reqId,
          params: { key: key }
        });
      });
    },
    set: function(key, value) {
      return new Promise(function(resolve) {
        const reqId = ++capabilityRequestId;
        pendingCapabilityRequests.set(reqId, resolve);
        postToParent('CAPABILITY_REQUEST', {
          capability: 'storage',
          action: 'set',
          requestId: reqId,
          params: { key: key, value: value }
        });
      });
    },
    remove: function(key) {
      return new Promise(function(resolve) {
        const reqId = ++capabilityRequestId;
        pendingCapabilityRequests.set(reqId, resolve);
        postToParent('CAPABILITY_REQUEST', {
          capability: 'storage',
          action: 'remove',
          requestId: reqId,
          params: { key: key }
        });
      });
    },
    keys: function() {
      return new Promise(function(resolve) {
        const reqId = ++capabilityRequestId;
        pendingCapabilityRequests.set(reqId, resolve);
        postToParent('CAPABILITY_REQUEST', {
          capability: 'storage',
          action: 'keys',
          requestId: reqId,
          params: {}
        });
      });
    },
    clear: function() {
      return new Promise(function(resolve) {
        const reqId = ++capabilityRequestId;
        pendingCapabilityRequests.set(reqId, resolve);
        postToParent('CAPABILITY_REQUEST', {
          capability: 'storage',
          action: 'clear',
          requestId: reqId,
          params: {}
        });
      });
    }
  };

  // Settings capability implementation
  let currentSettings = {};
  const settingsChangeHandlers = new Set();

  const settingsCapability = {
    getAll: function() {
      return deepClone(currentSettings);
    },
    get: function(key) {
      return currentSettings[key];
    },
    set: function(key, value) {
      currentSettings[key] = value;
      postToParent('STATE_PATCH', { settings: currentSettings });
    },
    onChange: function(handler) {
      settingsChangeHandlers.add(handler);
      return function() { settingsChangeHandlers.delete(handler); };
    }
  };

  // Canvas capability implementation
  let canvasInfo = { width: 1920, height: 1080, mode: 'view', zoom: 1, theme: 'dark' };
  const canvasModeHandlers = new Set();

  const canvasCapability = {
    getSize: function() { return { width: canvasInfo.width, height: canvasInfo.height }; },
    getMode: function() { return canvasInfo.mode; },
    getZoom: function() { return canvasInfo.zoom; },
    getTheme: function() { return canvasInfo.theme; },
    onModeChange: function(handler) {
      canvasModeHandlers.add(handler);
      return function() { canvasModeHandlers.delete(handler); };
    }
  };

  // Network capability implementation
  let isOnline = navigator.onLine;
  const networkStatusHandlers = new Set();

  window.addEventListener('online', function() {
    isOnline = true;
    networkStatusHandlers.forEach(function(h) { try { h(true); } catch(e) {} });
  });
  window.addEventListener('offline', function() {
    isOnline = false;
    networkStatusHandlers.forEach(function(h) { try { h(false); } catch(e) {} });
  });

  const networkCapability = {
    fetch: function(url, options) {
      return new Promise(function(resolve, reject) {
        const reqId = ++capabilityRequestId;
        pendingCapabilityRequests.set(reqId, function(result) {
          if (result.error) {
            reject(new Error(result.error));
          } else {
            resolve(result);
          }
        });
        postToParent('CAPABILITY_REQUEST', {
          capability: 'network',
          action: 'fetch',
          requestId: reqId,
          params: { url: url, options: options || {} }
        });
      });
    },
    isOnline: function() { return isOnline; },
    onStatusChange: function(handler) {
      networkStatusHandlers.add(handler);
      return function() { networkStatusHandlers.delete(handler); };
    }
  };

  // WidgetAPI implementation
  window.WidgetAPI = {
    version: WIDGET_API_VERSION,
    instanceId: instanceId,

    // Lifecycle
    onMount: function(handler) {
      lifecycleHandlers.mount.add(handler);
      if (isInitialized && initContext) {
        try { handler(initContext); } catch(e) { window.WidgetAPI.error('onMount handler error', e); }
      }
      return createUnsub(lifecycleHandlers.mount, handler);
    },

    onDestroy: function(handler) {
      lifecycleHandlers.destroy.add(handler);
      return createUnsub(lifecycleHandlers.destroy, handler);
    },

    onResize: function(handler) {
      lifecycleHandlers.resize.add(handler);
      return createUnsub(lifecycleHandlers.resize, handler);
    },

    // Events
    onEvent: function(type, handler) {
      if (!eventHandlers.has(type)) {
        eventHandlers.set(type, new Set());
      }
      eventHandlers.get(type).add(handler);
      return function() {
        const handlers = eventHandlers.get(type);
        if (handlers) handlers.delete(handler);
      };
    },

    on: function(type, handler) {
      if (!eventHandlers.has(type)) {
        eventHandlers.set(type, new Set());
      }
      eventHandlers.get(type).add(handler);
      return function() {
        const handlers = eventHandlers.get(type);
        if (handlers) handlers.delete(handler);
      };
    },

    emitEvent: function(event) {
      postToParent('EVENT', event);
    },

    emit: function(type, payload, scope) {
      console.log('[WidgetAPI] 📤 emit() called:', { type: type, payload: payload, scope: scope || 'canvas' });
      postToParent('EVENT', {
        type: type,
        payload: payload,
        scope: scope || 'canvas'
      });
    },

    // Pipeline I/O
    emitOutput: function(portName, value) {
      postToParent('OUTPUT', {
        portName: portName,
        value: value
      });
    },

    onInput: function(portName, handler) {
      if (!inputHandlers.has(portName)) {
        inputHandlers.set(portName, new Set());
      }
      inputHandlers.get(portName).add(handler);
      return function() {
        const handlers = inputHandlers.get(portName);
        if (handlers) handlers.delete(handler);
      };
    },

    // State
    getState: function() {
      return deepClone(widgetState);
    },

    setState: function(patch) {
      widgetState = Object.assign({}, widgetState, patch);
      postToParent('STATE_PATCH', patch);
      stateChangeHandlers.forEach(function(h) { try { h(widgetState); } catch(e) {} });
    },

    replaceState: function(newState) {
      widgetState = deepClone(newState);
      postToParent('STATE_PATCH', { __replace__: true, state: newState });
      stateChangeHandlers.forEach(function(h) { try { h(widgetState); } catch(e) {} });
    },

    onStateChange: function(handler) {
      stateChangeHandlers.add(handler);
      return function() { stateChangeHandlers.delete(handler); };
    },

    // Assets
    getAssetUrl: function(path) {
      if (path.startsWith('http://') || path.startsWith('https://') ||
          path.startsWith('blob:') || path.startsWith('data:')) {
        return path;
      }
      return assetBaseUrl + '/' + path;
    },

    // Capabilities
    getStorage: function() {
      return availableCapabilities.has('storage') ? storageCapability : null;
    },

    getNetwork: function() {
      return availableCapabilities.has('network') ? networkCapability : null;
    },

    getSettings: function() {
      return availableCapabilities.has('settings') ? settingsCapability : null;
    },

    getCanvas: function() {
      return availableCapabilities.has('canvas') ? canvasCapability : null;
    },

    hasCapability: function(name) {
      return availableCapabilities.has(name);
    },

    // Canvas requests
    requestMove: function(x, y) {
      postToParent('CANVAS_REQUEST', { action: 'move', x: x, y: y });
    },

    requestResize: function(width, height) {
      postToParent('CANVAS_REQUEST', { action: 'resize', width: width, height: height });
    },

    requestBringToFront: function() {
      postToParent('CANVAS_REQUEST', { action: 'bringToFront' });
    },

    requestClose: function() {
      postToParent('CANVAS_REQUEST', { action: 'close' });
    },

    // ========== Canvas Appearance API ==========
    // These methods allow widgets to read and modify the canvas appearance
    // Requires appropriate canvas capabilities in widget manifest

    /**
     * Get the current canvas appearance state
     * @returns Promise resolving to the canvas appearance state
     */
    getCanvasAppearance: function() {
      return window.WidgetAPI.request('canvas:get', {});
    },

    /**
     * Get a specific canvas appearance property
     * @param property - 'glass' | 'border' | 'grid' | 'background' | 'colors' | 'mask'
     */
    getCanvasProperty: function(property) {
      return window.WidgetAPI.request('canvas:get', { property: property });
    },

    /**
     * Get the computed canvas style (CSS properties)
     */
    getCanvasStyle: function() {
      return window.WidgetAPI.request('canvas:style', {});
    },

    /**
     * Set canvas background color
     * @param color - CSS color string (e.g., '#ff0000', 'rgba(255,0,0,0.5)')
     */
    setCanvasBackgroundColor: function(color) {
      return window.WidgetAPI.request('canvas:background:color', { color: color });
    },

    /**
     * Set canvas background image
     * @param url - Image URL (or null/undefined to remove)
     * @param options - { opacity?: number, blur?: number, fixed?: boolean }
     */
    setCanvasBackgroundImage: function(url, options) {
      var opts = options || {};
      return window.WidgetAPI.request('canvas:background:image', {
        url: url,
        opacity: opts.opacity,
        blur: opts.blur,
        fixed: opts.fixed
      });
    },

    /**
     * Set canvas background gradient
     * @param startColor - Gradient start color
     * @param endColor - Gradient end color
     * @param angle - Gradient angle in degrees (default: 135)
     */
    setCanvasBackgroundGradient: function(startColor, endColor, angle) {
      return window.WidgetAPI.request('canvas:background:gradient', {
        start: startColor,
        end: endColor,
        angle: angle
      });
    },

    /**
     * Set canvas background settings (bulk)
     * @param settings - Partial BackgroundSettings object
     */
    setCanvasBackground: function(settings) {
      return window.WidgetAPI.request('canvas:background', settings);
    },

    /**
     * Set glassmorphism settings
     * @param settings - { enabled?: boolean, blur?: number, opacity?: number, tint?: string, saturation?: number }
     */
    setCanvasGlass: function(settings) {
      return window.WidgetAPI.request('canvas:glass', settings);
    },

    /**
     * Toggle glassmorphism effect
     */
    toggleCanvasGlass: function() {
      return window.WidgetAPI.request('canvas:glass:toggle', {});
    },

    /**
     * Set glassmorphism blur level
     * @param blur - Blur amount in pixels (0-40)
     */
    setCanvasGlassBlur: function(blur) {
      return window.WidgetAPI.request('canvas:glass:blur', { blur: blur });
    },

    /**
     * Set canvas border settings
     * @param settings - { enabled?: boolean, width?: number, color?: string, style?: string, radius?: number }
     */
    setCanvasBorder: function(settings) {
      return window.WidgetAPI.request('canvas:border', settings);
    },

    /**
     * Toggle canvas border
     */
    toggleCanvasBorder: function() {
      return window.WidgetAPI.request('canvas:border:toggle', {});
    },

    /**
     * Set canvas border radius
     * @param radius - Border radius in pixels
     */
    setCanvasBorderRadius: function(radius) {
      return window.WidgetAPI.request('canvas:border:radius', { radius: radius });
    },

    /**
     * Set canvas grid settings
     * @param settings - { showGrid?: boolean, gridType?: string, gridSize?: number, etc. }
     */
    setCanvasGrid: function(settings) {
      return window.WidgetAPI.request('canvas:grid', settings);
    },

    /**
     * Toggle canvas grid visibility
     */
    toggleCanvasGrid: function() {
      return window.WidgetAPI.request('canvas:grid:toggle', {});
    },

    /**
     * Toggle snap-to-grid
     */
    toggleCanvasSnap: function() {
      return window.WidgetAPI.request('canvas:grid:snap', {});
    },

    /**
     * Set grid type
     * @param type - 'regular' | 'isometric'
     */
    setCanvasGridType: function(type) {
      return window.WidgetAPI.request('canvas:grid:type', { type: type });
    },

    /**
     * Set canvas mask overlay settings
     * @param settings - { enabled?: boolean, color?: string, opacity?: number, blur?: number }
     */
    setCanvasMask: function(settings) {
      return window.WidgetAPI.request('canvas:mask', settings);
    },

    /**
     * Toggle canvas mask overlay
     */
    toggleCanvasMask: function() {
      return window.WidgetAPI.request('canvas:mask:toggle', {});
    },

    /**
     * Set accent color
     * @param color - CSS color string
     */
    setCanvasAccentColor: function(color) {
      return window.WidgetAPI.request('canvas:colors:accent', { color: color });
    },

    /**
     * Set multiple canvas appearance properties at once (requires canvas:full capability)
     * @param settings - { glass?: ..., border?: ..., grid?: ..., background?: ..., colors?: ..., mask?: ... }
     */
    setCanvasAppearance: function(settings) {
      return window.WidgetAPI.request('canvas:set', settings);
    },

    /**
     * Reset canvas appearance to defaults (requires canvas:full capability)
     */
    resetCanvasAppearance: function() {
      return window.WidgetAPI.request('canvas:reset', {});
    },

    /**
     * Set canvas opacity settings
     * @param settings - { canvasOpacity?: number, contentOpacity?: number } (0-100)
     */
    setCanvasOpacity: function(settings) {
      return window.WidgetAPI.request('canvas:opacity', settings);
    },

    /**
     * Set the overall canvas opacity
     * @param opacity - Opacity value (0-100)
     */
    setCanvasBackgroundOpacity: function(opacity) {
      return window.WidgetAPI.request('canvas:opacity:canvas', { opacity: opacity });
    },

    /**
     * Set the opacity of content/widgets on the canvas
     * @param opacity - Opacity value (0-100)
     */
    setCanvasContentOpacity: function(opacity) {
      return window.WidgetAPI.request('canvas:opacity:content', { opacity: opacity });
    },

    // ========== End Canvas Appearance API ==========

    // ========== V5 Canvas Hierarchy API ==========
    // These methods allow widgets to interact with the canvas hierarchy
    // (Canvas as Node architecture)

    /**
     * Get the parent canvas of the current widget's canvas
     * @returns Promise<{ parentCanvasId: string | null, canvasId: string }>
     */
    getParentCanvas: function() {
      return window.WidgetAPI.request('canvas:hierarchy:getParent', {});
    },

    /**
     * Get the full path from root to the current canvas
     * @returns Promise<{ path: string[], currentCanvasId: string }>
     */
    getCanvasPath: function() {
      return window.WidgetAPI.request('canvas:hierarchy:getPath', {});
    },

    /**
     * Get the current canvas information
     * @returns Promise<{ canvasId, canvasName, parentCanvasId, width, height, zoom, pan, theme, background }>
     */
    getCurrentCanvas: function() {
      return window.WidgetAPI.request('canvas:hierarchy:getCurrent', {});
    },

    /**
     * Check if the widget is in a nested canvas
     * @returns Promise<{ isNested: boolean, depth: number }>
     */
    isNestedCanvas: function() {
      return window.WidgetAPI.request('canvas:hierarchy:isNested', {});
    },

    /**
     * Request navigation into a child canvas
     * @param canvasId - The canvas ID to enter
     * @param transition - 'zoom' | 'replace' | 'overlay' (default: 'zoom')
     */
    enterCanvas: function(canvasId, transition) {
      return window.WidgetAPI.request('canvas:navigate:enter', {
        canvasId: canvasId,
        transition: transition || 'zoom'
      });
    },

    /**
     * Request navigation back to parent canvas
     * @param levels - How many levels to go back (default: 1)
     */
    exitCanvas: function(levels) {
      return window.WidgetAPI.request('canvas:navigate:exit', {
        levels: levels || 1
      });
    },

    /**
     * Request navigation to a specific canvas by ID
     * @param canvasId - The target canvas ID
     */
    gotoCanvas: function(canvasId) {
      return window.WidgetAPI.request('canvas:navigate:goto', {
        canvasId: canvasId
      });
    },

    /**
     * Set the parent canvas background (via implicit port connection)
     * @param value - Color string or background settings
     */
    setParentBackground: function(value) {
      return window.WidgetAPI.request('canvas:hierarchy:setBackground', {
        value: value
      });
    },

    /**
     * Set the parent canvas theme (via implicit port connection)
     * @param theme - 'light' | 'dark' | 'system'
     */
    setParentTheme: function(theme) {
      return window.WidgetAPI.request('canvas:hierarchy:setTheme', {
        value: theme
      });
    },

    /**
     * Set the parent canvas zoom (via implicit port connection)
     * @param zoom - Zoom level (1 = 100%)
     */
    setParentZoom: function(zoom) {
      return window.WidgetAPI.request('canvas:hierarchy:setZoom', {
        value: zoom
      });
    },

    /**
     * Set the parent canvas pan position (via implicit port connection)
     * @param x - Pan X offset
     * @param y - Pan Y offset
     */
    setParentPan: function(x, y) {
      return window.WidgetAPI.request('canvas:hierarchy:setPan', {
        value: { x: x, y: y }
      });
    },

    /**
     * Listen for canvas enter events (when user navigates into a canvas)
     * @param handler - Callback function receiving { canvasId, canvasName }
     */
    onCanvasEnter: function(handler) {
      return window.WidgetAPI.onEvent('canvas:enter', handler);
    },

    /**
     * Listen for canvas exit events (when user navigates out of a canvas)
     * @param handler - Callback function receiving { canvasId }
     */
    onCanvasExit: function(handler) {
      return window.WidgetAPI.onEvent('canvas:exit', handler);
    },

    // ========== End V5 Canvas Hierarchy API ==========

    reportContentSize: function(width, height) {
      postToParent('CONTENT_SIZE', { width: width, height: height });
    },

    autoReportContentSize: function() {
      requestAnimationFrame(function() {
        var body = document.body;
        var html = document.documentElement;

        var contentWidth = Math.max(
          body.scrollWidth || 0,
          body.offsetWidth || 0,
          html.scrollWidth || 0,
          html.offsetWidth || 0
        );
        var contentHeight = Math.max(
          body.scrollHeight || 0,
          body.offsetHeight || 0,
          html.scrollHeight || 0,
          html.offsetHeight || 0
        );

        function scanElement(el, depth) {
          if (depth > 50) return;
          if (!el || el.nodeType !== 1) return;

          var tagName = el.tagName && el.tagName.toLowerCase();
          if (tagName === 'script' || tagName === 'style' || tagName === 'noscript') return;

          var style = window.getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') return;

          var rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            var right = Math.ceil(rect.right);
            var bottom = Math.ceil(rect.bottom);
            if (right > contentWidth) contentWidth = right;
            if (bottom > contentHeight) contentHeight = bottom;
          }

          var children = el.children;
          for (var i = 0; i < children.length; i++) {
            scanElement(children[i], depth + 1);
          }
        }

        scanElement(body, 0);

        var widgetRoot = document.getElementById('widget-root');
        if (widgetRoot) {
          scanElement(widgetRoot, 0);
        }

        console.log('[WidgetAPI] autoReportContentSize measured:', {
          contentWidth: contentWidth,
          contentHeight: contentHeight,
          bodyScroll: body.scrollWidth + 'x' + body.scrollHeight,
          bodyOffset: body.offsetWidth + 'x' + body.offsetHeight,
          htmlScroll: html.scrollWidth + 'x' + html.scrollHeight
        });

        if (contentWidth > 10 && contentHeight > 10) {
          console.log('[WidgetAPI] Reporting content size:', contentWidth + 'x' + contentHeight);
          postToParent('CONTENT_SIZE', { width: contentWidth, height: contentHeight });
        }
      });
    },

    // Debug logging
    log: function(msg, data) {
      postToParent('DEBUG_LOG', { level: 'log', message: msg, data: data, timestamp: Date.now() });
    },
    info: function(msg, data) {
      postToParent('DEBUG_LOG', { level: 'info', message: msg, data: data, timestamp: Date.now() });
    },
    warn: function(msg, data) {
      postToParent('DEBUG_LOG', { level: 'warn', message: msg, data: data, timestamp: Date.now() });
    },
    error: function(msg, data) {
      postToParent('DEBUG_LOG', { level: 'error', message: msg, data: data, timestamp: Date.now() });
    },

    debugLog: function(msg, data) {
      postToParent('DEBUG_LOG', { level: 'log', message: msg, data: data, timestamp: Date.now() });
    },

    request: function(action, data) {
      return new Promise(function(resolve, reject) {
        const reqId = 'req-' + (++apiRequestId) + '-' + Date.now();

        const timeoutId = setTimeout(function() {
          if (pendingApiRequests.has(reqId)) {
            pendingApiRequests.delete(reqId);
            reject(new Error('Request timeout: ' + action));
          }
        }, 30000);

        pendingApiRequests.set(reqId, { resolve: resolve, reject: reject, timeoutId: timeoutId });

        postToParent('REQUEST', {
          requestId: reqId,
          action: action,
          data: data || {}
        });
      });
    },

    // ==================
    // History API
    // ==================

    /**
     * Record a state change as an undoable action
     * @param description - Human-readable description of the change
     * @param beforeState - State before the change
     * @param afterState - State after the change
     */
    recordStateChange: function(description, beforeState, afterState) {
      postToParent('HISTORY_RECORD', {
        description: description,
        beforeState: beforeState,
        afterState: afterState
      });
    },

    /**
     * Start a history group (batch operation)
     * All state changes until endHistoryGroup() will be grouped as one undoable action
     * @param name - Name for the grouped operation
     */
    beginHistoryGroup: function(name) {
      postToParent('HISTORY_GROUP_START', { name: name });
    },

    /**
     * End the current history group
     */
    endHistoryGroup: function() {
      postToParent('HISTORY_GROUP_END', {});
    },

    /**
     * Check if undo is available (async)
     */
    canUndo: function() {
      return new Promise(function(resolve) {
        const reqId = ++apiRequestId;
        pendingApiRequests.set(reqId, {
          resolve: resolve,
          reject: function() { resolve(false); },
          timeoutId: setTimeout(function() { resolve(false); }, 1000)
        });
        postToParent('HISTORY_QUERY', { query: 'canUndo', requestId: reqId });
      });
    },

    /**
     * Check if redo is available (async)
     */
    canRedo: function() {
      return new Promise(function(resolve) {
        const reqId = ++apiRequestId;
        pendingApiRequests.set(reqId, {
          resolve: resolve,
          reject: function() { resolve(false); },
          timeoutId: setTimeout(function() { resolve(false); }, 1000)
        });
        postToParent('HISTORY_QUERY', { query: 'canRedo', requestId: reqId });
      });
    },

    // ==================
    // Spawn API
    // ==================

    /**
     * Spawn a new widget/node in the scene.
     * Requires 'canSpawn' capability in manifest declaring allowed templates.
     *
     * @param options - Spawn options
     * @param options.templateId - Use existing widget template from library
     * @param options.manifestId - Or specify manifest ID directly
     * @param options.position - Position for the spawned node {x, y}
     * @param options.parentId - Parent node ID (default: scene root)
     * @param options.initialState - Initial state to apply to the spawned widget
     * @param options.name - Optional name override for the spawned node
     * @param options.tags - Optional tags to apply to the spawned node
     * @returns Promise resolving to spawn response {success, nodeId?, error?, metadata?}
     *
     * @example
     * // Spawn an enemy at position (100, 200)
     * const result = await WidgetAPI.spawn({
     *   templateId: 'enemy',
     *   position: { x: 100, y: 200 },
     *   initialState: { health: 100, type: 'goblin' }
     * });
     *
     * if (result.success) {
     *   console.log('Spawned enemy with ID:', result.nodeId);
     * } else {
     *   console.error('Spawn failed:', result.error);
     * }
     */
    spawn: function(options) {
      return new Promise(function(resolve, reject) {
        const reqId = ++apiRequestId;
        const timeoutId = setTimeout(function() {
          if (pendingApiRequests.has(reqId)) {
            pendingApiRequests.delete(reqId);
            resolve({ success: false, error: 'Spawn request timeout' });
          }
        }, 30000);

        pendingApiRequests.set(reqId, {
          resolve: function(response) {
            resolve(response);
          },
          reject: function(err) {
            resolve({ success: false, error: String(err) });
          },
          timeoutId: timeoutId
        });

        postToParent('SPAWN_REQUEST', {
          command: {
            type: 'node:spawn',
            templateId: options.templateId,
            manifestId: options.manifestId,
            position: options.position,
            parentId: options.parentId,
            initialState: options.initialState,
            name: options.name,
            tags: options.tags
          },
          requestId: reqId
        });
      });
    },

    /**
     * Spawn multiple widgets at once.
     * Each spawn is processed independently.
     *
     * @param spawns - Array of spawn options (same as spawn())
     * @returns Promise resolving to array of spawn responses
     */
    spawnMany: function(spawns) {
      return Promise.all(spawns.map(function(options) {
        return window.WidgetAPI.spawn(options);
      }));
    },

    // ==================
    // Social API Namespace
    // ==================

    /**
     * Social API for accessing user data, activity feeds, presence, and more.
     * All methods return Promises and use the host request system.
     */
    social: {
      /**
       * Get the currently authenticated user
       * @returns Promise<{ id, username, displayName, avatarUrl } | null>
       */
      getCurrentUser: function() {
        return window.WidgetAPI.request('social:getCurrentUser', {});
      },

      /**
       * Get followers of a user
       * @param userId - User ID (defaults to current user if not provided)
       * @returns Promise<Array<{ id, username, displayName, avatarUrl, bio, followedAt }>>
       */
      getFollowers: function(userId) {
        return window.WidgetAPI.request('social:getFollowers', { userId: userId });
      },

      /**
       * Get users that a user is following
       * @param userId - User ID (defaults to current user if not provided)
       * @returns Promise<Array<{ id, username, displayName, avatarUrl, bio, followedAt }>>
       */
      getFollowing: function(userId) {
        return window.WidgetAPI.request('social:getFollowing', { userId: userId });
      },

      /**
       * Check if current user is following a specific user
       * @param userId - User ID to check
       * @returns Promise<boolean>
       */
      isFollowing: function(userId) {
        return window.WidgetAPI.request('social:isFollowing', { userId: userId });
      },

      /**
       * Get follower and following counts for a user
       * @param userId - User ID (defaults to current user if not provided)
       * @returns Promise<{ followers: number, following: number }>
       */
      getFollowCounts: function(userId) {
        return window.WidgetAPI.request('social:getFollowCounts', { userId: userId });
      },

      /**
       * Get activity feed
       * @param type - Feed type: 'global', 'friends', or 'user'
       * @param options - { limit?: number, offset?: number, objectType?: string }
       * @returns Promise<Array<Activity>>
       */
      getActivityFeed: function(type, options) {
        return window.WidgetAPI.request('social:getActivityFeed', {
          feedType: type,
          limit: options && options.limit,
          offset: options && options.offset,
          objectType: options && options.objectType
        });
      },

      /**
       * Get list of online users on a canvas
       * @param canvasId - Canvas ID (defaults to current canvas if not provided)
       * @returns Promise<Array<string>> - Array of user IDs
       */
      getOnlineUsers: function(canvasId) {
        return window.WidgetAPI.request('social:getOnlineUsers', { canvasId: canvasId });
      },

      /**
       * Check if a specific user is online
       * @param userId - User ID to check
       * @returns Promise<boolean>
       */
      isUserOnline: function(userId) {
        return window.WidgetAPI.request('social:isUserOnline', { userId: userId });
      },

      /**
       * Get collaborators on a canvas
       * @param canvasId - Canvas ID
       * @returns Promise<Array<{ userId, username, displayName, avatarUrl, role, isOnline, cursor }>>
       */
      getCanvasCollaborators: function(canvasId) {
        return window.WidgetAPI.request('social:getCanvasCollaborators', { canvasId: canvasId });
      },

      /**
       * Get statistics for a canvas
       * @param canvasId - Canvas ID
       * @returns Promise<{ views: number, likes: number, forks: number }>
       */
      getCanvasStats: function(canvasId) {
        return window.WidgetAPI.request('social:getCanvasStats', { canvasId: canvasId });
      }
    }
  };

  // Handle incoming messages from parent
  function handleMessage(event) {
    var data = event.data;
    if (!data || typeof data !== 'object') return;

    if (data.instanceId && data.instanceId !== instanceId) return;

    if (data.type === 'widget:event' && data.payload) {
      var legacyEvt = { type: data.payload.type, scope: 'canvas', payload: data.payload.payload };
      dispatchEvent(legacyEvt);
      return;
    }

    switch (data.type) {
      case 'INIT':
        handleInit(data.payload);
        break;
      case 'EVENT':
        dispatchEvent(data.payload);
        break;
      case 'STATE_UPDATE':
        handleStateUpdate(data.payload);
        break;
      case 'DESTROY':
        handleDestroy();
        break;
      case 'RESIZE':
        handleResize(data.payload);
        break;
      case 'CAPABILITY':
        handleCapabilityResponse(data.payload);
        break;
      case 'SETTINGS_UPDATE':
        handleSettingsUpdate(data.payload);
        break;
      case 'RESPONSE':
        handleApiResponse(data.payload);
        break;
      case 'SPAWN_RESPONSE':
        handleSpawnResponse(data.payload);
        break;
    }
  }

  function handleSpawnResponse(payload) {
    const { requestId, response } = payload;
    const pending = pendingApiRequests.get(requestId);

    if (pending) {
      clearTimeout(pending.timeoutId);
      pendingApiRequests.delete(requestId);
      pending.resolve(response);
    }
  }

  function handleApiResponse(payload) {
    const { requestId, result, error } = payload;
    const pending = pendingApiRequests.get(requestId);

    if (pending) {
      clearTimeout(pending.timeoutId);
      pendingApiRequests.delete(requestId);

      if (error) {
        pending.reject(new Error(error));
      } else {
        pending.resolve(result);
      }
    }
  }

  function handleInit(payload) {
    isInitialized = true;
    widgetState = payload.state || {};
    initContext = {
      instanceId: instanceId,
      widgetId: payload.widgetId || instanceId,
      canvasId: payload.canvasId || '',
      widgetDefId: payload.manifest ? payload.manifest.id : '',
      manifest: payload.manifest,
      state: widgetState,
      assetBaseUrl: payload.assetBaseUrl || assetBaseUrl,
      debugEnabled: payload.debugEnabled || false,
      size: payload.size || { width: 300, height: 200 },
      canvasMode: payload.canvasMode || 'view',
      capabilities: payload.capabilities || ['canvas']
    };

    (payload.capabilities || ['canvas']).forEach(function(c) {
      availableCapabilities.add(c);
    });

    if (payload.canvasInfo) {
      Object.assign(canvasInfo, payload.canvasInfo);
    }

    if (payload.settings) {
      currentSettings = payload.settings;
    }

    window.__WIDGET_ASSET_BASE_URL__ = initContext.assetBaseUrl;
    window.__WIDGET_MANIFEST__ = initContext.manifest;
    window.__WIDGET_DEBUG__ = initContext.debugEnabled;

    lifecycleHandlers.mount.forEach(function(handler) {
      try { handler(initContext); } catch(e) { window.WidgetAPI.error('onMount handler error', e); }
    });

    dispatchEvent({ type: 'widget:init', scope: 'widget', payload: initContext });

    setTimeout(function() {
      window.WidgetAPI.autoReportContentSize();
    }, 200);
    setTimeout(function() {
      window.WidgetAPI.autoReportContentSize();
    }, 500);
    setTimeout(function() {
      window.WidgetAPI.autoReportContentSize();
    }, 1000);

    if (typeof ResizeObserver !== 'undefined') {
      var resizeDebounceTimer = null;

      var contentObserver = new ResizeObserver(function(entries) {
        if (resizeDebounceTimer) clearTimeout(resizeDebounceTimer);
        resizeDebounceTimer = setTimeout(function() {
          window.WidgetAPI.autoReportContentSize();
        }, 100);
      });

      contentObserver.observe(document.body);
      var widgetRoot = document.getElementById('widget-root');
      if (widgetRoot) {
        contentObserver.observe(widgetRoot);
      }

      var mutationObserver = new MutationObserver(function(mutations) {
        var shouldRecheck = false;
        for (var i = 0; i < mutations.length; i++) {
          var mutation = mutations[i];
          if (mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0) {
            shouldRecheck = true;
            break;
          }
        }
        if (shouldRecheck) {
          if (resizeDebounceTimer) clearTimeout(resizeDebounceTimer);
          resizeDebounceTimer = setTimeout(function() {
            window.WidgetAPI.autoReportContentSize();
          }, 150);
        }
      });

      mutationObserver.observe(document.body, {
        childList: true,
        subtree: true
      });
    }
  }

  function handleStateUpdate(payload) {
    widgetState = Object.assign({}, widgetState, payload);
    stateChangeHandlers.forEach(function(h) { try { h(widgetState); } catch(e) {} });
    dispatchEvent({ type: 'state:change', scope: 'widget', payload: widgetState });
  }

  function handleDestroy() {
    lifecycleHandlers.destroy.forEach(function(handler) {
      try { handler(); } catch(e) {}
    });
    dispatchEvent({ type: 'widget:destroy', scope: 'widget', payload: null });
    eventHandlers.clear();
    inputHandlers.clear();
    stateChangeHandlers.clear();
    Object.keys(lifecycleHandlers).forEach(function(k) { lifecycleHandlers[k].clear(); });
  }

  function handleResize(payload) {
    var resizeData = {
      width: payload.width,
      height: payload.height,
      previousWidth: payload.previousWidth,
      previousHeight: payload.previousHeight
    };
    lifecycleHandlers.resize.forEach(function(handler) {
      try { handler(resizeData); } catch(e) { window.WidgetAPI.error('onResize handler error', e); }
    });
  }

  function handleCapabilityResponse(payload) {
    var reqId = payload.requestId;
    var resolver = pendingCapabilityRequests.get(reqId);
    if (resolver) {
      pendingCapabilityRequests.delete(reqId);
      resolver(payload.result);
    }
  }

  function handleSettingsUpdate(payload) {
    currentSettings = Object.assign({}, currentSettings, payload);
    settingsChangeHandlers.forEach(function(h) { try { h(currentSettings); } catch(e) {} });
  }

  function dispatchEvent(event) {
    if (event.type === 'pipeline:input' && event.payload) {
      var portName = event.payload.portName;
      var handlers = inputHandlers.get(portName);
      if (handlers) {
        handlers.forEach(function(handler) {
          try {
            handler(event.payload.value, event.payload.source);
          } catch(e) {
            window.WidgetAPI.error('Input handler error on port ' + portName, e);
          }
        });
      }
      return;
    }

    var portHandlers = inputHandlers.get(event.type);
    if (portHandlers) {
      portHandlers.forEach(function(handler) {
        try {
          handler(event.payload, event.sourceWidgetId ? { widgetId: event.sourceWidgetId } : undefined);
        } catch(e) {
          window.WidgetAPI.error('Input handler error', e);
        }
      });
    }

    var typeHandlers = eventHandlers.get(event.type);
    if (typeHandlers) {
      typeHandlers.forEach(function(handler) {
        try { handler(event.payload, event); } catch(e) { window.WidgetAPI.error('Event handler error', e); }
      });
    }

    var wildcardHandlers = eventHandlers.get('*');
    if (wildcardHandlers) {
      wildcardHandlers.forEach(function(handler) {
        try { handler(event.payload, event); } catch(e) { window.WidgetAPI.error('Wildcard handler error', e); }
      });
    }
  }

  window.addEventListener('message', handleMessage);

  window.onerror = function(msg, url, line, col, error) {
    postToParent('ERROR', {
      message: String(msg),
      url: url,
      line: line,
      col: col,
      stack: error ? error.stack : null
    });
    return true;
  };

  window.onunhandledrejection = function(event) {
    postToParent('ERROR', {
      message: 'Unhandled promise rejection: ' + String(event.reason),
      stack: event.reason && event.reason.stack ? event.reason.stack : null
    });
  };

  postToParent('READY', { version: WIDGET_API_VERSION });
})();
`;
}

// ============================================================================
// DEFAULT EXPORT
// ============================================================================

import { WidgetAPIHost } from './WidgetAPIHost';

export default {
  WIDGET_API_VERSION,
  generateWidgetSDKScript,
  WidgetAPIHost
};
