import React, { useCallback, useMemo, useState, useEffect } from 'react';
import { NavigatorPanel } from './NavigatorPanel';
import { NavigatorListItem } from './NavigatorListItem';
import { useWikiPages, useWikiRegistry } from './wikiRegistry';
import { emitWikiEvent, WIKI_EVENTS, useCanvasMode } from './wikiEvents';
import { wikiThemeVars } from './wikiThemeTokens';

const FILTERS = ['All Pages', 'Characters', 'Locations', 'Lore', 'Timeline'];

export const WikiNavigator: React.FC = () => {
  const pages = useWikiPages();
  const createPage = useWikiRegistry((state) => state.createPage);
  const setSelectedPage = useWikiRegistry((state) => state.setSelectedPage);
  const selectedPageId = useWikiRegistry((state) => state.selectedPageId);
  const { is3DMode } = useCanvasMode();

  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All Pages');

  useEffect(() => {
    emitWikiEvent(WIKI_EVENTS.navigatorOpen, { open: true });
    return () => {
      emitWikiEvent(WIKI_EVENTS.navigatorClose, { open: false });
    };
  }, []);

  const availableTags = useMemo(() => {
    const tagSet = new Set<string>();
    pages.forEach((page) => page.tags.forEach((tag) => tagSet.add(tag)));
    return Array.from(tagSet);
  }, [pages]);

  const filteredPages = useMemo(() => {
    const normalizedQuery = query.toLowerCase().trim();
    return pages.filter((page) => {
      const matchesQuery =
        !normalizedQuery ||
        page.title.toLowerCase().includes(normalizedQuery) ||
        page.body.toLowerCase().includes(normalizedQuery) ||
        page.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery));
      const matchesFilter =
        activeFilter === 'All Pages' || page.tags.includes(activeFilter);
      return matchesQuery && matchesFilter;
    });
  }, [pages, query, activeFilter]);

  const handleCreatePage = useCallback(() => {
    emitWikiEvent(WIKI_EVENTS.pageCreate, {});
    const page = createPage('Untitled Page');
    setSelectedPage(page.id);
    emitWikiEvent(WIKI_EVENTS.pageOpen, { id: page.id });
  }, [createPage, setSelectedPage]);

  const handleSearch = useCallback((value: string) => {
    setQuery(value);
    emitWikiEvent(WIKI_EVENTS.pageSearch, { query: value });
  }, []);

  const handleFilter = useCallback((filter: string) => {
    setActiveFilter(filter);
    emitWikiEvent(WIKI_EVENTS.pageFilter, { tag: filter });
  }, []);

  return (
    <NavigatorPanel
      title="Wiki Navigator"
      footer={
        <div style={{ display: 'flex', gap: wikiThemeVars.spacing.sm }}>
          <button
            type="button"
            style={{
              flex: 1,
              background: wikiThemeVars.color.bgSecondary,
              border: `1px solid var(--sn-border-primary, rgba(255,255,255,0.08))`,
              color: wikiThemeVars.color.textSecondary,
              borderRadius: wikiThemeVars.radius.md,
              padding: '6px 8px',
              cursor: 'pointer',
            }}
          >
            Favorites
          </button>
          <button
            type="button"
            style={{
              flex: 1,
              background: wikiThemeVars.color.bgSecondary,
              border: `1px solid var(--sn-border-primary, rgba(255,255,255,0.08))`,
              color: wikiThemeVars.color.textSecondary,
              borderRadius: wikiThemeVars.radius.md,
              padding: '6px 8px',
              cursor: 'pointer',
            }}
          >
            Backlinks
          </button>
        </div>
      }
    >
      <div style={{ padding: wikiThemeVars.spacing.md }}>
        <input
          value={query}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="Search pages..."
          style={{
            width: '100%',
            padding: '8px 10px',
            background: wikiThemeVars.color.bgSecondary,
            border: `1px solid var(--sn-border-primary, rgba(255,255,255,0.08))`,
            borderRadius: wikiThemeVars.radius.md,
            color: wikiThemeVars.color.textPrimary,
            outline: 'none',
          }}
        />
      </div>
      <div style={{ padding: `0 ${wikiThemeVars.spacing.md}` }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => handleFilter(filter)}
              style={{
                textAlign: 'left',
                background: activeFilter === filter ? 'rgba(139, 92, 246, 0.15)' : 'transparent',
                border: 'none',
                padding: '6px 8px',
                borderRadius: wikiThemeVars.radius.md,
                color: wikiThemeVars.color.textSecondary,
                cursor: 'pointer',
              }}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {availableTags.length > 0 && (
        <div style={{ padding: wikiThemeVars.spacing.md }}>
          <div style={{ fontSize: 12, color: wikiThemeVars.color.textSecondary, marginBottom: 6 }}>
            Tags
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {availableTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => handleFilter(tag)}
                style={{
                  background: activeFilter === tag ? 'rgba(139, 92, 246, 0.2)' : 'transparent',
                  border: `1px solid var(--sn-border-primary, rgba(255,255,255,0.08))`,
                  borderRadius: 999,
                  padding: '4px 8px',
                  fontSize: 11,
                  color: wikiThemeVars.color.textSecondary,
                  cursor: 'pointer',
                }}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ padding: wikiThemeVars.spacing.md }}>
        <div style={{ fontSize: 12, color: wikiThemeVars.color.textSecondary, marginBottom: 8 }}>
          Pages ({filteredPages.length})
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            maxHeight: is3DMode ? 320 : 420,
            overflow: 'auto',
          }}
        >
          {filteredPages.map((page) => (
            <NavigatorListItem
              key={page.id}
              page={page}
              active={page.id === selectedPageId}
              onOpen={(id) => setSelectedPage(id)}
            />
          ))}
          {filteredPages.length === 0 && (
            <div style={{ color: wikiThemeVars.color.textSecondary, fontSize: 12 }}>
              No pages yet. Drag one onto the canvas to create a sticker.
            </div>
          )}
        </div>
      </div>

      <div style={{ padding: wikiThemeVars.spacing.md }}>
        <button
          type="button"
          onClick={handleCreatePage}
          style={{
            width: '100%',
            background: wikiThemeVars.color.accent,
            color: '#fff',
            border: 'none',
            borderRadius: wikiThemeVars.radius.md,
            padding: '8px 12px',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          + New Page
        </button>
      </div>
    </NavigatorPanel>
  );
};
