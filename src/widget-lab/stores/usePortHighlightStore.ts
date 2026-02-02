/**
 * StickerNest Widget Lab - Port Highlight Store
 *
 * Coordinates port highlighting between the Inspector panel and the Graph view.
 * When a property is hovered in the Inspector, the corresponding port in the
 * Graph is highlighted, and vice versa.
 */

import { create } from 'zustand';

// =============================================================================
// TYPES
// =============================================================================

export type HighlightSource = 'inspector' | 'graph';

export interface PortHighlight {
  widgetId: string;
  propertyName: string;
  direction: 'input' | 'output';
  source: HighlightSource;
}

interface PortHighlightState {
  highlightedPort: PortHighlight | null;
  pendingFocusNodeId: string | null;
}

interface PortHighlightActions {
  setHighlight: (highlight: PortHighlight | null) => void;
  clearHighlight: () => void;
  isHighlighted: (widgetId: string, propertyName: string) => boolean;
  requestFocusNode: (widgetId: string) => void;
  clearFocusRequest: () => void;
}

// =============================================================================
// STORE
// =============================================================================

export const usePortHighlightStore = create<PortHighlightState & PortHighlightActions>((set, get) => ({
  highlightedPort: null,
  pendingFocusNodeId: null,

  setHighlight: (highlight) => set({ highlightedPort: highlight }),

  clearHighlight: () => set({ highlightedPort: null }),

  isHighlighted: (widgetId, propertyName) => {
    const { highlightedPort } = get();
    return highlightedPort?.widgetId === widgetId && highlightedPort?.propertyName === propertyName;
  },

  requestFocusNode: (widgetId) => set({ pendingFocusNodeId: widgetId }),

  clearFocusRequest: () => set({ pendingFocusNodeId: null }),
}));

export default usePortHighlightStore;
