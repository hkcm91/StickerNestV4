/**
 * StickerNest Widget Lab - Session Import/Export
 *
 * Utilities for saving and loading Widget Lab sessions.
 * Supports JSON export/import with validation.
 */

import type { WidgetLabSession, PlannedNode } from '../../types/widgetLabExtended';

// =============================================================================
// TYPES
// =============================================================================

export interface ExportedSession {
  version: string;
  exportedAt: string;
  session: SerializedSession;
}

interface SerializedSession {
  id: string;
  name: string;
  createdAt: number;
  view: string;
  debugMode: boolean;
  selectedNodeIds: string[];
  expandedNodeIds: string[];
  nodeGraph: {
    zoom: number;
    pan: { x: number; y: number };
    layout: string;
    nodePositions: Array<[string, { x: number; y: number }]>;
    animateConnections: boolean;
    showMiniMap: boolean;
    showGrid: boolean;
  };
  plannedNodes: {
    nodes: Array<[string, PlannedNode]>;
    selectedPlannedId: string | null;
  };
  timeline: {
    events: any[];
    duration: number;
  };
}

export interface ImportResult {
  success: boolean;
  session?: WidgetLabSession;
  error?: string;
}

// =============================================================================
// EXPORT
// =============================================================================

/**
 * Export a Widget Lab session to JSON
 */
export function exportSession(session: WidgetLabSession): string {
  const serialized: SerializedSession = {
    id: session.id,
    name: session.name,
    createdAt: session.createdAt,
    view: session.view,
    debugMode: session.debugMode,
    selectedNodeIds: Array.from(session.selectedNodeIds),
    expandedNodeIds: Array.from(session.expandedNodeIds),
    nodeGraph: {
      zoom: session.nodeGraph.zoom,
      pan: session.nodeGraph.pan,
      layout: session.nodeGraph.layout,
      nodePositions: session.nodeGraph.nodePositions
        ? Array.from(session.nodeGraph.nodePositions.entries())
        : [],
      animateConnections: session.nodeGraph.animateConnections,
      showMiniMap: session.nodeGraph.showMiniMap,
      showGrid: session.nodeGraph.showGrid,
    },
    plannedNodes: {
      nodes: Array.from(session.plannedNodes.nodes.entries()),
      selectedPlannedId: session.plannedNodes.selectedPlannedId,
    },
    timeline: {
      events: session.timeline.events,
      duration: session.timeline.duration,
    },
  };

  const exported: ExportedSession = {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    session: serialized,
  };

  return JSON.stringify(exported, null, 2);
}

/**
 * Download session as a JSON file
 */
export function downloadSession(session: WidgetLabSession, filename?: string): void {
  const json = exportSession(session);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `widget-lab-${session.name.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// =============================================================================
// IMPORT
// =============================================================================

/**
 * Import a Widget Lab session from JSON
 */
export function importSession(json: string): ImportResult {
  try {
    const parsed = JSON.parse(json);

    // Validate structure
    if (!parsed.version || !parsed.session) {
      return {
        success: false,
        error: 'Invalid session file format: missing version or session data',
      };
    }

    // Check version compatibility
    const [major] = parsed.version.split('.').map(Number);
    if (major !== 1) {
      return {
        success: false,
        error: `Unsupported session version: ${parsed.version}`,
      };
    }

    const serialized = parsed.session as SerializedSession;

    // Reconstruct session
    const session: WidgetLabSession = {
      id: serialized.id || `lab-${Date.now()}`,
      name: serialized.name || 'Imported Session',
      createdAt: serialized.createdAt || Date.now(),
      updatedAt: Date.now(),
      status: 'active',
      view: (serialized.view as any) || 'hierarchy',
      debugMode: serialized.debugMode ?? false,
      selectedNodeIds: new Set(serialized.selectedNodeIds || []),
      expandedNodeIds: new Set(serialized.expandedNodeIds || []),
      nodeGraph: {
        zoom: serialized.nodeGraph?.zoom ?? 1,
        pan: serialized.nodeGraph?.pan ?? { x: 0, y: 0 },
        layout: (serialized.nodeGraph?.layout as any) || 'auto',
        nodePositions: serialized.nodeGraph?.nodePositions
          ? new Map(serialized.nodeGraph.nodePositions)
          : new Map(),
        animateConnections: serialized.nodeGraph?.animateConnections ?? true,
        showMiniMap: serialized.nodeGraph?.showMiniMap ?? false,
        showGrid: serialized.nodeGraph?.showGrid ?? true,
      },
      plannedNodes: {
        nodes: serialized.plannedNodes?.nodes
          ? new Map(serialized.plannedNodes.nodes)
          : new Map(),
        selectedPlannedId: serialized.plannedNodes?.selectedPlannedId ?? null,
      },
      timeline: {
        events: serialized.timeline?.events || [],
        duration: serialized.timeline?.duration || 0,
        currentTime: 0,
        playing: false,
        paused: false,
        recording: false,
        playbackSpeed: 1,
      },
      systems: {
        eventBus: { status: 'active', stats: {} },
        dataStore: { status: 'active', stats: {} },
        runtime: { status: 'active', stats: {} },
      },
      inspector: {
        activeTab: 'properties',
        pinned: false,
      },
      preview: {
        zoom: 1,
        pan: { x: 0, y: 0 },
        showDebugOverlay: false,
        showBoundingBoxes: false,
        showEventFlow: false,
      },
    };

    return {
      success: true,
      session,
    };
  } catch (error) {
    return {
      success: false,
      error: `Failed to parse session file: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Read a session file from a File input
 */
export async function readSessionFile(file: File): Promise<ImportResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (!content) {
        resolve({
          success: false,
          error: 'Failed to read file content',
        });
        return;
      }
      resolve(importSession(content));
    };

    reader.onerror = () => {
      resolve({
        success: false,
        error: 'Failed to read file',
      });
    };

    reader.readAsText(file);
  });
}

// =============================================================================
// VALIDATION
// =============================================================================

/**
 * Validate a session object
 */
export function validateSession(session: unknown): session is WidgetLabSession {
  if (!session || typeof session !== 'object') return false;

  const s = session as Record<string, unknown>;

  return (
    typeof s.id === 'string' &&
    typeof s.name === 'string' &&
    typeof s.createdAt === 'number' &&
    s.nodeGraph !== undefined &&
    s.plannedNodes !== undefined
  );
}

export default {
  exportSession,
  downloadSession,
  importSession,
  readSessionFile,
  validateSession,
};
