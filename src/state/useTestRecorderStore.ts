/**
 * StickerNest v2 - Test Recorder Store
 * Zustand store for managing test recording and generation state
 */

import { create } from 'zustand';
import { persist, devtools } from 'zustand/middleware';
import { TestRecorderService } from '../services/dev/TestRecorderService';
import { TestGeneratorService } from '../services/dev/TestGeneratorService';
import type { RecordingSession, RecordedAction } from '../services/dev/TestRecorderService';
import type { GeneratedTest, TestGenerationOptions } from '../services/dev/TestGeneratorService';

// ============================================
// Types
// ============================================

export interface SavedSession {
  session: RecordingSession;
  savedAt: number;
  tags: string[];
}

export interface TestRecorderState {
  // Recording State
  isRecording: boolean;
  currentSession: RecordingSession | null;
  savedSessions: SavedSession[];

  // Generated Tests
  generatedTests: GeneratedTest[];
  selectedTestId: string | null;

  // UI State
  isGenerating: boolean;
  isEnhancing: boolean;
  activeTab: 'record' | 'sessions' | 'tests' | 'settings';
  showRecordingOverlay: boolean;

  // Generation Options
  generationOptions: TestGenerationOptions;

  // Error State
  error: string | null;
}

export interface TestRecorderActions {
  // Recording Actions
  startRecording: (name?: string) => void;
  stopRecording: () => void;
  pauseRecording: () => void;
  resumeRecording: () => void;

  // Session Actions
  saveCurrentSession: (tags?: string[]) => void;
  loadSession: (sessionId: string) => void;
  deleteSession: (sessionId: string) => void;
  updateSessionTags: (sessionId: string, tags: string[]) => void;
  clearSavedSessions: () => void;

  // Action Manipulation
  deleteAction: (actionId: string) => void;
  reorderAction: (actionId: string, newIndex: number) => void;
  addAssertion: (selector: string, type: 'visible' | 'hidden' | 'text' | 'value', value?: string) => void;
  addWait: (ms: number) => void;

  // Test Generation
  generateTest: (session: RecordingSession) => void;
  generateTestWithOptions: (session: RecordingSession, options: Partial<TestGenerationOptions>) => void;
  enhanceTestWithAI: (testId: string, instruction: string) => Promise<void>;
  selectTest: (testId: string | null) => void;
  deleteTest: (testId: string) => void;
  copyTestToClipboard: (testId: string) => Promise<boolean>;
  downloadTest: (testId: string) => void;

  // UI Actions
  setActiveTab: (tab: 'record' | 'sessions' | 'tests' | 'settings') => void;
  toggleRecordingOverlay: (show?: boolean) => void;
  updateGenerationOptions: (options: Partial<TestGenerationOptions>) => void;
  clearError: () => void;

  // Sync with service
  syncWithService: () => void;
}

// ============================================
// Initial State
// ============================================

const initialState: TestRecorderState = {
  isRecording: false,
  currentSession: null,
  savedSessions: [],
  generatedTests: [],
  selectedTestId: null,
  isGenerating: false,
  isEnhancing: false,
  activeTab: 'record',
  showRecordingOverlay: false,
  generationOptions: {
    framework: 'playwright',
    includeComments: true,
    usePageObjects: false,
    addAssertions: true,
    groupSimilarActions: true,
    timeout: 30000,
  },
  error: null,
};

// ============================================
// Store
// ============================================

