/**
 * StickerNest v2 - Test Dashboard Page
 * Comprehensive test management and analytics
 */

import React, { useState, useMemo } from 'react';
import { useTestRecorderStore } from '../../state/useTestRecorderStore';
import { TestGenerator } from '../../components/dev/TestGenerator';
import { TestGeneratorService } from '../../services/dev/TestGeneratorService';
import type { RecordingSession } from '../../services/dev/TestRecorderService';
import type { GeneratedTest } from '../../services/dev/TestGeneratorService';

// ============================================
// Analytics Card
// ============================================

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: string;
  color: string;
}) {
  return (
    <div
      style={{
        background: '#1f2937',
        borderRadius: '12px',
        padding: '20px',
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
      }}
    >
      <div
        style={{
          width: '48px',
          height: '48px',
          borderRadius: '12px',
          background: `${color}20`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '24px',
        }}
      >
        {icon}
      </div>
      <div>
        <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '4px' }}>
          {label}
        </div>
        <div style={{ color: 'white', fontSize: '24px', fontWeight: 600 }}>
          {value}
        </div>
      </div>
    </div>
  );
}

// ============================================
// Session Analysis Card
// ============================================

function SessionAnalysisCard({ session }: { session: RecordingSession }) {
  const analysis = useMemo(
    () => TestGeneratorService.analyzeSession(session),
    [session]
  );

  const complexityColors = {
    simple: '#10b981',
    medium: '#f59e0b',
    complex: '#ef4444',
  };

  return (
    <div
      style={{
        background: '#1f2937',
        borderRadius: '12px',
        padding: '16px',
        marginBottom: '12px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
        <h4 style={{ margin: 0, color: 'white', fontSize: '14px' }}>
          {session.name}
        </h4>
        <span
          style={{
            padding: '2px 8px',
            borderRadius: '12px',
            background: `${complexityColors[analysis.complexity]}20`,
            color: complexityColors[analysis.complexity],
            fontSize: '11px',
            fontWeight: 500,
            textTransform: 'uppercase',
          }}
        >
          {analysis.complexity}
        </span>
      </div>

      {/* Action Breakdown */}
      <div style={{ marginBottom: '12px' }}>
        <div style={{ color: '#6b7280', fontSize: '11px', marginBottom: '6px' }}>
          Action Breakdown
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {Object.entries(analysis.actionBreakdown).map(([type, count]) => (
            <span
              key={type}
              style={{
                padding: '2px 8px',
                background: '#374151',
                borderRadius: '4px',
                color: '#e5e7eb',
                fontSize: '11px',
              }}
            >
              {type}: {count}
            </span>
          ))}
        </div>
      </div>

      {/* Recommendations */}
      {analysis.recommendations.length > 0 && (
        <div>
          <div style={{ color: '#6b7280', fontSize: '11px', marginBottom: '6px' }}>
            Recommendations
          </div>
          {analysis.recommendations.map((rec, i) => (
            <div
              key={i}
              style={{
                color: '#fbbf24',
                fontSize: '11px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '6px',
                marginBottom: '4px',
              }}
            >
              <span>💡</span>
              <span>{rec}</span>
            </div>
          ))}
        </div>
      )}

      {/* Estimated Test Time */}
      <div
        style={{
          marginTop: '12px',
          paddingTop: '12px',
          borderTop: '1px solid #374151',
          color: '#9ca3af',
          fontSize: '11px',
        }}
      >
        Estimated test execution time: {(analysis.estimatedTestTime / 1000).toFixed(1)}s
      </div>
    </div>
  );
}

// ============================================
// Test History Timeline
// ============================================

function TestTimeline({ tests }: { tests: GeneratedTest[] }) {
  const sortedTests = useMemo(
    () => [...tests].sort((a, b) => b.generatedAt - a.generatedAt),
    [tests]
  );

  if (sortedTests.length === 0) {
    return (
      <div style={{ color: '#6b7280', textAlign: 'center', padding: '20px' }}>
        No tests generated yet
      </div>
    );
  }

  return (
    <div>
      {sortedTests.slice(0, 10).map((test, index) => (
        <div
          key={test.id}
          style={{
            display: 'flex',
            gap: '12px',
            marginBottom: '16px',
            position: 'relative',
          }}
        >
          {/* Timeline dot and line */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                background: '#3b82f6',
              }}
            />
            {index < sortedTests.length - 1 && (
              <div
                style={{
                  width: '2px',
                  flex: 1,
                  background: '#374151',
                  marginTop: '4px',
                }}
              />
            )}
          </div>

          {/* Content */}
          <div style={{ flex: 1, paddingBottom: '8px' }}>
            <div style={{ color: 'white', fontSize: '13px', fontWeight: 500 }}>
              {test.name}
            </div>
            <div style={{ color: '#6b7280', fontSize: '11px', marginTop: '2px' }}>
              {test.framework} • {test.session.actions.length} actions
            </div>
            <div style={{ color: '#4b5563', fontSize: '10px', marginTop: '4px' }}>
              {new Date(test.generatedAt).toLocaleString()}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ============================================
// Quick Actions
// ============================================

function QuickActions() {
  const { startRecording, savedSessions, generateTest } = useTestRecorderStore();
  const [quickRecordName, setQuickRecordName] = useState('');

  const handleQuickRecord = () => {
    startRecording(quickRecordName || `Quick Test ${new Date().toLocaleTimeString()}`);
    setQuickRecordName('');
  };

  return (
    <div
      style={{
        background: '#1f2937',
        borderRadius: '12px',
        padding: '20px',
      }}
    >
      <h3 style={{ margin: '0 0 16px', color: 'white', fontSize: '14px' }}>
        Quick Actions
      </h3>

      {/* Quick Record */}
      <div style={{ marginBottom: '16px' }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            type="text"
            placeholder="Test name..."
            value={quickRecordName}
            onChange={(e) => setQuickRecordName(e.target.value)}
            style={{
              flex: 1,
              padding: '10px 14px',
              background: '#374151',
              border: '1px solid #4b5563',
              borderRadius: '8px',
              color: 'white',
              fontSize: '13px',
            }}
          />
          <button
            onClick={handleQuickRecord}
            style={{
              padding: '10px 20px',
              background: '#ef4444',
              border: 'none',
              borderRadius: '8px',
              color: 'white',
              cursor: 'pointer',
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            🔴 Start Recording
          </button>
        </div>
      </div>

      {/* Batch Generate */}
      {savedSessions.length > 0 && (
        <div>
          <button
            onClick={() => {
              savedSessions.forEach((saved) => {
                generateTest(saved.session);
              });
            }}
            style={{
              width: '100%',
              padding: '10px 20px',
              background: '#3b82f6',
              border: 'none',
              borderRadius: '8px',
              color: 'white',
              cursor: 'pointer',
              fontWeight: 500,
            }}
          >
            Generate Tests for All Sessions ({savedSessions.length})
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================
// Main Dashboard
// ============================================

export function TestDashboard() {
  const { savedSessions, generatedTests, currentSession } = useTestRecorderStore();

  // Calculate stats
  const totalActions = savedSessions.reduce(
    (sum, s) => sum + s.session.actions.length,
    0
  );
  const totalTestLines = generatedTests.reduce(
    (sum, t) => sum + t.code.split('\n').length,
    0
  );

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#111827',
        padding: '24px',
      }}
    >
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ margin: 0, color: 'white', fontSize: '24px', fontWeight: 600 }}>
          🧪 Test Dashboard
        </h1>
        <p style={{ margin: '8px 0 0', color: '#6b7280', fontSize: '14px' }}>
          AI-Powered Test Generation & Analytics
        </p>
      </div>

      {/* Stats Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <StatCard
          label="Saved Sessions"
          value={savedSessions.length}
          icon="📁"
          color="#3b82f6"
        />
        <StatCard
          label="Generated Tests"
          value={generatedTests.length}
          icon="📝"
          color="#10b981"
        />
        <StatCard
          label="Total Actions"
          value={totalActions}
          icon="🎯"
          color="#f59e0b"
        />
        <StatCard
          label="Lines of Code"
          value={totalTestLines}
          icon="📊"
          color="#8b5cf6"
        />
      </div>

      {/* Main Content Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 400px',
          gap: '24px',
        }}
      >
        {/* Left Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Test Generator */}
          <TestGenerator style={{ height: '500px' }} />

          {/* Session Analysis */}
          {savedSessions.length > 0 && (
            <div
              style={{
                background: '#1f2937',
                borderRadius: '12px',
                padding: '20px',
              }}
            >
              <h3 style={{ margin: '0 0 16px', color: 'white', fontSize: '14px' }}>
                Session Analysis
              </h3>
              <div style={{ maxHeight: '400px', overflow: 'auto' }}>
                {savedSessions.map((saved) => (
                  <SessionAnalysisCard key={saved.session.id} session={saved.session} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Quick Actions */}
          <QuickActions />

          {/* Test Timeline */}
          <div
            style={{
              background: '#1f2937',
              borderRadius: '12px',
              padding: '20px',
              flex: 1,
            }}
          >
            <h3 style={{ margin: '0 0 16px', color: 'white', fontSize: '14px' }}>
              Recent Tests
            </h3>
            <TestTimeline tests={generatedTests} />
          </div>

          {/* Tips */}
          <div
            style={{
              background: 'linear-gradient(135deg, #1e3a8a 0%, #7c3aed 100%)',
              borderRadius: '12px',
              padding: '20px',
            }}
          >
            <h3 style={{ margin: '0 0 12px', color: 'white', fontSize: '14px' }}>
              💡 Pro Tips
            </h3>
            <ul
              style={{
                margin: 0,
                paddingLeft: '20px',
                color: '#e0e7ff',
                fontSize: '12px',
                lineHeight: 1.8,
              }}
            >
              <li>Add data-testid attributes for more stable selectors</li>
              <li>Use AI enhancement to improve test reliability</li>
              <li>Add explicit assertions to verify expected outcomes</li>
              <li>Group related actions into logical test steps</li>
              <li>Review generated tests before committing</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Recording Indicator */}
      {currentSession && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            background: '#ef4444',
            padding: '12px 20px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            boxShadow: '0 4px 20px rgba(239, 68, 68, 0.4)',
          }}
        >
          <span
            style={{
              width: '10px',
              height: '10px',
              background: 'white',
              borderRadius: '50%',
              animation: 'pulse 1s infinite',
            }}
          />
          <span style={{ color: 'white', fontWeight: 600, fontSize: '13px' }}>
            Recording: {currentSession.actions.length} actions
          </span>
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

export default TestDashboard;
