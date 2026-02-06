/**
 * StickerNest v2 - Canvas Page
 *
 * Main canvas editing page - extracted from App.tsx for better separation of concerns.
 * Handles canvas viewing, editing, widget management, and sticker interactions.
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useParams, useNavigate } from 'react-router-dom';
import { RuntimeContext } from '../runtime/RuntimeContext';
import { CanvasRenderer } from '../components/CanvasRenderer';
import { CanvasRuntime } from '../runtime/CanvasRuntime';
import { CanvasMode } from '../types/runtime';
import { WidgetLibraryImproved as WidgetLibrary } from '../components/WidgetLibrary/WidgetLibraryImproved';
import { LOCAL_TEST_WIDGETS } from '../components/WidgetLibrary';
import { getAllBuiltinManifests } from '../widgets/builtin';
import { useAuth } from '../contexts/AuthContext';
import { AuthModal } from '../components/AuthModal';
import { ContextToolbar } from '../components/ContextToolbar';
import { PropertiesPanel } from '../components/PropertiesPanel';
import { CenterGuides } from '../components/CenterGuides';
import { useCanvasStore } from '../state/useCanvasStore';
import { useTabsStore } from '../state/useTabsStore';
import { useCanvasExtendedStore } from '../state/useCanvasExtendedStore';
import { useCanvasManager } from '../services/canvasManager';
import { savePipeline } from '../services/pipelinesClient';
import { DashboardManager } from '../components/DashboardManager';
import { ShareDialog } from '../components/ShareDialog';
import { CanvasSizeDialog } from '../components/CanvasSizeDialog';
import { CanvasSelectorDropdown } from '../components/CanvasSelectorDropdown';
import { CanvasSettingsDialog } from '../components/CanvasSettingsDialog';
import { StickerLibrary } from '../components/StickerLibrary';
import { StickerPropertiesPanel } from '../components/StickerPropertiesPanel';
import { DockPanel } from '../components/DockPanel';
import { LayerPanel } from '../components/LayerPanel';
import { UnifiedHierarchyPanel } from '../components/UnifiedHierarchyPanel';
import { CreativeToolbar } from '../components/CreativeToolbar';
import { CanvasToolbar } from '../components/canvas/CanvasToolbar';
import { ExpandableToolbar } from '../components/canvas/ExpandableToolbar';
import { SaveStatusIndicator } from '../components/canvas/SaveStatusIndicator';
import { GalleryPanel } from '../components/canvas/GalleryPanel';
import { useAutosave } from '../hooks/useAutosave';
import { SocialSidebar } from '../components/SocialSidebar/SocialSidebar';
import { DEFAULT_CANVAS_SETTINGS, CanvasSettings } from '../types/domain';
import { useStickerStore } from '../state/useStickerStore';
import { useViewport, useTouchDevice } from '../hooks/useResponsive';
import { MobileBottomSheet, MobileActionButton } from '../components/MobileNav';
import { SNIcon, type IconName } from '../shared-ui/SNIcon';
import { SNIconButton } from '../shared-ui/SNIconButton';
import { MobileCanvasToolbar } from '../components/mobile/MobileCanvasToolbar';
import { useDebugShortcuts, useShowShortcutsHint } from '../hooks/useDebugShortcuts';
import { useCanvasKeyboardShortcuts } from '../hooks/useCanvasKeyboardShortcuts';
import { useCanvasHistoryTracking } from '../hooks/useCanvasHistoryTracking';
import { debug } from '../utils/debug';
import { SocialManager } from '../runtime/SocialManager';
import { CursorOverlay, SelectionHighlight, CollaboratorAvatars, PresenceBadge, ConnectionStatusIndicator } from '../components/collaboration';
import { useCollaboration } from '../hooks/useCollaboration';
import { CollaborationService } from '../services/CollaborationService';
import { CollaboratorManager, InviteDialog } from '../components/permissions';
import { CanvasPermissionService, type PermissionCheckResult, type CollabRole } from '../services/CanvasPermissionService';
import { SpatialCanvas } from '../components/spatial';
import { useActiveSpatialMode } from '../state/useSpatialModeStore';
import { SpatialModeToggle } from '../components/SpatialModeToggle';
import { DeviceViewportSelector } from '../components/LandingCanvas/DeviceViewportSelector';
import { useWidgetSync } from '../hooks/useWidgetSync';
import { ToolPanelContainer } from '../components/tools';
import { useDatabaseManagerStore } from '../state/useDatabaseManagerStore';
import styles from './CanvasPage.module.css';

// =============================================================================
// Types
// =============================================================================

interface CanvasPageProps {
  runtime: RuntimeContext;
  canvasRuntime: CanvasRuntime;
  onModeChange?: (mode: CanvasMode) => void;
}

// =============================================================================
// Mobile Action Menu Components
// =============================================================================

interface MobileActionItemProps {
  icon: IconName;
  label: string;
  hint?: string;
  isActive?: boolean;
  destructive?: boolean;
  onClick: () => void;
}

const MobileActionItem: React.FC<MobileActionItemProps> = ({ icon, label, hint, isActive, destructive, onClick }) => (
  <button
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      width: '100%',
      padding: '10px 12px',
      background: isActive ? 'rgba(139, 92, 246, 0.08)' : 'transparent',
      border: isActive ? '1px solid rgba(139, 92, 246, 0.15)' : '1px solid transparent',
      borderRadius: 10,
      color: destructive ? 'var(--sn-accent-error, #ef4444)' : 'var(--sn-text-primary, #e2e8f0)',
      fontSize: 14,
      fontWeight: 500,
      cursor: 'pointer',
      textAlign: 'left',
      minHeight: 44,
      WebkitTapHighlightColor: 'transparent',
    }}
  >
    <span style={{
      width: 34,
      height: 34,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: isActive ? 'rgba(139, 92, 246, 0.15)' : 'rgba(255, 255, 255, 0.04)',
      borderRadius: 8,
      flexShrink: 0,
      color: isActive ? 'var(--sn-accent-primary, #8b5cf6)' : 'inherit',
    }}>
      <SNIcon name={icon} size="sm" />
    </span>
    <span style={{ flex: 1 }}>{label}</span>
    {hint && <span style={{ fontSize: 12, color: 'var(--sn-text-tertiary, #64748b)' }}>{hint}</span>}
    {isActive && (
      <span style={{
        width: 8, height: 8, borderRadius: '50%',
        background: 'var(--sn-accent-primary, #8b5cf6)',
        boxShadow: '0 0 8px var(--sn-accent-primary, #8b5cf6)',
        flexShrink: 0,
      }} />
    )}
  </button>
);

const MobileSectionHeader: React.FC<{ label: string }> = ({ label }) => (
  <div style={{
    padding: '12px 12px 6px',
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--sn-text-tertiary, #64748b)',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  }}>
    <span style={{
      width: 16, height: 1,
      background: 'linear-gradient(90deg, var(--sn-accent-primary, #8b5cf6) 0%, transparent 100%)',
      opacity: 0.4,
    }} />
    {label}
  </div>
);

// =============================================================================
// Component
// =============================================================================

export const CanvasPage: React.FC<CanvasPageProps> = ({
  runtime,
  canvasRuntime,
  onModeChange,
}) => {
  // Router hooks
  const { canvasId: urlCanvasId } = useParams<{ canvasId?: string }>();
  const navigate = useNavigate();

  // Auth state
  const { profile, isAuthenticated, isLoading: authLoading, signOut, isLocalDevMode } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);

  // SECURITY: Require authenticated user - no demo fallback for canvas editing
  // The RequireAuth wrapper should have already redirected unauthenticated users,
  // but this serves as a backup check and provides the correct user ID
  const user = profile
    ? { userId: profile.id, username: profile.username, email: profile.email, role: profile.role }
    : isLocalDevMode
      ? { userId: 'dev-user', username: 'Dev User', email: 'dev@stickernest.local', role: 'admin' as const }
      : null;

  // If somehow we reach here without auth (shouldn't happen with RequireAuth wrapper)
  // redirect to login - but only after auth loading is complete
  useEffect(() => {
    if (!authLoading && !user && !isLocalDevMode) {
      console.warn('[CanvasPage] No authenticated user, redirecting to login');
      navigate('/login', { state: { from: `/canvas/${urlCanvasId}` } });
    }
  }, [authLoading, user, isLocalDevMode, navigate, urlCanvasId]);

  // Canvas manager hook - use authenticated user ID (fallback to empty string if not authenticated)
  // The empty string case is handled by early return below
  const {
    canvases,
    currentCanvasId,
    isLoading: canvasLoading,
    createCanvas,
    loadCanvas,
    saveCanvas,
    deleteCanvas,
    updateShareSettings,
    updateCanvasMetadata,
    resizeCanvas,
    refreshCanvases,
  } = useCanvasManager(user?.userId || '');

  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const [canvasBounds, setCanvasBounds] = useState({ width: 0, height: 0 });

  // Responsive hooks
  const { isMobile, width, height } = useViewport();
  const touchCapabilities = useTouchDevice();

  // Enable mobile-optimized UI on mobile devices
  const shouldShowMobileUI = isMobile;

  // DEBUG: Very visible mobile debug info
  const [showMobileDebug] = useState(true);

  // Spatial mode (VR/AR/Desktop)
  const spatialMode = useActiveSpatialMode();
  const isDesktopMode = spatialMode === 'desktop';

  // Debug logging for spatial mode changes
  useEffect(() => {
    console.log('[CanvasPage] Spatial mode changed:', {
      spatialMode,
      isDesktopMode,
      shouldShowSpatialCanvas: !isDesktopMode,
    });
  }, [spatialMode, isDesktopMode]);

  // DEBUG: Log mobile detection
  useEffect(() => {
    console.log('[CanvasPage] 🔴 MOBILE DEBUG - BUILD 2026-01-19-v1:', {
      isMobile,
      shouldShowMobileUI,
      viewportWidth: width,
      viewportHeight: height,
      touchCapabilities,
      willShowHeader: !isFullscreen,
      willShowExpandableToolbar: !isFullscreen,
      willShowDesktopFeatures: !shouldShowMobileUI,
    });
  }, [isMobile, shouldShowMobileUI, width, height, touchCapabilities, isFullscreen]);

  // IMPORTANT: Keep widgets synced to Zustand store at page level
  // This ensures SpatialScene can access widgets even when CanvasRenderer is unmounted
  const { widgets: syncedWidgets, refresh: refreshWidgets } = useWidgetSync({ runtime });

  // Refresh widget sync when entering VR/AR mode
  useEffect(() => {
    if (!isDesktopMode) {
      console.log('[CanvasPage] Entering spatial mode, refreshing widgets...');
      refreshWidgets();
    }
  }, [isDesktopMode, refreshWidgets]);

  // Determine active canvas ID
  const activeCanvasId = urlCanvasId || currentCanvasId || 'canvas-1';

  // Get current canvas data for dimensions
  const currentCanvas = canvases.find(c => c.id === activeCanvasId);
  const canvasSizingMode = useCanvasExtendedStore(s => s.canvasSizingMode);
  const setCanvasDimensions = useCanvasExtendedStore(s => s.setCanvasDimensions);
  const renderCanvasSize = useMemo(() => {
    if (canvasSizingMode === 'responsive' && canvasBounds.width > 0 && canvasBounds.height > 0) {
      return {
        width: Math.max(320, Math.round(canvasBounds.width)),
        height: Math.max(400, Math.round(canvasBounds.height)),
      };
    }
    return {
      width: currentCanvas?.width || 1920,
      height: currentCanvas?.height || 1080,
    };
  }, [canvasSizingMode, currentCanvas, canvasBounds.height, canvasBounds.width]);

  useEffect(() => {
    if (canvasSizingMode !== 'responsive') return;
    if (renderCanvasSize.width > 0 && renderCanvasSize.height > 0) {
      setCanvasDimensions(renderCanvasSize.width, renderCanvasSize.height, false);
    }
  }, [canvasSizingMode, renderCanvasSize.height, renderCanvasSize.width, setCanvasDimensions]);

  // Canvas store integration - with defensive checks for store hydration
  const storeMode = useCanvasStore(state => state?.mode ?? 'edit');
  const setStoreMode = useCanvasStore(state => state.setMode);
  const isPropertiesPanelOpen = useCanvasStore(state => state?.isPropertiesPanelOpen ?? false);
  const setPropertiesPanelOpen = useCanvasStore(state => state.setPropertiesPanelOpen);
  const initialize = useCanvasStore(state => state.initialize);
  const storeWidgets = useCanvasStore(state => state?.widgets ?? new Map());

  // Dashboard save/load state
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [showSizeDialog, setShowSizeDialog] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [showCollaboratorManager, setShowCollaboratorManager] = useState(false);
  const [showInviteDialog, setShowInviteDialog] = useState(false);

  // Expandable toolbar, layer panel, social sidebar, and gallery panel state
  const [isToolbarExpanded, setIsToolbarExpanded] = useState(false);
  const [showLayerPanel, setShowLayerPanel] = useState(false);
  const [showHierarchyPanel, setShowHierarchyPanel] = useState(false);
  const [showSocialSidebar, setShowSocialSidebar] = useState(false);
  const [showGalleryPanel, setShowGalleryPanel] = useState(false);

  // Tabs state (for performance tools panel)
  const tabs = useTabsStore((s) => s.tabs);
  const createTypedTab = useTabsStore((s) => s.createTypedTab);
  const updateTab = useTabsStore((s) => s.updateTab);
  const setActiveTab = useTabsStore((s) => s.setActiveTab);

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

  // Permission state
  const [permissions, setPermissions] = useState<PermissionCheckResult>({
    hasAccess: true,
    role: null,
    canEdit: true,
    canInvite: false,
    canManage: false,
    isOwner: false,
  });

  // Canvas settings state
  const [canvasSettings, setCanvasSettings] = useState<CanvasSettings>(DEFAULT_CANVAS_SETTINGS);

  // Mobile-specific state
  const [showMobileWidgetLibrary, setShowMobileWidgetLibrary] = useState(false);
  const [showMobileActionsMenu, setShowMobileActionsMenu] = useState(false);
  const [showStickerLibrary, setShowStickerLibrary] = useState(false);
  const [showStickerProperties, setShowStickerProperties] = useState(false);

  // Fullscreen mode (from store for toolbar integration)
  const isFullscreen = useCanvasStore(state => state.isFullscreen);
  const setFullscreen = useCanvasStore(state => state.setFullscreen);

  // DEBUG: Log isFullscreen and full panel visibility check
  useEffect(() => {
    console.log('[CanvasPage] 🔴 TOOL PANEL VISIBILITY:', {
      isMobile,
      isFullscreen,
      willShowToolPanel: !isMobile && !isFullscreen,
      storeMode,
    });
  }, [isMobile, isFullscreen, storeMode]);

  // Sticker store - use useShallow to prevent infinite loops
  const {
    addSticker,
    removeSticker,
    addDockZone,
    getDockZonesByCanvas,
    updateDockZone,
    dockWidget,
    undockWidget,
    draggedWidgetId,
    selectedStickerId,
    selectSticker,
    stickers: allStickers,
  } = useStickerStore(useShallow((s) => ({
    addSticker: s.addSticker,
    removeSticker: s.removeSticker,
    addDockZone: s.addDockZone,
    getDockZonesByCanvas: s.getDockZonesByCanvas,
    updateDockZone: s.updateDockZone,
    dockWidget: s.dockWidget,
    undockWidget: s.undockWidget,
    draggedWidgetId: s.draggedWidgetId,
    selectedStickerId: s.selectedStickerId,
    selectSticker: s.selectSticker,
    stickers: s.stickers,
  })));

  // Get selected sticker instance
  const selectedSticker = selectedStickerId ? allStickers.get(selectedStickerId) : null;

  // Debug shortcuts
  useShowShortcutsHint();
  useDebugShortcuts({
    dumpState: () => {
      debug.group('State Dump', () => {
        console.log('Canvas Store:', useCanvasStore.getState());
        console.log('Sticker Store:', useStickerStore.getState());
        console.log('Runtime Widgets:', runtime.widgetInstances);
      });
    },
  });

  // Canvas keyboard shortcuts (Ctrl+Z undo, Ctrl+Y redo, Delete, etc.)
  useCanvasKeyboardShortcuts({ enabled: true });
  useCanvasHistoryTracking(true);

  // Initialize canvas store and load canvas from URL
  useEffect(() => {
    if (!user) return; // Don't initialize without authenticated user
    initialize(activeCanvasId, user.userId);
  }, [initialize, user, activeCanvasId]);

  // State to track if permission check has completed
  const [permissionChecked, setPermissionChecked] = useState(false);

  // SECURITY: Check permissions FIRST before loading any canvas data
  useEffect(() => {
    const checkPermissionsAndLoad = async () => {
      // Wait for auth to finish loading before checking permissions
      if (authLoading) {
        return;
      }

      setPermissionChecked(false);

      // For dev mode without activeCanvasId, grant full access
      if (!activeCanvasId) {
        setPermissions({
          hasAccess: true,
          role: isLocalDevMode ? 'owner' as CollabRole : 'viewer' as CollabRole,
          canEdit: isLocalDevMode,
          canInvite: isLocalDevMode,
          canManage: isLocalDevMode,
          isOwner: isLocalDevMode,
        });
        setPermissionChecked(true);
        return;
      }

      // For unauthenticated users (shouldn't happen with RequireAuth, but handle gracefully)
      if (!isAuthenticated && !isLocalDevMode) {
        console.warn('[CanvasPage] Unauthenticated user attempting to access canvas');
        setPermissions({
          hasAccess: false,
          role: null,
          canEdit: false,
          canInvite: false,
          canManage: false,
          isOwner: false,
        });
        setPermissionChecked(true);
        navigate('/login', { state: { from: `/canvas/${activeCanvasId}` } });
        return;
      }

      // Dev mode gets full access
      if (isLocalDevMode) {
        setPermissions({
          hasAccess: true,
          role: 'owner' as CollabRole,
          canEdit: true,
          canInvite: true,
          canManage: true,
          isOwner: true,
        });
        setPermissionChecked(true);
        return;
      }

      // Check permissions via CanvasPermissionService BEFORE loading
      console.log('[CanvasPage] Checking permissions for canvas:', activeCanvasId);
      const result = await CanvasPermissionService.checkAccess(activeCanvasId);
      setPermissions(result);
      setPermissionChecked(true);

      // If no access, show error and don't proceed to load
      if (!result.hasAccess) {
        console.warn('[CanvasPage] Access denied to canvas:', activeCanvasId);
        setSaveStatus('You do not have access to this canvas');
        // Redirect to explore page after a delay
        setTimeout(() => {
          navigate('/explore');
        }, 2000);
      }
    };

    checkPermissionsAndLoad();
  }, [activeCanvasId, authLoading, isAuthenticated, isLocalDevMode, navigate]);

  // Create default dock zone for the canvas if one doesn't exist
  const dockZones = getDockZonesByCanvas(activeCanvasId);
  const mainDockZone = dockZones.find(z => z.type === 'sidebar' && z.name === 'Widget Dock');

  useEffect(() => {
    const zones = getDockZonesByCanvas(activeCanvasId);
    const existingDockZone = zones.find(z => z.type === 'sidebar' && z.name === 'Widget Dock');

    if (!existingDockZone && activeCanvasId) {
      addDockZone({
        id: `dock-${activeCanvasId}-sidebar`,
        canvasId: activeCanvasId,
        type: 'sidebar',
        name: 'Widget Dock',
        width: 300,
        height: 400,
        position: { x: 20, y: 100 },
        dockedWidgetIds: [],
        layout: 'vertical',
        gap: 8,
        padding: 8,
        acceptsDrops: true,
        zIndex: 1000,
        visible: false,
      });
    }
  }, [activeCanvasId, addDockZone, getDockZonesByCanvas]);

  // Load canvas ONLY after permissions are verified
  useEffect(() => {
    const loadCanvasData = async () => {
      // SECURITY: Don't load until permissions have been checked
      if (!permissionChecked) {
        console.log('[CanvasPage] Waiting for permission check before loading canvas');
        return;
      }

      // SECURITY: Don't load if user doesn't have access
      if (!permissions.hasAccess) {
        console.warn('[CanvasPage] Skipping canvas load - no access');
        return;
      }

      if (!urlCanvasId) return;

      console.log('[CanvasPage] Permission verified, loading canvas:', urlCanvasId);
      const result = await loadCanvas(urlCanvasId);
      if (result.success && result.data) {
        const { widgets, pipelines } = result.data;

        // Clear existing widgets - copy array first to avoid mutation during iteration
        const existingIds = runtime.widgetInstances.map(w => w.id);
        existingIds.forEach(id => runtime.removeWidgetInstance(id));

        widgets.forEach(widget => runtime.addWidgetInstance(widget));

        if (canvasRuntime.getContext()) {
          await canvasRuntime.loadWidgets(widgets);
        }

        runtime.eventBus.emit({
          type: 'dashboard:loaded',
          scope: 'canvas',
          payload: { canvasId: urlCanvasId, widgetCount: widgets.length }
        });
      }
    };

    loadCanvasData();
  }, [urlCanvasId, loadCanvas, runtime, canvasRuntime, permissionChecked, permissions.hasAccess]);

  // Track canvas container size
  useEffect(() => {
    if (!canvasContainerRef.current) return;

    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        setCanvasBounds({
          width: entry.contentRect.width,
          height: entry.contentRect.height
        });
      }
    });

    observer.observe(canvasContainerRef.current);
    return () => observer.disconnect();
  }, []);

  // Initialize SocialManager
  useEffect(() => {
    if (!user) return; // Don't initialize without authenticated user
    new SocialManager(runtime.eventBus, user.userId);
  }, [runtime.eventBus, user]);

  // Collaboration hook for cursor/selection broadcasting
  const {
    isConnected: isCollabConnected,
    collaboratorCount,
    broadcastCursor,
    broadcastSelection,
    broadcastWidgetMove,
    broadcastWidgetResize,
    broadcastWidgetCreate,
    broadcastWidgetDelete,
  } = useCollaboration();

  // Canvas viewport for cursor overlay
  const canvasScale = useCanvasStore((s) => s.viewport?.zoom ?? 1);
  const canvasPan = useCanvasStore((s) => ({ x: s.viewport?.panX ?? 0, y: s.viewport?.panY ?? 0 }));

  // Autosave hook - only enabled when authenticated and can edit
  const {
    status: autosaveStatus,
    error: autosaveError,
    lastSaved: lastAutosaved,
  } = useAutosave(
    async () => {
      const result = await saveCanvas();
      return { success: result.success, error: result.error };
    },
    {
      enabled: isAuthenticated && permissions.canEdit && !isLocalDevMode,
      debounceMs: 2000,
    }
  );

  // Broadcast cursor position on mouse move over canvas
  const handleCanvasMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isCollabConnected) return;

    // Get position relative to canvas container
    const rect = canvasContainerRef.current?.getBoundingClientRect();
    if (!rect) return;

    // Convert to canvas coordinates (accounting for pan and zoom)
    const x = (e.clientX - rect.left - canvasPan.x) / canvasScale;
    const y = (e.clientY - rect.top - canvasPan.y) / canvasScale;

    broadcastCursor(x, y);
  }, [isCollabConnected, canvasPan, canvasScale, broadcastCursor]);

  // Broadcast selection changes when selection changes
  // Use the raw Set to avoid creating new array references on each render
  // Added defensive check for store hydration
  const selectionSet = useCanvasStore((s) => s?.selection?.selectedIds ?? new Set());
  const selectedWidgetIds = useMemo(() => Array.from(selectionSet), [selectionSet]);
  useEffect(() => {
    if (isCollabConnected) {
      broadcastSelection(selectedWidgetIds);
    }
  }, [selectedWidgetIds, isCollabConnected, broadcastSelection]);

  // Listen for local widget changes and broadcast to collaborators
  useEffect(() => {
    if (!isCollabConnected) return;

    const unsubMove = runtime.eventBus.on('widget:move', (event) => {
      const { widgetId, position } = event.payload || {};
      if (widgetId && position) {
        broadcastWidgetMove(widgetId, position);
      }
    });

    const unsubResize = runtime.eventBus.on('widget:resize', (event) => {
      const { widgetId, width, height } = event.payload || {};
      if (widgetId && width && height) {
        broadcastWidgetResize(widgetId, { width, height });
      }
    });

    const unsubAdded = runtime.eventBus.on('widget:added', (event) => {
      const widget = event.payload;
      if (widget?.widgetInstanceId) {
        const instance = runtime.getWidgetInstance(widget.widgetInstanceId);
        if (instance) {
          broadcastWidgetCreate({
            id: instance.id,
            widgetDefId: instance.widgetDefId,
            version: instance.version,
            position: instance.position,
            width: instance.width,
            height: instance.height,
            zIndex: instance.zIndex,
            state: instance.state,
          });
        }
      }
    });

    const unsubRemoved = runtime.eventBus.on('widget:removed', (event) => {
      const { widgetInstanceId } = event.payload || {};
      if (widgetInstanceId) {
        broadcastWidgetDelete(widgetInstanceId);
      }
    });

    return () => {
      unsubMove();
      unsubResize();
      unsubAdded();
      unsubRemoved();
    };
  }, [isCollabConnected, runtime, broadcastWidgetMove, broadcastWidgetResize, broadcastWidgetCreate, broadcastWidgetDelete]);

  // Toggle fullscreen with browser API
  const enterFullscreen = useCallback(async () => {
    setFullscreen(true);
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      // Browser fullscreen may fail (user gesture required), but our CSS fullscreen still works
      console.debug('Browser fullscreen not available:', err);
    }
  }, [setFullscreen]);

  const exitFullscreen = useCallback(async () => {
    setFullscreen(false);
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.debug('Exit fullscreen error:', err);
    }
  }, [setFullscreen]);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  // Handle keyboard shortcuts for fullscreen (F to toggle, ESC to exit)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      if (e.key === 'Escape' && isFullscreen) {
        exitFullscreen();
      } else if (e.key === 'f' || e.key === 'F') {
        // Only toggle with F if not holding modifier keys
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          toggleFullscreen();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, exitFullscreen, toggleFullscreen]);

  // Sync state with browser fullscreen changes (e.g., user presses browser's ESC)
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        setFullscreen(false);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [isFullscreen, setFullscreen]);

  // Listen for sticker events
  useEffect(() => {
    const unsubContextMenu = runtime.eventBus.on('sticker:context-menu', (event) => {
      if (storeMode === 'edit' && event.payload?.stickerId) {
        selectSticker(event.payload.stickerId);
        setShowStickerProperties(true);
      }
    });

    const unsubDoubleClick = runtime.eventBus.on('sticker:double-click', (event) => {
      if (storeMode === 'edit' && event.payload?.stickerId) {
        selectSticker(event.payload.stickerId);
        setShowStickerProperties(true);
      }
    });

    const unsubSpawnWidget = runtime.eventBus.on('sticker:spawn-widget', (event) => {
      const { stickerId, widgetDefId, position, offset } = event.payload || {};
      if (!stickerId || !widgetDefId) return;

      const sticker = useStickerStore.getState().stickers.get(stickerId);
      if (!sticker) return;

      let widgetX = sticker.position.x;
      let widgetY = sticker.position.y;

      switch (position) {
        case 'right':
          widgetX = sticker.position.x + sticker.width + (offset?.x || 20);
          widgetY = sticker.position.y + (offset?.y || 0);
          break;
        case 'left':
          widgetX = sticker.position.x - 320 - (offset?.x || 20);
          widgetY = sticker.position.y + (offset?.y || 0);
          break;
        case 'above':
          widgetX = sticker.position.x + (offset?.x || 0);
          widgetY = sticker.position.y - 240 - (offset?.y || 20);
          break;
        case 'below':
          widgetX = sticker.position.x + (offset?.x || 0);
          widgetY = sticker.position.y + sticker.height + (offset?.y || 20);
          break;
        case 'center':
          widgetX = 400;
          widgetY = 200;
          break;
        case 'overlay':
        default:
          widgetX = sticker.position.x + (offset?.x || 0);
          widgetY = sticker.position.y + (offset?.y || 0);
          break;
      }

      runtime.eventBus.emit({
        type: 'widget:add-request',
        scope: 'canvas',
        payload: {
          widgetDefId,
          version: '1.0.0',
          source: 'local',
          positionOffset: { x: widgetX - 100, y: widgetY - 100 },
          stickerId
        }
      });
    });

    const unsubWidgetAdded = runtime.eventBus.on('widget:added', (event) => {
      const { widgetInstanceId, stickerId: stickerIdFromEvent } = event.payload || {};
      if (stickerIdFromEvent && widgetInstanceId) {
        useStickerStore.getState().setLinkedWidgetInstance(stickerIdFromEvent, widgetInstanceId);
      }
    });

    const unsubWidgetRemoved = runtime.eventBus.on('widget:removed', (event) => {
      const { widgetInstanceId } = event.payload || {};
      if (widgetInstanceId) {
        const stickers = useStickerStore.getState().stickers;
        for (const [stickerId, sticker] of stickers) {
          if (sticker.linkedWidgetInstanceId === widgetInstanceId) {
            useStickerStore.getState().setLinkedWidgetInstance(stickerId, undefined);
            useStickerStore.getState().setWidgetVisible(stickerId, false);
            break;
          }
        }
      }
    });

    const unsubVisibilityChange = runtime.eventBus.on('widget:visibility-change', (event) => {
      const { widgetInstanceId, visible } = event.payload || {};
      if (widgetInstanceId !== undefined && visible !== undefined) {
        useCanvasStore.getState().setVisible(widgetInstanceId, visible);

        // Also sync sticker widgetVisible state
        const stickers = useStickerStore.getState().stickers;
        for (const [stickerId, sticker] of stickers) {
          if (sticker.linkedWidgetInstanceId === widgetInstanceId) {
            useStickerStore.getState().setWidgetVisible(stickerId, visible);
            break;
          }
        }
      }
    });

    return () => {
      unsubContextMenu();
      unsubDoubleClick();
      unsubSpawnWidget();
      unsubWidgetAdded();
      unsubWidgetRemoved();
      unsubVisibilityChange();
    };
  }, [runtime.eventBus, storeMode, selectSticker]);

  // =============================================================================
  // Handlers
  // =============================================================================

  const handleCanvasModeChange = useCallback((mode: CanvasMode) => {
    // Check permissions for edit modes
    if ((mode === 'edit' || mode === 'connect') && !permissions.canEdit) {
      setSaveStatus('You do not have edit permission on this canvas');
      setTimeout(() => setSaveStatus(null), 3000);
      return;
    }
    setStoreMode(mode);
    onModeChange?.(mode);
  }, [setStoreMode, onModeChange, permissions.canEdit]);

  const handleSaveDashboard = useCallback(async () => {
    // Check edit permission
    if (!permissions.canEdit) {
      setSaveStatus('You do not have permission to save this canvas');
      setTimeout(() => setSaveStatus(null), 3000);
      return;
    }

    setIsSaving(true);
    setSaveStatus(null);
    try {
      const result = await saveCanvas();
      const widgetCount = storeWidgets.size;

      if (result.success) {
        setSaveStatus(`Saved! (${widgetCount} widgets)`);
        setTimeout(() => setSaveStatus(null), 3000);
      } else {
        setSaveStatus(`Save failed: ${result.error}`);
      }
    } catch (error) {
      setSaveStatus(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsSaving(false);
    }
  }, [saveCanvas, storeWidgets.size, permissions.canEdit]);

  const handleLoadDashboard = useCallback(async (canvasId: string) => {
    setIsLoading(true);
    setShowLoadDialog(false);
    try {
      const result = await loadCanvas(canvasId);
      if (result.success && result.data) {
        const { widgets, pipelines } = result.data;

        // Clear existing widgets - copy array first to avoid mutation during iteration
        const existingIds = runtime.widgetInstances.map(w => w.id);
        existingIds.forEach(id => runtime.removeWidgetInstance(id));

        widgets.forEach(widget => runtime.addWidgetInstance(widget));
        await canvasRuntime.loadWidgets(widgets);

        if (pipelines && pipelines.length > 0) {
          for (const pipeline of pipelines) {
            await savePipeline(pipeline);
          }
        }

        runtime.eventBus.emit({
          type: 'dashboard:loaded',
          scope: 'canvas',
          payload: {
            canvasId,
            widgetCount: widgets.length,
            pipelineCount: pipelines.length
          }
        });

        navigate(`/canvas/${canvasId}`);
        setSaveStatus(`Loaded! (${widgets.length} widgets, ${pipelines.length} pipelines)`);
        setTimeout(() => setSaveStatus(null), 3000);
      } else {
        setSaveStatus(`Load failed: ${result.error}`);
      }
    } catch (error) {
      setSaveStatus(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  }, [loadCanvas, runtime, canvasRuntime, navigate]);

  const handleCreateCanvas = useCallback(async () => {
    const fallbackWidth = canvasBounds.width > 0 ? Math.round(canvasBounds.width) : 1920;
    const fallbackHeight = canvasBounds.height > 0 ? Math.round(canvasBounds.height) : 1080;
    const result = await createCanvas({
      name: 'New Canvas',
      width: fallbackWidth,
      height: fallbackHeight,
      visibility: 'private',
    });

    if (result.success && result.data) {
      navigate(`/canvas/${result.data.id}`);
      setSaveStatus('New canvas created!');
      setTimeout(() => setSaveStatus(null), 3000);
    }
  }, [createCanvas, navigate, canvasBounds.height, canvasBounds.width]);

  const handleRenameCanvas = useCallback(async (canvasId: string, newName: string) => {
    // Only owners can rename
    if (!permissions.isOwner && canvasId === activeCanvasId) {
      setSaveStatus('Only the owner can rename this canvas');
      setTimeout(() => setSaveStatus(null), 3000);
      return;
    }

    const result = await updateCanvasMetadata(canvasId, { name: newName });
    if (result.success) {
      await refreshCanvases();
      setSaveStatus(`Renamed to "${newName}"`);
      setTimeout(() => setSaveStatus(null), 2000);
    }
  }, [updateCanvasMetadata, refreshCanvases, permissions.isOwner, activeCanvasId]);

  const handleDeleteCanvas = useCallback(async (canvasId: string) => {
    // Only owners can delete
    if (!permissions.isOwner && canvasId === activeCanvasId) {
      setSaveStatus('Only the owner can delete this canvas');
      setTimeout(() => setSaveStatus(null), 3000);
      return;
    }

    const result = await deleteCanvas(canvasId);
    if (result.success) {
      if (canvasId === activeCanvasId) {
        navigate('/');
      }
      setSaveStatus('Canvas deleted');
      setTimeout(() => setSaveStatus(null), 2000);
    }
  }, [deleteCanvas, activeCanvasId, navigate, permissions.isOwner]);

  const handleSelectCanvas = useCallback((canvasId: string) => {
    navigate(`/canvas/${canvasId}`);
  }, [navigate]);

  // =============================================================================
  // Render
  // =============================================================================

  // Early return if not authenticated - show loading while redirecting
  if (!user && !isLocalDevMode) {
    return (
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--sn-bg-primary, #0f0f19)',
      }}>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 16,
        }}>
          <div style={{
            width: 48,
            height: 48,
            border: '3px solid rgba(139, 92, 246, 0.2)',
            borderTopColor: 'var(--sn-accent-primary, #8b5cf6)',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
          }} />
          <span style={{ color: 'var(--sn-text-secondary, #94a3b8)', fontSize: 14 }}>
            Redirecting to login...
          </span>
          <style>{`
            @keyframes spin {
              to { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.container} ${isFullscreen ? styles.fullscreen : ''}`}>
      {/* ================================================================
          HEADER BAR - hidden in fullscreen
          Mobile: Clean minimal bar (canvas name + mode + save indicator + more)
          Desktop: Full toolbar with all actions
          ================================================================ */}
      {!isFullscreen && shouldShowMobileUI && (
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            padding: '0 8px',
            height: 44,
            minHeight: 44,
            background: 'var(--sn-bg-secondary, #1a1a2e)',
            borderBottom: '1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2))',
            flexShrink: 0,
            position: 'relative',
            zIndex: 100,
            gap: 6,
          }}
        >
          {/* Canvas name */}
          <div
            onClick={() => setShowMobileActionsMenu(true)}
            style={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer',
            }}
          >
            <span style={{
              fontSize: 14,
              fontWeight: 600,
              color: 'var(--sn-text-primary, #e2e8f0)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}>
              {currentCanvas?.name || 'Canvas'}
            </span>
            <SNIcon name="chevronDown" size="xs" style={{ color: 'var(--sn-text-tertiary, #64748b)', flexShrink: 0 }} />
          </div>

          {/* Mode chip */}
          <select
            value={storeMode}
            onChange={(e) => handleCanvasModeChange(e.target.value as CanvasMode)}
            style={{
              padding: '4px 8px',
              borderRadius: 6,
              border: '1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2))',
              background: storeMode === 'edit'
                ? 'rgba(34, 197, 94, 0.15)'
                : storeMode === 'connect'
                  ? 'rgba(59, 130, 246, 0.15)'
                  : 'var(--sn-bg-tertiary, #252538)',
              color: storeMode === 'edit'
                ? '#22c55e'
                : storeMode === 'connect'
                  ? '#3b82f6'
                  : 'var(--sn-text-secondary, #94a3b8)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              minHeight: 32,
              flexShrink: 0,
            }}
          >
            <option value="view">View</option>
            <option value="edit" disabled={!permissions.canEdit}>Edit</option>
            <option value="connect" disabled={!permissions.canEdit}>Connect</option>
          </select>

          {/* Autosave indicator */}
          <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>
            {isSaving ? (
              <SNIcon name="loading" size="sm" style={{ color: 'var(--sn-accent-primary, #8b5cf6)', animation: 'spin 1s linear infinite' }} />
            ) : autosaveStatus === 'saving' ? (
              <SNIcon name="loading" size="sm" style={{ color: 'var(--sn-text-tertiary, #64748b)', animation: 'spin 1s linear infinite' }} />
            ) : autosaveStatus === 'saved' ? (
              <SNIcon name="check" size="sm" style={{ color: 'var(--sn-accent-success, #22c55e)' }} />
            ) : autosaveStatus === 'error' ? (
              <SNIcon name="warning" size="sm" style={{ color: 'var(--sn-accent-error, #ef4444)' }} />
            ) : null}
          </div>

          {/* Save button (icon only) */}
          <SNIconButton
            icon="save"
            variant="ghost"
            size="sm"
            onClick={handleSaveDashboard}
            tooltip="Save"
            aria-label="Save canvas"
            disabled={isSaving || !permissions.canEdit}
          />

          {/* More actions */}
          <SNIconButton
            icon="moreVertical"
            variant="ghost"
            size="sm"
            onClick={() => setShowMobileActionsMenu(true)}
            tooltip="More actions"
            aria-label="More actions"
          />
        </header>
      )}

      {/* Desktop Header */}
      {!isFullscreen && !shouldShowMobileUI && (
        <header className={styles.header}>
          {/* Mode selector */}
          <div className={styles.modeSelector}>
            <strong className={styles.modeLabel}>Mode:</strong>
            <select
              value={storeMode}
              onChange={(e) => handleCanvasModeChange(e.target.value as CanvasMode)}
              className={`sn-touch-target ${styles.modeSelect}`}
            >
              <option value="view">View</option>
              <option value="edit" disabled={!permissions.canEdit}>
                Edit {!permissions.canEdit ? '(no permission)' : ''}
              </option>
              <option value="connect" disabled={!permissions.canEdit}>
                Connect {!permissions.canEdit ? '(no permission)' : ''}
              </option>
            </select>
          </div>

          <div className={styles.divider} />
          <CanvasToolbar />

          <div className={styles.divider} />
          <DeviceViewportSelector compact />
          <div className={styles.divider} />
          <SpatialModeToggle compact />

          <div className={styles.divider} />
          <CanvasSelectorDropdown
            canvases={canvases}
            currentCanvasId={activeCanvasId}
            onSelect={handleSelectCanvas}
            onRename={handleRenameCanvas}
            onDelete={handleDeleteCanvas}
            onCreate={handleCreateCanvas}
            isLoading={canvasLoading}
          />
          <div className={styles.divider} />

          {/* Action Buttons */}
          <div className={styles.actionButtons}>
            <button
              onClick={handleSaveDashboard}
              disabled={isSaving || !permissions.canEdit}
              className={`sn-touch-target ${styles.saveButton}`}
              title={!permissions.canEdit ? 'You do not have edit permission' : undefined}
            >
              {isSaving ? 'Saving...' : '💾 Save'}
            </button>
            <button
              onClick={() => setShowLoadDialog(true)}
              disabled={isLoading}
              className={`sn-touch-target ${styles.loadButton}`}
            >
              {isLoading ? 'Loading...' : '📂 Load'}
            </button>
            <button
              onClick={() => setShowShareDialog(true)}
              className={`sn-touch-target ${styles.shareButton}`}
            >
              🔗 Share
            </button>
            <button
              onClick={() => setShowInviteDialog(true)}
              className={`sn-touch-target ${styles.secondaryButton}`}
              title="Invite collaborators"
            >
              👥 Invite
            </button>
            {(permissions.canManage || permissions.isOwner) && (
              <button
                onClick={() => setShowCollaboratorManager(true)}
                className={`sn-touch-target ${styles.secondaryButton}`}
                title="Manage collaborators"
              >
                ⚙️ Access
              </button>
            )}
            <button
              onClick={enterFullscreen}
              className={`sn-touch-target ${styles.secondaryButton}`}
              title="Enter fullscreen (F to toggle, Esc to exit)"
            >
              ⛶ Fullscreen
            </button>
            <button
              onClick={() => setShowSizeDialog(true)}
              className={`sn-touch-target ${styles.secondaryButton}`}
              title="Change canvas size"
            >
              📐 Size
            </button>
            <button
              onClick={() => setShowSettingsDialog(true)}
              className={`sn-touch-target ${styles.secondaryButton}`}
              title="Canvas settings"
            >
              ⚙️ Settings
            </button>
            <button
              onClick={() => setShowStickerLibrary(!showStickerLibrary)}
              className={`sn-touch-target ${styles.secondaryButton} ${showStickerLibrary ? styles.active : ''}`}
              title="Add stickers"
            >
              🎨 Stickers
            </button>
            <button
              onClick={() => {
                if (mainDockZone) {
                  updateDockZone(mainDockZone.id, { visible: !mainDockZone.visible });
                }
              }}
              className={`sn-touch-target ${styles.secondaryButton} ${mainDockZone?.visible ? styles.active : ''}`}
              title="Widget dock panel"
            >
              📌 Dock
            </button>
          </div>

          {/* Save status */}
          {saveStatus && (
            <span className={`${styles.statusMessage} ${saveStatus.includes('Saved') || saveStatus.includes('Loaded') ? styles.success : styles.error}`}>
              {saveStatus}
            </span>
          )}

          <div className={styles.divider} />
          <button
            onClick={() => setPropertiesPanelOpen(!isPropertiesPanelOpen)}
            className={`sn-touch-target ${styles.propertiesToggle} ${isPropertiesPanelOpen ? styles.active : ''}`}
          >
            {isPropertiesPanelOpen ? 'Hide Properties' : 'Show Properties'}
          </button>

          {autosaveStatus !== 'idle' && (
            <SaveStatusIndicator
              status={autosaveStatus}
              error={autosaveError}
              lastSaved={lastAutosaved}
            />
          )}

          <div className={styles.collaborationStatus}>
            <ConnectionStatusIndicator compact showLabel={false} />
            <CollaboratorAvatars
              maxVisible={4}
              size={28}
              showStatus={true}
            />
            {collaboratorCount === 0 && (
              <PresenceBadge
                showCount={false}
                showStatus={true}
                compact={false}
              />
            )}
          </div>

          <button
            onClick={() => setShowSocialSidebar(!showSocialSidebar)}
            className={`sn-touch-target ${styles.secondaryButton} ${showSocialSidebar ? styles.active : ''}`}
            title="Social features"
          >
            👥 Social
          </button>

          {/* User menu */}
          <div className={styles.userMenu}>
            {user && (
              <span className={styles.username}>
                {user.username || user.email || 'User'}
              </span>
            )}
            {isLocalDevMode ? (
              <span className={styles.devBadge}>DEV</span>
            ) : (
              <button
                onClick={() => isAuthenticated ? signOut() : setShowAuthModal(true)}
                className={`${styles.authButton} ${isAuthenticated ? styles.signOut : styles.signIn}`}
              >
                {isAuthenticated ? 'Sign Out' : 'Sign In'}
              </button>
            )}
          </div>
        </header>
      )}

      {/* Expandable Toolbar - Desktop only (mobile uses MobileCanvasToolbar) */}
      {!isFullscreen && !shouldShowMobileUI && (
        <div className={styles.expandableToolbarWrapper}>
          <ExpandableToolbar
            isExpanded={isToolbarExpanded}
            onToggle={() => setIsToolbarExpanded(!isToolbarExpanded)}
            onOpenStickers={() => setShowStickerLibrary(true)}
            onOpenDock={() => {
              if (mainDockZone) {
                updateDockZone(mainDockZone.id, { visible: !mainDockZone.visible });
              }
            }}
            onOpenSettings={() => setShowSettingsDialog(true)}
            onOpenProperties={() => setPropertiesPanelOpen(!isPropertiesPanelOpen)}
            onOpenLayers={() => setShowLayerPanel(!showLayerPanel)}
            onEnterFullscreen={enterFullscreen}
            onOpenCanvasSize={() => setShowSizeDialog(true)}
            onOpenGallery={() => setShowGalleryPanel(!showGalleryPanel)}
            onOpenPerformance={handleOpenPerformance}
            onOpenHierarchy={() => setShowHierarchyPanel(!showHierarchyPanel)}
            onOpenDataSources={() => useDatabaseManagerStore.getState().open()}
            isPropertiesOpen={isPropertiesPanelOpen}
            isDockOpen={mainDockZone?.visible}
            isGalleryOpen={showGalleryPanel}
            isPerformanceOpen={isPerformanceOpen}
            isHierarchyOpen={showHierarchyPanel}
            isDataSourcesOpen={useDatabaseManagerStore.getState().isOpen}
          />
        </div>
      )}

      {/* Context Toolbar - Desktop only (hidden in fullscreen) */}
      {!shouldShowMobileUI && !isFullscreen && <ContextToolbar />}

      {/* Canvas Area */}
      <div
        ref={canvasContainerRef}
        className={styles.canvasArea}
        onMouseMove={handleCanvasMouseMove}
      >
        {/* DOM Renderer - visible only in desktop mode */}
        {isDesktopMode && (
          <CanvasRenderer
            runtime={runtime}
            canvasRuntime={canvasRuntime}
            mode={storeMode}
            canvasWidth={renderCanvasSize.width}
            canvasHeight={renderCanvasSize.height}
            settings={canvasSettings}
            onOpenPropertiesPanel={() => setPropertiesPanelOpen(true)}
            onOpenLayersPanel={() => setShowLayerPanel(true)}
          />
        )}

        {/* WebGL/XR Renderer - visible in VR/AR modes */}
        <SpatialCanvas active={!isDesktopMode} />

        {/* Collaboration Overlays - Remote cursors and selections */}
        {isCollabConnected && (
          <>
            <CursorOverlay
              zoom={canvasScale}
              panOffset={canvasPan}
              staleTimeout={3000}
              interpolate={true}
              showLabels={true}
            />
            <SelectionHighlight
              zoom={canvasScale}
              panOffset={canvasPan}
              staleTimeout={5000}
              showLabels={true}
            />
          </>
        )}

        {/* Fullscreen controls - only shown in fullscreen mode */}
        {isFullscreen && (
          <div className={styles.fullscreenControls}>
            <div className={styles.fullscreenControlsInner}>
              <button
                onClick={() => useCanvasStore.getState().zoom(1.25)}
                className={styles.fullscreenControlButton}
                title="Zoom in"
              >
                +
              </button>
              <button
                onClick={() => useCanvasStore.getState().zoom(0.8)}
                className={styles.fullscreenControlButton}
                title="Zoom out"
              >
                −
              </button>
              <button
                onClick={() => useCanvasStore.getState().resetViewport()}
                className={styles.fullscreenControlButton}
                title="Reset view"
              >
                ⟲
              </button>
              <div className={styles.fullscreenDivider} />
              <button
                onClick={exitFullscreen}
                className={`${styles.fullscreenControlButton} ${styles.exitButton}`}
                title="Exit fullscreen (Esc or F)"
              >
                ✕
              </button>
            </div>
            <span className={styles.fullscreenHint}>Press F or Esc to exit</span>
          </div>
        )}

        {/* Creative Toolbar - hidden in fullscreen */}
        {!shouldShowMobileUI && !isFullscreen && (
          <div className={styles.creativeToolbarWrapper}>
            <CreativeToolbar />
          </div>
        )}

        {/* Tool Panel - Native React panels for text/shape/image tools */}
        <ToolPanelContainer
          isEditMode={true}
          canvasId={activeCanvasId}
          eventBus={runtime.eventBus}
        />

        {/* Center Guides - hidden in fullscreen */}
        {!shouldShowMobileUI && !isFullscreen && (
          <CenterGuides
            canvasWidth={canvasBounds.width}
            canvasHeight={canvasBounds.height}
          />
        )}

        {/* Dock Panel - hidden in fullscreen */}
        {!shouldShowMobileUI && !isFullscreen && mainDockZone && (mainDockZone.visible || draggedWidgetId) && (
          <DockPanel
            zone={mainDockZone}
            widgets={mainDockZone.dockedWidgetIds
              .map(id => Array.from(storeWidgets.values()).find(w => w.id === id))
              .filter((w): w is NonNullable<typeof w> => w !== undefined)}
            isEditMode={storeMode === 'edit'}
            onWidgetSelect={(widgetId) => {
              runtime.eventBus.emit({
                type: 'widget:select-request',
                scope: 'canvas',
                payload: { widgetInstanceId: widgetId }
              });
            }}
            onWidgetUndock={(widgetId) => {
              undockWidget(widgetId);
              runtime.eventBus.emit({
                type: 'widget:undocked',
                scope: 'canvas',
                payload: { widgetInstanceId: widgetId }
              });
            }}
            onZoneUpdate={(zoneId, updates) => {
              updateDockZone(zoneId, updates);
            }}
            canvasBounds={{
              width: currentCanvas?.width || 1920,
              height: currentCanvas?.height || 1080
            }}
            canvasRuntime={canvasRuntime}
            onDockWidget={(widgetId) => {
              const widget = Array.from(storeWidgets.values()).find(w => w.id === widgetId);
              if (widget) {
                dockWidget(widgetId, mainDockZone.id, undefined, {
                  position: { x: widget.position.x, y: widget.position.y },
                  size: { width: widget.width, height: widget.height }
                });
              } else {
                dockWidget(widgetId, mainDockZone.id);
              }
              updateDockZone(mainDockZone.id, { visible: true });
            }}
            onDockDefinition={(defId, source) => {
              const handleWidgetAdded = (event: any) => {
                if (event.type === 'widget:added') {
                  const { widgetInstanceId } = event.payload;
                  dockWidget(widgetInstanceId, mainDockZone.id);
                  runtime.eventBus.off('widget:added', handleWidgetAdded);
                }
              };
              runtime.eventBus.on('widget:added', handleWidgetAdded);

              runtime.eventBus.emit({
                type: 'widget:add-request',
                scope: 'canvas',
                payload: {
                  widgetDefId: defId,
                  version: '1.0.0',
                  source: source,
                  positionOffset: { x: 0, y: 0 }
                }
              });
            }}
            onWidgetRender={(widget) => {
              if (canvasRuntime) {
                const mounted = canvasRuntime.getMountedWidget(widget.id);
                if (mounted?.containerElement) {
                  return (
                    <div
                      className={styles.dockedWidgetContainer}
                      ref={(el) => {
                        if (el) {
                          const iframe = mounted.containerElement.querySelector('iframe');
                          if (iframe && iframe.parentElement !== el) {
                            el.appendChild(iframe);
                          }
                        }
                      }}
                    />
                  );
                }
              }
              return (
                <div className={styles.dockedWidgetPlaceholder}>
                  <div className={styles.placeholderTitle}>{widget.widgetDefId.split('/').pop()}</div>
                  <div className={styles.placeholderId}>{widget.id.slice(0, 8)}</div>
                </div>
              );
            }}
          />
        )}
      </div>

      {/* Properties Panel - hidden in fullscreen, mobile-aware (has bottom sheet layout) */}
      {!isFullscreen && (
        <PropertiesPanel
          isOpen={isPropertiesPanelOpen}
          onClose={() => setPropertiesPanelOpen(false)}
        />
      )}

      {/* Layer Panel - hidden in fullscreen */}
      {!isFullscreen && (
        <LayerPanel
          isOpen={showLayerPanel}
          onClose={() => setShowLayerPanel(false)}
        />
      )}

      {/* Unified Hierarchy Panel - Shows all canvas items (widgets, entities, gameobjects) */}
      <UnifiedHierarchyPanel
        isOpen={showHierarchyPanel}
        onClose={() => setShowHierarchyPanel(false)}
      />

      {/* Sticker Library Panel - desktop: side panel, mobile: bottom sheet */}
      {!isFullscreen && showStickerLibrary && !shouldShowMobileUI && (
        <div className={styles.stickerLibraryPanel}>
          <StickerLibrary
            canvasId={activeCanvasId}
            onAddSticker={(sticker) => {
              addSticker(sticker);
              runtime.eventBus.emit({
                type: 'sticker:added',
                scope: 'canvas',
                payload: { sticker }
              });
            }}
            onClose={() => setShowStickerLibrary(false)}
          />
        </div>
      )}
      {shouldShowMobileUI && (
        <MobileBottomSheet
          isOpen={showStickerLibrary}
          onClose={() => setShowStickerLibrary(false)}
          title="Stickers"
          height="half"
        >
          <div className={styles.mobileLibraryContent}>
            <StickerLibrary
              canvasId={activeCanvasId}
              onAddSticker={(sticker) => {
                addSticker(sticker);
                runtime.eventBus.emit({
                  type: 'sticker:added',
                  scope: 'canvas',
                  payload: { sticker }
                });
              }}
              onClose={() => setShowStickerLibrary(false)}
            />
          </div>
        </MobileBottomSheet>
      )}

      {/* Mobile Canvas Toolbar - bottom swipeable toolbar for mobile */}
      {shouldShowMobileUI && !isFullscreen && (
        <MobileCanvasToolbar
          mode={storeMode}
          onModeChange={handleCanvasModeChange}
          onOpenWidgetLibrary={() => setShowMobileWidgetLibrary(true)}
          onOpenLayers={() => setShowLayerPanel(!showLayerPanel)}
        />
      )}

      {/* Mobile Widget Library */}
      {shouldShowMobileUI && (
        <MobileBottomSheet
          isOpen={showMobileWidgetLibrary}
          onClose={() => setShowMobileWidgetLibrary(false)}
          title="Add Widget"
          height="half"
        >
          <div className={styles.mobileLibraryContent}>
            <WidgetLibrary runtime={runtime} />
          </div>
        </MobileBottomSheet>
      )}

      {/* Mobile Actions Menu - all canvas tools accessible from one place */}
      {shouldShowMobileUI && (
        <MobileBottomSheet
          isOpen={showMobileActionsMenu}
          onClose={() => setShowMobileActionsMenu(false)}
          title={currentCanvas?.name || 'Canvas Tools'}
          height="auto"
        >
          <div style={{ padding: '4px 12px 24px', display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Quick Actions - most used */}
            <MobileSectionHeader label="Actions" />
            <MobileActionItem icon="save" label="Save Canvas" onClick={() => { handleSaveDashboard(); setShowMobileActionsMenu(false); }} />
            <MobileActionItem icon="folderOpen" label="Load Canvas" onClick={() => { setShowLoadDialog(true); setShowMobileActionsMenu(false); }} />
            <MobileActionItem icon="share" label="Share" onClick={() => { setShowShareDialog(true); setShowMobileActionsMenu(false); }} />
            <MobileActionItem icon="images" label="My Canvases" isActive={showGalleryPanel} onClick={() => { setShowGalleryPanel(!showGalleryPanel); setShowMobileActionsMenu(false); }} />

            {/* Canvas Settings */}
            <MobileSectionHeader label="Canvas" />
            <MobileActionItem icon="settings" label="Canvas Settings" onClick={() => { setShowSettingsDialog(true); setShowMobileActionsMenu(false); }} />
            <MobileActionItem icon="resize" label="Canvas Size" hint={currentCanvas ? `${currentCanvas.width || 1920} x ${currentCanvas.height || 1080}` : ''} onClick={() => { setShowSizeDialog(true); setShowMobileActionsMenu(false); }} />
            <MobileActionItem icon="maximize" label="Fullscreen" onClick={() => { enterFullscreen(); setShowMobileActionsMenu(false); }} />

            {/* Editing tools */}
            <MobileSectionHeader label="Panels" />
            <MobileActionItem icon="layers" label="Layers" isActive={showLayerPanel} onClick={() => { setShowLayerPanel(!showLayerPanel); setShowMobileActionsMenu(false); }} />
            <MobileActionItem icon="listTree" label="Hierarchy" isActive={showHierarchyPanel} onClick={() => { setShowHierarchyPanel(!showHierarchyPanel); setShowMobileActionsMenu(false); }} />
            <MobileActionItem icon="sliders" label="Properties" isActive={isPropertiesPanelOpen} onClick={() => { setPropertiesPanelOpen(!isPropertiesPanelOpen); setShowMobileActionsMenu(false); }} />
            <MobileActionItem icon="sticker" label="Stickers" isActive={showStickerLibrary} onClick={() => { setShowStickerLibrary(!showStickerLibrary); setShowMobileActionsMenu(false); }} />

            {/* Collaboration */}
            <MobileSectionHeader label="People" />
            <MobileActionItem icon="userPlus" label="Invite People" onClick={() => { setShowInviteDialog(true); setShowMobileActionsMenu(false); }} />
            {(permissions.canManage || permissions.isOwner) && (
              <MobileActionItem icon="shield" label="Manage Access" onClick={() => { setShowCollaboratorManager(true); setShowMobileActionsMenu(false); }} />
            )}
            <MobileActionItem icon="users" label="Social" isActive={showSocialSidebar} onClick={() => { setShowSocialSidebar(!showSocialSidebar); setShowMobileActionsMenu(false); }} />

            {/* Account */}
            {!isLocalDevMode && (
              <>
                <MobileSectionHeader label="Account" />
                <MobileActionItem
                  icon={isAuthenticated ? 'logout' : 'login'}
                  label={isAuthenticated ? 'Sign Out' : 'Sign In'}
                  destructive={isAuthenticated}
                  onClick={() => {
                    setShowMobileActionsMenu(false);
                    if (isAuthenticated) signOut();
                    else setShowAuthModal(true);
                  }}
                />
              </>
            )}
          </div>
        </MobileBottomSheet>
      )}

      {/* Mobile status toast */}
      {shouldShowMobileUI && saveStatus && (
        <div className={`${styles.mobileToast} ${saveStatus.includes('Saved') || saveStatus.includes('Loaded') ? styles.success : styles.error}`}>
          {saveStatus}
        </div>
      )}

      {/* Dialogs */}
      <DashboardManager
        isOpen={showLoadDialog}
        onClose={() => setShowLoadDialog(false)}
        onLoadDashboard={handleLoadDashboard}
        currentCanvasId={activeCanvasId}
        onCreateCanvas={handleCreateCanvas}
      />

      <ShareDialog
        isOpen={showShareDialog}
        onClose={() => setShowShareDialog(false)}
        canvasId={activeCanvasId}
        onUpdateSettings={updateShareSettings}
      />

      <CanvasSizeDialog
        isOpen={showSizeDialog}
        onClose={() => setShowSizeDialog(false)}
        canvasId={activeCanvasId}
        currentWidth={currentCanvas?.width || 1920}
        currentHeight={currentCanvas?.height || 1080}
        onResize={async (canvasId, width, height, scaleWidgets) => {
          const result = await resizeCanvas(canvasId, width, height, scaleWidgets);
          if (result.success) {
            await refreshCanvases();
            setSaveStatus(`Canvas resized to ${width}x${height}`);
            setTimeout(() => setSaveStatus(null), 2000);
          }
          return result;
        }}
      />

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />

      <CanvasSettingsDialog
        isOpen={showSettingsDialog}
        onClose={() => setShowSettingsDialog(false)}
        settings={canvasSettings}
        onSave={setCanvasSettings}
      />

      {/* Collaborator Manager */}
      <CollaboratorManager
        canvasId={activeCanvasId}
        isOpen={showCollaboratorManager}
        onClose={() => setShowCollaboratorManager(false)}
        currentUserRole={permissions.role}
        canManage={permissions.canManage || permissions.isOwner}
        onLeave={() => navigate('/shared')}
      />

      {/* Invite Dialog */}
      <InviteDialog
        canvasId={activeCanvasId}
        isOpen={showInviteDialog}
        onClose={() => setShowInviteDialog(false)}
        canInvite={true}
      />

      {/* Sticker Properties Panel */}
      {showStickerProperties && selectedSticker && (
        <StickerPropertiesPanel
          sticker={selectedSticker}
          availableWidgets={[
            // Built-in widgets
            ...getAllBuiltinManifests().map(m => ({ id: m.id, name: m.name })),
            // Local test widgets from the library
            ...LOCAL_TEST_WIDGETS.map(w => ({ id: w.id, name: w.name })),
          ]}
          onClose={() => setShowStickerProperties(false)}
          onDelete={(stickerId) => {
            removeSticker(stickerId);
            selectSticker(null);
            setShowStickerProperties(false);
            runtime.eventBus.emit({
              type: 'sticker:removed',
              scope: 'canvas',
              payload: { stickerId }
            });
          }}
        />
      )}

      {/* Social Sidebar - Desktop only */}
      {!shouldShowMobileUI && (
        <SocialSidebar
          isOpen={showSocialSidebar}
          onToggle={() => setShowSocialSidebar(!showSocialSidebar)}
        />
      )}

      {/* Gallery Panel - Desktop: side panel, Mobile: bottom sheet */}
      {!shouldShowMobileUI && (
        <GalleryPanel
          isOpen={showGalleryPanel}
          onClose={() => setShowGalleryPanel(false)}
          onSelectCanvas={handleSelectCanvas}
          currentCanvasId={activeCanvasId}
          onCreateCanvas={handleCreateCanvas}
        />
      )}
      {shouldShowMobileUI && (
        <MobileBottomSheet
          isOpen={showGalleryPanel}
          onClose={() => setShowGalleryPanel(false)}
          title="My Canvases"
          height="half"
        >
          <div style={{ padding: 16 }}>
            <GalleryPanel
              isOpen={true}
              onClose={() => setShowGalleryPanel(false)}
              onSelectCanvas={handleSelectCanvas}
              currentCanvasId={activeCanvasId}
              onCreateCanvas={handleCreateCanvas}
            />
          </div>
        </MobileBottomSheet>
      )}
    </div>
  );
};

export default CanvasPage;
