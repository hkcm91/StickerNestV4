/**
 * Draft History Hook
 * Specialized undo/redo for widget draft editing
 *
 * Features:
 * - Tracks changes to draft widget content (HTML, CSS, manifest)
 * - Debounces rapid changes (prevents history entry for every keystroke)
 * - Provides meaningful action descriptions for history
 * - Keyboard shortcut support (Ctrl+Z, Ctrl+Y)
 */

import { useCallback, useEffect, useRef, useMemo } from 'react';
import { useUndoRedo } from './useUndoRedo';
import type { DraftWidget } from '../../ai/DraftManager';
import type { WidgetManifest } from '../../types/manifest';

/** History entry with action description */
export interface DraftHistoryEntry {
  /** Timestamp of when the change was made */
  timestamp: number;
  /** Human-readable description of the action */
  action: string;
  /** Full snapshot of the draft state */
  snapshot: DraftSnapshot;
}

/** Snapshot of editable draft content */
export interface DraftSnapshot {
  /** Widget HTML content */
  html: string;
  /** Widget CSS (extracted or separate) */
  css?: string;
  /** Widget manifest */
  manifest: WidgetManifest;
  /** Additional files */
  additionalFiles?: Record<string, string>;
}

/** Options for the draft history hook */
export interface UseDraftHistoryOptions {
  /** Debounce time in ms for rapid changes (default: 500ms) */
  debounceMs?: number;
  /** Maximum history entries (default: 50) */
  maxHistory?: number;
  /** Enable keyboard shortcuts (default: true) */
  enableKeyboardShortcuts?: boolean;
}

/** Return type of the useDraftHistory hook */
export interface UseDraftHistoryReturn {
  /** Current snapshot of the draft */
  snapshot: DraftSnapshot | null;
  /** Update HTML content */
  updateHtml: (html: string) => void;
  /** Update CSS content */
  updateCss: (css: string) => void;
  /** Update manifest */
  updateManifest: (manifest: Partial<WidgetManifest>) => void;
  /** Update a specific manifest field */
  updateManifestField: <K extends keyof WidgetManifest>(
    field: K,
    value: WidgetManifest[K]
  ) => void;
  /** Undo last change */
  undo: () => void;
  /** Redo previously undone change */
  redo: () => void;
  /** Whether undo is available */
  canUndo: boolean;
  /** Whether redo is available */
  canRedo: boolean;
  /** Clear all history */
  clearHistory: () => void;
  /** History information */
  history: {
    past: number;
    future: number;
    /** Recent action descriptions */
    recentActions: string[];
  };
  /** Get the current draft with all changes applied */
  getCurrentDraft: () => DraftWidget | null;
  /** Check if there are unsaved changes */
  hasChanges: boolean;
  /** Last action description */
  lastAction: string | null;
}

/** Extract snapshot from a draft widget */
function extractSnapshot(draft: DraftWidget | null): DraftSnapshot | null {
  if (!draft) return null;

  return {
    html: draft.html,
    manifest: JSON.parse(JSON.stringify(draft.manifest)), // Deep clone
    additionalFiles: draft.additionalFiles
      ? { ...draft.additionalFiles }
      : undefined,
  };
}

