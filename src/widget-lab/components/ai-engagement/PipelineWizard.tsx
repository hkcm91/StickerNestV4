/**
 * PipelineWizard - Guided Pipeline Builder
 *
 * A friendly step-by-step wizard that helps non-technical users
 * build pipelines by answering simple questions.
 *
 * "What do you want to START with?"
 * "What should HAPPEN next?"
 * "Let me build that for you!"
 */

import React, { useState, useCallback } from 'react';
import { theme } from '../../theme';
import type { WizardStep, WizardOption, WizardResult } from './types';

// =============================================================================
// WIZARD STEP DEFINITIONS
// =============================================================================

const WIZARD_STEPS: WizardStep[] = [
  {
    id: 'trigger',
    question: 'What do you want to START with?',
    helperText: 'Pick something that will kick off your pipeline',
    options: [
      {
        id: 'button',
        label: 'A button to click',
        icon: '👆',
        technicalMapping: 'button widget with click output',
      },
      {
        id: 'timer',
        label: 'A timer that counts',
        icon: '⏱️',
        technicalMapping: 'timer widget with tick and complete outputs',
      },
      {
        id: 'input',
        label: 'A text input',
        icon: '✏️',
        technicalMapping: 'text input widget with value change output',
      },
      {
        id: 'slider',
        label: 'A slider control',
        icon: '🎚️',
        technicalMapping: 'slider widget with value output',
      },
    ],
    allowCustom: true,
    customPlaceholder: 'Describe what you want to start with...',
  },
  {
    id: 'action',
    question: 'What should HAPPEN when it triggers?',
    helperText: 'Choose what happens after the first step',
    options: [
      {
        id: 'display',
        label: 'Show a message',
        icon: '💬',
        technicalMapping: 'display widget with text input',
      },
      {
        id: 'color',
        label: 'Change a color',
        icon: '🎨',
        technicalMapping: 'color display widget with color input',
      },
      {
        id: 'counter',
        label: 'Update a number',
        icon: '🔢',
        technicalMapping: 'counter widget with increment input',
      },
      {
        id: 'animation',
        label: 'Play an animation',
        icon: '✨',
        technicalMapping: 'animation widget with trigger input',
      },
    ],
    allowCustom: true,
    customPlaceholder: 'Describe what should happen...',
  },
  {
    id: 'extra',
    question: 'Want to add anything else?',
    helperText: 'Optional: make your pipeline more interesting',
    options: [
      {
        id: 'none',
        label: 'No, keep it simple',
        icon: '✅',
        technicalMapping: '',
      },
      {
        id: 'feedback',
        label: 'Add visual feedback',
        icon: '👁️',
        technicalMapping: 'add visual indicator widget showing state',
      },
      {
        id: 'sound',
        label: 'Add a sound effect',
        icon: '🔊',
        technicalMapping: 'add audio widget triggered on action',
      },
      {
        id: 'log',
        label: 'Show activity log',
        icon: '📋',
        technicalMapping: 'add log widget recording all events',
      },
    ],
  },
];

// =============================================================================
// PIPELINE WIZARD COMPONENT
// =============================================================================

export interface PipelineWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (result: WizardResult) => void;
}

