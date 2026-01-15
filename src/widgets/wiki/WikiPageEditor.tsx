import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorToolbar, type EditorCommand } from './EditorToolbar';
import { TagEditor } from './TagEditor';
import { emitWikiEvent, useCanvasMode, useWikiEventSubscription, WIKI_EVENTS } from './wikiEvents';
import { useWikiRegistry, useWikiPage } from './wikiRegistry';
import { wikiThemeVars } from './wikiThemeTokens';

const AUTOSAVE_DELAY = 600;

export const WikiPageEditor: React.FC = () => {
  const { is3DMode } = useCanvasMode();
  const selectedPageId = useWikiRegistry((state) => state.selectedPageId);
  const setSelectedPage = useWikiRegistry((state) => state.setSelectedPage);
  const updatePage = useWikiRegistry((state) => state.updatePage);
  const getBacklinks = useWikiRegistry((state) => state.getBacklinks);
  const page = useWikiPage(selectedPageId);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [coverImage, setCoverImage] = useState('');

  const hasSameContent = useCallback(
    (next: { title: string; body: string; tags: string[]; coverImage: string }) => {
      const sameTags = tags.length === next.tags.length && tags.every((tag, index) => tag === next.tags[index]);
      return title === next.title && body === next.body && coverImage === next.coverImage && sameTags;
    },
    [title, body, tags, coverImage]
  );

  const backlinks = useMemo(() => (page ? getBacklinks(page.id) : []), [page, getBacklinks]);

  useEffect(() => {
    if (!page) return;
    setTitle(page.title);
    setBody(page.body);
    setTags(page.tags);
    setCoverImage(page.coverImage ?? '');
  }, [page?.id]);

  useWikiEventSubscription(
    WIKI_EVENTS.pageOpen,
    (event) => {
      const id = event.payload?.id as string | undefined;
      if (id) {
        setSelectedPage(id);
      }
    },
    [setSelectedPage]
  );

  useWikiEventSubscription(WIKI_EVENTS.registryChanged, () => {
    if (!page) return;
    const latest = useWikiRegistry.getState().pages[page.id];
    if (latest) {
      const next = {
        title: latest.title,
        body: latest.body,
        tags: latest.tags,
        coverImage: latest.coverImage ?? '',
      };
      if (hasSameContent(next)) return;
      setTitle(next.title);
      setBody(next.body);
      setTags(next.tags);
      setCoverImage(next.coverImage);
    }
  }, [page?.id, hasSameContent]);

  useWikiEventSubscription(WIKI_EVENTS.pageUpdated, (event) => {
    if (!page) return;
    const id = event.payload?.id as string | undefined;
    if (id !== page.id) return;
    const latest = useWikiRegistry.getState().pages[page.id];
    if (latest) {
      const next = {
        title: latest.title,
        body: latest.body,
        tags: latest.tags,
        coverImage: latest.coverImage ?? '',
      };
      if (hasSameContent(next)) return;
      setTitle(next.title);
      setBody(next.body);
      setTags(next.tags);
      setCoverImage(next.coverImage);
    }
  }, [page?.id, hasSameContent]);

  useEffect(() => {
    if (!page) return;
    const next = {
      title,
      body,
      tags,
      coverImage,
    };
    if (hasSameContent({
      title: page.title,
      body: page.body,
      tags: page.tags,
      coverImage: page.coverImage ?? '',
    })) {
      return;
    }
    const timer = window.setTimeout(() => {
      updatePage(page.id, { title: next.title, body: next.body, tags: next.tags, coverImage: next.coverImage || undefined });
    }, AUTOSAVE_DELAY);
    return () => {
      if (timer) {
        window.clearTimeout(timer);
      }
    };
  }, [page?.id, title, body, tags, coverImage, updatePage, hasSameContent, page?.title, page?.body, page?.tags, page?.coverImage]);

  const applyCommand = useCallback((command: EditorCommand) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const selectionStart = textarea.selectionStart;
    const selectionEnd = textarea.selectionEnd;
    const selectedText = body.slice(selectionStart, selectionEnd);
    let nextText = body;

    switch (command) {
      case 'bold':
        nextText = body.slice(0, selectionStart) + `**${selectedText || 'bold'}**` + body.slice(selectionEnd);
        break;
      case 'italic':
        nextText = body.slice(0, selectionStart) + `*${selectedText || 'italic'}*` + body.slice(selectionEnd);
        break;
      case 'heading':
        nextText = body.slice(0, selectionStart) + `## ${selectedText || 'Heading'}` + body.slice(selectionEnd);
        break;
      case 'list':
        nextText = body.slice(0, selectionStart) + `- ${selectedText || 'List item'}` + body.slice(selectionEnd);
        break;
      case 'link':
        nextText = body.slice(0, selectionStart) + `[[${selectedText || 'Page'}]]` + body.slice(selectionEnd);
        break;
      default:
        break;
    }
    setBody(nextText);
  }, [body]);

  if (!page) {
    return (
      <div
        style={{
          width: 520,
          padding: wikiThemeVars.spacing.md,
          background: wikiThemeVars.color.panel,
          borderRadius: wikiThemeVars.radius.lg,
          color: wikiThemeVars.color.textSecondary,
        }}
      >
        Select a page to edit.
      </div>
    );
  }

  return (
    <div
      style={{
        width: 520,
        background: wikiThemeVars.color.panel,
        borderRadius: wikiThemeVars.radius.lg,
        border: `1px solid var(--sn-border-primary, rgba(255,255,255,0.08))`,
        boxShadow: is3DMode ? 'none' : wikiThemeVars.shadow.md,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: wikiThemeVars.spacing.md,
          borderBottom: `1px solid var(--sn-border-secondary, rgba(255,255,255,0.04))`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: wikiThemeVars.color.bgSecondary,
        }}
      >
        <span style={{ fontWeight: 600, color: wikiThemeVars.color.textPrimary }}>
          Wiki Page Editor
        </span>
        <button
          type="button"
          onClick={() => emitWikiEvent(WIKI_EVENTS.pageOpen, { id: page.id })}
          style={{
            background: 'transparent',
            border: 'none',
            color: wikiThemeVars.color.textSecondary,
            cursor: 'pointer',
          }}
        >
          Open
        </button>
      </div>

      <div style={{ padding: wikiThemeVars.spacing.md, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Page title"
          style={{
            fontSize: 20,
            fontWeight: 700,
            background: 'transparent',
            border: 'none',
            color: wikiThemeVars.color.textPrimary,
            outline: 'none',
          }}
        />

        <input
          value={coverImage}
          onChange={(e) => setCoverImage(e.target.value)}
          placeholder="Cover image URL"
          style={{
            padding: '6px 8px',
            background: wikiThemeVars.color.bgSecondary,
            border: `1px solid var(--sn-border-primary, rgba(255,255,255,0.08))`,
            borderRadius: wikiThemeVars.radius.md,
            color: wikiThemeVars.color.textPrimary,
          }}
        />

        <EditorToolbar onCommand={applyCommand} />

        <textarea
          ref={textareaRef}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write with markdown or [[Page Links]]..."
          style={{
            minHeight: 220,
            resize: 'vertical',
            padding: wikiThemeVars.spacing.md,
            borderRadius: wikiThemeVars.radius.md,
            border: `1px solid var(--sn-border-primary, rgba(255,255,255,0.08))`,
            background: wikiThemeVars.color.bgSecondary,
            color: wikiThemeVars.color.textPrimary,
            fontFamily: 'inherit',
            lineHeight: 1.6,
          }}
        />

        <TagEditor tags={tags} onChange={setTags} />

        <div>
          <div style={{ fontSize: 12, color: wikiThemeVars.color.textSecondary, marginBottom: 6 }}>
            Backlinks
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {backlinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => emitWikiEvent(WIKI_EVENTS.pageOpen, { id: link.id })}
                style={{
                  textAlign: 'left',
                  background: 'transparent',
                  border: 'none',
                  color: wikiThemeVars.color.textSecondary,
                  cursor: 'pointer',
                }}
              >
                {link.title}
              </button>
            ))}
            {backlinks.length === 0 && (
              <span style={{ color: wikiThemeVars.color.textSecondary, fontSize: 12 }}>
                No backlinks yet.
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={() => emitWikiEvent(WIKI_EVENTS.stickerAdded, { pageId: page.id })}
            style={{
              flex: 1,
              background: wikiThemeVars.color.accent,
              color: '#fff',
              border: 'none',
              borderRadius: wikiThemeVars.radius.md,
              padding: '8px 12px',
              cursor: 'pointer',
            }}
          >
            Add Sticker
          </button>
          <button
            type="button"
            onClick={() => emitWikiEvent(WIKI_EVENTS.pageUpdated, { id: page.id })}
            style={{
              flex: 1,
              background: wikiThemeVars.color.bgSecondary,
              color: wikiThemeVars.color.textSecondary,
              border: `1px solid var(--sn-border-primary, rgba(255,255,255,0.08))`,
              borderRadius: wikiThemeVars.radius.md,
              padding: '8px 12px',
              cursor: 'pointer',
            }}
          >
            Quick Actions
          </button>
        </div>
      </div>
    </div>
  );
};
