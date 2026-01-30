/**
 * StickerNest - useDraftPreview Hook
 * Manages state for the draft widget preview sandbox
 */

import { useState, useCallback, useMemo, useEffect } from 'react';
import type { DraftWidget, ValidationResult, TestResult } from '../../types/widgetLab';

export interface TestData {
  id: string;
  name: string;
  value: any;
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
}

export interface UseDraftPreviewOptions {
  draft: DraftWidget | null;
  onDraftUpdate?: (draft: DraftWidget) => void;
  onRunTests?: (draft: DraftWidget) => Promise<TestResult[]>;
  onValidate?: (draft: DraftWidget) => Promise<ValidationResult>;
}

export interface UseDraftPreviewReturn {
  // Draft state
  draft: DraftWidget | null;
  html: string;
  isEditing: boolean;
  hasUnsavedChanges: boolean;

  // Test data
  testData: TestData[];
  addTestData: (data: Omit<TestData, 'id'>) => void;
  updateTestData: (id: string, value: any) => void;
  removeTestData: (id: string) => void;
  clearTestData: () => void;

  // Validation
  validation: ValidationResult | null;
  isValidating: boolean;
  runValidation: () => Promise<void>;

  // Testing
  testResults: TestResult[];
  isTesting: boolean;
  runTests: () => Promise<void>;

  // Preview controls
  previewMode: 'desktop' | 'tablet' | 'mobile';
  setPreviewMode: (mode: 'desktop' | 'tablet' | 'mobile') => void;
  previewScale: number;
  setPreviewScale: (scale: number) => void;

  // Code editing
  startEditing: () => void;
  updateHtml: (html: string) => void;
  saveChanges: () => void;
  discardChanges: () => void;

  // Actions
  refresh: () => void;
  copyHtml: () => void;
  downloadHtml: () => void;
}

const PREVIEW_SIZES = {
  desktop: { width: 1200, height: 800 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 375, height: 667 },
};

export function useDraftPreview(options: UseDraftPreviewOptions): UseDraftPreviewReturn {
  const { draft, onDraftUpdate, onRunTests, onValidate } = options;

  // Core state
  const [html, setHtml] = useState(draft?.html || '');
  const [originalHtml, setOriginalHtml] = useState(draft?.html || '');
  const [isEditing, setIsEditing] = useState(false);

  // Test data state
  const [testData, setTestData] = useState<TestData[]>([]);

  // Validation state
  const [validation, setValidation] = useState<ValidationResult | null>(draft?.validation || null);
  const [isValidating, setIsValidating] = useState(false);

  // Test state
  const [testResults, setTestResults] = useState<TestResult[]>(draft?.testResults || []);
  const [isTesting, setIsTesting] = useState(false);

  // Preview state
  const [previewMode, setPreviewMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [previewScale, setPreviewScale] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  // Sync with draft changes
  useEffect(() => {
    if (draft) {
      setHtml(draft.html || '');
      setOriginalHtml(draft.html || '');
      setValidation(draft.validation || null);
      setTestResults(draft.testResults || []);
    }
  }, [draft]);

  const hasUnsavedChanges = useMemo(() => html !== originalHtml, [html, originalHtml]);

  // Test data management
  const addTestData = useCallback((data: Omit<TestData, 'id'>) => {
    const newData: TestData = {
      ...data,
      id: `test-data-${Date.now()}`,
    };
    setTestData(prev => [...prev, newData]);
  }, []);

  const updateTestData = useCallback((id: string, value: any) => {
    setTestData(prev =>
      prev.map(d => (d.id === id ? { ...d, value } : d))
    );
  }, []);

  const removeTestData = useCallback((id: string) => {
    setTestData(prev => prev.filter(d => d.id !== id));
  }, []);

  const clearTestData = useCallback(() => {
    setTestData([]);
  }, []);

  // Validation
  const runValidation = useCallback(async () => {
    if (!draft || !onValidate) return;

    setIsValidating(true);
    try {
      const result = await onValidate(draft);
      setValidation(result);
    } catch (error) {
      console.error('Validation failed:', error);
    } finally {
      setIsValidating(false);
    }
  }, [draft, onValidate]);

  // Testing
  const runTests = useCallback(async () => {
    if (!draft || !onRunTests) return;

    setIsTesting(true);
    try {
      const results = await onRunTests(draft);
      setTestResults(results);
    } catch (error) {
      console.error('Tests failed:', error);
    } finally {
      setIsTesting(false);
    }
  }, [draft, onRunTests]);

  // Code editing
  const startEditing = useCallback(() => {
    setIsEditing(true);
  }, []);

  const updateHtml = useCallback((newHtml: string) => {
    setHtml(newHtml);
  }, []);

  const saveChanges = useCallback(() => {
    if (draft && onDraftUpdate) {
      onDraftUpdate({
        ...draft,
        html,
        updatedAt: Date.now(),
      });
    }
    setOriginalHtml(html);
    setIsEditing(false);
  }, [draft, html, onDraftUpdate]);

  const discardChanges = useCallback(() => {
    setHtml(originalHtml);
    setIsEditing(false);
  }, [originalHtml]);

  // Actions
  const refresh = useCallback(() => {
    setRefreshKey(prev => prev + 1);
  }, []);

  const copyHtml = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(html);
    } catch (error) {
      console.error('Failed to copy HTML:', error);
    }
  }, [html]);

  const downloadHtml = useCallback(() => {
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `widget-${draft?.draftId || 'draft'}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [html, draft?.draftId]);

  return {
    draft,
    html,
    isEditing,
    hasUnsavedChanges,
    testData,
    addTestData,
    updateTestData,
    removeTestData,
    clearTestData,
    validation,
    isValidating,
    runValidation,
    testResults,
    isTesting,
    runTests,
    previewMode,
    setPreviewMode,
    previewScale,
    setPreviewScale,
    startEditing,
    updateHtml,
    saveChanges,
    discardChanges,
    refresh,
    copyHtml,
    downloadHtml,
  };
}

export default useDraftPreview;
