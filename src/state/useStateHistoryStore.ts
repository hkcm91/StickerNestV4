/**
 * StickerNest v2 - State History Store
 * Zustand store for managing time-travel debugging UI state
 */

import { create } from 'zustand';
import { StateSnapshotService, type StateSnapshot, type FullDiff } from '../services/dev/StateSnapshotService';

// ============================================
// Types
// ============================================

interface ComparisonState {
  snapshotA: string | null;
  snapshotB: string | null;
  diff: FullDiff | null;
}

interface StateHistoryState {
  // UI State
  isOpen: boolean;
  activeTab: 'inspector' | 'history' | 'diff' | 'graph';
  selectedStores: string[];
  expandedStores: Set<string>;
  searchQuery: string;

  // Snapshot State
  snapshots: StateSnapshot[];
  selectedSnapshotId: string | null;

  // Comparison State
  comparison: ComparisonState;

  // Settings
  autoSnapshot: boolean;
  autoSnapshotInterval: number;
  showFunctionsInTree: boolean;
  maxDepth: number;

  // Actions
  open: () => void;
  close: () => void;
  toggle: () => void;
  setActiveTab: (tab: StateHistoryState['activeTab']) => void;
  setSelectedStores: (stores: string[]) => void;
  toggleStore: (store: string) => void;
  expandStore: (store: string) => void;
  collapseStore: (store: string) => void;
  setSearchQuery: (query: string) => void;

  // Snapshot Actions
  refreshSnapshots: () => void;
  captureSnapshot: (label?: string) => void;
  selectSnapshot: (id: string | null) => void;
  deleteSnapshot: (id: string) => void;
  clearSnapshots: () => void;
  labelSnapshot: (id: string, label: string) => void;
  exportSnapshots: () => string;
  importSnapshots: (json: string) => number;

  // Comparison Actions
  setComparisonA: (id: string | null) => void;
  setComparisonB: (id: string | null) => void;
  computeDiff: () => void;
  clearComparison: () => void;

  // Settings Actions
  setAutoSnapshot: (enabled: boolean) => void;
  setAutoSnapshotInterval: (ms: number) => void;
  setShowFunctions: (show: boolean) => void;
  setMaxDepth: (depth: number) => void;
}

// ============================================
// Store
// ============================================

export const useStateHistoryStore = create<StateHistoryState>((set, get) => ({
  // Initial UI State
  isOpen: false,
  activeTab: 'inspector',
  selectedStores: ['canvas', 'sticker', 'selection'],
  expandedStores: new Set(['canvas', 'sticker']),
  searchQuery: '',

  // Initial Snapshot State
  snapshots: [],
  selectedSnapshotId: null,

  // Initial Comparison State
  comparison: {
    snapshotA: null,
    snapshotB: null,
    diff: null,
  },

  // Initial Settings
  autoSnapshot: false,
  autoSnapshotInterval: 5000,
  showFunctionsInTree: false,
  maxDepth: 5,

  // UI Actions
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  toggle: () => set((s) => ({ isOpen: !s.isOpen })),

  setActiveTab: (tab) => set({ activeTab: tab }),

  setSelectedStores: (stores) => set({ selectedStores: stores }),

  toggleStore: (store) => set((s) => {
    const selected = [...s.selectedStores];
    const index = selected.indexOf(store);
    if (index >= 0) {
      selected.splice(index, 1);
    } else {
      selected.push(store);
    }
    return { selectedStores: selected };
  }),

  expandStore: (store) => set((s) => {
    const expanded = new Set(s.expandedStores);
    expanded.add(store);
    return { expandedStores: expanded };
  }),

  collapseStore: (store) => set((s) => {
    const expanded = new Set(s.expandedStores);
    expanded.delete(store);
    return { expandedStores: expanded };
  }),

  setSearchQuery: (query) => set({ searchQuery: query }),

  // Snapshot Actions
  refreshSnapshots: () => {
    set({ snapshots: StateSnapshotService.getSnapshots() });
  },

  captureSnapshot: (label) => {
    StateSnapshotService.captureSnapshot('manual', label);
    get().refreshSnapshots();
  },

  selectSnapshot: (id) => set({ selectedSnapshotId: id }),

  deleteSnapshot: (id) => {
    StateSnapshotService.deleteSnapshot(id);
    get().refreshSnapshots();

    // Clear selection if deleted
    const { selectedSnapshotId, comparison } = get();
    if (selectedSnapshotId === id) {
      set({ selectedSnapshotId: null });
    }
    if (comparison.snapshotA === id || comparison.snapshotB === id) {
      set({
        comparison: {
          snapshotA: comparison.snapshotA === id ? null : comparison.snapshotA,
          snapshotB: comparison.snapshotB === id ? null : comparison.snapshotB,
          diff: null,
        },
      });
    }
  },

  clearSnapshots: () => {
    StateSnapshotService.clearSnapshots();
    set({
      snapshots: [],
      selectedSnapshotId: null,
      comparison: { snapshotA: null, snapshotB: null, diff: null },
    });
  },

  labelSnapshot: (id, label) => {
    StateSnapshotService.labelSnapshot(id, label);
    get().refreshSnapshots();
  },

  exportSnapshots: () => StateSnapshotService.exportSnapshots(),

  importSnapshots: (json) => {
    const count = StateSnapshotService.importSnapshots(json);
    get().refreshSnapshots();
    return count;
  },

  // Comparison Actions
  setComparisonA: (id) => {
    set((s) => ({
      comparison: { ...s.comparison, snapshotA: id, diff: null },
    }));
  },

  setComparisonB: (id) => {
    set((s) => ({
      comparison: { ...s.comparison, snapshotB: id, diff: null },
    }));
  },

  computeDiff: () => {
    const { comparison } = get();
    if (comparison.snapshotA && comparison.snapshotB) {
      const diff = StateSnapshotService.diffSnapshots(
        comparison.snapshotA,
        comparison.snapshotB
      );
      set({ comparison: { ...comparison, diff } });
    }
  },

  clearComparison: () => {
    set({
      comparison: { snapshotA: null, snapshotB: null, diff: null },
    });
  },

  // Settings Actions
  setAutoSnapshot: (enabled) => {
    set({ autoSnapshot: enabled });
    if (enabled) {
      StateSnapshotService.startAutoSnapshot(get().autoSnapshotInterval);
    } else {
      StateSnapshotService.stopAutoSnapshot();
    }
  },

  setAutoSnapshotInterval: (ms) => {
    set({ autoSnapshotInterval: ms });
    if (get().autoSnapshot) {
      StateSnapshotService.startAutoSnapshot(ms);
    }
  },

  setShowFunctions: (show) => set({ showFunctionsInTree: show }),

  setMaxDepth: (depth) => set({ maxDepth: depth }),
}));

// ============================================
// Initialize Subscription
// ============================================

if (typeof window !== 'undefined') {
  StateSnapshotService.subscribe(() => {
    useStateHistoryStore.getState().refreshSnapshots();
  });
}

export default useStateHistoryStore;
