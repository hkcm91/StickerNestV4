/**
 * StickerNest v2 - Test Generator Component
 * AI-powered test generation from recorded user interactions
 */

import React, { useState, useCallback, useEffect } from 'react';
import { useTestRecorderStore } from '../../state/useTestRecorderStore';
import { TestGeneratorService } from '../../services/dev/TestGeneratorService';
import type { RecordedAction, RecordingSession } from '../../services/dev/TestRecorderService';

// ============================================
// Sub-Components
// ============================================

interface TabButtonProps {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  badge?: number;
}

function TabButton({ active, onClick, children, badge }: TabButtonProps) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '8px 16px',
        background: active ? '#3b82f6' : 'transparent',
        border: 'none',
        borderRadius: '6px',
        color: active ? 'white' : '#9ca3af',
        cursor: 'pointer',
        fontSize: '13px',
        fontWeight: 500,
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        transition: 'all 0.2s',
      }}
    >
      {children}
      {badge !== undefined && badge > 0 && (
        <span
          style={{
            background: active ? 'white' : '#3b82f6',
            color: active ? '#3b82f6' : 'white',
            padding: '2px 6px',
            borderRadius: '10px',
            fontSize: '11px',
            fontWeight: 600,
          }}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

function ActionIcon({ type }: { type: string }) {
  const icons: Record<string, string> = {
    click: '👆',
    dblclick: '👆👆',
    type: '⌨️',
    fill: '📝',
    check: '☑️',
    uncheck: '⬜',
    select: '📋',
    hover: '🔍',
    scroll: '📜',
    navigate: '🔗',
    wait: '⏱️',
    assertion: '✅',
  };
  return <span>{icons[type] || '❓'}</span>;
}

// ============================================
// Recording Panel
// ============================================

function RecordingPanel() {
  const {
    isRecording,
    currentSession,
    startRecording,
    stopRecording,
    deleteAction,
    addAssertion,
    addWait,
    saveCurrentSession,
    generateTest,
  } = useTestRecorderStore();

  const [recordingName, setRecordingName] = useState('');
  const [showAssertionModal, setShowAssertionModal] = useState(false);
  const [assertionSelector, setAssertionSelector] = useState('');
  const [assertionType, setAssertionType] = useState<'visible' | 'hidden' | 'text' | 'value'>('visible');
  const [assertionValue, setAssertionValue] = useState('');

  const handleStartRecording = useCallback(() => {
    startRecording(recordingName || undefined);
    setRecordingName('');
  }, [startRecording, recordingName]);

  const handleAddAssertion = useCallback(() => {
    if (assertionSelector) {
      addAssertion(assertionSelector, assertionType, assertionValue || undefined);
      setShowAssertionModal(false);
      setAssertionSelector('');
      setAssertionValue('');
    }
  }, [addAssertion, assertionSelector, assertionType, assertionValue]);

  return (
    <div style={{ padding: '16px' }}>
      {/* Recording Controls */}
      <div
        style={{
          display: 'flex',
          gap: '8px',
          marginBottom: '16px',
          alignItems: 'center',
        }}
      >
        {!isRecording ? (
          <>
            <input
              type="text"
              placeholder="Recording name (optional)"
              value={recordingName}
              onChange={(e) => setRecordingName(e.target.value)}
              style={{
                flex: 1,
                padding: '8px 12px',
                background: '#374151',
                border: '1px solid #4b5563',
                borderRadius: '6px',
                color: 'white',
                fontSize: '13px',
              }}
            />
            <button
              onClick={handleStartRecording}
              style={{
                padding: '8px 16px',
                background: '#ef4444',
                border: 'none',
                borderRadius: '6px',
                color: 'white',
                cursor: 'pointer',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span style={{ width: 8, height: 8, background: 'white', borderRadius: '50%' }} />
              Start Recording
            </button>
          </>
        ) : (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                flex: 1,
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  background: '#ef4444',
                  borderRadius: '50%',
                  animation: 'pulse 1s infinite',
                }}
              />
              <span style={{ color: '#f87171', fontWeight: 500 }}>
                Recording: {currentSession?.name}
              </span>
              <span style={{ color: '#6b7280', fontSize: '12px' }}>
                ({currentSession?.actions.length || 0} actions)
              </span>
            </div>
            <button
              onClick={stopRecording}
              style={{
                padding: '8px 16px',
                background: '#4b5563',
                border: 'none',
                borderRadius: '6px',
                color: 'white',
                cursor: 'pointer',
                fontWeight: 500,
              }}
            >
              Stop
            </button>
          </>
        )}
      </div>

      {/* Action Tools */}
      {currentSession && (
        <div
          style={{
            display: 'flex',
            gap: '8px',
            marginBottom: '16px',
            flexWrap: 'wrap',
          }}
        >
          <button
            onClick={() => setShowAssertionModal(true)}
            style={{
              padding: '6px 12px',
              background: '#065f46',
              border: 'none',
              borderRadius: '4px',
              color: 'white',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            + Add Assertion
          </button>
          <button
            onClick={() => addWait(1000)}
            style={{
              padding: '6px 12px',
              background: '#1e40af',
              border: 'none',
              borderRadius: '4px',
              color: 'white',
              cursor: 'pointer',
              fontSize: '12px',
            }}
          >
            + Add Wait (1s)
          </button>
        </div>
      )}

      {/* Actions List */}
      {currentSession && currentSession.actions.length > 0 && (
        <div
          style={{
            background: '#1f2937',
            borderRadius: '8px',
            overflow: 'hidden',
            maxHeight: '300px',
            overflowY: 'auto',
          }}
        >
          {currentSession.actions.map((action, index) => (
            <ActionItem
              key={action.id}
              action={action}
              index={index}
              onDelete={() => deleteAction(action.id)}
            />
          ))}
        </div>
      )}

      {/* Session Actions */}
      {currentSession && !isRecording && currentSession.actions.length > 0 && (
        <div
          style={{
            display: 'flex',
            gap: '8px',
            marginTop: '16px',
            justifyContent: 'flex-end',
          }}
        >
          <button
            onClick={() => saveCurrentSession()}
            style={{
              padding: '8px 16px',
              background: '#374151',
              border: '1px solid #4b5563',
              borderRadius: '6px',
              color: 'white',
              cursor: 'pointer',
            }}
          >
            Save Session
          </button>
          <button
            onClick={() => generateTest(currentSession)}
            style={{
              padding: '8px 16px',
              background: '#3b82f6',
              border: 'none',
              borderRadius: '6px',
              color: 'white',
              cursor: 'pointer',
              fontWeight: 600,
            }}
          >
            Generate Test
          </button>
        </div>
      )}

      {/* Assertion Modal */}
      {showAssertionModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
          }}
          onClick={() => setShowAssertionModal(false)}
        >
          <div
            style={{
              background: '#1f2937',
              padding: '20px',
              borderRadius: '12px',
              width: '400px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 16px', color: 'white' }}>Add Assertion</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input
                type="text"
                placeholder="CSS Selector"
                value={assertionSelector}
                onChange={(e) => setAssertionSelector(e.target.value)}
                style={{
                  padding: '8px 12px',
                  background: '#374151',
                  border: '1px solid #4b5563',
                  borderRadius: '6px',
                  color: 'white',
                }}
              />
              <select
                value={assertionType}
                onChange={(e) => setAssertionType(e.target.value as typeof assertionType)}
                style={{
                  padding: '8px 12px',
                  background: '#374151',
                  border: '1px solid #4b5563',
                  borderRadius: '6px',
                  color: 'white',
                }}
              >
                <option value="visible">Is Visible</option>
                <option value="hidden">Is Hidden</option>
                <option value="text">Contains Text</option>
                <option value="value">Has Value</option>
              </select>
              {(assertionType === 'text' || assertionType === 'value') && (
                <input
                  type="text"
                  placeholder="Expected value"
                  value={assertionValue}
                  onChange={(e) => setAssertionValue(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    background: '#374151',
                    border: '1px solid #4b5563',
                    borderRadius: '6px',
                    color: 'white',
                  }}
                />
              )}
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button
                  onClick={() => setShowAssertionModal(false)}
                  style={{
                    padding: '8px 16px',
                    background: 'transparent',
                    border: '1px solid #4b5563',
                    borderRadius: '6px',
                    color: 'white',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddAssertion}
                  style={{
                    padding: '8px 16px',
                    background: '#3b82f6',
                    border: 'none',
                    borderRadius: '6px',
                    color: 'white',
                    cursor: 'pointer',
                  }}
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}

function ActionItem({
  action,
  index,
  onDelete,
}: {
  action: RecordedAction;
  index: number;
  onDelete: () => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        padding: '8px 12px',
        borderBottom: '1px solid #374151',
        gap: '12px',
      }}
    >
      <span style={{ color: '#6b7280', fontSize: '11px', width: '24px' }}>
        {index + 1}
      </span>
      <ActionIcon type={action.type} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ color: '#e5e7eb', fontSize: '12px', fontWeight: 500 }}>
          {action.type}
          {action.value && (
            <span style={{ color: '#9ca3af', marginLeft: '8px' }}>
              "{action.value.slice(0, 30)}
              {action.value.length > 30 ? '...' : ''}"
            </span>
          )}
        </div>
        <div
          style={{
            color: '#6b7280',
            fontSize: '10px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {action.selector}
        </div>
      </div>
      <button
        onClick={onDelete}
        style={{
          padding: '4px 8px',
          background: 'transparent',
          border: 'none',
          color: '#ef4444',
          cursor: 'pointer',
          fontSize: '12px',
        }}
      >
        ✕
      </button>
    </div>
  );
}

// ============================================
// Sessions Panel
// ============================================

function SessionsPanel() {
  const { savedSessions, loadSession, deleteSession, generateTest } =
    useTestRecorderStore();

  if (savedSessions.length === 0) {
    return (
      <div
        style={{
          padding: '40px',
          textAlign: 'center',
          color: '#6b7280',
        }}
      >
        <p>No saved sessions yet.</p>
        <p style={{ fontSize: '12px' }}>
          Start recording and save your sessions to see them here.
        </p>
      </div>
    );
  }

  return (
    <div style={{ padding: '16px' }}>
      {savedSessions.map((saved) => (
        <SessionCard
          key={saved.session.id}
          session={saved.session}
          savedAt={saved.savedAt}
          tags={saved.tags}
          onLoad={() => loadSession(saved.session.id)}
          onDelete={() => deleteSession(saved.session.id)}
          onGenerate={() => generateTest(saved.session)}
        />
      ))}
    </div>
  );
}

function SessionCard({
  session,
  savedAt,
  tags,
  onLoad,
  onDelete,
  onGenerate,
}: {
  session: RecordingSession;
  savedAt: number;
  tags: string[];
  onLoad: () => void;
  onDelete: () => void;
  onGenerate: () => void;
}) {
  const duration = session.endTime
    ? ((session.endTime - session.startTime) / 1000).toFixed(1)
    : 'N/A';

  return (
    <div
      style={{
        background: '#1f2937',
        borderRadius: '8px',
        padding: '12px',
        marginBottom: '8px',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: '8px',
        }}
      >
        <div>
          <h4 style={{ margin: 0, color: 'white', fontSize: '14px' }}>
            {session.name}
          </h4>
          <p style={{ margin: '4px 0 0', color: '#6b7280', fontSize: '11px' }}>
            {session.actions.length} actions • {duration}s •{' '}
            {new Date(savedAt).toLocaleDateString()}
          </p>
        </div>
        <button
          onClick={onDelete}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#ef4444',
            cursor: 'pointer',
            padding: '4px',
          }}
        >
          🗑️
        </button>
      </div>
      {tags.length > 0 && (
        <div style={{ display: 'flex', gap: '4px', marginBottom: '8px' }}>
          {tags.map((tag) => (
            <span
              key={tag}
              style={{
                background: '#374151',
                padding: '2px 6px',
                borderRadius: '4px',
                fontSize: '10px',
                color: '#9ca3af',
              }}
            >
              {tag}
            </span>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          onClick={onLoad}
          style={{
            padding: '6px 12px',
            background: '#374151',
            border: 'none',
            borderRadius: '4px',
            color: 'white',
            cursor: 'pointer',
            fontSize: '12px',
          }}
        >
          Load
        </button>
        <button
          onClick={onGenerate}
          style={{
            padding: '6px 12px',
            background: '#3b82f6',
            border: 'none',
            borderRadius: '4px',
            color: 'white',
            cursor: 'pointer',
            fontSize: '12px',
          }}
        >
          Generate Test
        </button>
      </div>
    </div>
  );
}

// ============================================
// Tests Panel
// ============================================

function TestsPanel() {
  const {
    generatedTests,
    selectedTestId,
    selectTest,
    deleteTest,
    copyTestToClipboard,
    downloadTest,
    enhanceTestWithAI,
    isEnhancing,
  } = useTestRecorderStore();

  const [enhanceInstruction, setEnhanceInstruction] = useState('');
  const [showEnhanceModal, setShowEnhanceModal] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  const selectedTest = generatedTests.find((t) => t.id === selectedTestId);

  const handleCopy = useCallback(async () => {
    if (selectedTestId) {
      const success = await copyTestToClipboard(selectedTestId);
      if (success) {
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
      }
    }
  }, [selectedTestId, copyTestToClipboard]);

  const handleEnhance = useCallback(async () => {
    if (selectedTestId && enhanceInstruction) {
      await enhanceTestWithAI(selectedTestId, enhanceInstruction);
      setShowEnhanceModal(false);
      setEnhanceInstruction('');
    }
  }, [selectedTestId, enhanceInstruction, enhanceTestWithAI]);

  if (generatedTests.length === 0) {
    return (
      <div
        style={{
          padding: '40px',
          textAlign: 'center',
          color: '#6b7280',
        }}
      >
        <p>No generated tests yet.</p>
        <p style={{ fontSize: '12px' }}>
          Record a session and generate a test to see it here.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', height: '100%' }}>
      {/* Test List */}
      <div
        style={{
          width: '200px',
          borderRight: '1px solid #374151',
          overflowY: 'auto',
        }}
      >
        {generatedTests.map((test) => (
          <div
            key={test.id}
            onClick={() => selectTest(test.id)}
            style={{
              padding: '12px',
              cursor: 'pointer',
              background: test.id === selectedTestId ? '#374151' : 'transparent',
              borderBottom: '1px solid #1f2937',
            }}
          >
            <div style={{ color: 'white', fontSize: '12px', fontWeight: 500 }}>
              {test.name}
            </div>
            <div style={{ color: '#6b7280', fontSize: '10px', marginTop: '2px' }}>
              {test.framework} • {new Date(test.generatedAt).toLocaleTimeString()}
            </div>
          </div>
        ))}
      </div>

      {/* Test Code Viewer */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {selectedTest ? (
          <>
            {/* Toolbar */}
            <div
              style={{
                display: 'flex',
                gap: '8px',
                padding: '8px 12px',
                borderBottom: '1px solid #374151',
                background: '#1f2937',
              }}
            >
              <button
                onClick={handleCopy}
                style={{
                  padding: '6px 12px',
                  background: copySuccess ? '#065f46' : '#374151',
                  border: 'none',
                  borderRadius: '4px',
                  color: 'white',
                  cursor: 'pointer',
                  fontSize: '12px',
                }}
              >
                {copySuccess ? '✓ Copied!' : '📋 Copy'}
              </button>
              <button
                onClick={() => downloadTest(selectedTestId!)}
                style={{
                  padding: '6px 12px',
                  background: '#374151',
                  border: 'none',
                  borderRadius: '4px',
                  color: 'white',
                  cursor: 'pointer',
                  fontSize: '12px',
                }}
              >
                💾 Download
              </button>
              <button
                onClick={() => setShowEnhanceModal(true)}
                style={{
                  padding: '6px 12px',
                  background: '#7c3aed',
                  border: 'none',
                  borderRadius: '4px',
                  color: 'white',
                  cursor: 'pointer',
                  fontSize: '12px',
                }}
              >
                ✨ AI Enhance
              </button>
              <div style={{ flex: 1 }} />
              <button
                onClick={() => deleteTest(selectedTestId!)}
                style={{
                  padding: '6px 12px',
                  background: 'transparent',
                  border: '1px solid #ef4444',
                  borderRadius: '4px',
                  color: '#ef4444',
                  cursor: 'pointer',
                  fontSize: '12px',
                }}
              >
                Delete
              </button>
            </div>

            {/* Code */}
            <pre
              style={{
                flex: 1,
                margin: 0,
                padding: '12px',
                background: '#0d1117',
                color: '#e6edf3',
                fontSize: '12px',
                fontFamily: 'Monaco, Consolas, monospace',
                overflow: 'auto',
                lineHeight: 1.5,
              }}
            >
              {selectedTest.code}
            </pre>
          </>
        ) : (
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#6b7280',
            }}
          >
            Select a test to view code
          </div>
        )}
      </div>

      {/* AI Enhance Modal */}
      {showEnhanceModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
          }}
          onClick={() => setShowEnhanceModal(false)}
        >
          <div
            style={{
              background: '#1f2937',
              padding: '20px',
              borderRadius: '12px',
              width: '500px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 16px', color: 'white' }}>
              ✨ AI-Powered Enhancement
            </h3>
            <p style={{ color: '#9ca3af', fontSize: '13px', marginBottom: '12px' }}>
              Describe how you'd like to improve this test:
            </p>
            <textarea
              placeholder="e.g., Add better error handling, improve selector stability, add more assertions..."
              value={enhanceInstruction}
              onChange={(e) => setEnhanceInstruction(e.target.value)}
              style={{
                width: '100%',
                height: '100px',
                padding: '12px',
                background: '#374151',
                border: '1px solid #4b5563',
                borderRadius: '6px',
                color: 'white',
                fontSize: '13px',
                resize: 'none',
                marginBottom: '16px',
              }}
            />
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setShowEnhanceModal(false)}
                style={{
                  padding: '8px 16px',
                  background: 'transparent',
                  border: '1px solid #4b5563',
                  borderRadius: '6px',
                  color: 'white',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleEnhance}
                disabled={isEnhancing || !enhanceInstruction}
                style={{
                  padding: '8px 16px',
                  background: isEnhancing ? '#4b5563' : '#7c3aed',
                  border: 'none',
                  borderRadius: '6px',
                  color: 'white',
                  cursor: isEnhancing ? 'not-allowed' : 'pointer',
                }}
              >
                {isEnhancing ? 'Enhancing...' : 'Enhance Test'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================
// Settings Panel
// ============================================

function SettingsPanel() {
  const { generationOptions, updateGenerationOptions } = useTestRecorderStore();

  return (
    <div style={{ padding: '16px' }}>
      <h3 style={{ margin: '0 0 16px', color: 'white', fontSize: '14px' }}>
        Test Generation Settings
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Framework */}
        <div>
          <label style={{ color: '#9ca3af', fontSize: '12px', display: 'block', marginBottom: '4px' }}>
            Test Framework
          </label>
          <select
            value={generationOptions.framework}
            onChange={(e) =>
              updateGenerationOptions({
                framework: e.target.value as 'playwright' | 'cypress' | 'jest',
              })
            }
            style={{
              width: '100%',
              padding: '8px 12px',
              background: '#374151',
              border: '1px solid #4b5563',
              borderRadius: '6px',
              color: 'white',
            }}
          >
            <option value="playwright">Playwright</option>
            <option value="cypress">Cypress</option>
            <option value="jest">Jest + Testing Library</option>
          </select>
        </div>

        {/* Timeout */}
        <div>
          <label style={{ color: '#9ca3af', fontSize: '12px', display: 'block', marginBottom: '4px' }}>
            Default Timeout (ms)
          </label>
          <input
            type="number"
            value={generationOptions.timeout}
            onChange={(e) =>
              updateGenerationOptions({ timeout: parseInt(e.target.value, 10) })
            }
            style={{
              width: '100%',
              padding: '8px 12px',
              background: '#374151',
              border: '1px solid #4b5563',
              borderRadius: '6px',
              color: 'white',
            }}
          />
        </div>

        {/* Checkboxes */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#e5e7eb', fontSize: '13px' }}>
            <input
              type="checkbox"
              checked={generationOptions.includeComments}
              onChange={(e) => updateGenerationOptions({ includeComments: e.target.checked })}
            />
            Include comments
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#e5e7eb', fontSize: '13px' }}>
            <input
              type="checkbox"
              checked={generationOptions.usePageObjects}
              onChange={(e) => updateGenerationOptions({ usePageObjects: e.target.checked })}
            />
            Use Page Object pattern
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#e5e7eb', fontSize: '13px' }}>
            <input
              type="checkbox"
              checked={generationOptions.addAssertions}
              onChange={(e) => updateGenerationOptions({ addAssertions: e.target.checked })}
            />
            Auto-add assertions
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#e5e7eb', fontSize: '13px' }}>
            <input
              type="checkbox"
              checked={generationOptions.groupSimilarActions}
              onChange={(e) => updateGenerationOptions({ groupSimilarActions: e.target.checked })}
            />
            Group similar actions
          </label>
        </div>
      </div>
    </div>
  );
}

// ============================================
// Main Component
// ============================================

interface TestGeneratorProps {
  style?: React.CSSProperties;
}

export function TestGenerator({ style }: TestGeneratorProps) {
  const { activeTab, setActiveTab, savedSessions, generatedTests, error, clearError } =
    useTestRecorderStore();

  return (
    <div
      style={{
        background: '#111827',
        borderRadius: '8px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        height: '500px',
        ...style,
      }}
      data-dev-tool
    >
      {/* Header */}
      <div
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid #374151',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span style={{ fontSize: '16px' }}>🧪</span>
        <span style={{ color: 'white', fontWeight: 600, fontSize: '14px' }}>
          Test Generator
        </span>
        <span style={{ color: '#6b7280', fontSize: '11px' }}>
          AI-Powered Playwright Tests
        </span>
      </div>

      {/* Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '4px',
          padding: '8px 12px',
          borderBottom: '1px solid #374151',
          background: '#1f2937',
        }}
      >
        <TabButton
          active={activeTab === 'record'}
          onClick={() => setActiveTab('record')}
        >
          🔴 Record
        </TabButton>
        <TabButton
          active={activeTab === 'sessions'}
          onClick={() => setActiveTab('sessions')}
          badge={savedSessions.length}
        >
          📁 Sessions
        </TabButton>
        <TabButton
          active={activeTab === 'tests'}
          onClick={() => setActiveTab('tests')}
          badge={generatedTests.length}
        >
          📝 Tests
        </TabButton>
        <TabButton
          active={activeTab === 'settings'}
          onClick={() => setActiveTab('settings')}
        >
          ⚙️ Settings
        </TabButton>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          style={{
            padding: '8px 12px',
            background: '#7f1d1d',
            color: '#fecaca',
            fontSize: '12px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{error}</span>
          <button
            onClick={clearError}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#fecaca',
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Content */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        {activeTab === 'record' && <RecordingPanel />}
        {activeTab === 'sessions' && <SessionsPanel />}
        {activeTab === 'tests' && <TestsPanel />}
        {activeTab === 'settings' && <SettingsPanel />}
      </div>
    </div>
  );
}

export default TestGenerator;
