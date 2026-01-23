/**
 * StickerNest v2 - Canvas Editor (Landing Page)
 *
 * Main canvas editing experience with:
 * - Single canvas editing (from URL or new)
 * - Save/Share functionality
 * - Full theme support via CSS variables
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LibraryPanel } from '../components/LibraryPanel';
import { useLibraryStore } from '../state/useLibraryStore';
import { useStickerStore } from '../state/useStickerStore';
import { useThemeStore } from '../state/useThemeStore';
import { useCanvasAppearanceStore } from '../state/useCanvasAppearanceStore';
import { useCanvasExtendedStore } from '../state/useCanvasExtendedStore';
import { useLandingStore } from '../state/useLandingStore';
import { LandingSlideoutContainer } from '../components/LandingPanel/LandingSlideoutContainer';
import { useAuth } from '../contexts/AuthContext';
import { useTabsStore } from '../state/useTabsStore';
import { TabContainerWrapper } from '../components/DraggableTab/TabContainerWrapper';
import { CreateTabDialog } from '../components/CreateTabDialog';
import { useViewport, useSafeArea } from '../hooks/useResponsive';
import { useContainerDimensions } from '../hooks/useDeviceCanvas';
import { BUILTIN_WIDGETS } from '../widgets/builtin';
import { MainCanvas, MainCanvasRef, CanvasMode } from '../canvas/MainCanvas';
import { WidgetSandboxHost, SandboxConfig } from '../runtime/WidgetSandboxHost';
import { EventBus } from '../runtime/EventBus';
import { ThemedAppBackground } from '../components/ThemedAppBackground';
import { landingStyles as styles, landingAnimationsCSS } from './LandingPage.styles';
import '../styles/GlassmorphismToolbar.css';
import { FullscreenPreview, NavigationHint } from '../components/LandingCanvas';
import { LandingControlsBar } from './components';
import {
  Save,
  Plus,
  FolderOpen,
  Lock,
  Link2,
  Globe,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
} from 'lucide-react';
import type { CanvasVisibility, CanvasShareSettings } from '../types/domain';
import { generateShareUrl } from '../router/AppRouter';
import { WidgetDocker, useDockerState } from '../components/WidgetDocker';
import { InviteDialog } from '../components/permissions';
import { haptic } from '../utils/haptics';
import { useCanvasManager } from '../services/canvasManager';
import { useCanvasStore } from '../state/useCanvasStore';
import type { WidgetManifest } from '../types/manifest';
import type { WidgetInstance, StickerInstance } from '../types/domain';
import type { WidgetAPI } from '../types/runtime';
import { SpatialCanvas } from '../components/spatial';
import { useActiveSpatialMode, useSpatialModeStore } from '../state/useSpatialModeStore';
import { useDatabaseManagerStore } from '../state/useDatabaseManagerStore';
import { DatabaseManagerSlideout } from '../components/DatabaseManager';
import { ExpandableToolbar } from '../components/canvas/ExpandableToolbar';
import { LayerPanel } from '../components/LayerPanel';
import { MoreToolsModule } from '../components/MoreToolsModule';
import { PropertiesPanel } from '../components/PropertiesPanel';
import { useToolStore } from '../state/useToolStore';
import { useCanvasKeyboardShortcuts } from '../hooks/useCanvasKeyboardShortcuts';
import { useInstalledManifests } from '../hooks/useInstalledManifests';
import widgetInstallService from '../services/widgetInstallService';

// =============================================================================
// Constants
// =============================================================================

const DEFAULT_CANVAS_SIZE = { width: 1920, height: 1080 };
const NAV_HINT_STORAGE_KEY = 'sn-navigation-hint-seen';

// =============================================================================
// Builtin Widget Inline Renderer
// =============================================================================

interface BuiltinWidgetInlineProps {
  widget: WidgetInstance;
  component: React.ComponentType<{ api: WidgetAPI }>;
  eventBus: EventBus;
  canvasRef: React.RefObject<MainCanvasRef>;
}

const BuiltinWidgetInline: React.FC<BuiltinWidgetInlineProps> = ({
  widget,
  component: Component,
  eventBus,
  canvasRef,
}) => {
  const widgetRef = useRef(widget);
  useEffect(() => {
    widgetRef.current = widget;
  }, [widget]);

  const api = useMemo<WidgetAPI>(() => {
    return {
      widgetId: widget.id,
      widgetDefId: widget.widgetDefId,
      emitEvent: (event) => {
        eventBus.emit({
          ...event,
          sourceWidgetId: widget.id,
        });
      },
      emitOutput: (port, data) => {
        eventBus.emit({
          type: 'widget:output',
          scope: 'canvas',
          payload: {
            widgetId: widget.id,
            port,
            data,
            timestamp: Date.now(),
          },
          sourceWidgetId: widget.id,
        });
      },
      onEvent: (type, handler) => eventBus.on(type, handler),
      onInput: (port, handler) =>
        eventBus.on('widget:input', (event) => {
          if (event.payload.targetWidgetId === widgetRef.current.id && event.payload.port === port) {
            handler(event.payload.data, event.payload.sourceWidgetId);
          }
        }),
      getState: () => widgetRef.current.state || {},
      setState: (patch) => {
        const nextState = { ...(widgetRef.current.state || {}), ...patch };
        canvasRef.current?.updateWidget(widgetRef.current.id, { state: nextState });
        eventBus.emit({
          type: 'widget:stateChanged',
          scope: 'widget',
          payload: {
            widgetInstanceId: widgetRef.current.id,
            state: nextState,
          },
          sourceWidgetId: widgetRef.current.id,
        });
      },
      getAssetUrl: (path) => path,
      debugLog: (...args) => console.debug(`[${widgetRef.current.widgetDefId}]`, ...args),
    };
  }, [eventBus, widget.id, widget.widgetDefId, canvasRef]);

  return (
    <div style={{ width: '100%', height: '100%', overflow: 'hidden' }}>
      <Component api={api} />
    </div>
  );
};

// =============================================================================
// OAuth Popup Detection (checked once at module load)
// =============================================================================

// Check if this is an OAuth popup using multiple methods
const checkOAuthPopup = (): boolean => {
  try {
    // Method 1: Check window.name (set when popup was opened)
    if (window.name === 'oauth-popup') {
      console.log('[LandingPage] OAuth popup detected via window.name');
      return true;
    }

    // Method 2: Check localStorage flag (backup)
    const popupFlag = localStorage.getItem('stickernest:oauth-popup');
    if (popupFlag) {
      const timestamp = parseInt(popupFlag, 10);
      const isRecent = (Date.now() - timestamp) < 5 * 60 * 1000;
      if (isRecent) {
        console.log('[LandingPage] OAuth popup detected via localStorage flag');
        localStorage.removeItem('stickernest:oauth-popup');
        return true;
      }
    }

    // Method 3: Check if URL has OAuth callback indicators and window is small (popup-sized)
    const hasOAuthParams = window.location.hash.includes('access_token') ||
      window.location.search.includes('code=');
    const isSmallWindow = window.innerWidth <= 600 && window.innerHeight <= 700;
    if (hasOAuthParams && isSmallWindow) {
      console.log('[LandingPage] OAuth popup detected via URL params + window size');
      return true;
    }
  } catch (e) {
    console.error('[LandingPage] Error checking OAuth popup:', e);
  }
  return false;
};

// This is evaluated ONCE when the module loads
const IS_OAUTH_POPUP = checkOAuthPopup();

// =============================================================================
// Component
// =============================================================================

// Popup close component - separate to avoid hooks issues
const OAuthPopupClose: React.FC = () => {
  const [status, setStatus] = React.useState<'processing' | 'done'>('processing');

  React.useEffect(() => {
    const processAuth = async () => {
      console.log('[OAuthPopupClose] Processing OAuth callback...');

      // Import supabaseClient dynamically to avoid circular deps
      const { supabaseClient } = await import('../services/supabaseClient');

      if (supabaseClient) {
        // Check if URL has auth code that needs to be exchanged
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');

        if (code) {
          console.log('[OAuthPopupClose] Exchanging auth code for session...');
          try {
            await supabaseClient.auth.exchangeCodeForSession(code);
          } catch (e) {
            console.error('[OAuthPopupClose] Code exchange error:', e);
          }
        }

        // Wait a moment for session to be stored
        await new Promise(resolve => setTimeout(resolve, 500));

        // Verify session exists
        const { data } = await supabaseClient.auth.getSession();
        console.log('[OAuthPopupClose] Session check:', data?.session?.user?.email || 'no session');
      }

      // Signal completion to parent
      console.log('[OAuthPopupClose] Setting completion flag...');
      localStorage.setItem('stickernest:oauth-complete', Date.now().toString());
      setStatus('done');

      // Try to close window
      setTimeout(() => window.close(), 200);
    };

    processAuth();
  }, []);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #0f0f19 0%, #1a1a2e 50%, #16213e 100%)',
      padding: 20,
    }}>
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 16,
        padding: 40,
        background: 'rgba(30, 30, 46, 0.8)',
        backdropFilter: 'blur(20px)',
        borderRadius: 16,
        border: '1px solid rgba(139, 92, 246, 0.2)',
        textAlign: 'center' as const,
      }}>
        {status === 'processing' ? (
          <>
            <div style={{
              width: 48,
              height: 48,
              border: '3px solid rgba(139, 92, 246, 0.2)',
              borderTopColor: '#8b5cf6',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
            }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            <h2 style={{ color: '#f1f5f9', margin: 0 }}>Completing sign in...</h2>
            <p style={{ color: '#94a3b8', margin: 0 }}>Please wait</p>
          </>
        ) : (
          <>
            <div style={{ fontSize: 48 }}>✓</div>
            <h2 style={{ color: '#f1f5f9', margin: 0 }}>Sign in successful!</h2>
            <p style={{ color: '#94a3b8', margin: 0 }}>You can close this window.</p>
            <button
              onClick={() => window.close()}
              style={{
                marginTop: 8,
                padding: '10px 24px',
                background: '#8b5cf6',
                color: 'white',
                border: 'none',
                borderRadius: 8,
                cursor: 'pointer',
              }}
            >
              Close Window
            </button>
          </>
        )}
      </div>
    </div>
  );
};

// Check if this is OAuth popup - do at module level
const IS_OAUTH_POPUP_WINDOW = window.name === 'oauth-popup';
if (IS_OAUTH_POPUP_WINDOW) {
  console.log('[LandingPage] OAuth popup detected at module load! window.name:', window.name);
}

const LandingPage: React.FC = () => {
  // If this is an OAuth popup, render the close UI immediately
  if (IS_OAUTH_POPUP_WINDOW) {
    return <OAuthPopupClose />;
  }

  const navigate = useNavigate();
  const { canvasId: urlCanvasId } = useParams<{ canvasId?: string }>();
  const { isMobile } = useViewport();
  const { user, isAuthenticated, signInWithOAuth, profile } = useAuth();
  const spatialMode = useActiveSpatialMode();
  const isDesktopMode = spatialMode === 'desktop';

  // Canvas manager
  const {
    canvases,
    currentCanvasId,
    isLoading: canvasLoading,
    createCanvas,
    loadCanvas,
    saveCanvas,
    updateShareSettings,
    resizeCanvas,
  } = useCanvasManager(user?.id || 'demo-user');

  // Determine active canvas - create fresh one if no URL param
  const [freshCanvasId] = useState(() => `canvas-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const activeCanvasId = urlCanvasId || freshCanvasId;
  const activeCanvas = canvases.find(c => c.id === activeCanvasId);

  // Canvas state
  const [mode, setMode] = useState<CanvasMode>('edit');
  const [widgets, setWidgets] = useState<WidgetInstance[]>([]);
  const [mountedWidgets, setMountedWidgets] = useState<Map<string, { sandbox: WidgetSandboxHost; element: HTMLDivElement }>>(new Map());
  const pendingMountsRef = useRef<Set<string>>(new Set());
  const [testWidgetManifests, setTestWidgetManifests] = useState<WidgetManifest[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenWidgets, setFullscreenWidgets] = useState<WidgetInstance[]>([]);
  const [canvasSize, setCanvasSize] = useState(activeCanvas?.width && activeCanvas?.height
    ? { width: activeCanvas.width, height: activeCanvas.height }
    : DEFAULT_CANVAS_SIZE
  );
  const [showNavHint, setShowNavHint] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(NAV_HINT_STORAGE_KEY) !== 'true';
  });
  const [isPanning, setIsPanning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  // Save & Share state
  const [showSavePanel, setShowSavePanel] = useState(false);
  const [visibility, setVisibility] = useState<CanvasVisibility>(activeCanvas?.visibility || 'private');
  const [customSlug, setCustomSlug] = useState(activeCanvas?.slug || '');
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Panel state
  const isLandingPanelOpen = useLandingStore((s) => s.isLandingPanelOpen);
  const [isControlsBarCollapsed, setIsControlsBarCollapsed] = useState(false);
  const landingPanelWidth = useLandingStore((s) => s.landingPanelWidth);
  const toggleLandingPanel = useLandingStore((s) => s.toggleLandingPanel);
  const landingButtonVerticalPosition = useLandingStore((s) => s.landingButtonVerticalPosition);
  const landingButtonSide = useLandingStore((s) => s.landingButtonSide);
  const setLandingButtonVerticalPosition = useLandingStore((s) => s.setLandingButtonVerticalPosition);
  const setLandingButtonSide = useLandingStore((s) => s.setLandingButtonSide);

  // Canvas refs
  const canvasRef = useRef<MainCanvasRef | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  // Use lazy initialization to prevent creating EventBus on every render
  const eventBusRef = useRef<EventBus | null>(null);
  if (!eventBusRef.current) {
    eventBusRef.current = new EventBus();
  }
  const containerDimensions = useContainerDimensions(canvasContainerRef);

  // Docker state
  const docker = useDockerState(activeCanvasId);

  // Store state
  const isPanelOpen = useLibraryStore((s) => s.isPanelOpen);
  const togglePanel = useLibraryStore((s) => s.togglePanel);
  const currentTheme = useThemeStore((s) => s.currentTheme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const addSticker = useStickerStore((s) => s.addSticker);
  const canvasSizingMode = useCanvasExtendedStore((s) => s.canvasSizingMode);
  const setCanvasSizingMode = useCanvasExtendedStore((s) => s.setCanvasSizingMode);

  // Tool store for properties panel
  const propertiesPanelOpen = useToolStore((s) => s.propertiesPanelOpen);
  const openPropertiesPanel = useToolStore((s) => s.openPropertiesPanel);
  const closePropertiesPanel = useToolStore((s) => s.closePropertiesPanel);

  // Create default dock zone setup
  useCanvasKeyboardShortcuts({ enabled: false });
  const glassSettings = useCanvasAppearanceStore((s) => s.glass);
  const borderSettings = useCanvasAppearanceStore((s) => s.border);
  const backgroundSettings = useCanvasAppearanceStore((s) => s.background);

  // Tabs state
  const tabs = useTabsStore((s) => s.tabs);
  const createTypedTab = useTabsStore((s) => s.createTypedTab);
  const deleteTab = useTabsStore((s) => s.deleteTab);
  const setActiveTab = useTabsStore((s) => s.setActiveTab);
  const updateTab = useTabsStore((s) => s.updateTab);
  const updateTabConfig = useTabsStore((s) => s.updateTabConfig);

  // Create tab dialog state
  const [isCreateTabDialogOpen, setIsCreateTabDialogOpen] = useState(false);
  const [showInviteDialog, setShowInviteDialog] = useState(false);

  // Expandable toolbar and layer panel state
  const [isToolbarExpanded, setIsToolbarExpanded] = useState(false);
  const [showLayerPanel, setShowLayerPanel] = useState(false);
  const [showHierarchyPanel, setShowHierarchyPanel] = useState(false);

  const hasParallaxBackground = currentTheme?.appBackground?.type === 'parallax';
  const accentColor = currentTheme?.colors?.accent?.primary || '#8b5cf6';
  const safeArea = useSafeArea();
  // FIXED: Show all PC features on mobile - no mobile-specific hiding
  const showAdvancedUI = true;

  // OAuth popup - try to close window on mount if we're in a popup
  useEffect(() => {
    if (IS_OAUTH_POPUP) {
      console.log('[LandingPage] Attempting to close OAuth popup window...');
      // Small delay to let Supabase process the session from URL hash
      setTimeout(() => {
        window.close();
      }, 500);
    }
  }, []);

  // Initialize
  useEffect(() => {
    const timer = setTimeout(() => setIsLoaded(true), 100);
    // Sync initial canvas size to extended store
    useCanvasExtendedStore.getState().setCanvasDimensions(canvasSize.width, canvasSize.height, false);
    // Sync initial mode to canvasStore so ExpandableToolbar knows we're in edit mode
    useCanvasStore.getState().setMode('edit');
    return () => clearTimeout(timer);
  }, []);

  const dismissNavHint = useCallback(() => {
    setShowNavHint(false);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(NAV_HINT_STORAGE_KEY, 'true');
    }
  }, []);

  const syncSelectionToStore = useCallback((ids: string[]) => {
    const store = useCanvasStore.getState();
    if (ids.length > 0) {
      store.selectMultiple(ids);
    } else {
      store.deselectAll();
    }
  }, []);

  // Auto-fit canvas on load
  useEffect(() => {
    const timer = setTimeout(() => {
      canvasRef.current?.fitToView();
    }, 300);
    return () => clearTimeout(timer);
  }, [activeCanvasId, canvasSize]);

  // Use available container size for new/unsized canvases
  useEffect(() => {
    if (canvasSizingMode !== 'responsive' || !containerDimensions.measured) return;

    const nextWidth = Math.max(320, Math.round(containerDimensions.width));
    const nextHeight = Math.max(400, Math.round(containerDimensions.height));

    if (nextWidth !== canvasSize.width || nextHeight !== canvasSize.height) {
      setCanvasSize({ width: nextWidth, height: nextHeight });
      useCanvasExtendedStore.getState().setCanvasDimensions(nextWidth, nextHeight, false);
    }
  }, [canvasSizingMode, containerDimensions, canvasSize.width, canvasSize.height]);

  const canvasRenderSize = useMemo(() => {
    if (canvasSizingMode === 'responsive' && containerDimensions.measured) {
      return {
        width: Math.max(320, Math.round(containerDimensions.width)),
        height: Math.max(400, Math.round(containerDimensions.height)),
      };
    }
    return canvasSize;
  }, [canvasSizingMode, containerDimensions, canvasSize]);

  // Load test widget manifests
  useEffect(() => {
    const loadTestWidgets = async () => {
      try {
        const indexRes = await fetch('/test-widgets/index.json');
        let widgetIds: string[];
        if (indexRes.ok) {
          widgetIds = await indexRes.json();
        } else {
          widgetIds = ['gallery-widget', 'notes-widget', 'sticky-notes-widget', 'polaroid-widget', 'color-sender', 'color-receiver'];
        }
        const manifests = await Promise.all(
          widgetIds.map(async (id) => {
            try {
              const res = await fetch(`/test-widgets/${id}/manifest.json`);
              return res.ok ? await res.json() : null;
            } catch { return null; }
          })
        );
        setTestWidgetManifests(manifests.filter((m): m is WidgetManifest => !!m));
      } catch { console.warn('Failed to load test widgets'); }
    };
    loadTestWidgets();
  }, []);

  // Installed widgets
  const installedManifests = useInstalledManifests();

  // Widget manifests map
  const widgetManifests = useMemo(() => {
    const manifests = new Map<string, WidgetManifest>();
    Object.values(BUILTIN_WIDGETS).forEach((def) => manifests.set(def.manifest.id, def.manifest));
    testWidgetManifests.forEach((m) => manifests.set(m.id, m));
    installedManifests.forEach((m) => manifests.set(m.id, m));
    return manifests;
  }, [testWidgetManifests, installedManifests]);

  // =============================================================================
  // Handlers
  // =============================================================================

  const handleCreateCanvas = useCallback(async () => {
    const result = await createCanvas({
      name: 'New Canvas',
      width: canvasRenderSize.width,
      height: canvasRenderSize.height,
      visibility: 'private',
    });

    if (result.success && result.data) {
      navigate(`/create/${result.data.id}`);
      setSaveStatus('Canvas created!');
      setTimeout(() => setSaveStatus(null), 3000);
    }
  }, [createCanvas, navigate, canvasRenderSize.height, canvasRenderSize.width]);

  // Generate random slug
  const generateRandomSlug = useCallback(() => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let slug = '';
    for (let i = 0; i < 8; i++) {
      slug += chars[Math.floor(Math.random() * chars.length)];
    }
    return slug;
  }, []);

  // Initialize slug when opening save panel
  useEffect(() => {
    if (showSavePanel && !customSlug) {
      setCustomSlug(generateRandomSlug());
    }
  }, [showSavePanel, customSlug, generateRandomSlug]);

  // Update visibility/slug/size when canvas changes
  useEffect(() => {
    if (activeCanvas) {
      setVisibility(activeCanvas.visibility || 'private');
      setCustomSlug(activeCanvas.slug || '');
      // Sync canvas size from loaded canvas
      if (activeCanvas.width && activeCanvas.height) {
        setCanvasSize({ width: activeCanvas.width, height: activeCanvas.height });
        // Also sync to extended store for save operations
        useCanvasExtendedStore.getState().setCanvasDimensions(activeCanvas.width, activeCanvas.height, false);
      }
    }
  }, [activeCanvas]);

  const handleSaveWithVisibility = useCallback(async () => {
    setIsSaving(true);
    try {
      const slug = customSlug || generateRandomSlug();
      if (!customSlug) {
        setCustomSlug(slug);
      }

      // Force sync widgets to store before saving
      if (canvasRef.current) {
        const canvasWidgets = canvasRef.current.getWidgets();
        const store = useCanvasStore.getState();

        // Defensive check for store hydration
        const storeWidgets = store.widgets ?? new Map();
        const storeWidgetIds = Array.from(storeWidgets.keys());
        storeWidgetIds.forEach(id => store.removeWidget(id));
        canvasWidgets.forEach(widget => store.addWidget(widget));
      }

      const existingCanvas = canvases.find(c => c.id === activeCanvasId);

      if (!existingCanvas) {
        const currentWidgets = canvasRef.current?.getWidgets() || [];

        const createResult = await createCanvas({
          name: 'New Canvas',
          width: canvasSize.width,
          height: canvasSize.height,
          visibility: visibility,
          slug: visibility !== 'private' ? slug : undefined,
        });

        if (!createResult.success || !createResult.data) {
          setSaveStatus('Failed to create canvas');
          haptic('error');
          return;
        }

        const newCanvasId = createResult.data.id;
        const store = useCanvasStore.getState();
        store.initialize(newCanvasId, user?.id || 'demo-user');
        currentWidgets.forEach(widget => {
          store.addWidget({ ...widget, canvasId: newCanvasId });
        });

        await saveCanvas();

        if (visibility !== 'private') {
          const generatedUrl = generateShareUrl(slug);
          setShareUrl(generatedUrl);
          setSaveStatus('Canvas created & published!');
        } else {
          setShareUrl(null);
          setSaveStatus('Canvas created!');
        }

        navigate(`/create/${newCanvasId}`, { replace: true });
        haptic('success');
      } else {
        await saveCanvas();

        if (visibility !== 'private') {
          const settings: CanvasShareSettings = { visibility, slug };
          await updateShareSettings(activeCanvasId, settings);
          const generatedUrl = generateShareUrl(slug);
          setShareUrl(generatedUrl);
          setSaveStatus('Saved & Published!');
        } else {
          setShareUrl(null);
          setSaveStatus('Saved!');
        }
        haptic('success');
      }

      setTimeout(() => setSaveStatus(null), 3000);
    } catch (err) {
      console.error('Save error:', err);
      setSaveStatus('Save failed');
      haptic('error');
    } finally {
      setIsSaving(false);
    }
  }, [saveCanvas, updateShareSettings, activeCanvasId, visibility, customSlug, generateRandomSlug, canvases, createCanvas, canvasSize, navigate, user?.id]);

  const copyToClipboard = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      haptic('light');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.warn('Failed to copy to clipboard:', err);
    }
  }, []);

  const handleSizeChange = useCallback(async (width: number, height: number) => {
    haptic('medium');
    setCanvasSizingMode('fixed');
    setCanvasSize({ width, height });
    // Update the extended store so saveCurrentCanvas picks up the new dimensions
    useCanvasExtendedStore.getState().setCanvasDimensions(width, height, false);
    // Also persist to storage if canvas already exists
    if (activeCanvas) {
      await resizeCanvas(activeCanvasId, width, height, false);
    }
  }, [activeCanvasId, activeCanvas, resizeCanvas, setCanvasSizingMode]);

  const handleModeChange = useCallback((newMode: CanvasMode) => {
    canvasRef.current?.setMode(newMode);
    setMode(newMode);
    // Sync mode to canvasStore so ExpandableToolbar can read it
    useCanvasStore.getState().setMode(newMode);
  }, []);

  const handleFullscreenToggle = useCallback(() => {
    haptic('light');
    if (!isFullscreen && canvasRef.current) {
      setFullscreenWidgets(canvasRef.current.getWidgets());
    }
    setIsFullscreen(prev => !prev);
  }, [isFullscreen]);

  // Keyboard shortcut for fullscreen (F to toggle, Escape to exit)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      } else if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleFullscreenToggle();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, handleFullscreenToggle]);

  const handleAddWidget = useCallback((widgetDefId: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const manifest = widgetManifests.get(widgetDefId);
    if (!manifest) return;
    const currentWidgets = canvas.getWidgets();
    canvas.addWidget({
      widgetDefId, version: manifest.version, name: manifest.name,
      position: { x: 100 + Math.random() * 400, y: 100 + Math.random() * 300 },
      width: manifest.size?.width || 300, height: manifest.size?.height || 200,
      sizePreset: 'md', rotation: 0, zIndex: currentWidgets.length + 1, state: {},
      visible: true, locked: false, opacity: 1, metadata: { source: 'user' },
    });
    if (mode !== 'edit') handleModeChange('edit');
  }, [widgetManifests, mode, handleModeChange]);

  const handleAddSticker = useCallback((sticker: StickerInstance) => {
    addSticker({ ...sticker, canvasId: activeCanvasId });
    if (mode !== 'edit') handleModeChange('edit');
  }, [addSticker, activeCanvasId, mode, handleModeChange]);

  const handleUndo = useCallback(() => { console.log('Undo'); }, []);
  const handleRedo = useCallback(() => { console.log('Redo'); }, []);
  const canUndo = false;
  const canRedo = false;

  // Track when widgets first became orphaned (in store but not in canvas)
  // to provide a grace period before removal
  const orphanedWidgetsRef = useRef<Map<string, number>>(new Map());

  // Sync widgets from MainCanvas to local state AND Zustand store
  useEffect(() => {
    const store = useCanvasStore.getState();
    if (activeCanvasId && store.canvasId !== activeCanvasId) {
      store.initialize(activeCanvasId, user?.id || 'demo-user');
    }

    const syncWidgets = () => {
      if (canvasRef.current) {
        const canvasWidgets = canvasRef.current.getWidgets();
        setWidgets(canvasWidgets);

        const store = useCanvasStore.getState();
        // Defensive check for store hydration
        const storeWidgets = store.widgets ?? new Map();
        const storeWidgetIds = new Set(storeWidgets.keys());
        const canvasWidgetIds = new Set(canvasWidgets.map(w => w.id));
        const now = Date.now();

        canvasWidgets.forEach(widget => {
          const existing = storeWidgets.get(widget.id);
          if (!existing) {
            store.addWidget(widget);
          } else if (existing.position.x !== widget.position.x || existing.position.y !== widget.position.y) {
            store.updateWidget(widget.id, widget);
          }
          // Widget is in canvas, so it's not orphaned - clear from tracking
          orphanedWidgetsRef.current.delete(widget.id);
        });

        // Remove widgets that are in store but not in canvas
        // EXCEPT:
        // - spatial/3D widgets which are managed by Native3DWidgetManager
        // - design-tool-created widgets (text, shape, image entities)
        // Give orphaned widgets a 1.5 second grace period to appear in canvas
        // (handles async state updates and race conditions)
        storeWidgetIds.forEach(id => {
          if (!canvasWidgetIds.has(id)) {
            const widget = storeWidgets.get(id);
            const isSpatial = widget?.metadata?.spatial === true;
            const isDesignToolWidget = widget?.metadata?.source === 'generated';

            if (!isSpatial && !isDesignToolWidget) {
              // Track when this widget first became orphaned
              if (!orphanedWidgetsRef.current.has(id)) {
                orphanedWidgetsRef.current.set(id, now);
              }

              const orphanedTime = orphanedWidgetsRef.current.get(id)!;
              const orphanedDuration = now - orphanedTime;

              // Only remove after 1.5 seconds of being orphaned
              if (orphanedDuration > 1500) {
                store.removeWidget(id);
                orphanedWidgetsRef.current.delete(id);
              }
            }
          }
        });
      }
    };
    syncWidgets();
    const interval = setInterval(syncWidgets, 500);
    return () => clearInterval(interval);
  }, [activeCanvasId, user?.id]);

  // Docker handlers
  const handleUndockFromDocker = useCallback((widgetId: string) => {
    const dockedState = docker.undock(widgetId);
    if (dockedState && canvasRef.current) {
      canvasRef.current.updateWidget(widgetId, {
        position: dockedState.originalPos,
        width: dockedState.originalSize.width,
        height: dockedState.originalSize.height,
        zIndex: Math.max(dockedState.originalZ, widgets.length + 5),
        rotation: dockedState.originalRot,
      });
    }
    return dockedState;
  }, [docker, widgets]);

  const handleDockToDocker = useCallback((widgetId: string) => {
    const widget = widgets.find(w => w.id === widgetId);
    if (widget) { docker.dock(widget); docker.setVisible(true); }
  }, [widgets, docker]);

  const handleAddWidgetToDocker = useCallback((widgetDefId: string) => {
    const manifest = widgetManifests.get(widgetDefId);
    const canvas = canvasRef.current;
    if (!manifest || !canvas) return;

    canvas.addWidget({
      widgetDefId, version: manifest.version, name: manifest.name,
      position: { x: -1000, y: -1000 },
      width: manifest.size?.width || 300, height: manifest.size?.height || 200,
      sizePreset: 'md', rotation: 0, zIndex: canvas.getWidgets().length, state: {},
      visible: true, locked: false, opacity: 1, metadata: { source: 'user' },
    });

    setTimeout(() => {
      const updatedWidgets = canvas.getWidgets();
      const addedWidget = updatedWidgets.find(w => w.widgetDefId === widgetDefId && w.position.x === -1000);
      if (addedWidget) docker.dock(addedWidget);
    }, 100);
  }, [widgetManifests, docker]);

  const renderDockerWidget = useCallback((widget: WidgetInstance, containerSize?: { width: number; height: number }) => {
    const mounted = mountedWidgets.get(widget.id);
    if (mounted?.element) {
      return (
        <div
          ref={el => {
            if (el) {
              if (!mounted.element.isConnected) {
                el.appendChild(mounted.element);
              } else if (mounted.element.parentElement !== el) {
                el.appendChild(mounted.element);
              }
            }
          }}
          style={{ width: containerSize?.width || '100%', height: containerSize?.height || '100%', minHeight: 150, overflow: 'auto' }}
        />
      );
    }
    return <div style={{ padding: 16, fontSize: 12, color: 'var(--sn-text-muted)' }}>{widget.name || 'Loading...'}</div>;
  }, [mountedWidgets]);

  const availableWidgetsForDocker = useMemo(() =>
    Array.from(widgetManifests.values()).map(m => ({ id: m.id, name: m.name, description: m.description })),
    [widgetManifests]
  );

  const performanceTab = useMemo(
    () => tabs.find(tab => tab.config?.type === 'performance'),
    [tabs]
  );
  const isPerformanceOpen = !!performanceTab?.isOpen;

  const handleOpenPerformance = useCallback(() => {
    if (performanceTab) {
      updateTab(performanceTab.id, { isOpen: true });
      setActiveTab(performanceTab.id);
      return;
    }

    createTypedTab({
      title: 'Performance',
      config: { type: 'performance' },
      buttonSide: 'right',
      panelWidth: 320,
    });
  }, [performanceTab, updateTab, setActiveTab, createTypedTab]);

  // Widget renderer
  const renderWidget = useCallback((widget: WidgetInstance) => {
    const mounted = mountedWidgets.get(widget.id);

    if (mounted) {
      // Widget is mounted - the iframe is inside mounted.element
      // ALWAYS append - React creates new elements on re-render
      return (
        <div
          style={{ width: '100%', height: '100%' }}
          ref={(el) => {
            if (!el) return;

            // Always ensure the container is a child of this element
            if (mounted.element && mounted.element.parentElement !== el) {
              el.appendChild(mounted.element);

              // Send resize after DOM attachment
              // When the sandbox was mounted, the container wasn't in the DOM,
              // so iframe dimensions may have been 0. Now that it's in the DOM,
              // signal the correct size to ensure proper rendering.
              if (mounted.sandbox && widget.width > 0 && widget.height > 0) {
                mounted.sandbox.sendResize(widget.width, widget.height);
              }
            }
          }}
        />
      );
    }
    if (pendingMountsRef.current.has(widget.id)) {
      const manifest = widgetManifests.get(widget.widgetDefId);
      return <div style={styles.widgetLoading}>Loading {manifest?.name || 'widget'}...</div>;
    }
    const manifest = widgetManifests.get(widget.widgetDefId);
    if (!manifest) return <div style={styles.widgetNotFound}>Widget "{widget.widgetDefId}" not found</div>;

    const builtin = BUILTIN_WIDGETS[widget.widgetDefId];
    if (builtin?.component) {
      return (
        <BuiltinWidgetInline
          widget={widget}
          component={builtin.component as React.ComponentType<{ api: WidgetAPI }>}
          eventBus={eventBusRef.current}
          canvasRef={canvasRef}
        />
      );
    }

    pendingMountsRef.current.add(widget.id);
    const isTestWidget = !builtin && testWidgetManifests.some(m => m.id === widget.widgetDefId);
    const containerElement = document.createElement('div');
    // Use 100% to fill parent, but the iframe inside will get explicit dimensions via sendResize
    containerElement.style.cssText = 'width:100%;height:100%;position:relative';

    // Initialize sandbox asynchronously to allow fetching installed code
    (async () => {
      let localAssets: Map<string, string> | undefined;

      try {
        // Check if this is an installed widget and get its bundle code
        const installedWidget = await widgetInstallService.getInstalledWidget(widget.widgetDefId);

        if (installedWidget?.bundleCode) {
          localAssets = new Map();
          const entry = installedWidget.manifest.entry || 'main.js';
          localAssets.set(entry, installedWidget.bundleCode);
        }
      } catch (e) {
        console.error(`[LandingPage] Failed to load installed widget code for ${widget.widgetDefId}`, e);
      }

      const config: SandboxConfig = {
        widgetInstance: widget, manifest,
        assetBaseUrl: isTestWidget ? `/test-widgets/${widget.widgetDefId}` : `/widgets/${widget.widgetDefId}`,
        debugEnabled: true, generatedHtml: builtin?.html,
        creatorId: user?.id,
        localAssets,
      };

      const sandbox = WidgetSandboxHost.fromConfig(config, eventBusRef.current);

      // Mount after configuration is ready - MUST await to ensure iframe content loads
      await sandbox.mount(containerElement);
      pendingMountsRef.current.delete(widget.id);
      setMountedWidgets(prev => new Map(prev).set(widget.id, { sandbox, element: containerElement }));
    })();

    return <div style={styles.widgetLoading}>Loading {manifest.name}...</div>;
  }, [mountedWidgets, widgetManifests, testWidgetManifests, user?.id]);

  // Cleanup on unmount
  useEffect(() => () => { mountedWidgets.forEach(({ sandbox }) => sandbox.destroy()); }, []);

  // Cleanup removed widgets - destroy sandboxes for widgets no longer in the widgets array
  // NOTE: We use a ref to access mountedWidgets to avoid dependency cycle
  // that caused widgets to flicker (mount -> cleanup -> remount loop)
  const mountedWidgetsRef = useRef(mountedWidgets);
  mountedWidgetsRef.current = mountedWidgets;

  useEffect(() => {
    const widgetIds = new Set(widgets.map(w => w.id));
    const currentMounted = mountedWidgetsRef.current;
    const removedWidgetIds: string[] = [];

    currentMounted.forEach((_, id) => {
      if (!widgetIds.has(id)) {
        // Don't cleanup widgets that are still pending mount
        if (!pendingMountsRef.current.has(id)) {
          removedWidgetIds.push(id);
        }
      }
    });

    if (removedWidgetIds.length > 0) {
      setMountedWidgets(prev => {
        const next = new Map(prev);
        removedWidgetIds.forEach(id => {
          const mounted = next.get(id);
          if (mounted) {
            mounted.sandbox.destroy();
            next.delete(id);
          }
        });
        return next;
      });
    }
  }, [widgets]); // Only depend on widgets, not mountedWidgets

  // Canvas background style from appearance store
  const backgroundStyle: React.CSSProperties = {
    background: glassSettings.enabled ? glassSettings.tint : backgroundSettings.color,
    borderRadius: borderSettings.radius,
    border: borderSettings.enabled ? `${borderSettings.width}px ${borderSettings.style} ${borderSettings.color}` : 'none',
    backdropFilter: glassSettings.enabled ? `blur(${glassSettings.blur}px) saturate(${glassSettings.saturation}%)` : 'none',
    WebkitBackdropFilter: glassSettings.enabled ? `blur(${glassSettings.blur}px) saturate(${glassSettings.saturation}%)` : 'none',
    boxShadow: glassSettings.enabled ? '0 8px 32px rgba(0,0,0,0.12)' : '0 4px 20px rgba(0, 0, 0, 0.3)',
    ...(backgroundSettings.imageUrl && { backgroundImage: `url(${backgroundSettings.imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }),
  };

  // Memoized render function for fullscreen preview to prevent widget flickering
  // This prevents re-creating the MainCanvas component on every FullscreenPreview re-render
  const fullscreenRenderCanvas = useCallback((deviceWidth: number, deviceHeight: number) => (
    <MainCanvas
      canvasId={activeCanvasId}
      mode="view"
      width={deviceWidth}
      height={deviceHeight}
      renderWidget={renderWidget}
      externalWidgetManifests={widgetManifests}
      showModeToggle={false}
      showZoomControls={false}
      showMinimap={false}
      showNavigator={false}
      accentColor={accentColor}
      constrainToCanvas={true}
      initialWidgets={fullscreenWidgets}
      backgroundStyle={backgroundStyle}
    />
  ), [activeCanvasId, renderWidget, widgetManifests, accentColor, fullscreenWidgets, backgroundStyle]);

  // ==========================================================================
  // Render
  // ==========================================================================

  // Show close message if we're in an OAuth popup and window.close() was blocked
  if (IS_OAUTH_POPUP) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #0f0f19 0%, #1a1a2e 50%, #16213e 100%)',
        padding: 20,
      }}>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 16,
          padding: 40,
          background: 'rgba(30, 30, 46, 0.8)',
          backdropFilter: 'blur(20px)',
          borderRadius: 16,
          border: '1px solid rgba(139, 92, 246, 0.2)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
          textAlign: 'center',
          maxWidth: 400,
        }}>
          <div style={{
            width: 64,
            height: 64,
            background: 'rgba(34, 197, 94, 0.1)',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 32,
          }}>
            ✓
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: '#f1f5f9', margin: 0 }}>
            Sign in successful!
          </h2>
          <p style={{ fontSize: 14, color: '#94a3b8', margin: 0 }}>
            You can close this window and return to the app.
          </p>
          <button
            onClick={() => window.close()}
            style={{
              marginTop: 8,
              padding: '10px 24px',
              background: '#8b5cf6',
              color: 'white',
              border: 'none',
              borderRadius: 8,
              fontSize: 14,
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Close Window
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ ...styles.page, background: hasParallaxBackground ? 'transparent' : styles.page.background }} className="sn-landing-page">
      {hasParallaxBackground ? <ThemedAppBackground /> : (
        <div style={styles.orbContainer} aria-hidden="true">
          <div style={styles.orbPurple} className="sn-orb sn-orb-float sn-orb-pulse" />
          <div style={styles.orbPink} className="sn-orb sn-orb-float-delayed sn-orb-pulse" />
          <div style={styles.orbCoral} className="sn-orb sn-orb-float sn-orb-pulse" />
          <div style={styles.orbCyan} className="sn-orb sn-orb-float-delayed" />
        </div>
      )}

      {/* Mobile Header - simplified header for mobile */}
      {isMobile && (
        <header style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          background: 'rgba(15, 15, 25, 0.95)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
          position: 'relative',
          zIndex: 100,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 18, fontWeight: 600, color: 'var(--sn-cozy-lavender, #c4b5fd)' }}>StickerNest</span>
            <svg width="20" height="20" viewBox="0 0 32 32" fill="none"><defs><linearGradient id="nestGradMobile" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stopColor="#92704A" /><stop offset="100%" stopColor="#5D4037" /></linearGradient><radialGradient id="eggShineMobile" cx="30%" cy="25%" r="60%"><stop offset="0%" stopColor="#FFFFFF" /><stop offset="100%" stopColor="#FEF3C7" /></radialGradient></defs><ellipse cx="16" cy="19" rx="10" ry="5.5" fill="url(#nestGradMobile)" /><ellipse cx="16" cy="19" rx="7" ry="3" fill="#4A3728" /><ellipse cx="12" cy="16.5" rx="2.8" ry="3.5" fill="url(#eggShineMobile)" /><ellipse cx="16" cy="15.5" rx="3" ry="3.8" fill="url(#eggShineMobile)" /><ellipse cx="20" cy="16.5" rx="2.6" ry="3.3" fill="url(#eggShineMobile)" /></svg>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {!isAuthenticated ? (
              <button
                onClick={async () => {
                  haptic('light');
                  try {
                    const result = await signInWithOAuth('google');
                    if (result.error) {
                      console.error('[MobileHeader] Sign in error:', result.error);
                      alert(`Sign in failed: ${result.error.message}`);
                    }
                  } catch (err) {
                    console.error('[MobileHeader] Sign in exception:', err);
                    alert(`Sign in failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 12px',
                  fontSize: 13,
                  fontWeight: 600,
                  background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.4) 0%, rgba(168, 85, 247, 0.3) 100%)',
                  border: '1px solid rgba(139, 92, 246, 0.5)',
                  borderRadius: 8,
                  color: '#e2e8f0',
                  cursor: 'pointer',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" style={{ display: 'block' }}>
                  <path fill="#fff" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#fff" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#fff" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#fff" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                Sign In
              </button>
            ) : (
              <button
                onClick={() => { haptic('light'); navigate('/settings/profile'); }}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  border: '2px solid var(--sn-accent-primary, #8b5cf6)',
                  background: profile?.avatarUrl
                    ? `url(${profile.avatarUrl}) center/cover`
                    : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0,
                }}
                aria-label="Profile"
              >
                {!profile?.avatarUrl && (
                  <span style={{ color: 'white', fontSize: 11, fontWeight: 600 }}>
                    {profile?.username?.[0]?.toUpperCase() || 'U'}
                  </span>
                )}
              </button>
            )}
            <button onClick={() => { togglePanel(); if (!isPanelOpen) handleModeChange('edit'); }} style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              padding: '8px 12px',
              fontSize: 13,
              fontWeight: 600,
              color: 'var(--sn-cozy-peach)',
              background: 'rgba(251, 146, 60, 0.15)',
              border: '1px solid rgba(251, 146, 60, 0.3)',
              borderRadius: 8,
              cursor: 'pointer',
            }}>Widgets +</button>
          </div>
        </header>
      )}

      {/* Left Panel - Slideout (Desktop only) */}
      {!isMobile && <LandingSlideoutContainer
        position="left"
        isPanelOpen={isLandingPanelOpen}
        panelWidth={landingPanelWidth}
        togglePanel={toggleLandingPanel}
        buttonVerticalPosition={landingButtonVerticalPosition}
        buttonSide={landingButtonSide}
        setButtonVerticalPosition={setLandingButtonVerticalPosition}
        setButtonSide={setLandingButtonSide}
      >
        <aside className="sn-left-panel" style={{ ...styles.leftPanel, opacity: isLoaded ? 1 : 0, transform: isLoaded ? 'translateX(0)' : 'translateX(-20px)', width: '100%', height: '100%', padding: '36px 32px' }}>
          <div style={styles.logoSection} className="sn-logo-section">
            <div style={styles.logo}>
              <span style={styles.logoText} className="sn-logo-text">StickerNest</span>
              <div style={styles.nestIcon} className="sn-nest-icon">
                <svg width="24" height="24" viewBox="0 0 32 32" fill="none"><defs><linearGradient id="nestGrad" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stopColor="#92704A" /><stop offset="100%" stopColor="#5D4037" /></linearGradient><radialGradient id="eggShine" cx="30%" cy="25%" r="60%"><stop offset="0%" stopColor="#FFFFFF" /><stop offset="100%" stopColor="#FEF3C7" /></radialGradient></defs><ellipse cx="16" cy="19" rx="10" ry="5.5" fill="url(#nestGrad)" /><ellipse cx="16" cy="19" rx="7" ry="3" fill="#4A3728" /><path d="M7 18c3-1 6-1.5 9-1.5s6 .5 9 1.5" stroke="#A67C52" strokeWidth="0.8" strokeLinecap="round" /><ellipse cx="12" cy="16.5" rx="2.8" ry="3.5" fill="url(#eggShine)" /><ellipse cx="16" cy="15.5" rx="3" ry="3.8" fill="url(#eggShine)" /><ellipse cx="20" cy="16.5" rx="2.6" ry="3.3" fill="url(#eggShine)" /><ellipse cx="11" cy="15" rx="0.8" ry="1" fill="white" opacity="0.8" /><ellipse cx="15" cy="14" rx="0.9" ry="1.1" fill="white" opacity="0.85" /><ellipse cx="19" cy="15" rx="0.7" ry="0.9" fill="white" opacity="0.75" /></svg>
              </div>
            </div>
            <span style={styles.alphaTag} className="sn-alpha-tag">alpha</span>
          </div>

          {/* Canvas Info */}
          <div style={styles.heroSection} className="sn-hero-section">
            <h1 style={{ ...styles.headline, fontSize: 32 }} className="sn-headline">{activeCanvas?.name || 'New Canvas'}</h1>
            <p style={styles.subheadline}>
              {canvasRenderSize.width} x {canvasRenderSize.height}
              {activeCanvas?.visibility && <span style={{ marginLeft: 8, opacity: 0.7 }}>({activeCanvas.visibility})</span>}
            </p>
          </div>

          {/* Save & Share Panel */}
          {showAdvancedUI && (
            <div style={styles.featuresSection} className="sn-features">
              <button onClick={() => setShowSavePanel(!showSavePanel)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: '10px 0', background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--sn-text-primary)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Save size={16} style={{ color: 'var(--sn-cozy-mint)' }} />
                  <span style={{ fontSize: 14, fontWeight: 500 }}>Save & Share</span>
                </div>
                {showSavePanel ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>

              {showSavePanel && (
                <div style={{ marginTop: 12 }}>
                  <div style={{ marginBottom: 16 }}>
                    <label style={{ fontSize: 11, color: 'var(--sn-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'block' }}>Visibility</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => setVisibility('private')} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '12px 8px', background: visibility === 'private' ? 'rgba(139, 92, 246, 0.2)' : 'rgba(255, 255, 255, 0.05)', border: `1px solid ${visibility === 'private' ? 'rgba(139, 92, 246, 0.5)' : 'rgba(255, 255, 255, 0.1)'}`, borderRadius: 8, cursor: 'pointer' }}>
                        <Lock size={18} style={{ color: visibility === 'private' ? '#a78bfa' : '#94a3b8' }} />
                        <span style={{ fontSize: 12, color: visibility === 'private' ? '#e2e8f0' : '#94a3b8', fontWeight: 500 }}>Private</span>
                      </button>
                      <button onClick={() => setVisibility('unlisted')} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '12px 8px', background: visibility === 'unlisted' ? 'rgba(251, 146, 60, 0.2)' : 'rgba(255, 255, 255, 0.05)', border: `1px solid ${visibility === 'unlisted' ? 'rgba(251, 146, 60, 0.5)' : 'rgba(255, 255, 255, 0.1)'}`, borderRadius: 8, cursor: 'pointer' }}>
                        <Link2 size={18} style={{ color: visibility === 'unlisted' ? '#fb923c' : '#94a3b8' }} />
                        <span style={{ fontSize: 12, color: visibility === 'unlisted' ? '#e2e8f0' : '#94a3b8', fontWeight: 500 }}>Unlisted</span>
                      </button>
                      <button onClick={() => setVisibility('public')} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '12px 8px', background: visibility === 'public' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.05)', border: `1px solid ${visibility === 'public' ? 'rgba(16, 185, 129, 0.5)' : 'rgba(255, 255, 255, 0.1)'}`, borderRadius: 8, cursor: 'pointer' }}>
                        <Globe size={18} style={{ color: visibility === 'public' ? '#10b981' : '#94a3b8' }} />
                        <span style={{ fontSize: 12, color: visibility === 'public' ? '#e2e8f0' : '#94a3b8', fontWeight: 500 }}>Public</span>
                      </button>
                    </div>
                  </div>

                  {visibility !== 'private' && (
                    <div style={{ marginBottom: 16 }}>
                      <label style={{ fontSize: 11, color: 'var(--sn-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8, display: 'block' }}>Share URL</label>
                      <div style={{ display: 'flex', alignItems: 'center', background: 'rgba(0, 0, 0, 0.3)', borderRadius: 8, border: '1px solid rgba(139, 92, 246, 0.2)', overflow: 'hidden' }}>
                        <span style={{ padding: '10px 0 10px 12px', color: '#64748b', fontSize: 12, whiteSpace: 'nowrap' }}>/c/</span>
                        <input type="text" value={customSlug} onChange={(e) => setCustomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} placeholder="your-url" style={{ flex: 1, background: 'transparent', border: 'none', color: '#e2e8f0', fontSize: 12, padding: '10px 0', outline: 'none' }} />
                        <button onClick={() => setCustomSlug(generateRandomSlug())} style={{ background: 'rgba(139, 92, 246, 0.2)', border: 'none', padding: '10px 12px', cursor: 'pointer', color: '#a78bfa', display: 'flex', alignItems: 'center' }} title="Generate random URL"><RefreshCw size={14} /></button>
                      </div>
                    </div>
                  )}

                  {shareUrl && visibility !== 'private' && (
                    <div style={{ marginBottom: 16, padding: 12, background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.2)', borderRadius: 8 }}>
                      <label style={{ fontSize: 11, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6, display: 'block' }}>Share Link</label>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input type="text" value={shareUrl} readOnly style={{ flex: 1, background: 'rgba(0, 0, 0, 0.3)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 6, padding: '8px 10px', color: '#10b981', fontSize: 11, fontFamily: 'monospace' }} />
                        <button onClick={() => copyToClipboard(shareUrl)} style={{ display: 'flex', alignItems: 'center', gap: 4, background: copied ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.2)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 6, padding: '8px 12px', color: '#10b981', fontSize: 12, fontWeight: 500, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                          {copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copied!' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  )}

                  <button onClick={handleSaveWithVisibility} disabled={isSaving} style={{ width: '100%', padding: '12px 16px', background: isSaving ? 'rgba(139, 92, 246, 0.3)' : 'linear-gradient(135deg, rgba(139, 92, 246, 0.9) 0%, rgba(168, 85, 247, 0.8) 100%)', border: '1px solid rgba(255, 255, 255, 0.2)', borderRadius: 10, color: '#fff', fontSize: 14, fontWeight: 600, cursor: isSaving ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, boxShadow: '0 4px 16px rgba(139, 92, 246, 0.3)' }}>
                    <Save size={16} />{isSaving ? 'Saving...' : saveStatus || (visibility === 'private' ? 'Save Canvas' : 'Save & Publish')}
                  </button>
                </div>
              )}

              {!showSavePanel && (
                <>
                  <button onClick={handleCreateCanvas} style={{ ...styles.featureItem, background: 'transparent', border: 'none', cursor: 'pointer', width: '100%', padding: '8px 0' }}>
                    <Plus size={16} style={{ color: 'var(--sn-cozy-pink)' }} /><span>Create New Canvas</span>
                  </button>
                  <Link to="/gallery" style={{ ...styles.featureItem, textDecoration: 'none', padding: '8px 0' }}>
                    <FolderOpen size={16} style={{ color: 'var(--sn-cozy-coral-soft)' }} /><span>Open Gallery</span>
                  </Link>
                </>
              )}
            </div>
          )}

          <div style={styles.navSection} className="sn-nav-section">
            <Link to="/gallery" style={styles.galleryLink}>Open Gallery<span style={styles.linkArrow}>→</span></Link>
          </div>
        </aside>
      </LandingSlideoutContainer>}

      {/* Main Canvas Area */}
      <main className="sn-main-area" style={{ ...styles.mainArea, opacity: isLoaded ? 1 : 0, position: 'relative' }}>
        <LandingControlsBar
          activeAccentColor={accentColor}
          mode={mode}
          onModeChange={handleModeChange}
          onFullscreenToggle={handleFullscreenToggle}
          dockerVisible={docker.visible}
          onDockerToggle={() => { docker.toggle(); if (!docker.visible) handleModeChange('edit'); }}
          isPanelOpen={isPanelOpen}
          onPanelToggle={() => { togglePanel(); if (!isPanelOpen) handleModeChange('edit'); }}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onCreateTab={() => setIsCreateTabDialogOpen(true)}
          onInvite={() => setShowInviteDialog(true)}
          currentTheme={currentTheme}
          onThemeChange={setTheme}
          showAdvancedUI={showAdvancedUI}
          isMobile={isMobile}
          isCollapsed={isControlsBarCollapsed}
          onToggleCollapse={() => setIsControlsBarCollapsed(!isControlsBarCollapsed)}
          canvasName={activeCanvas?.name || 'New Canvas'}
          onSizeChange={handleSizeChange}
        />

        {/* More Tools Expandable Toolbar - Desktop only, mobile uses bottom toolbar */}
        {!isMobile && <ExpandableToolbar
          isExpanded={isToolbarExpanded}
          onToggle={() => setIsToolbarExpanded(!isToolbarExpanded)}
          onCollapseControls={() => {
            setIsControlsBarCollapsed(true);
            setIsToolbarExpanded(false);
          }}
          onOpenStickers={() => { togglePanel(); if (!isPanelOpen) handleModeChange('edit'); }}
          onOpenDock={() => { docker.toggle(); if (!docker.visible) handleModeChange('edit'); }}
          onOpenSettings={() => { }}
          onOpenProperties={() => openPropertiesPanel('shape')}
          onOpenLayers={() => setShowLayerPanel(!showLayerPanel)}
          onEnterFullscreen={handleFullscreenToggle}
          onOpenCanvasSize={() => { }}
          onOpenPerformance={handleOpenPerformance}
          onOpenHierarchy={() => setShowHierarchyPanel(!showHierarchyPanel)}
          onOpenDataSources={() => useDatabaseManagerStore.getState().open()}
          isPropertiesOpen={propertiesPanelOpen}
          isDockOpen={docker.visible}
          isPerformanceOpen={isPerformanceOpen}
          isHierarchyOpen={showHierarchyPanel}
          isDataSourcesOpen={useDatabaseManagerStore.getState().isOpen}
        />}

        <div
          ref={canvasContainerRef}
          className="canvas-container"
          style={{ flex: 1, position: 'relative', overflow: 'hidden', background: 'transparent', margin: hasParallaxBackground ? 16 : 0, cursor: mode === 'view' ? (isPanning ? 'grabbing' : 'grab') : 'default', zIndex: 1 }}
          onMouseDown={() => mode === 'view' && setIsPanning(true)}
          onMouseUp={() => setIsPanning(false)}
          onMouseLeave={() => setIsPanning(false)}
        >
          {/* MainCanvas is hidden in VR/AR modes to prevent double-rendering with SpatialCanvas */}
          {/* We keep it mounted to preserve widget state, but visually hide it */}
          <div style={{ display: isDesktopMode ? 'contents' : 'none' }}>
          <MainCanvas
            ref={canvasRef}
            canvasId={activeCanvasId}
            mode={mode}
            width={canvasRenderSize.width}
            height={canvasRenderSize.height}
            renderWidget={renderWidget}
            onModeChange={setMode}
            onSelectionChange={syncSelectionToStore}
            externalWidgetManifests={widgetManifests}
            onDockWidget={handleDockToDocker}
            showModeToggle={false}
            showZoomControls={false}
            showMinimap={false}
            showNavigator={false}
            showModeHint={false}
            autoSaveInterval={30000}
            accentColor={accentColor}
            backgroundStyle={backgroundStyle}
            eventBus={eventBusRef.current}
            onCanvasResize={handleSizeChange}
          >
            <WidgetDocker
              widgets={widgets}
              dockedIds={docker.dockedIds}
              isEditMode={mode === 'edit'}
              visible={docker.visible}
              onToggle={docker.toggle}
              onDock={docker.dock}
              onUndock={handleUndockFromDocker}
              renderWidget={renderDockerWidget}
              availableWidgets={availableWidgetsForDocker}
              onAddWidget={handleAddWidgetToDocker}
              position={docker.position}
              onPositionChange={docker.setPosition}
              canvasId={activeCanvasId}
            />
          </MainCanvas>
          </div>

          {showNavHint && !isMobile && <NavigationHint mode={mode} accentColor={accentColor} onDismiss={dismissNavHint} />}

          {/* WebGL/XR Renderer for VR/AR modes */}
          <SpatialCanvas active={!isDesktopMode} />
        </div>

        {isMobile && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: `8px 12px ${safeArea.bottom + 8}px`, background: 'rgba(15,15,25,0.95)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', borderTop: `1px solid ${accentColor}22` }}>
            <div style={{ display: 'flex', background: 'rgba(255,255,255,0.08)', borderRadius: 10, padding: 3, gap: 2, border: '1px solid rgba(255,255,255,0.1)' }}>
              <button onClick={() => { haptic('light'); handleModeChange('view'); }} style={{ padding: '8px 14px', minHeight: 38, fontSize: 13, fontWeight: 500, background: mode === 'view' ? `${accentColor}33` : 'transparent', border: 'none', borderRadius: 8, color: mode === 'view' ? 'var(--sn-cozy-lavender)' : '#94a3b8', cursor: 'pointer' }}>View</button>
              <button onClick={() => { haptic('light'); handleModeChange('edit'); }} style={{ padding: '8px 14px', minHeight: 38, fontSize: 13, fontWeight: 500, background: mode === 'edit' ? `${accentColor}33` : 'transparent', border: 'none', borderRadius: 8, color: mode === 'edit' ? 'var(--sn-cozy-lavender)' : '#94a3b8', cursor: 'pointer' }}>Edit</button>
            </div>
            {/* Sign In / Profile Button - Always visible on mobile */}
            {!isAuthenticated ? (
              <button
                onClick={async () => {
                  haptic('light');
                  try {
                    const result = await signInWithOAuth('google');
                    if (result.error) {
                      console.error('[MobileToolbar] Sign in error:', result.error);
                      alert(`Sign in failed: ${result.error.message}`);
                    }
                  } catch (err) {
                    console.error('[MobileToolbar] Sign in exception:', err);
                    alert(`Sign in failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
                  }
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 14px',
                  minHeight: 38,
                  fontSize: 13,
                  fontWeight: 600,
                  background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.4) 0%, rgba(168, 85, 247, 0.3) 100%)',
                  border: '1px solid rgba(139, 92, 246, 0.5)',
                  borderRadius: 10,
                  color: '#e2e8f0',
                  cursor: 'pointer',
                }}
                aria-label="Sign in"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" style={{ display: 'block' }}>
                  <path fill="#fff" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#fff" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#fff" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#fff" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                Sign In
              </button>
            ) : (
              <button
                onClick={() => { haptic('light'); navigate('/settings/profile'); }}
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '50%',
                  border: '2px solid var(--sn-accent-primary, #8b5cf6)',
                  background: profile?.avatarUrl
                    ? `url(${profile.avatarUrl}) center/cover`
                    : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0,
                }}
                aria-label="Profile"
                title={profile?.username || 'Profile'}
              >
                {!profile?.avatarUrl && (
                  <span style={{ color: 'white', fontSize: 12, fontWeight: 600 }}>
                    {profile?.username?.[0]?.toUpperCase() || 'U'}
                  </span>
                )}
              </button>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button onClick={() => canvasRef.current?.zoomTo(0.8)} style={{ width: 38, height: 38, background: `${accentColor}25`, border: 'none', borderRadius: 8, color: '#e2e8f0', fontSize: 18, cursor: 'pointer' }}>−</button>
              <button onClick={() => canvasRef.current?.fitToView()} style={{ padding: '6px 12px', minHeight: 38, background: 'transparent', border: `1px solid ${accentColor}33`, borderRadius: 8, color: '#94a3b8', fontSize: 11, cursor: 'pointer' }}>Fit</button>
              <button onClick={() => canvasRef.current?.zoomTo(1.25)} style={{ width: 38, height: 38, background: `${accentColor}25`, border: 'none', borderRadius: 8, color: '#e2e8f0', fontSize: 18, cursor: 'pointer' }}>+</button>
            </div>
          </div>
        )}
      </main>

      <LibraryPanel widgetManifests={widgetManifests} onAddWidget={handleAddWidget} onAddSticker={handleAddSticker} canvasId={activeCanvasId} position="right" />

      <FullscreenPreview
        isOpen={isFullscreen}
        onClose={() => setIsFullscreen(false)}
        title="Canvas Preview"
        accentColor={accentColor}
        onZoomIn={() => canvasRef.current?.zoomTo(1.25)}
        onZoomOut={() => canvasRef.current?.zoomTo(0.8)}
        onResetView={() => canvasRef.current?.fitToView()}
        canvasWidth={canvasSize.width}
        canvasHeight={canvasSize.height}
        renderCanvas={fullscreenRenderCanvas}
      >
        <MainCanvas
          canvasId={activeCanvasId}
          mode="view"
          width={canvasSize.width}
          height={canvasSize.height}
          renderWidget={renderWidget}
          externalWidgetManifests={widgetManifests}
          showModeToggle={false}
          showZoomControls={false}
          showMinimap={false}
          showNavigator={false}
          accentColor={accentColor}
          constrainToCanvas={true}
          initialWidgets={fullscreenWidgets}
          backgroundStyle={backgroundStyle}
        />
      </FullscreenPreview>

      <CreateTabDialog isOpen={isCreateTabDialogOpen} onClose={() => setIsCreateTabDialogOpen(false)} accentColor={accentColor} />
      <InviteDialog canvasId={activeCanvasId} isOpen={showInviteDialog} onClose={() => setShowInviteDialog(false)} canInvite={true} />

      {/* Layer Panel */}
      <LayerPanel isOpen={showLayerPanel} onClose={() => setShowLayerPanel(false)} />

      {/* Hierarchy Panel - More Tools Module */}
      <MoreToolsModule
        isOpen={showHierarchyPanel}
        onClose={() => setShowHierarchyPanel(false)}
      />

      {/* Properties Panel */}
      <PropertiesPanel
        isOpen={propertiesPanelOpen}
        onClose={closePropertiesPanel}
      />

      {/* Database Manager Slideout */}
      <DatabaseManagerSlideout />

      {tabs.map((tab) => (
        <TabContainerWrapper
          key={tab.id}
          tabId={tab.id}
          title={tab.title}
          isOpen={tab.isOpen}
          panelWidth={tab.panelWidth}
          buttonVerticalPosition={tab.buttonVerticalPosition}
          buttonSide={tab.buttonSide}
          togglePanel={() => updateTab(tab.id, { isOpen: !tab.isOpen })}
          onClose={() => deleteTab(tab.id)}
          setButtonVerticalPosition={(position) => updateTab(tab.id, { buttonVerticalPosition: position })}
          setButtonSide={(side) => updateTab(tab.id, { buttonSide: side })}
          widgets={widgets}
          isEditMode={mode === 'edit'}
          renderWidget={renderWidget}
          availableWidgets={availableWidgetsForDocker}
          onAddWidget={handleAddWidgetToDocker}
          canvasId={activeCanvasId}
          tabConfig={tab.config}
          tabIcon={tab.icon}
          onConfigChange={updateTabConfig}
          accentColor={accentColor}
        />
      ))}

      <style>{landingAnimationsCSS}</style>
    </div>
  );
};

export default LandingPage;
