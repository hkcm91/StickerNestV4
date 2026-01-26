/**
 * StickerNest Wiki System - Registry Store
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import type { WikiPage, WikiRegistrySnapshot } from './wikiSchema';
import { emitWikiEvent, WIKI_EVENTS } from './wikiEvents';

const WIKI_LINK_REGEX = /\[\[([^[\]]+)\]\]/g;

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'untitled';
}

function generatePageId(title: string): { id: string; slug: string } {
  const slug = slugifyTitle(title);
  const short = Math.random().toString(36).slice(2, 7);
  return { id: `${slug}-${short}`, slug };
}

export function extractWikiLinks(body: string): string[] {
  const links: string[] = [];
  if (!body) return links;
  let match: RegExpExecArray | null = null;
  while ((match = WIKI_LINK_REGEX.exec(body)) !== null) {
    const label = match[1]?.trim();
    if (label) {
      links.push(label);
    }
  }
  return links;
}

function normalizeQuery(query: string): string {
  return query.toLowerCase().trim();
}

function resolveLinkTarget(label: string, pages: Record<string, WikiPage>): string | null {
  const normalized = normalizeQuery(label);
  for (const page of Object.values(pages)) {
    if (
      normalizeQuery(page.id) === normalized ||
      normalizeQuery(page.slug) === normalized ||
      normalizeQuery(page.title) === normalized
    ) {
      return page.id;
    }
  }
  return null;
}

function rebuildLinkGraph(pages: Record<string, WikiPage>): Record<string, WikiPage> {
  const nextPages: Record<string, WikiPage> = {};
  const backlinksMap: Record<string, string[]> = {};

  Object.values(pages).forEach((page) => {
    const labels = extractWikiLinks(page.body);
    const forwardLinks = labels
      .map((label) => resolveLinkTarget(label, pages))
      .filter((id): id is string => !!id);
    nextPages[page.id] = {
      ...page,
      forwardLinks: Array.from(new Set(forwardLinks)),
      backlinks: page.backlinks ?? [],
    };
  });

  Object.values(nextPages).forEach((page) => {
    page.forwardLinks.forEach((targetId) => {
      if (!backlinksMap[targetId]) {
        backlinksMap[targetId] = [];
      }
      backlinksMap[targetId].push(page.id);
    });
  });

  Object.values(nextPages).forEach((page) => {
    const backlinks = backlinksMap[page.id] ?? [];
    nextPages[page.id] = {
      ...page,
      backlinks: Array.from(new Set(backlinks)),
    };
  });

  return nextPages;
}

export interface WikiRegistryState extends WikiRegistrySnapshot {
  selectedPageId: string | null;
}

export interface WikiRegistryActions {
  createPage: (title: string, data?: Partial<WikiPage>) => WikiPage;
  updatePage: (id: string, data: Partial<WikiPage>) => WikiPage | null;
  deletePage: (id: string) => void;
  getPage: (id: string) => WikiPage | undefined;
  searchPages: (query: string) => WikiPage[];
  autoLink: (body: string) => string[];
  getBacklinks: (id: string) => WikiPage[];
  setSelectedPage: (id: string | null) => void;
  setPages: (snapshot: WikiRegistrySnapshot) => void;
}

const initialState: WikiRegistryState = {
  pages: {},
  pageOrder: [],
  selectedPageId: null,
};

export const useWikiRegistry = create<WikiRegistryState & WikiRegistryActions>()(
  devtools(
    (set, get) => ({
      ...initialState,

      createPage: (title, data) => {
        const now = Date.now();
        const { id, slug } = generatePageId(title || 'Untitled');
        const page: WikiPage = {
          id,
          slug,
          title: title || 'Untitled',
          body: data?.body ?? '',
          tags: data?.tags ?? [],
          backlinks: [],
          forwardLinks: [],
          coverImage: data?.coverImage,
          createdAt: now,
          updatedAt: now,
          placement: data?.placement,
          relationships: data?.relationships,
          access: data?.access,
          canvasId: data?.canvasId,
        };

        set((state) => {
          const pages = rebuildLinkGraph({ ...state.pages, [id]: page });
          return {
            pages,
            pageOrder: [id, ...state.pageOrder],
            selectedPageId: id,
          };
        });

        emitWikiEvent(WIKI_EVENTS.pageCreated, { id, page });
        emitWikiEvent(WIKI_EVENTS.registryChanged, { id });
        return page;
      },

      updatePage: (id, data) => {
        const existing = get().pages[id];
        if (!existing) return null;

        const nextPage: WikiPage = {
          ...existing,
          ...data,
          tags: data.tags ?? existing.tags,
          updatedAt: Date.now(),
        };

        set((state) => {
          const pages = rebuildLinkGraph({ ...state.pages, [id]: nextPage });
          return { pages };
        });

        emitWikiEvent(WIKI_EVENTS.pageUpdated, { id, page: nextPage });
        emitWikiEvent(WIKI_EVENTS.registryChanged, { id });
        return nextPage;
      },

      deletePage: (id) => {
        set((state) => {
          const nextPages = { ...state.pages };
          delete nextPages[id];
          const pages = rebuildLinkGraph(nextPages);
          const pageOrder = state.pageOrder.filter((pageId) => pageId !== id);
          const selectedPageId = state.selectedPageId === id ? null : state.selectedPageId;
          return { pages, pageOrder, selectedPageId };
        });

        emitWikiEvent(WIKI_EVENTS.pageDeleted, { id });
        emitWikiEvent(WIKI_EVENTS.registryChanged, { id });
      },

      getPage: (id) => get().pages[id],

      searchPages: (query) => {
        const normalized = normalizeQuery(query);
        if (!normalized) return Object.values(get().pages);
        return Object.values(get().pages).filter((page) => {
          const haystack = [
            page.title,
            page.body,
            page.tags.join(' '),
            page.slug,
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(normalized);
        });
      },

      autoLink: (body) => extractWikiLinks(body),

      getBacklinks: (id) => {
        const page = get().pages[id];
        if (!page) return [];
        return page.backlinks
          .map((backlinkId) => get().pages[backlinkId])
          .filter((linked): linked is WikiPage => !!linked);
      },

      setSelectedPage: (id) => {
        set({ selectedPageId: id });
      },

      setPages: (snapshot) => {
        set({
          pages: rebuildLinkGraph(snapshot.pages),
          pageOrder: snapshot.pageOrder,
        });
        emitWikiEvent(WIKI_EVENTS.registryChanged, { id: 'bulk' });
      },
    }),
    {
      name: 'WikiRegistry',
      enabled: process.env.NODE_ENV === 'development',
    }
  )
);

export const useWikiPages = () =>
  useWikiRegistry((state) => state.pageOrder.map((id) => state.pages[id]).filter(Boolean));

export const useWikiPage = (id: string | null) =>
  useWikiRegistry((state) => (id ? state.pages[id] : undefined));