export const PipelineWizard: React.FC<PipelineWizardProps> = ({
  isOpen,
  onClose,
  onComplete,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});
  const [isBuilding, setIsBuilding] = useState(false);

  const step = WIZARD_STEPS[currentStep];
  const isLastStep = currentStep === WIZARD_STEPS.length - 1;
  const canProceed = selections[step?.id] || customInputs[step?.id];

  const handleSelectOption = useCallback(
    (option: WizardOption) => {
      setSelections((prev) => ({
        ...prev,
        [step.id]: option.id,
      }));
      // Clear custom input if they select a preset
      setCustomInputs((prev) => ({
        ...prev,
        [step.id]: '',
      }));
    },
    [step?.id]
  );

  const handleCustomInput = useCallback(
    (value: string) => {
      setCustomInputs((prev) => ({
        ...prev,
        [step.id]: value,
      }));
      // Clear selection if they type custom
      if (value) {
        setSelections((prev) => ({
          ...prev,
          [step.id]: '',
        }));
      }
    },
    [step?.id]
  );

  const handleNext = useCallback(() => {
    if (isLastStep) {
      // Build the result
      setIsBuilding(true);

      const result = buildWizardResult(
        selections,
        customInputs,
        WIZARD_STEPS
      );

      // Simulate a brief "building" delay for drama
      setTimeout(() => {
        onComplete(result);
        setIsBuilding(false);
        // Reset for next time
        setCurrentStep(0);
        setSelections({});
        setCustomInputs({});
      }, 1500);
    } else {
      setCurrentStep((prev) => prev + 1);
    }
  }, [isLastStep, selections, customInputs, onComplete]);

  const handleBack = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  }, [currentStep]);

  const handleClose = useCallback(() => {
    // Reset state on close
    setCurrentStep(0);
    setSelections({});
    setCustomInputs({});
    setIsBuilding(false);
    onClose();
  }, [onClose]);

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
      }}
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: theme.colors.surface.elevated,
          borderRadius: theme.borderRadius.xl,
          boxShadow: theme.shadows.xl,
          width: 480,
          maxHeight: '90vh',
          overflow: 'hidden',
          animation: 'wizardSlideIn 0.3s ease',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            background: `linear-gradient(135deg, ${theme.colors.accent.primary}15, ${theme.colors.accent.secondary}15)`,
            borderBottom: `1px solid ${theme.colors.border.subtle}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 24 }}>🧙‍♂️</span>
              <span
                style={{
                  fontSize: 18,
                  fontWeight: 600,
                  color: theme.colors.text.primary,
                }}
              >
                Pipeline Wizard
              </span>
            </div>
            <button
              onClick={handleClose}
              style={{
                background: 'none',
                border: 'none',
                fontSize: 20,
                color: theme.colors.text.muted,
                cursor: 'pointer',
                padding: 4,
              }}
            >
              ×
            </button>
          </div>

          {/* Progress indicator */}
          <div style={{ display: 'flex', gap: 8 }}>
            {WIZARD_STEPS.map((_, index) => (
              <div
                key={index}
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 2,
                  background:
                    index <= currentStep
                      ? theme.colors.accent.primary
                      : theme.colors.border.default,
                  transition: 'background 0.3s ease',
                }}
              />
            ))}
          </div>
        </div>

        {/* Content */}
        {isBuilding ? (
          <BuildingState />
        ) : (
          <>
            <div style={{ padding: 24 }}>
              {/* Step indicator */}
              <div
                style={{
                  fontSize: 12,
                  color: theme.colors.text.muted,
                  marginBottom: 8,
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                Step {currentStep + 1} of {WIZARD_STEPS.length}
              </div>

              {/* Question */}
              <h3
                style={{
                  margin: '0 0 8px',
                  fontSize: 20,
                  fontWeight: 600,
                  color: theme.colors.text.primary,
                }}
              >
                {step.question}
              </h3>

              {step.helperText && (
                <p
                  style={{
                    margin: '0 0 20px',
                    fontSize: 14,
                    color: theme.colors.text.secondary,
                  }}
                >
                  {step.helperText}
                </p>
              )}

              {/* Options grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: 12,
                }}
              >
                {step.options.map((option) => (
                  <OptionCard
                    key={option.id}
                    option={option}
                    isSelected={selections[step.id] === option.id}
                    onSelect={() => handleSelectOption(option)}
                  />
                ))}
              </div>

              {/* Custom input */}
              {step.allowCustom && (
                <div style={{ marginTop: 16 }}>
                  <div
                    style={{
                      fontSize: 12,
                      color: theme.colors.text.muted,
                      marginBottom: 8,
                    }}
                  >
                    Or describe your own:
                  </div>
                  <textarea
                    value={customInputs[step.id] || ''}
                    onChange={(e) => handleCustomInput(e.target.value)}
                    placeholder={step.customPlaceholder}
                    style={{
                      width: '100%',
                      padding: 12,
                      border: `1px solid ${
                        customInputs[step.id]
                          ? theme.colors.accent.primary
                          : theme.colors.border.default
                      }`,
                      borderRadius: theme.borderRadius.md,
                      background: theme.colors.surface.base,
                      color: theme.colors.text.primary,
                      fontSize: 14,
                      resize: 'none',
                      minHeight: 60,
                      fontFamily: 'inherit',
                    }}
                  />
                </div>
              )}
            </div>

            {/* Footer */}
            <div
              style={{
                padding: '16px 24px',
                borderTop: `1px solid ${theme.colors.border.subtle}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <button
                onClick={handleBack}
                disabled={currentStep === 0}
                style={{
                  padding: '10px 20px',
                  background: 'transparent',
                  border: `1px solid ${theme.colors.border.default}`,
                  borderRadius: theme.borderRadius.md,
                  color: theme.colors.text.secondary,
                  cursor: currentStep === 0 ? 'not-allowed' : 'pointer',
                  opacity: currentStep === 0 ? 0.5 : 1,
                  fontSize: 14,
                  fontWeight: 500,
                }}
              >
                ← Back
              </button>

              <button
                onClick={handleNext}
                disabled={!canProceed}
                style={{
                  padding: '10px 24px',
                  background: canProceed
                    ? theme.colors.accent.primary
                    : theme.colors.border.default,
                  border: 'none',
                  borderRadius: theme.borderRadius.md,
                  color: canProceed ? '#fff' : theme.colors.text.muted,
                  cursor: canProceed ? 'pointer' : 'not-allowed',
                  fontSize: 14,
                  fontWeight: 500,
                  transition: 'all 0.15s ease',
                }}
              >
                {isLastStep ? '✨ Build It!' : 'Next →'}
              </button>
            </div>
          </>
        )}
      </div>

      <style>{`
        @keyframes wizardSlideIn {
          from {
            opacity: 0;
            transform: scale(0.95) translateY(20px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
      `}</style>
    </div>
  );
};

