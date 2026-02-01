/**
 * StickerNest Widget Lab - Clipboard Hook
 *
 * Provides copy/paste functionality for planned nodes in the Widget Lab.
 * Supports copying single or multiple nodes, pasting with ID regeneration,
 * and keyboard shortcuts (Cmd+C, Cmd+V, Cmd+X).
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import type { PlannedNode } from '../../types/widgetLabExtended';
import { createPlannedNode } from '../../types/widgetLabExtended';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Clipboard entry containing copied planned nodes
 */
export interface ClipboardEntry {
  /** Copied nodes (deep clone) */
  nodes: PlannedNode[];
  /** Original IDs for reference */
  originalIds: string[];
  /** Timestamp of copy operation */
  copiedAt: number;
  /** Whether this was a cut operation */
  isCut: boolean;
}

export interface UseClipboardOptions {
  /** Offset to apply when pasting (to avoid overlap) */
  pasteOffset?: { x: number; y: number };
  /** Callback when nodes are cut (to remove originals) */
  onCut?: (nodeIds: string[]) => void;
}

export interface UseClipboardReturn {
  /** Current clipboard content */
  clipboard: ClipboardEntry | null;
  /** Whether clipboard has content */
  hasClipboard: boolean;
  /** Copy nodes to clipboard */
  copy: (nodes: PlannedNode[]) => void;
  /** Cut nodes to clipboard (marks for removal on paste) */
  cut: (nodes: PlannedNode[]) => void;
  /** Paste nodes from clipboard, returns new nodes with regenerated IDs */
  paste: (targetParentId: string | null, existingNodes: Map<string, PlannedNode>) => PlannedNode[];
  /** Clear clipboard */
  clear: () => void;
  /** Keyboard event handler for copy/paste shortcuts */
  handleKeyboard: (e: KeyboardEvent) => void;
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Deep clone a planned node
 */
function clonePlannedNode(node: PlannedNode): PlannedNode {
  return {
    ...node,
    plannedInputs: node.plannedInputs.map(input => ({ ...input })),
    plannedOutputs: node.plannedOutputs.map(output => ({ ...output })),
    plannedConnections: node.plannedConnections.map(conn => ({ ...conn })),
    tags: [...node.tags],
    generationContext: node.generationContext
      ? { ...node.generationContext }
      : undefined,
  };
}

/**
 * Generate a new unique ID for a pasted node
 */
function generatePastedNodeId(): string {
  const now = Date.now();
  return `planned-${now}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Regenerate IDs for a set of nodes while maintaining parent-child relationships
 */
function regenerateNodeIds(
  nodes: PlannedNode[],
  targetParentId: string | null,
  existingNodes: Map<string, PlannedNode>
): PlannedNode[] {
  // Create a map of old ID -> new ID for relationship preservation
  const idMap = new Map<string, string>();

  // First pass: assign new IDs
  nodes.forEach(node => {
    idMap.set(node.id, generatePastedNodeId());
  });

  // Calculate the next order value for siblings at target parent
  const existingSiblings = Array.from(existingNodes.values())
    .filter(n => n.parentId === targetParentId);
  let nextOrder = existingSiblings.length;

  // Second pass: create new nodes with updated IDs and relationships
  const newNodes: PlannedNode[] = nodes.map((node, index) => {
    const newId = idMap.get(node.id)!;
    const now = Date.now();

    // Determine the new parent ID
    let newParentId: string | null;
    if (node.parentId && idMap.has(node.parentId)) {
      // Parent is also being pasted, use its new ID
      newParentId = idMap.get(node.parentId)!;
    } else {
      // Use the target parent ID for root-level pasted nodes
      newParentId = targetParentId;
    }

    // Update connections to reference new IDs where applicable
    const updatedConnections = node.plannedConnections.map(conn => ({
      ...conn,
      id: `conn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sourceId: idMap.has(conn.sourceId) ? idMap.get(conn.sourceId)! : conn.sourceId,
    }));

    return {
      ...clonePlannedNode(node),
      id: newId,
      parentId: newParentId,
      name: `${node.name} (Copy)`,
      plannedConnections: updatedConnections,
      createdAt: now,
      updatedAt: now,
      order: nextOrder + index,
      // Reset generation state for copied nodes
      status: node.status === 'generated' || node.status === 'confirmed'
        ? 'described'
        : node.status,
      generatedDraftId: undefined,
      errorMessage: undefined,
    };
  });

  return newNodes;
}

// =============================================================================
// HOOK
// =============================================================================

