/**
 * StickerNest v2 - AI Debug Store
 * Zustand store for managing AI debugging assistant state
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { AIAnalysis, CodeSuggestion, CapturedError, TestSuggestion } from '../services/dev/AIDebugService';

// ============================================
// Types
// ============================================

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  errorId?: string;
  analysis?: AIAnalysis;
  suggestions?: CodeSuggestion[];
  test?: TestSuggestion;
}

export interface AIDebugState {
  /** Whether the AI assistant panel is open */
  isOpen: boolean;
  /** Whether AI is currently processing */
  isLoading: boolean;
  /** Chat history */
  messages: ChatMessage[];
  /** Currently selected error for analysis */
  selectedErrorId: string | null;
  /** Cached analyses */
  analyses: Record<string, AIAnalysis>;
  /** Cached suggestions */
  suggestions: Record<string, CodeSuggestion[]>;
  /** Recent errors captured */
  recentErrors: CapturedError[];
  /** Current input text */
  inputText: string;
  /** Error if any */
  error: string | null;
  /** Whether auto-analyze is enabled */
  autoAnalyze: boolean;
  /** Panel position */
  position: { x: number; y: number };
  /** Panel size */
  size: { width: number; height: number };
}

export interface AIDebugActions {
  /** Toggle panel visibility */
  toggle: () => void;
  /** Open panel */
  open: () => void;
  /** Close panel */
  close: () => void;
  /** Set loading state */
  setLoading: (loading: boolean) => void;
  /** Add a message to chat */
  addMessage: (message: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  /** Clear chat history */
  clearMessages: () => void;
  /** Set selected error */
  selectError: (errorId: string | null) => void;
  /** Store analysis result */
  storeAnalysis: (errorId: string, analysis: AIAnalysis) => void;
  /** Store suggestions */
  storeSuggestions: (errorId: string, suggestions: CodeSuggestion[]) => void;
  /** Add captured error */
  addError: (error: CapturedError) => void;
  /** Clear errors */
  clearErrors: () => void;
  /** Set input text */
  setInputText: (text: string) => void;
  /** Set error message */
  setError: (error: string | null) => void;
  /** Toggle auto-analyze */
  toggleAutoAnalyze: () => void;
  /** Update panel position */
  setPosition: (position: { x: number; y: number }) => void;
  /** Update panel size */
  setSize: (size: { width: number; height: number }) => void;
  /** Reset to initial state */
  reset: () => void;
}

// ============================================
// Initial State
// ============================================

const initialState: AIDebugState = {
  isOpen: false,
  isLoading: false,
  messages: [],
  selectedErrorId: null,
  analyses: {},
  suggestions: {},
  recentErrors: [],
  inputText: '',
  error: null,
  autoAnalyze: true,
  position: { x: 20, y: 100 },
  size: { width: 420, height: 600 },
};

// ============================================
// Store
// ============================================

export const useAIDebugStore = create<AIDebugState & AIDebugActions>()(
  devtools(
    (set, get) => ({
      ...initialState,

      toggle: () => set(state => ({ isOpen: !state.isOpen })),

      open: () => set({ isOpen: true }),

      close: () => set({ isOpen: false }),

      setLoading: (isLoading) => set({ isLoading }),

      addMessage: (message) => {
        const newMessage: ChatMessage = {
          ...message,
          id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          timestamp: Date.now(),
        };
        set(state => ({
          messages: [...state.messages, newMessage],
        }));
      },

      clearMessages: () => set({ messages: [] }),

      selectError: (errorId) => set({ selectedErrorId: errorId }),

      storeAnalysis: (errorId, analysis) => {
        set(state => ({
          analyses: { ...state.analyses, [errorId]: analysis },
        }));
      },

      storeSuggestions: (errorId, suggestions) => {
        set(state => ({
          suggestions: { ...state.suggestions, [errorId]: suggestions },
        }));
      },

      addError: (error) => {
        set(state => {
          const errors = [...state.recentErrors, error];
          // Keep only last 50 errors
          return {
            recentErrors: errors.slice(-50),
          };
        });
      },

      clearErrors: () => set({ recentErrors: [], analyses: {}, suggestions: {} }),

      setInputText: (text) => set({ inputText: text }),

      setError: (error) => set({ error }),

      toggleAutoAnalyze: () => set(state => ({ autoAnalyze: !state.autoAnalyze })),

      setPosition: (position) => set({ position }),

      setSize: (size) => set({ size }),

      reset: () => set(initialState),
    }),
    { name: 'ai-debug-store' }
  )
);

// ============================================
// Selectors
// ============================================

export const useAIDebugOpen = () => useAIDebugStore(s => s.isOpen);
export const useAIDebugLoading = () => useAIDebugStore(s => s.isLoading);
export const useAIDebugMessages = () => useAIDebugStore(s => s.messages);
export const useAIDebugErrors = () => useAIDebugStore(s => s.recentErrors);
export const useAIDebugSelectedError = () => useAIDebugStore(s => s.selectedErrorId);

export default useAIDebugStore;