/** Determine what changed between two snapshots */
function determineAction(
  prev: DraftSnapshot | null,
  next: DraftSnapshot | null
): string {
  if (!prev || !next) return 'Initialize draft';

  // Check HTML changes
  if (prev.html !== next.html) {
    // Try to determine more specific action
    if (next.html.length > prev.html.length) {
      return 'Add HTML content';
    } else if (next.html.length < prev.html.length) {
      return 'Remove HTML content';
    }
    return 'Edit HTML';
  }

  // Check CSS changes
  if (prev.css !== next.css) {
    return 'Edit CSS';
  }

  // Check manifest changes
  const prevManifest = prev.manifest;
  const nextManifest = next.manifest;

  if (prevManifest.name !== nextManifest.name) {
    return `Rename to "${nextManifest.name}"`;
  }

  if (prevManifest.description !== nextManifest.description) {
    return 'Update description';
  }

  if (prevManifest.version !== nextManifest.version) {
    return `Update version to ${nextManifest.version}`;
  }

  if (JSON.stringify(prevManifest.inputs) !== JSON.stringify(nextManifest.inputs)) {
    const prevCount = Object.keys(prevManifest.inputs || {}).length;
    const nextCount = Object.keys(nextManifest.inputs || {}).length;
    if (nextCount > prevCount) return 'Add input port';
    if (nextCount < prevCount) return 'Remove input port';
    return 'Update input ports';
  }

  if (JSON.stringify(prevManifest.outputs) !== JSON.stringify(nextManifest.outputs)) {
    const prevCount = Object.keys(prevManifest.outputs || {}).length;
    const nextCount = Object.keys(nextManifest.outputs || {}).length;
    if (nextCount > prevCount) return 'Add output port';
    if (nextCount < prevCount) return 'Remove output port';
    return 'Update output ports';
  }

  if (prevManifest.category !== nextManifest.category) {
    return 'Change category';
  }

  // Check additional files
  if (
    JSON.stringify(prev.additionalFiles) !== JSON.stringify(next.additionalFiles)
  ) {
    return 'Update additional files';
  }

  return 'Update draft';
}

/**
 * Specialized undo/redo hook for draft widget editing
 *
 * @example
 * ```tsx
 * const {
 *   snapshot,
 *   updateHtml,
 *   updateManifest,
 *   undo,
 *   redo,
 *   canUndo,
 *   canRedo,
 * } = useDraftHistory(currentDraft, {
 *   debounceMs: 500,
 *   maxHistory: 50,
 * });
 *
 * // Update HTML (debounced)
 * updateHtml('<div>New content</div>');
 *
 * // Update manifest field
 * updateManifestField('name', 'New Widget Name');
 *
 * // Undo/redo with Ctrl+Z/Y automatically handled
 * ```
 */