export function useClipboard(options: UseClipboardOptions = {}): UseClipboardReturn {
  const { onCut } = options;

  const [clipboard, setClipboard] = useState<ClipboardEntry | null>(null);

  // Track if cut operation is pending
  const pendingCutRef = useRef<string[] | null>(null);

  /**
   * Copy nodes to clipboard
   */
  const copy = useCallback((nodes: PlannedNode[]) => {
    if (nodes.length === 0) return;

    const entry: ClipboardEntry = {
      nodes: nodes.map(clonePlannedNode),
      originalIds: nodes.map(n => n.id),
      copiedAt: Date.now(),
      isCut: false,
    };

    setClipboard(entry);
    pendingCutRef.current = null;
  }, []);

  /**
   * Cut nodes to clipboard (marks for removal on paste)
   */
  const cut = useCallback((nodes: PlannedNode[]) => {
    if (nodes.length === 0) return;

    const entry: ClipboardEntry = {
      nodes: nodes.map(clonePlannedNode),
      originalIds: nodes.map(n => n.id),
      copiedAt: Date.now(),
      isCut: true,
    };

    setClipboard(entry);
    pendingCutRef.current = nodes.map(n => n.id);
  }, []);

  /**
   * Paste nodes from clipboard with regenerated IDs
   */
  const paste = useCallback((
    targetParentId: string | null,
    existingNodes: Map<string, PlannedNode>
  ): PlannedNode[] => {
    if (!clipboard || clipboard.nodes.length === 0) {
      return [];
    }

    // Regenerate IDs and update relationships
    const newNodes = regenerateNodeIds(
      clipboard.nodes,
      targetParentId,
      existingNodes
    );

    // If this was a cut operation, trigger the cut callback
    if (clipboard.isCut && pendingCutRef.current && onCut) {
      onCut(pendingCutRef.current);
      pendingCutRef.current = null;
      // Clear clipboard after cut-paste
      setClipboard(null);
    }

    return newNodes;
  }, [clipboard, onCut]);

  /**
   * Clear clipboard
   */
  const clear = useCallback(() => {
    setClipboard(null);
    pendingCutRef.current = null;
  }, []);

  /**
   * Keyboard event handler for copy/paste shortcuts
   * Note: This should be called from the parent component's keyboard handler
   * with the selected nodes passed in
   */
  const handleKeyboard = useCallback((e: KeyboardEvent) => {
    // This is a no-op placeholder - the actual keyboard handling
    // with node context happens in the parent component
    // This function signature is maintained for consistency
  }, []);

  return {
    clipboard,
    hasClipboard: clipboard !== null && clipboard.nodes.length > 0,
    copy,
    cut,
    paste,
    clear,
    handleKeyboard,
  };
}

// =============================================================================
// KEYBOARD SHORTCUT HELPER
// =============================================================================

export interface ClipboardKeyboardOptions {
  /** Get currently selected planned node IDs */
  getSelectedNodeIds: () => string[];
  /** Get planned nodes map */
  getPlannedNodes: () => Map<string, PlannedNode>;
  /** Get target parent ID for paste */
  getTargetParentId: () => string | null;
  /** Clipboard hook return */
  clipboardHook: UseClipboardReturn;
  /** Callback to add pasted nodes */
  onPaste: (nodes: PlannedNode[]) => void;
  /** Callback when cut removes nodes */
  onCutComplete: (nodeIds: string[]) => void;
}

/**
 * Create a keyboard event handler for clipboard operations
 */
export function createClipboardKeyboardHandler(
  options: ClipboardKeyboardOptions
): (e: KeyboardEvent) => void {
  const {
    getSelectedNodeIds,
    getPlannedNodes,
    getTargetParentId,
    clipboardHook,
    onPaste,
    onCutComplete,
  } = options;

  return (e: KeyboardEvent) => {
    const isMeta = e.metaKey || e.ctrlKey;

    if (!isMeta) return;

    const selectedIds = getSelectedNodeIds();
    const plannedNodes = getPlannedNodes();

    // Cmd/Ctrl + C: Copy
    if (e.key === 'c' && !e.shiftKey) {
      if (selectedIds.length > 0) {
        const nodesToCopy = selectedIds
          .map(id => plannedNodes.get(id))
          .filter((n): n is PlannedNode => n !== undefined);

        if (nodesToCopy.length > 0) {
          e.preventDefault();
          clipboardHook.copy(nodesToCopy);
        }
      }
    }

    // Cmd/Ctrl + X: Cut
    if (e.key === 'x' && !e.shiftKey) {
      if (selectedIds.length > 0) {
        const nodesToCut = selectedIds
          .map(id => plannedNodes.get(id))
          .filter((n): n is PlannedNode => n !== undefined);

        if (nodesToCut.length > 0) {
          e.preventDefault();
          clipboardHook.cut(nodesToCut);
        }
      }
    }

    // Cmd/Ctrl + V: Paste
    if (e.key === 'v' && !e.shiftKey) {
      if (clipboardHook.hasClipboard) {
        e.preventDefault();
        const targetParentId = getTargetParentId();
        const newNodes = clipboardHook.paste(targetParentId, plannedNodes);

        if (newNodes.length > 0) {
          onPaste(newNodes);

          // If cut operation completed, notify
          if (clipboardHook.clipboard?.isCut) {
            onCutComplete(clipboardHook.clipboard.originalIds);
          }
        }
      }
    }
  };
}

export default useClipboard;
