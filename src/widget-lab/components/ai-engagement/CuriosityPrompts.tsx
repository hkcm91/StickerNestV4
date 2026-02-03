/**
 * CuriosityPrompts - "What's This?" Feature
 *
 * Provides contextual, jargon-free explanations for any element in Widget Lab.
 * Designed to make exploration feel safe and fun for non-technical users.
 */

import React, { useState, useCallback } from 'react';
import { theme } from '../../theme';
import type { CuriosityContext, CuriosityExplanation } from './types';

// =============================================================================
// EXPLANATION DATABASE
// =============================================================================

const EXPLANATIONS: Record<string, CuriosityExplanation> = {
  // Element types
  'widget': {
    simple: 'A widget is like a building block. Each one does something specific - like a button you can click, a timer that counts down, or a display that shows text.',
    suggestions: [
      'Try clicking on a widget to select it',
      'Drag widgets around to rearrange them',
      'Connect widgets together to make them work as a team',
    ],
    example: 'A "Counter" widget counts up every time you click it!',
    icon: '🧩',
  },
  'connection': {
    simple: 'A connection is a line that lets two widgets talk to each other. When one widget does something, it can tell the other widget about it.',
    suggestions: [
      'Click on a connection to see what data flows through it',
      'Delete connections you don\'t need anymore',
      'One widget can connect to many others',
    ],
    example: 'A Button → Display connection: when you click the button, the display shows "Clicked!"',
    icon: '🔗',
  },
  'port': {
    simple: 'A port is like a doorway on a widget. Data comes IN through input ports and goes OUT through output ports.',
    suggestions: [
      'Green dots are inputs (receiving data)',
      'Blue dots are outputs (sending data)',
      'Hover over a port to see what kind of data it handles',
    ],
    example: 'A color picker has an output port that sends the color you picked.',
    icon: '🚪',
  },
  'pipeline': {
    simple: 'A pipeline is a group of connected widgets that work together. Data flows through the pipeline like water through pipes!',
    suggestions: [
      'Click "Explain Pipeline" to see how data flows',
      'Try "Diagnose Issues" if something isn\'t working',
      'Save pipelines you like to reuse them later',
    ],
    example: 'Button → Timer → Sound = Click button, timer counts down, then plays a sound!',
    icon: '🔀',
  },

  // Specific widget types
  'widget-button': {
    simple: 'A button you can click! Every time you click it, it sends out a signal that other widgets can hear.',
    suggestions: [
      'Connect it to a display to show when it\'s clicked',
      'Connect it to a counter to count clicks',
      'Connect it to a timer to start a countdown',
    ],
    example: 'Button → Counter → Display = Click button, count goes up, display shows the count!',
    icon: '👆',
  },
  'widget-timer': {
    simple: 'A countdown timer! Set how long it should count, and it will send a signal when it reaches zero.',
    suggestions: [
      'Use a button to start/stop it',
      'Connect it to a sound to play when time\'s up',
      'Show the countdown on a display widget',
    ],
    example: 'Timer → Display shows "5... 4... 3... 2... 1... Done!"',
    icon: '⏱️',
  },
  'widget-display': {
    simple: 'A display that shows text or numbers! It listens for messages from other widgets and shows what they send.',
    suggestions: [
      'Connect any widget\'s output to see what it sends',
      'Great for debugging - see what data is flowing',
      'Customize the style to match your design',
    ],
    example: 'Color Picker → Display shows "Selected: #FF5733"',
    icon: '📺',
  },
  'widget-color-picker': {
    simple: 'Pick any color you want! The color you choose gets sent to other widgets that might need it.',
    suggestions: [
      'Connect to a shape to change its fill color',
      'Connect to a display to show the color code',
      'Use it to theme other widgets dynamically',
    ],
    example: 'Color Picker → Shape Widget changes the shape to your picked color!',
    icon: '🎨',
  },

  // UI Elements
  'panel-assistant': {
    simple: 'Your AI helper! Ask questions, get suggestions, and let it explain what\'s happening in your project.',
    suggestions: [
      'Ask "What does this widget do?"',
      'Say "Connect these widgets for me"',
      'Try "Explain my pipeline"',
    ],
    icon: '🤖',
  },
  'panel-library': {
    simple: 'All your widgets in one place! Browse, search, and drag widgets onto your canvas.',
    suggestions: [
      'Search by name to find specific widgets',
      'Filter by category to narrow down options',
      'Click the star to save favorites',
    ],
    icon: '📚',
  },
  'button-generate': {
    simple: 'Creates a new widget based on your description. Just tell the AI what you want!',
    suggestions: [
      'Be specific: "A red button that says Submit"',
      'Describe behavior: "A timer that counts down from 10"',
      'Include interactions: "A card that flips when clicked"',
    ],
    example: '"A progress bar that fills up slowly" → AI creates exactly that!',
    icon: '✨',
  },
  'button-connect': {
    simple: 'Automatically connects the widgets you\'ve selected. The AI figures out the best way to wire them together!',
    suggestions: [
      'Select 2+ widgets first by clicking them',
      'The AI will suggest which ports to connect',
      'You can always adjust connections afterward',
    ],
    icon: '🔌',
  },

  // Concepts
  'concept-input': {
    simple: 'An input is where a widget receives information. Like an ear that listens for messages!',
    suggestions: [
      'Green circles on widgets show inputs',
      'One input can receive from multiple outputs',
      'Inputs have types - numbers, text, colors, etc.',
    ],
    icon: '📥',
  },
  'concept-output': {
    simple: 'An output is where a widget sends information. Like a mouth that speaks to others!',
    suggestions: [
      'Blue circles on widgets show outputs',
      'One output can send to multiple inputs',
      'Outputs fire when something happens in the widget',
    ],
    icon: '📤',
  },
};

