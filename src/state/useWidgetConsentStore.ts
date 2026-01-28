/**
 * StickerNest v2 - Widget Consent Store
 *
 * Manages consent requests from widgets for sensitive actions.
 * Tracks user decisions and allows "remember choice" functionality.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ConsentActionType, WidgetConsentRequest } from '../components/WidgetConsentDialog';

interface ConsentDecision {
  widgetId: string;
  actionType: ConsentActionType;
  allowed: boolean;
  timestamp: number;
}

interface PendingRequest extends WidgetConsentRequest {
  resolve: (allowed: boolean) => void;
}

interface WidgetConsentState {
  /** Currently pending consent request */
  pendingRequest: WidgetConsentRequest | null;

  /** Remembered consent decisions (persisted) */
  rememberedDecisions: ConsentDecision[];

  /** Request queue for multiple requests */
  requestQueue: PendingRequest[];

  /** Request consent for an action - returns promise that resolves to allowed/denied */
  requestConsent: (request: Omit<WidgetConsentRequest, 'requestId'>) => Promise<boolean>;

  /** Approve current pending request */
  approveRequest: (requestId: string, remember: boolean) => void;

  /** Deny current pending request */
  denyRequest: (requestId: string, remember: boolean) => void;

  /** Check if we have a remembered decision for this widget/action */
  hasRememberedDecision: (widgetId: string, actionType: ConsentActionType) => boolean;

  /** Get remembered decision if it exists */
  getRememberedDecision: (widgetId: string, actionType: ConsentActionType) => boolean | null;

  /** Clear remembered decisions for a specific widget */
  clearWidgetDecisions: (widgetId: string) => void;

  /** Clear all remembered decisions */
  clearAllDecisions: () => void;

  /** Process next request in queue */
  processNextRequest: () => void;
}

let requestIdCounter = 0;

export const useWidgetConsentStore = create<WidgetConsentState>()(
  persist(
    (set, get) => ({
      pendingRequest: null,
      rememberedDecisions: [],
      requestQueue: [],

      requestConsent: (request) => {
        return new Promise<boolean>((resolve) => {
          const state = get();

          // Check for remembered decision first
          const remembered = state.getRememberedDecision(request.widgetId, request.actionType);
          if (remembered !== null) {
            resolve(remembered);
            return;
          }

          // Built-in widgets get automatic approval
          if (request.widgetId.startsWith('stickernest.')) {
            resolve(true);
            return;
          }

          // Create new request with unique ID
          const fullRequest: PendingRequest = {
            ...request,
            requestId: `consent-${++requestIdCounter}`,
            resolve,
          };

          // If no pending request, show immediately
          if (!state.pendingRequest) {
            const { resolve: _, ...displayRequest } = fullRequest;
            set({
              pendingRequest: displayRequest,
              requestQueue: [...state.requestQueue, fullRequest],
            });
          } else {
            // Queue the request
            set({ requestQueue: [...state.requestQueue, fullRequest] });
          }
        });
      },

      approveRequest: (requestId, remember) => {
        const state = get();
        const request = state.requestQueue.find((r) => r.requestId === requestId);

        if (request) {
          // Resolve the promise
          request.resolve(true);

          // Save decision if remember is checked
          if (remember) {
            const newDecision: ConsentDecision = {
              widgetId: request.widgetId,
              actionType: request.actionType,
              allowed: true,
              timestamp: Date.now(),
            };

            // Remove any existing decision for same widget/action
            const filteredDecisions = state.rememberedDecisions.filter(
              (d) => !(d.widgetId === request.widgetId && d.actionType === request.actionType)
            );

            set({
              rememberedDecisions: [...filteredDecisions, newDecision],
            });
          }

          // Remove from queue and process next
          const newQueue = state.requestQueue.filter((r) => r.requestId !== requestId);
          set({
            pendingRequest: null,
            requestQueue: newQueue,
          });

          // Process next request if any
          get().processNextRequest();
        }
      },

      denyRequest: (requestId, remember) => {
        const state = get();
        const request = state.requestQueue.find((r) => r.requestId === requestId);

        if (request) {
          // Resolve the promise with false
          request.resolve(false);

          // Save decision if remember is checked
          if (remember) {
            const newDecision: ConsentDecision = {
              widgetId: request.widgetId,
              actionType: request.actionType,
              allowed: false,
              timestamp: Date.now(),
            };

            // Remove any existing decision for same widget/action
            const filteredDecisions = state.rememberedDecisions.filter(
              (d) => !(d.widgetId === request.widgetId && d.actionType === request.actionType)
            );

            set({
              rememberedDecisions: [...filteredDecisions, newDecision],
            });
          }

          // Remove from queue and process next
          const newQueue = state.requestQueue.filter((r) => r.requestId !== requestId);
          set({
            pendingRequest: null,
            requestQueue: newQueue,
          });

          // Process next request if any
          get().processNextRequest();
        }
      },

      hasRememberedDecision: (widgetId, actionType) => {
        const state = get();
        return state.rememberedDecisions.some(
          (d) => d.widgetId === widgetId && d.actionType === actionType
        );
      },

      getRememberedDecision: (widgetId, actionType) => {
        const state = get();
        const decision = state.rememberedDecisions.find(
          (d) => d.widgetId === widgetId && d.actionType === actionType
        );
        return decision ? decision.allowed : null;
      },

      clearWidgetDecisions: (widgetId) => {
        set((state) => ({
          rememberedDecisions: state.rememberedDecisions.filter(
            (d) => d.widgetId !== widgetId
          ),
        }));
      },

      clearAllDecisions: () => {
        set({ rememberedDecisions: [] });
      },

      processNextRequest: () => {
        const state = get();
        if (state.requestQueue.length > 0 && !state.pendingRequest) {
          const nextRequest = state.requestQueue[0];
          const { resolve: _, ...displayRequest } = nextRequest;
          set({ pendingRequest: displayRequest });
        }
      },
    }),
    {
      name: 'stickernest-widget-consent',
      partialize: (state) => ({
        // Only persist remembered decisions
        rememberedDecisions: state.rememberedDecisions,
      }),
    }
  )
);

/**
 * Hook for checking consent in widget sandbox
 * Returns a function that can be called to request consent
 */
export function useWidgetConsent() {
  const requestConsent = useWidgetConsentStore((state) => state.requestConsent);
  const hasRememberedDecision = useWidgetConsentStore((state) => state.hasRememberedDecision);
  const getRememberedDecision = useWidgetConsentStore((state) => state.getRememberedDecision);

  return {
    requestConsent,
    hasRememberedDecision,
    getRememberedDecision,
  };
}

/**
 * Check consent synchronously (for remembered decisions only)
 * Returns true/false if remembered, null if needs to ask
 */
export function checkRememberedConsent(
  widgetId: string,
  actionType: ConsentActionType
): boolean | null {
  // Built-in widgets always allowed
  if (widgetId.startsWith('stickernest.')) {
    return true;
  }

  const state = useWidgetConsentStore.getState();
  return state.getRememberedDecision(widgetId, actionType);
}

/**
 * Request consent (can be called outside React components)
 */
export function requestWidgetConsent(
  request: Omit<WidgetConsentRequest, 'requestId'>
): Promise<boolean> {
  return useWidgetConsentStore.getState().requestConsent(request);
}

export default useWidgetConsentStore;