// =============================================================================
// OPTION CARD COMPONENT
// =============================================================================

interface OptionCardProps {
  option: WizardOption;
  isSelected: boolean;
  onSelect: () => void;
}

const OptionCard: React.FC<OptionCardProps> = ({
  option,
  isSelected,
  onSelect,
}) => {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <button
      onClick={onSelect}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        padding: 16,
        background: isSelected
          ? `${theme.colors.accent.primary}15`
          : isHovered
          ? theme.colors.surface.base
          : 'transparent',
        border: `2px solid ${
          isSelected
            ? theme.colors.accent.primary
            : isHovered
            ? theme.colors.border.default
            : 'transparent'
        }`,
        borderRadius: theme.borderRadius.lg,
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        textAlign: 'center',
        transition: 'all 0.15s ease',
      }}
    >
      <span
        style={{
          fontSize: 32,
          transform: isSelected || isHovered ? 'scale(1.1)' : 'scale(1)',
          transition: 'transform 0.15s ease',
        }}
      >
        {option.icon}
      </span>
      <span
        style={{
          fontSize: 14,
          fontWeight: 500,
          color: isSelected
            ? theme.colors.accent.primary
            : theme.colors.text.primary,
        }}
      >
        {option.label}
      </span>
    </button>
  );
};

// =============================================================================
// BUILDING STATE COMPONENT
// =============================================================================

const BuildingState: React.FC = () => {
  const [dots, setDots] = useState('');

  React.useEffect(() => {
    const interval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? '' : prev + '.'));
    }, 400);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      style={{
        padding: 60,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 20,
      }}
    >
      <div
        style={{
          width: 80,
          height: 80,
          borderRadius: '50%',
          background: `linear-gradient(135deg, ${theme.colors.accent.primary}20, ${theme.colors.accent.secondary}20)`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: 'buildingPulse 1s ease infinite',
        }}
      >
        <span style={{ fontSize: 40 }}>🔨</span>
      </div>
      <div
        style={{
          fontSize: 18,
          fontWeight: 500,
          color: theme.colors.text.primary,
        }}
      >
        Building your pipeline{dots}
      </div>
      <div
        style={{
          fontSize: 14,
          color: theme.colors.text.secondary,
        }}
      >
        Creating widgets and connections
      </div>

      <style>{`
        @keyframes buildingPulse {
          0%, 100% {
            transform: scale(1);
          }
          50% {
            transform: scale(1.1);
          }
        }
      `}</style>
    </div>
  );
};

