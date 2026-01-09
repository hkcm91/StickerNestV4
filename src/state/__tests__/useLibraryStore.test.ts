/**
 * StickerNest v2 - useLibraryStore Tests
 * Comprehensive unit tests for the Library Store including:
 * - Widget library (filters, search, sorting)
 * - Sticker library (CRUD, pagination, caching)
 * - Favorites (quick access/pinned items)
 * - Recent items tracking
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { useLibraryStore } from '../useLibraryStore';
import type { StickerLibraryItem, WidgetFilter, StickerFilter, SortMode } from '../useLibraryStore';

describe('useLibraryStore', () => {
  // Reset store state before each test
  beforeEach(() => {
    useLibraryStore.setState({
      activeTab: 'widgets',
      searchQuery: '',
      searchHistory: [],
      isAISearchMode: false,
      widgetSortMode: 'newest',
      stickerSortMode: 'newest',
      widgetFilters: ['all'],
      stickerFilters: ['all'],
      customWidgetTags: [],
      customStickerTags: [],
      pipelineGroupFilter: null,
      widgetUsage: new Map(),
      recentlyAddedWidgets: [],
      recentlyAddedStickers: [],
      stickerLibrary: [],
      stickerPacks: [],
      isDetailsDrawerOpen: false,
      selectedItemId: null,
      selectedItemType: null,
      collapsedCategories: new Set(),
      isPanelOpen: false,
      isPanelPinned: false,
      panelWidth: 340,
      viewMode: 'grid',
      gridSize: 'md',
      isQuickAccessExpanded: true,
      isFilterExpanded: false,
      buttonVerticalPosition: 20,
      buttonSide: 'right',
      pinnedItems: [],
      recentItems: [],
      showAISuggestions: true,
      aiSuggestedWidgetIds: [],
      multiSelectedIds: new Set(),
      isMultiSelectMode: false,
    });
  });

  afterEach(() => {
    // Clean up after each test
    useLibraryStore.getState().resetAll();
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useLibraryStore.getState();

      expect(state.activeTab).toBe('widgets');
      expect(state.searchQuery).toBe('');
      expect(state.widgetSortMode).toBe('newest');
      expect(state.stickerSortMode).toBe('newest');
      expect(state.widgetFilters).toEqual(['all']);
      expect(state.stickerFilters).toEqual(['all']);
      expect(state.stickerLibrary).toEqual([]);
      expect(state.pinnedItems).toEqual([]);
      expect(state.recentItems).toEqual([]);
      expect(state.isPanelOpen).toBe(false);
    });
  });

  describe('Widget Library - Filters', () => {
    it('should toggle widget filter on', () => {
      const { toggleWidgetFilter } = useLibraryStore.getState();

      toggleWidgetFilter('builtin');

      const filters = useLibraryStore.getState().widgetFilters;
      expect(filters).toContain('builtin');
      expect(filters).not.toContain('all');
    });

    it('should toggle widget filter off', () => {
      const { toggleWidgetFilter } = useLibraryStore.getState();

      toggleWidgetFilter('builtin');
      toggleWidgetFilter('builtin');

      const filters = useLibraryStore.getState().widgetFilters;
      expect(filters).toEqual(['all']);
    });

    it('should reset to "all" when toggling "all" filter', () => {
      const { toggleWidgetFilter } = useLibraryStore.getState();

      toggleWidgetFilter('builtin');
      toggleWidgetFilter('custom');
      toggleWidgetFilter('all');

      const filters = useLibraryStore.getState().widgetFilters;
      expect(filters).toEqual(['all']);
    });

    it('should set multiple widget filters at once', () => {
      const { setWidgetFilters } = useLibraryStore.getState();

      setWidgetFilters(['builtin', 'ai', 'media']);

      const filters = useLibraryStore.getState().widgetFilters;
      expect(filters).toEqual(['builtin', 'ai', 'media']);
    });

    it('should clear widget filters', () => {
      const { setWidgetFilters, clearWidgetFilters } = useLibraryStore.getState();

      setWidgetFilters(['builtin', 'custom']);
      clearWidgetFilters();

      const filters = useLibraryStore.getState().widgetFilters;
      expect(filters).toEqual(['all']);
    });

    it('should filter by category', () => {
      const { toggleWidgetFilter } = useLibraryStore.getState();

      toggleWidgetFilter('ai');
      toggleWidgetFilter('media');

      const filters = useLibraryStore.getState().widgetFilters;
      expect(filters).toContain('ai');
      expect(filters).toContain('media');
      expect(filters).not.toContain('all');
    });
  });

  describe('Widget Library - Search', () => {
    it('should set search query', () => {
      const { setSearchQuery } = useLibraryStore.getState();

      setSearchQuery('timer');

      expect(useLibraryStore.getState().searchQuery).toBe('timer');
    });

    it('should clear search query', () => {
      const { setSearchQuery, clearSearch } = useLibraryStore.getState();

      setSearchQuery('timer');
      clearSearch();

      expect(useLibraryStore.getState().searchQuery).toBe('');
    });

    it('should add to search history', () => {
      const { addToSearchHistory } = useLibraryStore.getState();

      addToSearchHistory('timer widget');
      addToSearchHistory('canvas tool');

      const history = useLibraryStore.getState().searchHistory;
      expect(history).toContain('timer widget');
      expect(history).toContain('canvas tool');
    });

    it('should not add empty queries to search history', () => {
      const { addToSearchHistory } = useLibraryStore.getState();

      addToSearchHistory('');
      addToSearchHistory('   ');

      const history = useLibraryStore.getState().searchHistory;
      expect(history).toEqual([]);
    });

    it('should limit search history to 10 items', () => {
      const { addToSearchHistory } = useLibraryStore.getState();

      for (let i = 0; i < 15; i++) {
        addToSearchHistory(`query ${i}`);
      }

      const history = useLibraryStore.getState().searchHistory;
      expect(history).toHaveLength(10);
      expect(history[0]).toBe('query 14'); // Most recent first
    });

    it('should clear search history', () => {
      const { addToSearchHistory, clearSearchHistory } = useLibraryStore.getState();

      addToSearchHistory('test');
      clearSearchHistory();

      expect(useLibraryStore.getState().searchHistory).toEqual([]);
    });

    it('should toggle AI search mode', () => {
      const { setAISearchMode } = useLibraryStore.getState();

      setAISearchMode(true);
      expect(useLibraryStore.getState().isAISearchMode).toBe(true);

      setAISearchMode(false);
      expect(useLibraryStore.getState().isAISearchMode).toBe(false);
    });
  });

  describe('Widget Library - Sorting', () => {
    it('should set widget sort mode to newest', () => {
      const { setWidgetSortMode } = useLibraryStore.getState();

      setWidgetSortMode('newest');

      expect(useLibraryStore.getState().widgetSortMode).toBe('newest');
    });

    it('should set widget sort mode to oldest', () => {
      const { setWidgetSortMode } = useLibraryStore.getState();

      setWidgetSortMode('oldest');

      expect(useLibraryStore.getState().widgetSortMode).toBe('oldest');
    });

    it('should set widget sort mode to alphabetical ascending', () => {
      const { setWidgetSortMode } = useLibraryStore.getState();

      setWidgetSortMode('alpha-asc');

      expect(useLibraryStore.getState().widgetSortMode).toBe('alpha-asc');
    });

    it('should set widget sort mode to most used', () => {
      const { setWidgetSortMode } = useLibraryStore.getState();

      setWidgetSortMode('most-used');

      expect(useLibraryStore.getState().widgetSortMode).toBe('most-used');
    });
  });

  describe('Widget Library - Custom Tags', () => {
    it('should add custom widget tag', () => {
      const { addCustomWidgetTag } = useLibraryStore.getState();

      addCustomWidgetTag('productivity');

      expect(useLibraryStore.getState().customWidgetTags).toContain('productivity');
    });

    it('should not add duplicate custom widget tags', () => {
      const { addCustomWidgetTag } = useLibraryStore.getState();

      addCustomWidgetTag('productivity');
      addCustomWidgetTag('productivity');

      const tags = useLibraryStore.getState().customWidgetTags;
      expect(tags).toHaveLength(1);
      expect(tags[0]).toBe('productivity');
    });

    it('should remove custom widget tag', () => {
      const { addCustomWidgetTag, removeCustomWidgetTag } = useLibraryStore.getState();

      addCustomWidgetTag('productivity');
      addCustomWidgetTag('utility');
      removeCustomWidgetTag('productivity');

      const tags = useLibraryStore.getState().customWidgetTags;
      expect(tags).not.toContain('productivity');
      expect(tags).toContain('utility');
    });
  });

  describe('Widget Library - Usage Tracking', () => {
    it('should record widget usage', () => {
      const { recordWidgetUsage } = useLibraryStore.getState();

      recordWidgetUsage('widget-1');

      const usage = useLibraryStore.getState().widgetUsage.get('widget-1');
      expect(usage).toBeDefined();
      expect(usage?.widgetId).toBe('widget-1');
      expect(usage?.useCount).toBe(1);
    });

    it('should increment use count on repeated usage', () => {
      const { recordWidgetUsage } = useLibraryStore.getState();

      recordWidgetUsage('widget-1');
      recordWidgetUsage('widget-1');
      recordWidgetUsage('widget-1');

      const usage = useLibraryStore.getState().widgetUsage.get('widget-1');
      expect(usage?.useCount).toBe(3);
    });

    it('should update last used timestamp on usage', () => {
      const { recordWidgetUsage } = useLibraryStore.getState();
      const beforeTime = Date.now();

      recordWidgetUsage('widget-1');

      const usage = useLibraryStore.getState().widgetUsage.get('widget-1');
      expect(usage?.lastUsedAt).toBeGreaterThanOrEqual(beforeTime);
    });

    it('should get widget usage', () => {
      const { recordWidgetUsage, getWidgetUsage } = useLibraryStore.getState();

      recordWidgetUsage('widget-1');

      const usage = getWidgetUsage('widget-1');
      expect(usage?.widgetId).toBe('widget-1');
      expect(usage?.useCount).toBe(1);
    });

    it('should get most used widgets', () => {
      const { recordWidgetUsage, getMostUsedWidgets } = useLibraryStore.getState();

      recordWidgetUsage('widget-1');
      recordWidgetUsage('widget-1');
      recordWidgetUsage('widget-1');
      recordWidgetUsage('widget-2');
      recordWidgetUsage('widget-2');
      recordWidgetUsage('widget-3');

      const mostUsed = getMostUsedWidgets(2);
      expect(mostUsed).toHaveLength(2);
      expect(mostUsed[0]).toBe('widget-1'); // 3 uses
      expect(mostUsed[1]).toBe('widget-2'); // 2 uses
    });

    it('should get recently used widgets', () => {
      const { recordWidgetUsage, getRecentlyUsedWidgets } = useLibraryStore.getState();

      // Mock Date.now to ensure different timestamps
      let mockTime = 1000;
      vi.spyOn(Date, 'now').mockImplementation(() => mockTime++);

      recordWidgetUsage('widget-1');
      recordWidgetUsage('widget-2');
      recordWidgetUsage('widget-3');

      vi.restoreAllMocks();

      const recentlyUsed = getRecentlyUsedWidgets(2);
      expect(recentlyUsed).toHaveLength(2);
      expect(recentlyUsed[0]).toBe('widget-3'); // Most recent (highest timestamp)
      expect(recentlyUsed[1]).toBe('widget-2');
    });

    it('should limit most used widgets', () => {
      const { recordWidgetUsage, getMostUsedWidgets } = useLibraryStore.getState();

      for (let i = 0; i < 20; i++) {
        recordWidgetUsage(`widget-${i}`);
      }

      const mostUsed = getMostUsedWidgets(5);
      expect(mostUsed).toHaveLength(5);
    });
  });

  describe('Widget Library - Recently Added', () => {
    it('should add widget to recently added', () => {
      const { addToRecentlyAdded } = useLibraryStore.getState();

      addToRecentlyAdded('widget', 'widget-1');

      const recent = useLibraryStore.getState().recentlyAddedWidgets;
      expect(recent).toContain('widget-1');
    });

    it('should maintain order with most recent first', () => {
      const { addToRecentlyAdded } = useLibraryStore.getState();

      addToRecentlyAdded('widget', 'widget-1');
      addToRecentlyAdded('widget', 'widget-2');
      addToRecentlyAdded('widget', 'widget-3');

      const recent = useLibraryStore.getState().recentlyAddedWidgets;
      expect(recent[0]).toBe('widget-3');
      expect(recent[1]).toBe('widget-2');
      expect(recent[2]).toBe('widget-1');
    });

    it('should remove duplicates and re-add to front', () => {
      const { addToRecentlyAdded } = useLibraryStore.getState();

      addToRecentlyAdded('widget', 'widget-1');
      addToRecentlyAdded('widget', 'widget-2');
      addToRecentlyAdded('widget', 'widget-1');

      const recent = useLibraryStore.getState().recentlyAddedWidgets;
      expect(recent[0]).toBe('widget-1');
      expect(recent).toHaveLength(2);
    });

    it('should limit recently added to 50 items', () => {
      const { addToRecentlyAdded } = useLibraryStore.getState();

      for (let i = 0; i < 60; i++) {
        addToRecentlyAdded('widget', `widget-${i}`);
      }

      const recent = useLibraryStore.getState().recentlyAddedWidgets;
      expect(recent).toHaveLength(50);
    });

    it('should get recently added widgets with limit', () => {
      const { addToRecentlyAdded, getRecentlyAddedWidgets } = useLibraryStore.getState();

      for (let i = 0; i < 20; i++) {
        addToRecentlyAdded('widget', `widget-${i}`);
      }

      const recent = getRecentlyAddedWidgets(5);
      expect(recent).toHaveLength(5);
    });
  });

  describe('Sticker Library - CRUD Operations', () => {
    const createMockSticker = (id: string, overrides?: Partial<StickerLibraryItem>): StickerLibraryItem => ({
      id,
      name: `Sticker ${id}`,
      type: 'png',
      url: `https://example.com/sticker-${id}.png`,
      tags: [],
      createdAt: Date.now(),
      isAnimated: false,
      isFavorite: false,
      ...overrides,
    });

    it('should add sticker to library', () => {
      const { addSticker } = useLibraryStore.getState();
      const sticker = createMockSticker('sticker-1');

      addSticker(sticker);

      const library = useLibraryStore.getState().stickerLibrary;
      expect(library).toHaveLength(1);
      expect(library[0].id).toBe('sticker-1');
    });

    it('should not add duplicate stickers', () => {
      const { addSticker } = useLibraryStore.getState();
      const sticker = createMockSticker('sticker-1');

      addSticker(sticker);
      addSticker(sticker);

      const library = useLibraryStore.getState().stickerLibrary;
      expect(library).toHaveLength(1);
    });

    it('should remove sticker from library', () => {
      const { addSticker, removeSticker } = useLibraryStore.getState();
      const sticker = createMockSticker('sticker-1');

      addSticker(sticker);
      removeSticker('sticker-1');

      const library = useLibraryStore.getState().stickerLibrary;
      expect(library).toHaveLength(0);
    });

    it('should update sticker properties', () => {
      const { addSticker, updateSticker } = useLibraryStore.getState();
      const sticker = createMockSticker('sticker-1', { name: 'Original Name' });

      addSticker(sticker);
      updateSticker('sticker-1', { name: 'Updated Name' });

      const library = useLibraryStore.getState().stickerLibrary;
      expect(library[0].name).toBe('Updated Name');
    });

    it('should toggle sticker favorite status', () => {
      const { addSticker, toggleStickerFavorite } = useLibraryStore.getState();
      const sticker = createMockSticker('sticker-1', { isFavorite: false });

      addSticker(sticker);
      toggleStickerFavorite('sticker-1');

      let library = useLibraryStore.getState().stickerLibrary;
      expect(library[0].isFavorite).toBe(true);

      toggleStickerFavorite('sticker-1');

      library = useLibraryStore.getState().stickerLibrary;
      expect(library[0].isFavorite).toBe(false);
    });

    it('should get stickers by pack', () => {
      const { addSticker, getStickersByPack } = useLibraryStore.getState();

      addSticker(createMockSticker('sticker-1', { pack: 'pack-a' }));
      addSticker(createMockSticker('sticker-2', { pack: 'pack-a' }));
      addSticker(createMockSticker('sticker-3', { pack: 'pack-b' }));

      const packA = getStickersByPack('pack-a');
      expect(packA).toHaveLength(2);
      expect(packA[0].id).toBe('sticker-1');
      expect(packA[1].id).toBe('sticker-2');
    });

    it('should get stickers by category', () => {
      const { addSticker, getStickersByCategory } = useLibraryStore.getState();

      addSticker(createMockSticker('sticker-1', { category: 'emoji' }));
      addSticker(createMockSticker('sticker-2', { category: 'emoji' }));
      addSticker(createMockSticker('sticker-3', { category: 'art' }));

      const emojiStickers = getStickersByCategory('emoji');
      expect(emojiStickers).toHaveLength(2);
    });
  });

  describe('Sticker Library - Filters', () => {
    it('should toggle sticker filter on', () => {
      const { toggleStickerFilter } = useLibraryStore.getState();

      toggleStickerFilter('animated');

      const filters = useLibraryStore.getState().stickerFilters;
      expect(filters).toContain('animated');
      expect(filters).not.toContain('all');
    });

    it('should toggle sticker filter off', () => {
      const { toggleStickerFilter } = useLibraryStore.getState();

      toggleStickerFilter('animated');
      toggleStickerFilter('animated');

      const filters = useLibraryStore.getState().stickerFilters;
      expect(filters).toEqual(['all']);
    });

    it('should set multiple sticker filters', () => {
      const { setStickerFilters } = useLibraryStore.getState();

      setStickerFilters(['png', 'lottie']);

      const filters = useLibraryStore.getState().stickerFilters;
      expect(filters).toEqual(['png', 'lottie']);
    });

    it('should clear sticker filters', () => {
      const { setStickerFilters, clearStickerFilters } = useLibraryStore.getState();

      setStickerFilters(['png', 'lottie']);
      clearStickerFilters();

      const filters = useLibraryStore.getState().stickerFilters;
      expect(filters).toEqual(['all']);
    });
  });

  describe('Sticker Library - Sorting', () => {
    it('should set sticker sort mode', () => {
      const { setStickerSortMode } = useLibraryStore.getState();

      setStickerSortMode('alpha-asc');

      expect(useLibraryStore.getState().stickerSortMode).toBe('alpha-asc');
    });
  });

  describe('Sticker Library - Recently Added', () => {
    it('should add sticker to recently added', () => {
      const { addToRecentlyAdded } = useLibraryStore.getState();

      addToRecentlyAdded('sticker', 'sticker-1');

      const recent = useLibraryStore.getState().recentlyAddedStickers;
      expect(recent).toContain('sticker-1');
    });

    it('should limit recently added stickers to 50 items', () => {
      const { addToRecentlyAdded } = useLibraryStore.getState();

      for (let i = 0; i < 60; i++) {
        addToRecentlyAdded('sticker', `sticker-${i}`);
      }

      const recent = useLibraryStore.getState().recentlyAddedStickers;
      expect(recent).toHaveLength(50);
    });

    it('should get recently added stickers with limit', () => {
      const { addToRecentlyAdded, getRecentlyAddedStickers } = useLibraryStore.getState();

      for (let i = 0; i < 20; i++) {
        addToRecentlyAdded('sticker', `sticker-${i}`);
      }

      const recent = getRecentlyAddedStickers(5);
      expect(recent).toHaveLength(5);
    });
  });

  describe('Sticker Library - Packs', () => {
    it('should add sticker pack', () => {
      const { addStickerPack } = useLibraryStore.getState();

      addStickerPack('emoji-pack');

      const packs = useLibraryStore.getState().stickerPacks;
      expect(packs).toContain('emoji-pack');
    });

    it('should not add duplicate packs', () => {
      const { addStickerPack } = useLibraryStore.getState();

      addStickerPack('emoji-pack');
      addStickerPack('emoji-pack');

      const packs = useLibraryStore.getState().stickerPacks;
      expect(packs).toHaveLength(1);
    });

    it('should remove sticker pack', () => {
      const { addStickerPack, removeStickerPack } = useLibraryStore.getState();

      addStickerPack('emoji-pack');
      addStickerPack('art-pack');
      removeStickerPack('emoji-pack');

      const packs = useLibraryStore.getState().stickerPacks;
      expect(packs).not.toContain('emoji-pack');
      expect(packs).toContain('art-pack');
    });
  });

  describe('Favorites - Quick Access (Pinned Items)', () => {
    it('should pin an item', () => {
      const { pinItem } = useLibraryStore.getState();

      pinItem('widget-1', 'widget');

      const pinnedItems = useLibraryStore.getState().pinnedItems;
      expect(pinnedItems).toHaveLength(1);
      expect(pinnedItems[0].id).toBe('widget-1');
      expect(pinnedItems[0].type).toBe('widget');
      expect(pinnedItems[0].isPinned).toBe(true);
    });

    it('should not pin duplicate items', () => {
      const { pinItem } = useLibraryStore.getState();

      pinItem('widget-1', 'widget');
      pinItem('widget-1', 'widget');

      const pinnedItems = useLibraryStore.getState().pinnedItems;
      expect(pinnedItems).toHaveLength(1);
    });

    it('should enforce pinned items limit of 20', () => {
      const { pinItem } = useLibraryStore.getState();

      for (let i = 0; i < 25; i++) {
        pinItem(`widget-${i}`, 'widget');
      }

      const pinnedItems = useLibraryStore.getState().pinnedItems;
      expect(pinnedItems).toHaveLength(20);
    });

    it('should unpin an item', () => {
      const { pinItem, unpinItem } = useLibraryStore.getState();

      pinItem('widget-1', 'widget');
      pinItem('widget-2', 'widget');
      unpinItem('widget-1');

      const pinnedItems = useLibraryStore.getState().pinnedItems;
      expect(pinnedItems).toHaveLength(1);
      expect(pinnedItems[0].id).toBe('widget-2');
    });

    it('should check if item is pinned', () => {
      const { pinItem, isItemPinned } = useLibraryStore.getState();

      pinItem('widget-1', 'widget');

      expect(isItemPinned('widget-1')).toBe(true);
      expect(isItemPinned('widget-2')).toBe(false);
    });

    it('should get all pinned items', () => {
      const { pinItem, getPinnedItems } = useLibraryStore.getState();

      pinItem('widget-1', 'widget');
      pinItem('sticker-1', 'sticker');
      pinItem('widget-2', 'widget');

      const allPinned = getPinnedItems();
      expect(allPinned).toHaveLength(3);
    });

    it('should get pinned items by type', () => {
      const { pinItem, getPinnedItems } = useLibraryStore.getState();

      pinItem('widget-1', 'widget');
      pinItem('sticker-1', 'sticker');
      pinItem('widget-2', 'widget');

      const pinnedWidgets = getPinnedItems('widget');
      expect(pinnedWidgets).toHaveLength(2);
      expect(pinnedWidgets.every((item) => item.type === 'widget')).toBe(true);

      const pinnedStickers = getPinnedItems('sticker');
      expect(pinnedStickers).toHaveLength(1);
      expect(pinnedStickers[0].type).toBe('sticker');
    });

    it('should track access count when pinning', () => {
      const { pinItem } = useLibraryStore.getState();

      pinItem('widget-1', 'widget');

      const pinnedItems = useLibraryStore.getState().pinnedItems;
      expect(pinnedItems[0].accessCount).toBe(1);
    });
  });

  describe('Recent Items - Tracking and Retrieval', () => {
    it('should track item access', () => {
      const { trackItemAccess } = useLibraryStore.getState();

      trackItemAccess('widget-1', 'widget');

      const recentItems = useLibraryStore.getState().recentItems;
      expect(recentItems).toHaveLength(1);
      expect(recentItems[0].id).toBe('widget-1');
      expect(recentItems[0].type).toBe('widget');
    });

    it('should update existing item on re-access', () => {
      const { trackItemAccess } = useLibraryStore.getState();

      trackItemAccess('widget-1', 'widget');
      trackItemAccess('widget-2', 'widget');
      trackItemAccess('widget-1', 'widget');

      const recentItems = useLibraryStore.getState().recentItems;
      expect(recentItems).toHaveLength(2);
      expect(recentItems[0].id).toBe('widget-1'); // Most recent
      expect(recentItems[0].accessCount).toBe(2);
    });

    it('should maintain recent items in order by last accessed', () => {
      const { trackItemAccess } = useLibraryStore.getState();

      trackItemAccess('widget-1', 'widget');
      trackItemAccess('widget-2', 'widget');
      trackItemAccess('widget-3', 'widget');

      const recentItems = useLibraryStore.getState().recentItems;
      expect(recentItems[0].id).toBe('widget-3'); // Most recent
      expect(recentItems[1].id).toBe('widget-2');
      expect(recentItems[2].id).toBe('widget-1'); // Least recent
    });

    it('should limit recent items to 20', () => {
      const { trackItemAccess } = useLibraryStore.getState();

      for (let i = 0; i < 25; i++) {
        trackItemAccess(`widget-${i}`, 'widget');
      }

      const recentItems = useLibraryStore.getState().recentItems;
      expect(recentItems).toHaveLength(20);
    });

    it('should increment access count on re-access', () => {
      const { trackItemAccess } = useLibraryStore.getState();

      trackItemAccess('widget-1', 'widget');
      trackItemAccess('widget-1', 'widget');
      trackItemAccess('widget-1', 'widget');

      const recentItems = useLibraryStore.getState().recentItems;
      expect(recentItems[0].accessCount).toBe(3);
    });

    it('should update lastAccessedAt timestamp', () => {
      const { trackItemAccess } = useLibraryStore.getState();
      const beforeTime = Date.now();

      trackItemAccess('widget-1', 'widget');

      const recentItems = useLibraryStore.getState().recentItems;
      expect(recentItems[0].lastAccessedAt).toBeGreaterThanOrEqual(beforeTime);
    });

    it('should get recent items with limit', () => {
      const { trackItemAccess, getRecentItems } = useLibraryStore.getState();

      for (let i = 0; i < 15; i++) {
        trackItemAccess(`widget-${i}`, 'widget');
      }

      const recent = getRecentItems(undefined, 5);
      expect(recent).toHaveLength(5);
    });

    it('should get recent items by type', () => {
      const { trackItemAccess, getRecentItems } = useLibraryStore.getState();

      trackItemAccess('widget-1', 'widget');
      trackItemAccess('sticker-1', 'sticker');
      trackItemAccess('widget-2', 'widget');
      trackItemAccess('sticker-2', 'sticker');

      const recentWidgets = getRecentItems('widget');
      expect(recentWidgets).toHaveLength(2);
      expect(recentWidgets.every((item) => item.type === 'widget')).toBe(true);

      const recentStickers = getRecentItems('sticker');
      expect(recentStickers).toHaveLength(2);
      expect(recentStickers.every((item) => item.type === 'sticker')).toBe(true);
    });

    it('should clear recent items', () => {
      const { trackItemAccess, clearRecentItems } = useLibraryStore.getState();

      trackItemAccess('widget-1', 'widget');
      trackItemAccess('widget-2', 'widget');
      clearRecentItems();

      const recentItems = useLibraryStore.getState().recentItems;
      expect(recentItems).toEqual([]);
    });
  });

  describe('Panel State', () => {
    it('should open panel', () => {
      const { openPanel } = useLibraryStore.getState();

      openPanel();

      expect(useLibraryStore.getState().isPanelOpen).toBe(true);
    });

    it('should close panel', () => {
      const { openPanel, closePanel } = useLibraryStore.getState();

      openPanel();
      closePanel();

      expect(useLibraryStore.getState().isPanelOpen).toBe(false);
    });

    it('should toggle panel', () => {
      const { togglePanel } = useLibraryStore.getState();

      togglePanel();
      expect(useLibraryStore.getState().isPanelOpen).toBe(true);

      togglePanel();
      expect(useLibraryStore.getState().isPanelOpen).toBe(false);
    });

    it('should set panel pinned state', () => {
      const { setPanelPinned } = useLibraryStore.getState();

      setPanelPinned(true);

      expect(useLibraryStore.getState().isPanelPinned).toBe(true);
    });

    it('should set panel width with clamping', () => {
      const { setPanelWidth } = useLibraryStore.getState();

      // Test within bounds
      setPanelWidth(350);
      expect(useLibraryStore.getState().panelWidth).toBe(350);

      // Test below min (280)
      setPanelWidth(200);
      expect(useLibraryStore.getState().panelWidth).toBe(280);

      // Test above max (480)
      setPanelWidth(600);
      expect(useLibraryStore.getState().panelWidth).toBe(480);
    });

    it('should set view mode', () => {
      const { setViewMode } = useLibraryStore.getState();

      setViewMode('list');

      expect(useLibraryStore.getState().viewMode).toBe('list');
    });

    it('should set grid size', () => {
      const { setGridSize } = useLibraryStore.getState();

      setGridSize('lg');

      expect(useLibraryStore.getState().gridSize).toBe('lg');
    });

    it('should toggle quick access', () => {
      const { toggleQuickAccess } = useLibraryStore.getState();

      const initialState = useLibraryStore.getState().isQuickAccessExpanded;

      toggleQuickAccess();

      expect(useLibraryStore.getState().isQuickAccessExpanded).toBe(!initialState);
    });

    it('should toggle filter expanded', () => {
      const { toggleFilterExpanded } = useLibraryStore.getState();

      toggleFilterExpanded();
      expect(useLibraryStore.getState().isFilterExpanded).toBe(true);

      toggleFilterExpanded();
      expect(useLibraryStore.getState().isFilterExpanded).toBe(false);
    });
  });

  describe('Tab Management', () => {
    it('should set active tab', () => {
      const { setActiveTab } = useLibraryStore.getState();

      setActiveTab('stickers');

      expect(useLibraryStore.getState().activeTab).toBe('stickers');
    });
  });

  describe('Details Drawer', () => {
    it('should open details drawer', () => {
      const { openDetailsDrawer } = useLibraryStore.getState();

      openDetailsDrawer('widget', 'widget-1');

      const state = useLibraryStore.getState();
      expect(state.isDetailsDrawerOpen).toBe(true);
      expect(state.selectedItemId).toBe('widget-1');
      expect(state.selectedItemType).toBe('widget');
    });

    it('should close details drawer', () => {
      const { openDetailsDrawer, closeDetailsDrawer } = useLibraryStore.getState();

      openDetailsDrawer('widget', 'widget-1');
      closeDetailsDrawer();

      const state = useLibraryStore.getState();
      expect(state.isDetailsDrawerOpen).toBe(false);
      expect(state.selectedItemId).toBeNull();
      expect(state.selectedItemType).toBeNull();
    });
  });

  describe('Categories', () => {
    it('should toggle category collapse', () => {
      const { toggleCategoryCollapse, isCategoryCollapsed } = useLibraryStore.getState();

      toggleCategoryCollapse('ai');
      expect(isCategoryCollapsed('ai')).toBe(true);

      toggleCategoryCollapse('ai');
      expect(isCategoryCollapsed('ai')).toBe(false);
    });

    it('should track multiple collapsed categories', () => {
      const { toggleCategoryCollapse, isCategoryCollapsed } = useLibraryStore.getState();

      toggleCategoryCollapse('ai');
      toggleCategoryCollapse('media');

      expect(isCategoryCollapsed('ai')).toBe(true);
      expect(isCategoryCollapsed('media')).toBe(true);
      expect(isCategoryCollapsed('utility')).toBe(false);
    });
  });

  describe('AI Features', () => {
    it('should toggle AI suggestions', () => {
      const { toggleAISuggestions } = useLibraryStore.getState();

      const initialState = useLibraryStore.getState().showAISuggestions;

      toggleAISuggestions();

      expect(useLibraryStore.getState().showAISuggestions).toBe(!initialState);
    });

    it('should set AI suggested widgets', () => {
      const { setAISuggestedWidgets } = useLibraryStore.getState();

      setAISuggestedWidgets(['widget-1', 'widget-2', 'widget-3']);

      expect(useLibraryStore.getState().aiSuggestedWidgetIds).toEqual([
        'widget-1',
        'widget-2',
        'widget-3',
      ]);
    });
  });

  describe('Multi-Select', () => {
    it('should toggle multi-select mode', () => {
      const { toggleMultiSelectMode } = useLibraryStore.getState();

      toggleMultiSelectMode();
      expect(useLibraryStore.getState().isMultiSelectMode).toBe(true);

      toggleMultiSelectMode();
      expect(useLibraryStore.getState().isMultiSelectMode).toBe(false);
    });

    it('should clear selection when toggling off multi-select mode', () => {
      const { toggleMultiSelectMode, addToMultiSelect } = useLibraryStore.getState();

      toggleMultiSelectMode();
      addToMultiSelect('widget-1');
      toggleMultiSelectMode();

      expect(useLibraryStore.getState().multiSelectedIds.size).toBe(0);
    });

    it('should add item to multi-selection', () => {
      const { addToMultiSelect } = useLibraryStore.getState();

      addToMultiSelect('widget-1');

      expect(useLibraryStore.getState().multiSelectedIds.has('widget-1')).toBe(true);
    });

    it('should remove item from multi-selection', () => {
      const { addToMultiSelect, removeFromMultiSelect } = useLibraryStore.getState();

      addToMultiSelect('widget-1');
      addToMultiSelect('widget-2');
      removeFromMultiSelect('widget-1');

      const selected = useLibraryStore.getState().multiSelectedIds;
      expect(selected.has('widget-1')).toBe(false);
      expect(selected.has('widget-2')).toBe(true);
    });

    it('should clear multi-selection', () => {
      const { addToMultiSelect, clearMultiSelect } = useLibraryStore.getState();

      addToMultiSelect('widget-1');
      addToMultiSelect('widget-2');
      clearMultiSelect();

      expect(useLibraryStore.getState().multiSelectedIds.size).toBe(0);
      expect(useLibraryStore.getState().isMultiSelectMode).toBe(false);
    });

    it('should check if item is multi-selected', () => {
      const { addToMultiSelect, isMultiSelected } = useLibraryStore.getState();

      addToMultiSelect('widget-1');

      expect(isMultiSelected('widget-1')).toBe(true);
      expect(isMultiSelected('widget-2')).toBe(false);
    });
  });

  describe('Reset Functions', () => {
    it('should reset filters only', () => {
      const {
        setWidgetFilters,
        setStickerFilters,
        setSearchQuery,
        addCustomWidgetTag,
        resetFilters,
      } = useLibraryStore.getState();

      setWidgetFilters(['builtin', 'custom']);
      setStickerFilters(['png', 'lottie']);
      setSearchQuery('test');
      addCustomWidgetTag('productivity');
      resetFilters();

      const state = useLibraryStore.getState();
      expect(state.widgetFilters).toEqual(['all']);
      expect(state.stickerFilters).toEqual(['all']);
      expect(state.searchQuery).toBe('');
      expect(state.customWidgetTags).toEqual([]);
    });

    it('should reset all state', () => {
      const {
        setActiveTab,
        setSearchQuery,
        pinItem,
        trackItemAccess,
        addSticker,
        resetAll,
      } = useLibraryStore.getState();

      setActiveTab('stickers');
      setSearchQuery('test');
      pinItem('widget-1', 'widget');
      trackItemAccess('widget-1', 'widget');
      addSticker({
        id: 'sticker-1',
        name: 'Test',
        type: 'png',
        url: 'test.png',
        tags: [],
        createdAt: Date.now(),
        isAnimated: false,
        isFavorite: false,
      });
      resetAll();

      const state = useLibraryStore.getState();
      expect(state.activeTab).toBe('widgets');
      expect(state.searchQuery).toBe('');
      expect(state.pinnedItems).toEqual([]);
      expect(state.recentItems).toEqual([]);
      expect(state.stickerLibrary).toEqual([]);
    });
  });

  describe('Pipeline Groups', () => {
    it('should set pipeline group filter', () => {
      const { setPipelineGroupFilter } = useLibraryStore.getState();

      setPipelineGroupFilter('ai-tools');

      expect(useLibraryStore.getState().pipelineGroupFilter).toBe('ai-tools');
    });

    it('should clear pipeline group filter', () => {
      const { setPipelineGroupFilter } = useLibraryStore.getState();

      setPipelineGroupFilter('ai-tools');
      setPipelineGroupFilter(null);

      expect(useLibraryStore.getState().pipelineGroupFilter).toBeNull();
    });
  });

  describe('Button Position', () => {
    it('should set button vertical position with clamping', () => {
      const { setButtonVerticalPosition } = useLibraryStore.getState();

      // Within bounds
      setButtonVerticalPosition(50);
      expect(useLibraryStore.getState().buttonVerticalPosition).toBe(50);

      // Below min (0)
      setButtonVerticalPosition(-10);
      expect(useLibraryStore.getState().buttonVerticalPosition).toBe(0);

      // Above max (100)
      setButtonVerticalPosition(150);
      expect(useLibraryStore.getState().buttonVerticalPosition).toBe(100);
    });

    it('should set button side', () => {
      const { setButtonSide } = useLibraryStore.getState();

      setButtonSide('left');
      expect(useLibraryStore.getState().buttonSide).toBe('left');

      setButtonSide('right');
      expect(useLibraryStore.getState().buttonSide).toBe('right');
    });
  });
});
