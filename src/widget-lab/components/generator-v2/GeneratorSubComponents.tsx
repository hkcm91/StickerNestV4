/**
 * StickerNest v2 - AI Generator Sub-Components
 * Extracted components for the AI Generator Panel
 */

import React from 'react';
import { theme } from '../../theme';
import { FeedbackButton } from '../../../components/ai-reflection';
import { ICONS, FEATURE_OPTIONS, COLORS, GRADIENTS } from './constants';
import type { GenerationResult, FeatureRequirements } from '../../../services/widget-generator-v2';
import type { DraftWidget } from '../../../ai/DraftManager';

// ============================================
// Generator Header
// ============================================

export const GeneratorHeader: React.FC = () => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
    <span style={{ fontSize: '32px' }}>{ICONS.robot}</span>
    <div>
      <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 600, color: theme.text.primary }}>
        AI Widget Generator
        <span style={{
          marginLeft: '8px',
          padding: '2px 8px',
          background: GRADIENTS.primary,
          borderRadius: '4px',
          fontSize: '11px',
          fontWeight: 700,
          color: 'white',
        }}>
          V2.0
        </span>
      </h2>
      <p style={{ margin: '4px 0 0', fontSize: '13px', color: theme.text.secondary }}>
        Describe your widget and let AI build it for you
      </p>
    </div>
  </div>
);

// ============================================
// Generation Success Card
// ============================================

interface GenerationSuccessCardProps {
  result: GenerationResult;
  widget: DraftWidget;
  metricsId: string | null;
  showRefiner: boolean;
  onPreview: () => void;
  onToggleRefiner: () => void;
}

export const GenerationSuccessCard: React.FC<GenerationSuccessCardProps> = ({
  result,
  widget,
  metricsId,
  showRefiner,
  onPreview,
  onToggleRefiner,
}) => (
  <div style={{
    background: COLORS.successBg,
    border: `2px solid ${COLORS.successBorder}`,
    borderRadius: '12px',
    padding: '16px',
    marginBottom: '20px',
  }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
          <span style={{ fontSize: '20px' }}>{ICONS.celebration}</span>
          <span style={{ fontSize: '14px', fontWeight: 600, color: COLORS.successText }}>
            Widget Generated Successfully!
          </span>
        </div>
        <div style={{ fontSize: '13px', color: theme.text.secondary }}>
          {widget.manifest.name} - Quality: {result.quality?.overall || '--'}/100
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          onClick={onPreview}
          style={{
            padding: '8px 16px',
            background: theme.bg.tertiary,
            border: `1px solid ${theme.border}`,
            borderRadius: '8px',
            color: theme.text.primary,
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          Preview
        </button>
        <button
          onClick={onToggleRefiner}
          style={{
            padding: '8px 16px',
            background: showRefiner ? theme.accent : theme.bg.tertiary,
            border: `1px solid ${showRefiner ? theme.accent : theme.border}`,
            borderRadius: '8px',
            color: showRefiner ? 'white' : theme.text.primary,
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          {showRefiner ? 'Hide Refiner' : 'Refine'}
        </button>
      </div>
    </div>

    {/* Suggestions */}
    {result.suggestions && result.suggestions.length > 0 && (
      <div style={{
        marginTop: '12px',
        padding: '10px',
        background: COLORS.suggestionBg,
        borderRadius: '8px',
      }}>
        <div style={{ fontSize: '11px', fontWeight: 600, color: theme.text.tertiary, marginBottom: '6px' }}>
          Suggestions for improvement:
        </div>
        <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '12px', color: theme.text.secondary }}>
          {result.suggestions.slice(0, 3).map((s, i) => (
            <li key={i} style={{ marginBottom: '2px' }}>{s}</li>
          ))}
        </ul>
      </div>
    )}

    {/* Feedback for self-improving AI */}
    {metricsId && (
      <div style={{
        marginTop: '12px',
        padding: '12px',
        background: COLORS.feedbackBg,
        borderRadius: '8px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <span style={{ fontSize: '12px', color: theme.text.secondary }}>
          Was this generation helpful?
        </span>
        <FeedbackButton generationId={metricsId} size="sm" showLabels />
      </div>
    )}
  </div>
);

// ============================================
// Generation Error Card
// ============================================

interface GenerationErrorCardProps {
  errors?: string[];
}

export const GenerationErrorCard: React.FC<GenerationErrorCardProps> = ({ errors }) => (
  <div style={{
    background: COLORS.errorBg,
    border: `2px solid ${COLORS.errorBorder}`,
    borderRadius: '12px',
    padding: '16px',
    marginBottom: '20px',
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
      <span style={{ fontSize: '20px' }}>{ICONS.error}</span>
      <span style={{ fontSize: '14px', fontWeight: 600, color: COLORS.errorText }}>
        Generation Failed
      </span>
    </div>
    <div style={{ fontSize: '13px', color: theme.text.secondary }}>
      {errors?.join(', ') || 'Unknown error occurred'}
    </div>
  </div>
);

// ============================================
// Feature Toggles
// ============================================

interface FeatureTogglesProps {
  features: FeatureRequirements;
  onToggle: (key: keyof FeatureRequirements) => void;
}

export const FeatureToggles: React.FC<FeatureTogglesProps> = ({ features, onToggle }) => (
  <div style={{
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '8px',
    marginBottom: '20px',
  }}>
    {FEATURE_OPTIONS.map((opt) => (
      <button
        key={opt.key}
        onClick={() => onToggle(opt.key)}
        style={{
          padding: '10px 12px',
          background: features[opt.key] ? theme.accentMuted : theme.bg.secondary,
          border: `1px solid ${features[opt.key] ? theme.accent : theme.border}`,
          borderRadius: '8px',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span>{opt.icon}</span>
        <span style={{
          fontSize: '12px',
          color: features[opt.key] ? theme.text.primary : theme.text.secondary,
        }}>
          {opt.label}
        </span>
      </button>
    ))}
  </div>
);

// ============================================
// Generate Button
// ============================================

interface GenerateButtonProps {
  disabled: boolean;
  isGenerating: boolean;
  onClick: () => void;
}

export const GenerateButton: React.FC<GenerateButtonProps> = ({ disabled, isGenerating, onClick }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    style={{
      width: '100%',
      padding: '16px',
      background: disabled ? theme.bg.tertiary : GRADIENTS.primary,
      border: 'none',
      borderRadius: '12px',
      color: disabled ? theme.text.tertiary : 'white',
      fontSize: '15px',
      fontWeight: 600,
      cursor: disabled ? 'not-allowed' : 'pointer',
      transition: 'all 0.2s ease',
    }}
  >
    {isGenerating ? 'Generating...' : 'Generate Widget'}
  </button>
);

// ============================================
// Advanced Options Toggle
// ============================================

interface AdvancedToggleProps {
  isOpen: boolean;
  onClick: () => void;
}

export const AdvancedToggle: React.FC<AdvancedToggleProps> = ({ isOpen, onClick }) => (
  <button
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
      padding: '8px 0',
      background: 'transparent',
      border: 'none',
      color: theme.text.secondary,
      fontSize: '12px',
      cursor: 'pointer',
      marginBottom: isOpen ? '12px' : '20px',
    }}
  >
    <span style={{
      transform: isOpen ? 'rotate(90deg)' : 'rotate(0)',
      transition: 'transform 0.2s ease',
    }}>
      {'\u25B6'}
    </span>
    Advanced Options
  </button>
);