// =============================================================================
// WIZARD PREVIEW COMPONENT
// =============================================================================

interface WizardPreviewProps {
  selections: Record<string, string>;
  customInputs: Record<string, string>;
}

export const WizardPreview: React.FC<WizardPreviewProps> = ({
  selections,
  customInputs,
}) => {
  const result = buildWizardResult(selections, customInputs, WIZARD_STEPS);

  return (
    <div
      style={{
        padding: 16,
        background: theme.colors.surface.base,
        borderRadius: theme.borderRadius.md,
        marginTop: 16,
      }}
    >
      <div
        style={{
          fontSize: 12,
          fontWeight: 600,
          color: theme.colors.text.muted,
          textTransform: 'uppercase',
          marginBottom: 12,
        }}
      >
        Preview
      </div>

      {/* Widgets */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 11, color: theme.colors.text.muted, marginBottom: 4 }}>
          Widgets:
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {result.preview.widgets.map((widget, i) => (
            <span
              key={i}
              style={{
                padding: '4px 8px',
                background: theme.colors.accent.primary + '20',
                borderRadius: 4,
                fontSize: 12,
                color: theme.colors.text.primary,
              }}
            >
              {widget}
            </span>
          ))}
        </div>
      </div>

      {/* Connections */}
      {result.preview.connections.length > 0 && (
        <div>
          <div style={{ fontSize: 11, color: theme.colors.text.muted, marginBottom: 4 }}>
            Connections:
          </div>
          <div style={{ fontSize: 12, color: theme.colors.text.secondary }}>
            {result.preview.connections.join(' → ')}
          </div>
        </div>
      )}
    </div>
  );
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function buildWizardResult(
  selections: Record<string, string>,
  customInputs: Record<string, string>,
  steps: WizardStep[]
): WizardResult {
  const widgets: string[] = [];
  const connections: string[] = [];
  const descriptionParts: string[] = [];

  steps.forEach((step) => {
    const selectedId = selections[step.id];
    const customValue = customInputs[step.id];

    if (customValue) {
      descriptionParts.push(customValue);
      widgets.push(`Custom: ${customValue.slice(0, 20)}...`);
    } else if (selectedId) {
      const option = step.options.find((o) => o.id === selectedId);
      if (option && option.technicalMapping) {
        descriptionParts.push(option.technicalMapping);
        widgets.push(option.label);
      }
    }
  });

  // Build connections based on widget order
  for (let i = 0; i < widgets.length - 1; i++) {
    if (widgets[i] && widgets[i + 1]) {
      connections.push(widgets[i]);
    }
  }
  if (widgets.length > 1) {
    connections.push(widgets[widgets.length - 1]);
  }

  return {
    selections,
    pipelineDescription: descriptionParts.join('. '),
    preview: {
      widgets: widgets.filter(Boolean),
      connections,
    },
  };
}

// =============================================================================
// QUICK WIZARD BUTTON
// =============================================================================

interface QuickWizardButtonProps {
  onClick: () => void;
}

export const QuickWizardButton: React.FC<QuickWizardButtonProps> = ({
  onClick,
}) => {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        padding: '12px 20px',
        background: `linear-gradient(135deg, ${theme.colors.accent.primary}, ${theme.colors.accent.secondary})`,
        border: 'none',
        borderRadius: theme.borderRadius.lg,
        color: '#fff',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        fontWeight: 500,
        fontSize: 14,
        boxShadow: isHovered
          ? `0 4px 20px ${theme.colors.accent.primary}40`
          : theme.shadows.md,
        transform: isHovered ? 'translateY(-2px)' : 'translateY(0)',
        transition: 'all 0.2s ease',
      }}
    >
      <span style={{ fontSize: 18 }}>🧙‍♂️</span>
      <span>Build with Wizard</span>
    </button>
  );
};

// =============================================================================
// EXPORTS
// =============================================================================

export { WIZARD_STEPS, buildWizardResult };