export const useTestRecorderStore = create<TestRecorderState & TestRecorderActions>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialState,

        // ============================================
        // Recording Actions
        // ============================================

        startRecording: (name) => {
          try {
            const session = TestRecorderService.startRecording(name);
            set({
              isRecording: true,
              currentSession: session,
              showRecordingOverlay: true,
              error: null,
            });

            // Subscribe to session updates
            TestRecorderService.subscribe((updatedSession) => {
              if (updatedSession) {
                set({ currentSession: { ...updatedSession } });
              }
            });
          } catch (error) {
            set({ error: `Failed to start recording: ${error}` });
          }
        },

        stopRecording: () => {
          const session = TestRecorderService.stopRecording();
          set({
            isRecording: false,
            currentSession: session,
            showRecordingOverlay: false,
          });
        },

        pauseRecording: () => {
          // For now, stop and save current state
          const session = TestRecorderService.stopRecording();
          set({
            isRecording: false,
            currentSession: session,
          });
        },

        resumeRecording: () => {
          const { currentSession } = get();
          if (currentSession) {
            // Import existing session and continue
            TestRecorderService.importSession(JSON.stringify(currentSession));
            TestRecorderService.startRecording(currentSession.name);
            set({ isRecording: true, showRecordingOverlay: true });
          }
        },

        // ============================================
        // Session Actions
        // ============================================

        saveCurrentSession: (tags = []) => {
          const { currentSession, savedSessions } = get();
          if (!currentSession) return;

          const savedSession: SavedSession = {
            session: { ...currentSession },
            savedAt: Date.now(),
            tags,
          };

          // Check for duplicates
          const exists = savedSessions.some(
            (s) => s.session.id === currentSession.id
          );

          if (exists) {
            // Update existing
            set({
              savedSessions: savedSessions.map((s) =>
                s.session.id === currentSession.id ? savedSession : s
              ),
            });
          } else {
            set({
              savedSessions: [...savedSessions, savedSession],
            });
          }
        },

        loadSession: (sessionId) => {
          const { savedSessions } = get();
          const saved = savedSessions.find((s) => s.session.id === sessionId);
          if (saved) {
            set({ currentSession: { ...saved.session } });
          }
        },

        deleteSession: (sessionId) => {
          const { savedSessions, currentSession } = get();
          set({
            savedSessions: savedSessions.filter((s) => s.session.id !== sessionId),
            currentSession:
              currentSession?.id === sessionId ? null : currentSession,
          });
        },

        updateSessionTags: (sessionId, tags) => {
          const { savedSessions } = get();
          set({
            savedSessions: savedSessions.map((s) =>
              s.session.id === sessionId ? { ...s, tags } : s
            ),
          });
        },

        clearSavedSessions: () => {
          set({ savedSessions: [] });
        },

        // ============================================
        // Action Manipulation
        // ============================================

        deleteAction: (actionId) => {
          TestRecorderService.deleteAction(actionId);
          get().syncWithService();
        },

        reorderAction: (actionId, newIndex) => {
          TestRecorderService.reorderAction(actionId, newIndex);
          get().syncWithService();
        },

        addAssertion: (selector, type, value) => {
          TestRecorderService.addAssertion(selector, type, value);
          get().syncWithService();
        },

        addWait: (ms) => {
          TestRecorderService.addWait(ms);
          get().syncWithService();
        },

        // ============================================
        // Test Generation
        // ============================================

        generateTest: (session) => {
          const { generationOptions, generatedTests } = get();
          set({ isGenerating: true, error: null });

          try {
            const test = TestGeneratorService.generateTest(session, generationOptions);
            set({
              generatedTests: [...generatedTests, test],
              selectedTestId: test.id,
              isGenerating: false,
              activeTab: 'tests',
            });
          } catch (error) {
            set({
              isGenerating: false,
              error: `Failed to generate test: ${error}`,
            });
          }
        },

        generateTestWithOptions: (session, options) => {
          const { generationOptions, generatedTests } = get();
          set({ isGenerating: true, error: null });

          try {
            const mergedOptions = { ...generationOptions, ...options };
            const test = TestGeneratorService.generateTest(session, mergedOptions);
            set({
              generatedTests: [...generatedTests, test],
              selectedTestId: test.id,
              isGenerating: false,
              activeTab: 'tests',
            });
          } catch (error) {
            set({
              isGenerating: false,
              error: `Failed to generate test: ${error}`,
            });
          }
        },

        enhanceTestWithAI: async (testId, instruction) => {
          const { generatedTests } = get();
          const test = generatedTests.find((t) => t.id === testId);
          if (!test) return;

          set({ isEnhancing: true, error: null });

          try {
            const result = await TestGeneratorService.enhanceWithAI({
              session: test.session,
              instruction,
            });

            // Create enhanced test
            const enhancedTest: GeneratedTest = {
              ...test,
              id: `test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
              name: `${test.name} (Enhanced)`,
              code: result.enhancedCode,
              generatedAt: Date.now(),
            };

            set({
              generatedTests: [...generatedTests, enhancedTest],
              selectedTestId: enhancedTest.id,
              isEnhancing: false,
            });
          } catch (error) {
            set({
              isEnhancing: false,
              error: `AI enhancement failed: ${error}`,
            });
          }
        },

        selectTest: (testId) => {
          set({ selectedTestId: testId });
        },

        deleteTest: (testId) => {
          const { generatedTests, selectedTestId } = get();
          TestGeneratorService.deleteGeneratedTest(testId);
          set({
            generatedTests: generatedTests.filter((t) => t.id !== testId),
            selectedTestId: selectedTestId === testId ? null : selectedTestId,
          });
        },

        copyTestToClipboard: async (testId) => {
          const { generatedTests } = get();
          const test = generatedTests.find((t) => t.id === testId);
          if (!test) return false;

          try {
            await navigator.clipboard.writeText(test.code);
            return true;
          } catch {
            set({ error: 'Failed to copy to clipboard' });
            return false;
          }
        },

        downloadTest: (testId) => {
          const { generatedTests } = get();
          const test = generatedTests.find((t) => t.id === testId);
          if (!test) return;

          const filename = TestGeneratorService.exportToFile(test);
          const blob = new Blob([test.code], { type: 'text/typescript' });
          const url = URL.createObjectURL(blob);

          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        },

        // ============================================
        // UI Actions
        // ============================================

        setActiveTab: (tab) => {
          set({ activeTab: tab });
        },

        toggleRecordingOverlay: (show) => {
          const { showRecordingOverlay } = get();
          set({ showRecordingOverlay: show ?? !showRecordingOverlay });
        },

        updateGenerationOptions: (options) => {
          const { generationOptions } = get();
          set({ generationOptions: { ...generationOptions, ...options } });
        },

        clearError: () => {
          set({ error: null });
        },

        // ============================================
        // Sync
        // ============================================

        syncWithService: () => {
          const session = TestRecorderService.getCurrentSession();
          if (session) {
            set({ currentSession: { ...session } });
          }
        },
      }),
      {
        name: 'stickernest-test-recorder',
        partialize: (state) => ({
          savedSessions: state.savedSessions,
          generatedTests: state.generatedTests,
          generationOptions: state.generationOptions,
        }),
      }
    ),
    { name: 'TestRecorderStore' }
  )
);

// ============================================
// Selectors
// ============================================

export const selectCurrentSession = (state: TestRecorderState) => state.currentSession;
export const selectIsRecording = (state: TestRecorderState) => state.isRecording;
export const selectSavedSessions = (state: TestRecorderState) => state.savedSessions;
export const selectGeneratedTests = (state: TestRecorderState) => state.generatedTests;
export const selectSelectedTest = (state: TestRecorderState) => {
  if (!state.selectedTestId) return null;
  return state.generatedTests.find((t) => t.id === state.selectedTestId) || null;
};
export const selectActiveTab = (state: TestRecorderState) => state.activeTab;
export const selectGenerationOptions = (state: TestRecorderState) => state.generationOptions;

export default useTestRecorderStore;