export function useDraftHistory(
  draft: DraftWidget | null,
  options: UseDraftHistoryOptions = {}
): UseDraftHistoryReturn {
  const {
    debounceMs = 500,
    maxHistory = 50,
    enableKeyboardShortcuts = true,
  } = options;

  // Initialize undo/redo with snapshot
  const initialSnapshot = useMemo(() => extractSnapshot(draft), []);

  const {
    state: snapshot,
    setState: setSnapshot,
    undo: undoCore,
    redo: redoCore,
    canUndo,
    canRedo,
    clear: clearHistory,
    history: historyDepth,
  } = useUndoRedo<DraftSnapshot | null>({
    initialState: initialSnapshot,
    maxHistory,
  });

  // Track action descriptions
  const actionsRef = useRef<string[]>([]);
  const lastActionRef = useRef<string | null>(null);
  const originalSnapshotRef = useRef<DraftSnapshot | null>(initialSnapshot);

  // Debounce timer
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSnapshotRef = useRef<DraftSnapshot | null>(null);

  // Handle debounced snapshot update
  const commitSnapshot = useCallback(
    (newSnapshot: DraftSnapshot, action: string) => {
      const currentAction = determineAction(snapshot, newSnapshot);
      lastActionRef.current = action || currentAction;

      // Add to actions list
      actionsRef.current = [
        lastActionRef.current,
        ...actionsRef.current.slice(0, 9),
      ];

      setSnapshot(newSnapshot);
    },
    [snapshot, setSnapshot]
  );

  // Debounced update function
  const debouncedUpdate = useCallback(
    (newSnapshot: DraftSnapshot, action: string) => {
      pendingSnapshotRef.current = newSnapshot;

      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(() => {
        if (pendingSnapshotRef.current) {
          commitSnapshot(pendingSnapshotRef.current, action);
          pendingSnapshotRef.current = null;
        }
      }, debounceMs);
    },
    [commitSnapshot, debounceMs]
  );

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Update HTML content
  const updateHtml = useCallback(
    (html: string) => {
      if (!snapshot) return;

      const newSnapshot: DraftSnapshot = {
        ...snapshot,
        html,
      };

      debouncedUpdate(newSnapshot, 'Edit HTML');
    },
    [snapshot, debouncedUpdate]
  );

  // Update CSS content
  const updateCss = useCallback(
    (css: string) => {
      if (!snapshot) return;

      const newSnapshot: DraftSnapshot = {
        ...snapshot,
        css,
      };

      debouncedUpdate(newSnapshot, 'Edit CSS');
    },
    [snapshot, debouncedUpdate]
  );

  // Update manifest (partial)
  const updateManifest = useCallback(
    (manifestUpdates: Partial<WidgetManifest>) => {
      if (!snapshot) return;

      const newManifest = {
        ...snapshot.manifest,
        ...manifestUpdates,
      } as WidgetManifest;

      const newSnapshot: DraftSnapshot = {
        ...snapshot,
        manifest: newManifest,
      };

      // Manifest changes commit immediately (not debounced)
      commitSnapshot(newSnapshot, determineAction(snapshot, newSnapshot));
    },
    [snapshot, commitSnapshot]
  );

  // Update specific manifest field
  const updateManifestField = useCallback(
    <K extends keyof WidgetManifest>(field: K, value: WidgetManifest[K]) => {
      updateManifest({ [field]: value } as Partial<WidgetManifest>);
    },
    [updateManifest]
  );

  // Wrapped undo that also commits pending changes first
  const undo = useCallback(() => {
    // Commit any pending changes before undo
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (pendingSnapshotRef.current) {
      commitSnapshot(pendingSnapshotRef.current, 'Pending edit');
      pendingSnapshotRef.current = null;
    }
    undoCore();
    lastActionRef.current = 'Undo';
  }, [undoCore, commitSnapshot]);

  // Wrapped redo
  const redo = useCallback(() => {
    redoCore();
    lastActionRef.current = 'Redo';
  }, [redoCore]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!enableKeyboardShortcuts) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrlOrCmd = e.ctrlKey || e.metaKey;

      if (isCtrlOrCmd && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (canUndo) undo();
      } else if (
        (isCtrlOrCmd && e.key === 'y') ||
        (isCtrlOrCmd && e.shiftKey && e.key === 'z') ||
        (isCtrlOrCmd && e.shiftKey && e.key === 'Z')
      ) {
        e.preventDefault();
        if (canRedo) redo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableKeyboardShortcuts, canUndo, canRedo, undo, redo]);

  // Get current draft with all changes applied
  const getCurrentDraft = useCallback((): DraftWidget | null => {
    if (!draft || !snapshot) return null;

    return {
      ...draft,
      html: snapshot.html,
      manifest: snapshot.manifest,
      additionalFiles: snapshot.additionalFiles,
      lastModified: Date.now(),
    };
  }, [draft, snapshot]);

  // Check if there are unsaved changes
  const hasChanges = useMemo(() => {
    if (!originalSnapshotRef.current || !snapshot) return false;
    return (
      JSON.stringify(originalSnapshotRef.current) !== JSON.stringify(snapshot)
    );
  }, [snapshot]);

  // History information with recent actions
  const history = useMemo(
    () => ({
      past: historyDepth.past,
      future: historyDepth.future,
      recentActions: actionsRef.current.slice(0, 5),
    }),
    [historyDepth]
  );

  // Update snapshot when draft changes externally
  useEffect(() => {
    if (draft) {
      const newSnapshot = extractSnapshot(draft);
      if (
        !snapshot ||
        JSON.stringify(snapshot) !== JSON.stringify(newSnapshot)
      ) {
        // Only update if significantly different (not just from our own changes)
        if (!snapshot || draft.id !== (snapshot as any)._draftId) {
          originalSnapshotRef.current = newSnapshot;
          setSnapshot(newSnapshot);
        }
      }
    }
  }, [draft?.id]); // Only re-run when draft ID changes

  return {
    snapshot,
    updateHtml,
    updateCss,
    updateManifest,
    updateManifestField,
    undo,
    redo,
    canUndo,
    canRedo,
    clearHistory,
    history,
    getCurrentDraft,
    hasChanges,
    lastAction: lastActionRef.current,
  };
}

export default useDraftHistory;
