/**
 * StickerNest - DraftWidgetPreview Component
 * Sandboxed preview environment for testing draft widgets
 */

import React, { useRef, useMemo, useCallback } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { useDraftPreview } from './useDraftPreview';
import { TestDataPanel } from './TestDataPanel';
import { ValidationPanel } from './ValidationPanel';
import { TestResultsPanel } from './TestResultsPanel';
import { CodeEditor } from './CodeEditor';
import type { DraftWidget, ValidationResult, TestResult } from '../../types/widgetLab';

/** Sandbox permission types for iframe */
export type SandboxPermission = 'allow-scripts' | 'allow-same-origin' | 'allow-forms';

export interface DraftWidgetPreviewProps {
  /** The draft widget to preview */
  draft: DraftWidget | null;
  /** Called when draft is updated */
  onDraftUpdate?: (draft: DraftWidget) => void;
  /** Called to run tests */
  onRunTests?: (draft: DraftWidget) => Promise<TestResult[]>;
  /** Called to validate */
  onValidate?: (draft: DraftWidget) => Promise<ValidationResult>;
  /** Called when draft is confirmed */
  onConfirm?: (draft: DraftWidget) => void;
  /** Called when draft is discarded */
  onDiscard?: (draftId: string) => void;
  /** Sandbox permissions for the iframe (default: ['allow-scripts']) */
  sandboxPermissions?: SandboxPermission[];
}

const PREVIEW_SIZES = {
  desktop: { width: 1200, height: 800 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 375, height: 667 },
};

/** Default sandbox permissions */
const DEFAULT_SANDBOX_PERMISSIONS: SandboxPermission[] = ['allow-scripts'];

