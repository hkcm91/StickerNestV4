/**
 * StickerNest v2 - AI Debug Assistant
 * Interactive AI-powered debugging panel with error analysis and suggestions
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useAIDebugStore, type ChatMessage } from '../../state/useAIDebugStore';
import { AIDebugService, type CapturedError, type AIAnalysis, type CodeSuggestion } from '../../services/dev/AIDebugService';
import { debug } from '../../utils/debug';

// ============================================
// Types
// ============================================

interface AIDebugAssistantProps {
  isOpen: boolean;
  onClose: () => void;
}

// ============================================
// Styles
// ============================================

const styles = {
  panel: {
    position: 'fixed' as const,
    top: 80,
    right: 20,
    width: 420,
    maxHeight: 'calc(100vh - 100px)',
    background: 'rgba(15, 15, 25, 0.98)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 12,
    display: 'flex',
    flexDirection: 'column' as const,
    overflow: 'hidden',
    zIndex: 99998,
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5), 0 0 40px rgba(139, 92, 246, 0.1)',
    backdropFilter: 'blur(12px)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
    background: 'rgba(139, 92, 246, 0.1)',
  },
  headerTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    color: '#e2e8f0',
    fontSize: 14,
    fontWeight: 600,
  },
  headerIcon: {
    fontSize: 18,
  },
  closeBtn: {
    background: 'transparent',
    border: 'none',
    color: '#94a3b8',
    cursor: 'pointer',
    fontSize: 18,
    padding: 4,
    borderRadius: 4,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabs: {
    display: 'flex',
    borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
  },
  tab: {
    flex: 1,
    padding: '10px 12px',
    background: 'transparent',
    border: 'none',
    color: '#94a3b8',
    cursor: 'pointer',
    fontSize: 12,
    fontWeight: 500,
    transition: 'all 0.15s',
  },
  tabActive: {
    color: '#8b5cf6',
    background: 'rgba(139, 92, 246, 0.1)',
    borderBottom: '2px solid #8b5cf6',
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: 12,
  },
  chatContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 12,
    minHeight: 300,
  },
  message: {
    padding: '10px 14px',
    borderRadius: 10,
    fontSize: 13,
    lineHeight: 1.5,
    maxWidth: '90%',
  },
  userMessage: {
    background: 'rgba(139, 92, 246, 0.2)',
    color: '#e2e8f0',
    alignSelf: 'flex-end' as const,
    borderBottomRightRadius: 4,
  },
  assistantMessage: {
    background: 'rgba(30, 41, 59, 0.8)',
    color: '#e2e8f0',
    alignSelf: 'flex-start' as const,
    borderBottomLeftRadius: 4,
  },
  systemMessage: {
    background: 'rgba(239, 68, 68, 0.1)',
    color: '#f87171',
    alignSelf: 'center' as const,
    fontSize: 12,
    textAlign: 'center' as const,
  },
  inputContainer: {
    display: 'flex',
    gap: 8,
    padding: 12,
    borderTop: '1px solid rgba(139, 92, 246, 0.2)',
    background: 'rgba(15, 15, 25, 0.5)',
  },
  input: {
    flex: 1,
    padding: '10px 14px',
    background: 'rgba(30, 41, 59, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
    color: '#e2e8f0',
    fontSize: 13,
    outline: 'none',
    transition: 'border-color 0.15s',
  },
  sendBtn: {
    padding: '10px 16px',
    background: 'rgba(139, 92, 246, 0.8)',
    border: 'none',
    borderRadius: 8,
    color: '#fff',
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: 500,
    transition: 'all 0.15s',
  },
  errorCard: {
    padding: 12,
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    borderRadius: 8,
    marginBottom: 8,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  errorCardSelected: {
    background: 'rgba(239, 68, 68, 0.2)',
    borderColor: 'rgba(239, 68, 68, 0.5)',
  },
  errorTitle: {
    color: '#f87171',
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 4,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  errorMessage: {
    color: '#fca5a5',
    fontSize: 12,
    wordBreak: 'break-word' as const,
  },
  errorTime: {
    color: '#94a3b8',
    fontSize: 10,
    marginTop: 6,
  },
  analysisCard: {
    padding: 14,
    background: 'rgba(30, 41, 59, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
    marginTop: 12,
  },
  analysisSection: {
    marginBottom: 12,
  },
  analysisLabel: {
    color: '#8b5cf6',
    fontSize: 11,
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    marginBottom: 4,
  },
  analysisValue: {
    color: '#e2e8f0',
    fontSize: 13,
  },
  severityBadge: {
    display: 'inline-block',
    padding: '2px 8px',
    borderRadius: 4,
    fontSize: 11,
    fontWeight: 600,
    textTransform: 'uppercase' as const,
  },
  suggestionCard: {
    padding: 12,
    background: 'rgba(34, 197, 94, 0.1)',
    border: '1px solid rgba(34, 197, 94, 0.3)',
    borderRadius: 8,
    marginTop: 8,
  },
  codeBlock: {
    background: 'rgba(0, 0, 0, 0.4)',
    padding: 10,
    borderRadius: 6,
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#a5f3fc',
    overflow: 'auto',
    maxHeight: 200,
    marginTop: 8,
  },
  quickActions: {
    display: 'flex',
    gap: 8,
    flexWrap: 'wrap' as const,
    marginBottom: 12,
  },
  quickAction: {
    padding: '6px 12px',
    background: 'rgba(139, 92, 246, 0.1)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 16,
    color: '#a78bfa',
    fontSize: 11,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  loadingDots: {
    display: 'flex',
    gap: 4,
    padding: '10px 14px',
    alignSelf: 'flex-start' as const,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    background: '#8b5cf6',
    animation: 'bounce 1.4s infinite ease-in-out both',
  },
  emptyState: {
    textAlign: 'center' as const,
    padding: 40,
    color: '#64748b',
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
};

// ============================================
// Helper Components
// ============================================

const SeverityBadge: React.FC<{ severity: AIAnalysis['severity'] }> = ({ severity }) => {
  const colors: Record<string, { bg: string; text: string }> = {
    low: { bg: 'rgba(34, 197, 94, 0.2)', text: '#4ade80' },
    medium: { bg: 'rgba(234, 179, 8, 0.2)', text: '#facc15' },
    high: { bg: 'rgba(249, 115, 22, 0.2)', text: '#fb923c' },
    critical: { bg: 'rgba(239, 68, 68, 0.2)', text: '#f87171' },
  };
  const color = colors[severity] || colors.medium;
  return (
    <span style={{ ...styles.severityBadge, background: color.bg, color: color.text }}>
      {severity}
    </span>
  );
};

const LoadingDots: React.FC = () => (
  <div style={styles.loadingDots}>
    {[0, 1, 2].map(i => (
      <div
        key={i}
        style={{
          ...styles.dot,
          animationDelay: `${i * 0.16}s`,
        }}
      />
    ))}
    <style>{`
      @keyframes bounce {
        0%, 80%, 100% { transform: scale(0); }
        40% { transform: scale(1); }
      }
    `}</style>
  </div>
);

// ============================================
// Main Component
// ============================================

export const AIDebugAssistant: React.FC<AIDebugAssistantProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'chat' | 'errors' | 'analysis'>('chat');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const {
    messages,
    isLoading,
    inputText,
    recentErrors,
    selectedErrorId,
    analyses,
    suggestions,
    addMessage,
    setLoading,
    setInputText,
    selectError,
    storeAnalysis,
    storeSuggestions,
    addError,
    setError,
  } = useAIDebugStore();

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Sync errors from AIDebugService
  useEffect(() => {
    const interval = setInterval(() => {
      const serviceErrors = AIDebugService.getRecentErrors(50);
      serviceErrors.forEach(err => {
        if (!recentErrors.find(e => e.id === err.id)) {
          addError(err);
        }
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [recentErrors, addError]);

  // Send message handler
  const handleSend = useCallback(async () => {
    const text = inputText.trim();
    if (!text || isLoading) return;

    setInputText('');
    addMessage({ role: 'user', content: text });
    setLoading(true);

    try {
      const response = await AIDebugService.askQuestion(text);
      addMessage({ role: 'assistant', content: response });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to get response';
      addMessage({ role: 'system', content: `Error: ${errorMsg}` });
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  }, [inputText, isLoading, addMessage, setLoading, setInputText, setError]);

  // Analyze error handler
  const handleAnalyzeError = useCallback(async (errorId: string) => {
    selectError(errorId);
    setActiveTab('analysis');

    if (analyses[errorId]) return; // Already analyzed

    setLoading(true);
    try {
      const analysis = await AIDebugService.analyzeError(errorId);
      storeAnalysis(errorId, analysis);

      addMessage({
        role: 'assistant',
        content: `Analyzed error: ${analysis.summary}`,
        errorId,
        analysis,
      });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Analysis failed';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  }, [analyses, selectError, setLoading, storeAnalysis, addMessage, setError]);

  // Get suggestions handler
  const handleGetSuggestions = useCallback(async (errorId: string) => {
    if (suggestions[errorId]) return;

    setLoading(true);
    try {
      const fixes = await AIDebugService.suggestFixes(errorId);
      storeSuggestions(errorId, fixes);

      addMessage({
        role: 'assistant',
        content: `Found ${fixes.length} potential fix${fixes.length !== 1 ? 'es' : ''}`,
        errorId,
        suggestions: fixes,
      });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to get suggestions';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  }, [suggestions, setLoading, storeSuggestions, addMessage, setError]);

  // Quick actions
  const quickActions = [
    { label: 'Explain last error', action: () => {
      const lastError = recentErrors[recentErrors.length - 1];
      if (lastError) handleAnalyzeError(lastError.id);
    }},
    { label: 'Show recent logs', action: async () => {
      const logs = AIDebugService.getConsoleLogs(10);
      const logText = logs.map(l => `[${l.level}] ${l.message}`).join('\n');
      addMessage({ role: 'assistant', content: `Recent console logs:\n\`\`\`\n${logText}\n\`\`\`` });
    }},
    { label: 'Performance check', action: () => {
      setInputText('What are potential performance issues in my current setup?');
    }},
    { label: 'Debug widgets', action: () => {
      setInputText('Help me debug widget communication issues');
    }},
  ];

  if (!isOpen) return null;

  const selectedError = recentErrors.find(e => e.id === selectedErrorId);
  const selectedAnalysis = selectedErrorId ? analyses[selectedErrorId] : null;
  const selectedSuggestions = selectedErrorId ? suggestions[selectedErrorId] : null;

  return (
    <div style={styles.panel}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerTitle}>
          <span style={styles.headerIcon}>🤖</span>
          AI Debug Assistant
        </div>
        <button
          style={styles.closeBtn}
          onClick={onClose}
          onMouseEnter={e => (e.currentTarget.style.color = '#e2e8f0')}
          onMouseLeave={e => (e.currentTarget.style.color = '#94a3b8')}
        >
          ✕
        </button>
      </div>

      {/* Tabs */}
      <div style={styles.tabs}>
        {(['chat', 'errors', 'analysis'] as const).map(tab => (
          <button
            key={tab}
            style={{
              ...styles.tab,
              ...(activeTab === tab ? styles.tabActive : {}),
            }}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'chat' && '💬 Chat'}
            {tab === 'errors' && `🐛 Errors (${recentErrors.length})`}
            {tab === 'analysis' && '🔍 Analysis'}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={styles.content}>
        {/* Chat Tab */}
        {activeTab === 'chat' && (
          <div style={styles.chatContainer}>
            {/* Quick Actions */}
            <div style={styles.quickActions}>
              {quickActions.map((qa, i) => (
                <button
                  key={i}
                  style={styles.quickAction}
                  onClick={qa.action}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = 'rgba(139, 92, 246, 0.2)';
                    e.currentTarget.style.color = '#c4b5fd';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = 'rgba(139, 92, 246, 0.1)';
                    e.currentTarget.style.color = '#a78bfa';
                  }}
                >
                  {qa.label}
                </button>
              ))}
            </div>

            {/* Messages */}
            {messages.length === 0 ? (
              <div style={styles.emptyState}>
                <div style={styles.emptyIcon}>💬</div>
                <div>Ask me anything about debugging!</div>
                <div style={{ fontSize: 12, marginTop: 8 }}>
                  I can analyze errors, suggest fixes, and explain code issues.
                </div>
              </div>
            ) : (
              messages.map(msg => (
                <div
                  key={msg.id}
                  style={{
                    ...styles.message,
                    ...(msg.role === 'user' ? styles.userMessage :
                        msg.role === 'assistant' ? styles.assistantMessage :
                        styles.systemMessage),
                  }}
                >
                  <div style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
                  {msg.analysis && (
                    <div style={{ marginTop: 8 }}>
                      <SeverityBadge severity={msg.analysis.severity} />
                    </div>
                  )}
                </div>
              ))
            )}

            {isLoading && <LoadingDots />}
            <div ref={messagesEndRef} />
          </div>
        )}

        {/* Errors Tab */}
        {activeTab === 'errors' && (
          <div>
            {recentErrors.length === 0 ? (
              <div style={styles.emptyState}>
                <div style={styles.emptyIcon}>✨</div>
                <div>No errors captured yet</div>
                <div style={{ fontSize: 12, marginTop: 8 }}>
                  Errors will appear here automatically
                </div>
              </div>
            ) : (
              recentErrors.slice().reverse().map(err => (
                <div
                  key={err.id}
                  style={{
                    ...styles.errorCard,
                    ...(selectedErrorId === err.id ? styles.errorCardSelected : {}),
                  }}
                  onClick={() => handleAnalyzeError(err.id)}
                  onMouseEnter={e => {
                    if (selectedErrorId !== err.id) {
                      e.currentTarget.style.background = 'rgba(239, 68, 68, 0.15)';
                    }
                  }}
                  onMouseLeave={e => {
                    if (selectedErrorId !== err.id) {
                      e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                    }
                  }}
                >
                  <div style={styles.errorTitle}>
                    <span>❌</span>
                    {err.error.name}
                    {err.analyzed && <span style={{ color: '#4ade80', fontSize: 10 }}>✓ Analyzed</span>}
                  </div>
                  <div style={styles.errorMessage}>
                    {err.error.message.length > 150
                      ? err.error.message.slice(0, 150) + '...'
                      : err.error.message}
                  </div>
                  <div style={styles.errorTime}>
                    {new Date(err.timestamp).toLocaleTimeString()}
                    {err.context.route && ` • ${err.context.route}`}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Analysis Tab */}
        {activeTab === 'analysis' && (
          <div>
            {!selectedError ? (
              <div style={styles.emptyState}>
                <div style={styles.emptyIcon}>🔍</div>
                <div>Select an error to analyze</div>
                <div style={{ fontSize: 12, marginTop: 8 }}>
                  Click on an error in the Errors tab to see analysis
                </div>
              </div>
            ) : (
              <>
                {/* Error Details */}
                <div style={styles.errorCard}>
                  <div style={styles.errorTitle}>
                    <span>❌</span>
                    {selectedError.error.name}
                  </div>
                  <div style={styles.errorMessage}>{selectedError.error.message}</div>
                </div>

                {/* Analysis */}
                {selectedAnalysis ? (
                  <div style={styles.analysisCard}>
                    <div style={styles.analysisSection}>
                      <div style={styles.analysisLabel}>Summary</div>
                      <div style={styles.analysisValue}>{selectedAnalysis.summary}</div>
                    </div>

                    <div style={styles.analysisSection}>
                      <div style={styles.analysisLabel}>Severity</div>
                      <SeverityBadge severity={selectedAnalysis.severity} />
                      <span style={{ marginLeft: 8, color: '#94a3b8', fontSize: 12 }}>
                        Category: {selectedAnalysis.category}
                      </span>
                    </div>

                    <div style={styles.analysisSection}>
                      <div style={styles.analysisLabel}>Root Cause</div>
                      <div style={styles.analysisValue}>{selectedAnalysis.rootCause}</div>
                    </div>

                    <div style={styles.analysisSection}>
                      <div style={styles.analysisLabel}>Explanation</div>
                      <div style={styles.analysisValue}>{selectedAnalysis.explanation}</div>
                    </div>

                    {selectedAnalysis.relatedFiles.length > 0 && (
                      <div style={styles.analysisSection}>
                        <div style={styles.analysisLabel}>Related Files</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {selectedAnalysis.relatedFiles.map((file, i) => (
                            <span
                              key={i}
                              style={{
                                padding: '2px 8px',
                                background: 'rgba(139, 92, 246, 0.2)',
                                borderRadius: 4,
                                fontSize: 11,
                                color: '#a78bfa',
                              }}
                            >
                              {file}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Get Suggestions Button */}
                    {!selectedSuggestions && (
                      <button
                        style={{
                          ...styles.sendBtn,
                          width: '100%',
                          marginTop: 12,
                        }}
                        onClick={() => handleGetSuggestions(selectedErrorId!)}
                        disabled={isLoading}
                      >
                        {isLoading ? 'Getting suggestions...' : '💡 Get Fix Suggestions'}
                      </button>
                    )}
                  </div>
                ) : isLoading ? (
                  <div style={{ ...styles.analysisCard, textAlign: 'center' }}>
                    <LoadingDots />
                    <div style={{ color: '#94a3b8', marginTop: 8 }}>Analyzing error...</div>
                  </div>
                ) : null}

                {/* Suggestions */}
                {selectedSuggestions && selectedSuggestions.length > 0 && (
                  <div style={{ marginTop: 16 }}>
                    <div style={{ ...styles.analysisLabel, marginBottom: 8 }}>
                      Suggested Fixes ({selectedSuggestions.length})
                    </div>
                    {selectedSuggestions.map((suggestion, i) => (
                      <div key={i} style={styles.suggestionCard}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <div style={{ color: '#4ade80', fontWeight: 600, fontSize: 13 }}>
                            {i + 1}. {suggestion.description}
                          </div>
                          <span style={{
                            padding: '2px 6px',
                            background: suggestion.risk === 'low' ? 'rgba(34, 197, 94, 0.2)' :
                                        suggestion.risk === 'medium' ? 'rgba(234, 179, 8, 0.2)' :
                                        'rgba(239, 68, 68, 0.2)',
                            color: suggestion.risk === 'low' ? '#4ade80' :
                                   suggestion.risk === 'medium' ? '#facc15' : '#f87171',
                            borderRadius: 4,
                            fontSize: 10,
                          }}>
                            {suggestion.risk} risk
                          </span>
                        </div>
                        {suggestion.file && (
                          <div style={{ color: '#94a3b8', fontSize: 11, marginTop: 4 }}>
                            File: {suggestion.file}
                          </div>
                        )}
                        {suggestion.code && (
                          <pre style={styles.codeBlock}>{suggestion.code}</pre>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
                          <span style={{ color: '#64748b', fontSize: 11 }}>
                            Confidence: {Math.round(suggestion.confidence * 100)}%
                          </span>
                          <button
                            style={{
                              padding: '4px 10px',
                              background: 'rgba(34, 197, 94, 0.2)',
                              border: '1px solid rgba(34, 197, 94, 0.4)',
                              borderRadius: 4,
                              color: '#4ade80',
                              fontSize: 11,
                              cursor: 'pointer',
                            }}
                            onClick={() => {
                              navigator.clipboard.writeText(suggestion.code);
                              debug.success('Code copied to clipboard!');
                            }}
                          >
                            Copy Code
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Input Area (Chat tab only) */}
      {activeTab === 'chat' && (
        <div style={styles.inputContainer}>
          <input
            style={styles.input}
            placeholder="Ask about errors, debugging, or code..."
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
            onFocus={e => (e.target.style.borderColor = 'rgba(139, 92, 246, 0.5)')}
            onBlur={e => (e.target.style.borderColor = 'rgba(139, 92, 246, 0.2)')}
          />
          <button
            style={{
              ...styles.sendBtn,
              opacity: isLoading || !inputText.trim() ? 0.5 : 1,
              cursor: isLoading || !inputText.trim() ? 'not-allowed' : 'pointer',
            }}
            onClick={handleSend}
            disabled={isLoading || !inputText.trim()}
          >
            {isLoading ? '...' : 'Send'}
          </button>
        </div>
      )}
    </div>
  );
};

export default AIDebugAssistant;