// =============================================================================
// CURIOSITY BUTTON COMPONENT
// =============================================================================

interface CuriosityButtonProps {
  /** What to explain when clicked */
  context: CuriosityContext;
  /** Size variant */
  size?: 'small' | 'medium' | 'large';
  /** Custom position offset */
  offset?: { x?: number; y?: number };
  /** Called when explanation is shown */
  onExplain?: (explanation: CuriosityExplanation) => void;
}

export const CuriosityButton: React.FC<CuriosityButtonProps> = ({
  context,
  size = 'small',
  offset,
  onExplain,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [showPopover, setShowPopover] = useState(false);

  const getExplanation = useCallback((): CuriosityExplanation => {
    // Try specific element key first
    const specificKey = context.elementId
      ? `${context.elementType}-${context.elementId}`
      : context.elementType;

    if (EXPLANATIONS[specificKey]) {
      return EXPLANATIONS[specificKey];
    }

    // Fall back to element type
    if (EXPLANATIONS[context.elementType]) {
      return EXPLANATIONS[context.elementType];
    }

    // Generate a generic explanation
    return {
      simple: `This is a ${context.elementName || context.elementType}. Click around to see what it does!`,
      icon: '❓',
    };
  }, [context]);

  const handleClick = useCallback(() => {
    setShowPopover(!showPopover);
    if (!showPopover) {
      const explanation = getExplanation();
      onExplain?.(explanation);
    }
  }, [showPopover, getExplanation, onExplain]);

  const sizeStyles = {
    small: { width: 16, height: 16, fontSize: 10 },
    medium: { width: 20, height: 20, fontSize: 12 },
    large: { width: 24, height: 24, fontSize: 14 },
  };

  const explanation = getExplanation();

  return (
    <div
      style={{
        position: 'relative',
        display: 'inline-flex',
        ...(offset && {
          transform: `translate(${offset.x || 0}px, ${offset.y || 0}px)`,
        }),
      }}
    >
      {/* The "?" button */}
      <button
        onClick={handleClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{
          ...sizeStyles[size],
          borderRadius: '50%',
          border: 'none',
          background: isHovered
            ? theme.colors.accent.primary
            : theme.colors.surface.elevated,
          color: isHovered ? '#fff' : theme.colors.text.secondary,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 600,
          transition: 'all 0.15s ease',
          boxShadow: isHovered
            ? `0 2px 8px ${theme.colors.accent.primary}40`
            : 'none',
        }}
        title="What's this?"
        aria-label={`Learn about ${context.elementName || context.elementType}`}
      >
        ?
      </button>

      {/* Explanation popover */}
      {showPopover && (
        <CuriosityPopover
          explanation={explanation}
          onClose={() => setShowPopover(false)}
        />
      )}
    </div>
  );
};

// =============================================================================
// CURIOSITY POPOVER
// =============================================================================

interface CuriosityPopoverProps {
  explanation: CuriosityExplanation;
  onClose: () => void;
}

const CuriosityPopover: React.FC<CuriosityPopoverProps> = ({
  explanation,
  onClose,
}) => {
  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 999,
        }}
      />

      {/* Popover */}
      <div
        style={{
          position: 'absolute',
          top: '100%',
          left: '50%',
          transform: 'translateX(-50%)',
          marginTop: 8,
          width: 280,
          background: theme.colors.surface.elevated,
          borderRadius: theme.borderRadius.lg,
          boxShadow: theme.shadows.lg,
          border: `1px solid ${theme.colors.border.subtle}`,
          zIndex: 1000,
          overflow: 'hidden',
          animation: 'curiosityFadeIn 0.2s ease',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '12px 16px',
            background: `linear-gradient(135deg, ${theme.colors.accent.primary}15, ${theme.colors.accent.secondary}15)`,
            borderBottom: `1px solid ${theme.colors.border.subtle}`,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span style={{ fontSize: 20 }}>{explanation.icon || '💡'}</span>
          <span
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: theme.colors.text.primary,
            }}
          >
            Here's what this does
          </span>
          <button
            onClick={onClose}
            style={{
              marginLeft: 'auto',
              background: 'none',
              border: 'none',
              color: theme.colors.text.muted,
              cursor: 'pointer',
              padding: 4,
              borderRadius: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: 16 }}>
          {/* Simple explanation */}
          <p
            style={{
              margin: 0,
              fontSize: 13,
              lineHeight: 1.5,
              color: theme.colors.text.primary,
            }}
          >
            {explanation.simple}
          </p>

          {/* Example */}
          {explanation.example && (
            <div
              style={{
                marginTop: 12,
                padding: 10,
                background: theme.colors.surface.base,
                borderRadius: theme.borderRadius.md,
                borderLeft: `3px solid ${theme.colors.accent.primary}`,
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: theme.colors.text.muted,
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                Example
              </span>
              <p
                style={{
                  margin: '4px 0 0',
                  fontSize: 12,
                  color: theme.colors.text.secondary,
                  fontStyle: 'italic',
                }}
              >
                {explanation.example}
              </p>
            </div>
          )}

          {/* Suggestions */}
          {explanation.suggestions && explanation.suggestions.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: theme.colors.text.muted,
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                Try this
              </span>
              <ul
                style={{
                  margin: '6px 0 0',
                  padding: '0 0 0 16px',
                  fontSize: 12,
                  color: theme.colors.text.secondary,
                  lineHeight: 1.6,
                }}
              >
                {explanation.suggestions.map((suggestion, i) => (
                  <li key={i}>{suggestion}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Animation styles */}
      <style>{`
        @keyframes curiosityFadeIn {
          from {
            opacity: 0;
            transform: translateX(-50%) translateY(-4px);
          }
          to {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
          }
        }
      `}</style>
    </>
  );
};

// =============================================================================
// INLINE CURIOSITY TRIGGER
// =============================================================================

interface InlineCuriosityProps {
  /** Text to display */
  children: React.ReactNode;
  /** What to explain */
  context: CuriosityContext;
  /** Visual style */
  variant?: 'underline' | 'highlight' | 'icon';
}

/**
 * Wraps text with a curiosity trigger - clicking shows an explanation
 */
export const InlineCuriosity: React.FC<InlineCuriosityProps> = ({
  children,
  context,
  variant = 'underline',
}) => {
  const [showPopover, setShowPopover] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const explanation = EXPLANATIONS[context.elementType] || {
    simple: `This is ${context.elementName || 'an element'}`,
    icon: '❓',
  };

  const variantStyles = {
    underline: {
      borderBottom: `1px dashed ${theme.colors.accent.primary}`,
      cursor: 'help',
    },
    highlight: {
      background: isHovered
        ? `${theme.colors.accent.primary}20`
        : `${theme.colors.accent.primary}10`,
      padding: '1px 4px',
      borderRadius: 3,
      cursor: 'help',
    },
    icon: {},
  };

  return (
    <span
      style={{
        position: 'relative',
        display: 'inline',
        ...variantStyles[variant],
        transition: 'all 0.15s ease',
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={() => setShowPopover(true)}
    >
      {children}
      {variant === 'icon' && (
        <span style={{ marginLeft: 2, fontSize: '0.8em', opacity: 0.7 }}>❓</span>
      )}
      {showPopover && (
        <CuriosityPopover
          explanation={explanation}
          onClose={() => setShowPopover(false)}
        />
      )}
    </span>
  );
};

// =============================================================================
// CURIOSITY PROVIDER - Context for managing explanations
// =============================================================================

interface CuriosityContextValue {
  /** Show explanation for an element */
  explain: (context: CuriosityContext) => void;
  /** Get explanation without showing UI */
  getExplanation: (context: CuriosityContext) => CuriosityExplanation;
  /** Currently shown explanation */
  currentExplanation: CuriosityExplanation | null;
  /** Close any open explanation */
  closeExplanation: () => void;
}

const CuriosityContext = React.createContext<CuriosityContextValue | null>(null);

export const CuriosityProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [currentExplanation, setCurrentExplanation] =
    useState<CuriosityExplanation | null>(null);

  const getExplanation = useCallback(
    (context: CuriosityContext): CuriosityExplanation => {
      const specificKey = context.elementId
        ? `${context.elementType}-${context.elementId}`
        : context.elementType;

      return (
        EXPLANATIONS[specificKey] ||
        EXPLANATIONS[context.elementType] || {
          simple: `This is ${context.elementName || context.elementType}`,
          icon: '❓',
        }
      );
    },
    []
  );

  const explain = useCallback(
    (context: CuriosityContext) => {
      setCurrentExplanation(getExplanation(context));
    },
    [getExplanation]
  );

  const closeExplanation = useCallback(() => {
    setCurrentExplanation(null);
  }, []);

  return (
    <CuriosityContext.Provider
      value={{
        explain,
        getExplanation,
        currentExplanation,
        closeExplanation,
      }}
    >
      {children}
    </CuriosityContext.Provider>
  );
};

export const useCuriosity = (): CuriosityContextValue => {
  const context = React.useContext(CuriosityContext);
  if (!context) {
    throw new Error('useCuriosity must be used within a CuriosityProvider');
  }
  return context;
};

// =============================================================================
// EXPORTS
// =============================================================================

export { EXPLANATIONS };