export const DraftWidgetPreview: React.FC<DraftWidgetPreviewProps> = ({
  draft,
  onDraftUpdate,
  onRunTests,
  onValidate,
  onConfirm,
  onDiscard,
  sandboxPermissions = DEFAULT_SANDBOX_PERMISSIONS,
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const {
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
  } = useDraftPreview({
    draft,
    onDraftUpdate,
    onRunTests,
    onValidate,
  });

  // Build complete HTML document for iframe
  const iframeContent = useMemo(() => {
    const testDataScript = testData.length > 0
      ? `<script>window.testData = ${JSON.stringify(Object.fromEntries(testData.map(d => [d.name, d.value])))};</script>`
      : '';

    // Content Security Policy for enhanced sandbox security
    const securityMeta = `
  <meta http-equiv="Content-Security-Policy" content="
    default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:;
    script-src 'unsafe-inline' 'unsafe-eval';
    style-src 'unsafe-inline';
    img-src data: blob: https:;
    connect-src 'none';
    frame-src 'none';
  ">`;

    // Error boundary script for graceful error handling
    const errorBoundaryScript = `
  <script>
    window.onerror = function(msg, url, line, col, error) {
      document.body.innerHTML = '<div style="color: #ef4444; padding: 20px; font-family: monospace; background: rgba(239, 68, 68, 0.1); border: 1px solid #ef4444; border-radius: 8px; margin: 20px;">' +
        '<strong>Runtime Error:</strong><br>' +
        '<span style="color: rgba(255, 255, 255, 0.8);">' + msg + '</span><br>' +
        '<span style="color: rgba(255, 255, 255, 0.5); font-size: 12px;">Line: ' + line + (col ? ', Column: ' + col : '') + '</span>' +
        '</div>';
      return true;
    };
    window.onunhandledrejection = function(event) {
      document.body.innerHTML = '<div style="color: #ef4444; padding: 20px; font-family: monospace; background: rgba(239, 68, 68, 0.1); border: 1px solid #ef4444; border-radius: 8px; margin: 20px;">' +
        '<strong>Unhandled Promise Rejection:</strong><br>' +
        '<span style="color: rgba(255, 255, 255, 0.8);">' + (event.reason?.message || event.reason || 'Unknown error') + '</span>' +
        '</div>';
    };
  </script>`;

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  ${securityMeta}
  ${errorBoundaryScript}
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: #1a1a2e;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    :root {
      --sn-primary: #8b5cf6;
      --sn-secondary: #6366f1;
      --sn-accent: #ec4899;
      --sn-background: #1a1a2e;
      --sn-surface: rgba(255, 255, 255, 0.05);
      --sn-text: rgba(255, 255, 255, 0.9);
      --sn-text-muted: rgba(255, 255, 255, 0.6);
      --sn-border: rgba(255, 255, 255, 0.1);
      --sn-success: #22c55e;
      --sn-warning: #f59e0b;
      --sn-error: #ef4444;
    }
  </style>
  ${testDataScript}
</head>
<body>
  ${html}
</body>
</html>`;
  }, [html, testData]);

  const previewSize = PREVIEW_SIZES[previewMode];

  const handleConfirm = useCallback(() => {
    if (draft && onConfirm) {
      onConfirm(draft);
    }
  }, [draft, onConfirm]);

  const handleDiscard = useCallback(() => {
    if (draft && onDiscard) {
      onDiscard(draft.draftId);
    }
  }, [draft, onDiscard]);

  if (!draft) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          padding: 40,
          color: 'rgba(255, 255, 255, 0.5)',
          textAlign: 'center',
        }}
      >
        <SNIcon name="layers" size={48} style={{ marginBottom: 16, opacity: 0.5 }} />
        <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 8 }}>No Draft Selected</div>
        <div style={{ fontSize: 13 }}>Select a draft from the list to preview it here</div>
      </div>
    );
  }

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    background: 'rgba(15, 15, 25, 0.95)',
  };

  const toolbarStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 16px',
    background: 'rgba(20, 20, 30, 0.8)',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
  };

  const toolbarGroupStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  };

  const contentStyle: React.CSSProperties = {
    display: 'flex',
    flex: 1,
    overflow: 'hidden',
  };

  const previewPaneStyle: React.CSSProperties = {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  };

  const previewContainerStyle: React.CSSProperties = {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    background: 'radial-gradient(circle at center, rgba(30, 30, 45, 1) 0%, rgba(15, 15, 25, 1) 100%)',
    overflow: 'auto',
  };

  const iframeWrapperStyle: React.CSSProperties = {
    width: previewSize.width * previewScale,
    height: previewSize.height * previewScale,
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    overflow: 'hidden',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
    background: '#1a1a2e',
  };

  const iframeStyle: React.CSSProperties = {
    width: previewSize.width,
    height: previewSize.height,
    border: 'none',
    transform: `scale(${previewScale})`,
    transformOrigin: 'top left',
  };

  const sidePanelStyle: React.CSSProperties = {
    width: 320,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    padding: 12,
    background: 'rgba(20, 20, 30, 0.6)',
    borderLeft: '1px solid rgba(255, 255, 255, 0.1)',
    overflowY: 'auto',
  };

  const deviceToggleStyle = (active: boolean): React.CSSProperties => ({
    padding: '6px 10px',
    background: active ? 'rgba(139, 92, 246, 0.2)' : 'transparent',
    border: `1px solid ${active ? '#8b5cf6' : 'rgba(255, 255, 255, 0.1)'}`,
    borderRadius: 6,
    color: active ? '#8b5cf6' : 'rgba(255, 255, 255, 0.6)',
    cursor: 'pointer',
    fontSize: 11,
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  });

  return (
    <div style={containerStyle}>
      {/* Toolbar */}
      <div style={toolbarStyle}>
        <div style={toolbarGroupStyle}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'rgba(255, 255, 255, 0.9)' }}>
            {draft.manifest?.name || 'Untitled Draft'}
          </div>
          {hasUnsavedChanges && (
            <span
              style={{
                fontSize: 10,
                padding: '2px 6px',
                background: 'rgba(245, 158, 11, 0.2)',
                color: '#f59e0b',
                borderRadius: 4,
              }}
            >
              Unsaved
            </span>
          )}
        </div>

        {/* Device toggles */}
        <div style={toolbarGroupStyle}>
          <button style={deviceToggleStyle(previewMode === 'desktop')} onClick={() => setPreviewMode('desktop')}>
            <SNIcon name="monitor" size={12} /> Desktop
          </button>
          <button style={deviceToggleStyle(previewMode === 'tablet')} onClick={() => setPreviewMode('tablet')}>
            <SNIcon name="tablet" size={12} /> Tablet
          </button>
          <button style={deviceToggleStyle(previewMode === 'mobile')} onClick={() => setPreviewMode('mobile')}>
            <SNIcon name="smartphone" size={12} /> Mobile
          </button>
        </div>

        {/* Scale control */}
        <div style={toolbarGroupStyle}>
          <span style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.5)' }}>Scale:</span>
          <input
            type="range"
            min="0.25"
            max="1"
            step="0.05"
            value={previewScale}
            onChange={(e) => setPreviewScale(parseFloat(e.target.value))}
            style={{ width: 80 }}
          />
          <span style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.6)', minWidth: 35 }}>
            {Math.round(previewScale * 100)}%
          </span>
        </div>

        {/* Actions */}
        <div style={toolbarGroupStyle}>
          <SNButton size="sm" variant="ghost" leftIcon="refreshCw" onClick={refresh}>
            Refresh
          </SNButton>
          <SNButton
            size="sm"
            variant="ghost"
            leftIcon={isEditing ? 'eye' : 'code'}
            onClick={() => isEditing ? discardChanges() : startEditing()}
          >
            {isEditing ? 'Preview' : 'Edit Code'}
          </SNButton>
          <SNButton size="sm" variant="ghost" leftIcon="download" onClick={downloadHtml}>
            Export
          </SNButton>
          <SNButton size="sm" variant="primary" leftIcon="check" onClick={handleConfirm}>
            Confirm
          </SNButton>
        </div>
      </div>

      {/* Content */}
      <div style={contentStyle}>
        {/* Preview/Editor pane */}
        <div style={previewPaneStyle}>
          {isEditing ? (
            <CodeEditor
              value={html}
              onChange={updateHtml}
              language="html"
              height="100%"
              onSave={saveChanges}
              onCopy={copyHtml}
            />
          ) : (
            <div style={previewContainerStyle}>
              <div style={iframeWrapperStyle}>
                <iframe
                  ref={iframeRef}
                  srcDoc={iframeContent}
                  style={iframeStyle}
                  sandbox={sandboxPermissions.join(' ')}
                  title="Widget Preview"
                />
              </div>
            </div>
          )}
        </div>

        {/* Side panel */}
        <div style={sidePanelStyle}>
          <TestDataPanel
            testData={testData}
            onAdd={addTestData}
            onUpdate={updateTestData}
            onRemove={removeTestData}
            onClear={clearTestData}
          />

          <ValidationPanel
            validation={validation}
            isValidating={isValidating}
            onValidate={runValidation}
          />

          <TestResultsPanel
            results={testResults}
            isTesting={isTesting}
            onRunTests={runTests}
          />
        </div>
      </div>
    </div>
  );
};

export default DraftWidgetPreview;
