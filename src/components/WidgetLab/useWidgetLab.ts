/**
 * StickerNest - useWidgetLab Hook
 * State management for the Widget Lab panel
 */

import { useState, useCallback, useMemo } from 'react';
import type {
  LabSession,
  DraftWidget,
  GenerationStatus,
  LabMode,
} from '../../types/widgetLab';
import {
  createSession,
  createDraft,
  addRevision,
} from '../../types/widgetLab';
import type { WidgetCategory } from '../../types/widgetCategory';

export interface UseWidgetLabOptions {
  /** Initial session name */
  sessionName?: string;
  /** Callback when a widget is confirmed */
  onWidgetConfirmed?: (draft: DraftWidget) => void;
  /** Callback when generation completes */
  onGenerationComplete?: (draft: DraftWidget) => void;
  /** Callback when error occurs */
  onError?: (error: string, draftId?: string) => void;
}

export interface UseWidgetLabReturn {
  /** Current lab session */
  session: LabSession;
  /** Currently selected draft ID */
  selectedDraftId: string | undefined;
  /** Currently selected draft */
  selectedDraft: DraftWidget | undefined;
  /** Session mode */
  mode: LabMode;
  /** Whether any generation is in progress */
  isGenerating: boolean;
  /** Start a new generation */
  startGeneration: (prompt: string, options?: {
    categoryHint?: WidgetCategory;
    outputType?: 'inline' | 'component';
  }) => string;
  /** Update a draft's status */
  updateDraftStatus: (draftId: string, status: GenerationStatus, data?: Partial<DraftWidget>) => void;
  /** Select a draft */
  selectDraft: (draftId: string | undefined) => void;
  /** Confirm a draft widget */
  confirmDraft: (draftId: string) => void;
  /** Discard a draft */
  discardDraft: (draftId: string) => void;
  /** Edit a draft */
  editDraft: (draftId: string, changes: Partial<DraftWidget>) => void;
  /** Undo changes to a draft */
  undoDraft: (draftId: string) => void;
  /** Redo changes to a draft */
  redoDraft: (draftId: string) => void;
  /** Clear all drafts */
  clearSession: () => void;
  /** Get draft by ID */
  getDraft: (draftId: string) => DraftWidget | undefined;
  /** All drafts as array */
  draftsArray: DraftWidget[];
  /** Count of active (non-saved) drafts */
  activeDraftCount: number;
}

export function useWidgetLab(options: UseWidgetLabOptions = {}): UseWidgetLabReturn {
  const { sessionName, onWidgetConfirmed, onGenerationComplete, onError } = options;

  // Initialize session
  const [session, setSession] = useState<LabSession>(() => createSession(sessionName));
  const [selectedDraftId, setSelectedDraftId] = useState<string | undefined>();

  // Derived state
  const selectedDraft = useMemo(
    () => (selectedDraftId ? session.drafts.get(selectedDraftId) : undefined),
    [session.drafts, selectedDraftId]
  );

  const isGenerating = useMemo(() => {
    for (const draft of session.drafts.values()) {
      if (['planning', 'generating', 'validating'].includes(draft.status)) {
        return true;
      }
    }
    return false;
  }, [session.drafts]);

  const draftsArray = useMemo(
    () => Array.from(session.drafts.values()),
    [session.drafts]
  );

  const activeDraftCount = useMemo(
    () => draftsArray.filter((d) => d.status !== 'saved').length,
    [draftsArray]
  );

  // Actions
  const startGeneration = useCallback(
    (prompt: string, _genOptions?: { categoryHint?: WidgetCategory; outputType?: 'inline' | 'component' }) => {
      const draft = createDraft(prompt);
      draft.status = 'planning';

      setSession((prev) => {
        const newDrafts = new Map(prev.drafts);
        newDrafts.set(draft.draftId, draft);
        return {
          ...prev,
          drafts: newDrafts,
          activeId: draft.draftId,
          mode: 'single',
          updatedAt: Date.now(),
        };
      });

      setSelectedDraftId(draft.draftId);

      // Return draft ID so caller can track progress
      return draft.draftId;
    },
    []
  );

  const updateDraftStatus = useCallback(
    (draftId: string, status: GenerationStatus, data?: Partial<DraftWidget>) => {
      setSession((prev) => {
        const draft = prev.drafts.get(draftId);
        if (!draft) return prev;

        const updatedDraft: DraftWidget = {
          ...draft,
          ...data,
          status,
          updatedAt: Date.now(),
        };

        // Add revision for significant changes
        if (data?.code || data?.html || data?.manifest) {
          const withRevision = addRevision(updatedDraft, `Status: ${status}`);
          const newDrafts = new Map(prev.drafts);
          newDrafts.set(draftId, withRevision);
          return { ...prev, drafts: newDrafts, updatedAt: Date.now() };
        }

        const newDrafts = new Map(prev.drafts);
        newDrafts.set(draftId, updatedDraft);

        // Callbacks
        if (status === 'preview' || status === 'confirmed') {
          onGenerationComplete?.(updatedDraft);
        }
        if (status === 'error' && data?.error) {
          onError?.(data.error, draftId);
        }

        return { ...prev, drafts: newDrafts, updatedAt: Date.now() };
      });
    },
    [onGenerationComplete, onError]
  );

  const selectDraft = useCallback((draftId: string | undefined) => {
    setSelectedDraftId(draftId);
    if (draftId) {
      setSession((prev) => ({
        ...prev,
        activeId: draftId,
      }));
    }
  }, []);

  const confirmDraft = useCallback(
    (draftId: string) => {
      setSession((prev) => {
        const draft = prev.drafts.get(draftId);
        if (!draft) return prev;

        const confirmedDraft: DraftWidget = {
          ...draft,
          status: 'confirmed',
          updatedAt: Date.now(),
        };

        const newDrafts = new Map(prev.drafts);
        newDrafts.set(draftId, confirmedDraft);

        onWidgetConfirmed?.(confirmedDraft);

        return { ...prev, drafts: newDrafts, updatedAt: Date.now() };
      });
    },
    [onWidgetConfirmed]
  );

  const discardDraft = useCallback((draftId: string) => {
    setSession((prev) => {
      const newDrafts = new Map(prev.drafts);
      newDrafts.delete(draftId);

      return {
        ...prev,
        drafts: newDrafts,
        activeId: prev.activeId === draftId ? undefined : prev.activeId,
        updatedAt: Date.now(),
      };
    });

    if (selectedDraftId === draftId) {
      setSelectedDraftId(undefined);
    }
  }, [selectedDraftId]);

  const editDraft = useCallback((draftId: string, changes: Partial<DraftWidget>) => {
    setSession((prev) => {
      const draft = prev.drafts.get(draftId);
      if (!draft) return prev;

      const editedDraft: DraftWidget = {
        ...draft,
        ...changes,
        status: 'editing',
        updatedAt: Date.now(),
      };

      const withRevision = addRevision(editedDraft, 'Manual edit');
      const newDrafts = new Map(prev.drafts);
      newDrafts.set(draftId, withRevision);

      return { ...prev, drafts: newDrafts, updatedAt: Date.now() };
    });
  }, []);

  const undoDraft = useCallback((draftId: string) => {
    setSession((prev) => {
      const draft = prev.drafts.get(draftId);
      if (!draft || draft.currentRevision <= 0) return prev;

      const prevRevision = draft.revisions[draft.currentRevision - 1];
      const undone: DraftWidget = {
        ...draft,
        manifest: prevRevision.manifest,
        code: prevRevision.code,
        html: prevRevision.html,
        currentRevision: draft.currentRevision - 1,
        updatedAt: Date.now(),
      };

      const newDrafts = new Map(prev.drafts);
      newDrafts.set(draftId, undone);

      return { ...prev, drafts: newDrafts, updatedAt: Date.now() };
    });
  }, []);

  const redoDraft = useCallback((draftId: string) => {
    setSession((prev) => {
      const draft = prev.drafts.get(draftId);
      if (!draft || draft.currentRevision >= draft.revisions.length - 1) return prev;

      const nextRevision = draft.revisions[draft.currentRevision + 1];
      const redone: DraftWidget = {
        ...draft,
        manifest: nextRevision.manifest,
        code: nextRevision.code,
        html: nextRevision.html,
        currentRevision: draft.currentRevision + 1,
        updatedAt: Date.now(),
      };

      const newDrafts = new Map(prev.drafts);
      newDrafts.set(draftId, redone);

      return { ...prev, drafts: newDrafts, updatedAt: Date.now() };
    });
  }, []);

  const clearSession = useCallback(() => {
    setSession(createSession(sessionName));
    setSelectedDraftId(undefined);
  }, [sessionName]);

  const getDraft = useCallback(
    (draftId: string) => session.drafts.get(draftId),
    [session.drafts]
  );

  return {
    session,
    selectedDraftId,
    selectedDraft,
    mode: session.mode,
    isGenerating,
    startGeneration,
    updateDraftStatus,
    selectDraft,
    confirmDraft,
    discardDraft,
    editDraft,
    undoDraft,
    redoDraft,
    clearSession,
    getDraft,
    draftsArray,
    activeDraftCount,
  };
}

export default useWidgetLab;
