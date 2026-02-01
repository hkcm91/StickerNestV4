/**
 * StickerNest Widget Lab - Inspector Panel
 *
 * Tabbed property editor for selected items with:
 * - UI Layer properties
 * - State fields with validation
 * - Bindings configuration
 * - Events and Outputs
 */

import React, { useState, useMemo } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { WidgetLabSession, InspectorTab } from '../../../types/widgetLabExtended';
import type { WidgetInstance } from '../../../types/domain';

// =============================================================================
// TYPES
// =============================================================================

export interface LabInspectorProps {
  session: WidgetLabSession;
  widgetsMap: Map<string, WidgetInstance> | null;
  selectedIds: Set<string>;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const LabInspector: React.FC<LabInspectorProps> = ({
  session,
  widgetsMap,
  selectedIds,
}) => {
  const [activeTab, setActiveTab] = useState('state');

  // Get selected widget
  const selectedWidget = useMemo(() => {
    if (!widgetsMap || selectedIds.size === 0) return null;
    const id = Array.from(selectedIds)[0];
    return widgetsMap.get(id) || null;
  }, [widgetsMap, selectedIds]);

  const widgetName = selectedWidget?.name ||
    selectedWidget?.widgetDefId?.split('/').pop() ||
    'Widget';

  const tabs: InspectorTab[] = [
    { id: 'ui', label: 'UI Layer', icon: 'layout' },
    { id: 'state', label: 'State', icon: 'database' },
    { id: 'bindings', label: 'Bindings', icon: 'link' },
    { id: 'outputs', label: 'Outputs', icon: 'share2' },
  ];

  if (!selectedWidget) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        padding: 32,
        color: theme.text.tertiary,
        textAlign: 'center',
      }}>
        <SNIcon name="mousePointer" size="lg" style={{ marginBottom: 12 }} />
        <p style={{ margin: 0, fontSize: 13 }}>
          Select a widget to inspect
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div style={{
        padding: '12px 16px',
        borderBottom: `1px solid ${theme.border}`,
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 12,
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 28,
            height: 28,
            borderRadius: 6,
            background: theme.accentPurpleMuted,
          }}>
            <SNIcon name="widget" size="sm" />
          </div>
          <div>
            <div style={{
              fontSize: 14,
              fontWeight: 600,
              color: theme.text.primary,
            }}>
              Sticker: {widgetName}
            </div>
          </div>
        </div>

        {/* Mode Toggle */}
        <button
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            padding: '8px 16px',
            background: theme.accentPurple,
            border: 'none',
            borderRadius: 6,
            color: 'white',
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Inspect Mode
        </button>
      </div>

      {/* Tabs */}
      <div style={{
        display: 'flex',
        padding: '0 8px',
        borderBottom: `1px solid ${theme.border}`,
        overflowX: 'auto',
      }}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              padding: '10px 12px',
              background: 'transparent',
              border: 'none',
              borderBottom: activeTab === tab.id
                ? `2px solid ${theme.accentPurple}`
                : '2px solid transparent',
              color: activeTab === tab.id ? theme.text.primary : theme.text.tertiary,
              fontSize: 11,
              fontWeight: 500,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.15s',
            }}
          >
            <SNIcon name={tab.icon as any} size="xs" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflow: 'auto', padding: 12 }}>
        {activeTab === 'state' && (
          <StateTabContent session={session} widget={selectedWidget} />
        )}
        {activeTab === 'bindings' && (
          <BindingsTabContent />
        )}
        {activeTab === 'ui' && (
          <UILayerTabContent widget={selectedWidget} />
        )}
        {activeTab === 'outputs' && (
          <OutputsTabContent />
        )}
      </div>

      {/* Debug Mode Toggle */}
      <div style={{
        padding: 12,
        borderTop: `1px solid ${theme.border}`,
      }}>
        <label style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          cursor: 'pointer',
        }}>
          <input
            type="checkbox"
            checked={session.debugMode}
            readOnly
            style={{
              width: 16,
              height: 16,
              accentColor: theme.accentPurple,
            }}
          />
          <span style={{ fontSize: 12, color: theme.text.secondary }}>
            Debug Mode
          </span>
        </label>
      </div>
    </div>
  );
};

// =============================================================================
// TAB CONTENT COMPONENTS
// =============================================================================

interface StateTabContentProps {
  session: WidgetLabSession;
  widget: WidgetInstance;
}

const StateTabContent: React.FC<StateTabContentProps> = ({ session, widget }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Calendar Section */}
      <CollapsibleSection title="Calendar" icon="calendar" defaultExpanded>
        {/* Calendar Date Field */}
        <div style={{ marginBottom: 12 }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            marginBottom: 8,
            fontSize: 11,
            color: theme.text.tertiary,
          }}>
            <SNIcon name="hash" size="xs" />
            I Layer
          </div>

          <FieldRow label="Calendar Date">
            <select
              style={{
                flex: 1,
                padding: '6px 10px',
                background: theme.bg.tertiary,
                border: `1px solid ${theme.border}`,
                borderRadius: 6,
                color: theme.text.primary,
                fontSize: 12,
              }}
              defaultValue="april-30"
            >
              <option value="april-30">April 30</option>
              <option value="april-24">April 24</option>
            </select>
          </FieldRow>

          {/* Error Alert */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            padding: 10,
            marginTop: 8,
            background: 'rgba(239, 68, 68, 0.1)',
            border: `1px solid rgba(239, 68, 68, 0.3)`,
            borderRadius: 8,
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              color: theme.error,
              fontSize: 12,
              fontWeight: 500,
            }}>
              <SNIcon name="alertTriangle" size="sm" />
              Invalid Date!
            </div>
            <p style={{
              margin: 0,
              fontSize: 11,
              color: theme.text.tertiary,
            }}>
              Error: Date value is in invalid format.
            </p>
          </div>

          <FieldRow label="Reminder Date" style={{ marginTop: 12 }}>
            <select
              style={{
                flex: 1,
                padding: '6px 10px',
                background: theme.bg.tertiary,
                border: `1px solid ${theme.border}`,
                borderRadius: 6,
                color: theme.text.primary,
                fontSize: 12,
              }}
              defaultValue="april-24"
            >
              <option value="april-24">April 24</option>
              <option value="april-30">April 30</option>
            </select>
          </FieldRow>
        </div>
      </CollapsibleSection>

      {/* Events Section */}
      <CollapsibleSection title="Events" icon="zap" defaultExpanded>
        <div style={{
          padding: 10,
          background: theme.bg.tertiary,
          borderRadius: 8,
          marginBottom: 8,
        }}>
          <div style={{
            fontSize: 12,
            fontWeight: 500,
            color: theme.text.primary,
            marginBottom: 8,
          }}>
            Reminder Date
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 8px',
            background: theme.bg.secondary,
            borderRadius: 6,
            marginBottom: 8,
          }}>
            <SNIcon name="chevronRight" size="xs" />
            <span style={{ fontSize: 11, color: theme.text.secondary }}>
              Display Date
            </span>
          </div>

          {/* Date Badge with Error */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 10,
            background: 'linear-gradient(135deg, #d4a574 0%, #c4956a 100%)',
            borderRadius: 8,
          }}>
            <span style={{
              fontSize: 14,
              fontWeight: 600,
              color: '#1a1a2e',
            }}>
              April 30
            </span>
            <div style={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: theme.error,
            }} />
          </div>
          <p style={{
            margin: '8px 0 0',
            fontSize: 10,
            color: theme.text.tertiary,
          }}>
            Error: Date value is in invalid format.
          </p>
        </div>

        <div style={{
          padding: 10,
          background: theme.bg.tertiary,
          borderRadius: 8,
        }}>
          <div style={{
            fontSize: 12,
            fontWeight: 500,
            color: theme.text.primary,
            marginBottom: 4,
          }}>
            Reminder Date
          </div>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 11,
            color: theme.text.secondary,
          }}>
            <SNIcon name="arrowDown" size="xs" />
            April 24
          </div>
        </div>
      </CollapsibleSection>
    </div>
  );
};

const BindingsTabContent: React.FC = () => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <CollapsibleSection title="Bindings" icon="link" defaultExpanded>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: 10,
          background: theme.bg.tertiary,
          borderRadius: 8,
        }}>
          <span style={{ fontSize: 12, color: theme.text.secondary }}>
            Display Date
          </span>
          <span style={{ color: theme.text.tertiary }}>-</span>
          <span style={{ fontSize: 12, color: theme.text.primary }}>
            Calendar Date
          </span>
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Events" icon="zap" defaultExpanded>
        <div style={{
          padding: 10,
          background: theme.bg.tertiary,
          borderRadius: 8,
          marginBottom: 8,
        }}>
          <div style={{
            fontSize: 12,
            fontWeight: 500,
            color: theme.text.primary,
            marginBottom: 8,
          }}>
            Cuttider Alert
          </div>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}>
            <SNIcon name="chevronDown" size="xs" />
            <span style={{ fontSize: 11, color: theme.text.tertiary }}>
              Trigger
            </span>
            <span style={{
              marginLeft: 'auto',
              padding: '2px 8px',
              background: theme.bg.secondary,
              borderRadius: 4,
              fontSize: 11,
              color: theme.text.secondary,
            }}>
              Calendar Date
            </span>
          </div>
        </div>

        <div style={{
          padding: 10,
          background: theme.bg.tertiary,
          borderRadius: 8,
        }}>
          <div style={{
            fontSize: 12,
            fontWeight: 500,
            color: theme.text.primary,
            marginBottom: 8,
          }}>
            Reminder Alert
          </div>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            marginBottom: 4,
          }}>
            <input type="checkbox" defaultChecked style={{ accentColor: theme.error }} />
            <span style={{ fontSize: 11, color: theme.text.tertiary }}>
              30:0s is before
            </span>
          </div>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}>
            <input type="checkbox" defaultChecked style={{ accentColor: theme.success }} />
            <span style={{ fontSize: 11, color: theme.text.tertiary }}>
              Mins before Reminder Date
            </span>
          </div>
        </div>
      </CollapsibleSection>
    </div>
  );
};

interface UILayerTabContentProps {
  widget: WidgetInstance;
}

const UILayerTabContent: React.FC<UILayerTabContentProps> = ({ widget }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <CollapsibleSection title="Visual" icon="eye" defaultExpanded>
        <FieldRow label="Opacity">
          <input
            type="range"
            min="0"
            max="100"
            defaultValue="100"
            style={{ flex: 1 }}
          />
          <span style={{ fontSize: 11, color: theme.text.tertiary, width: 32 }}>
            100%
          </span>
        </FieldRow>
        <FieldRow label="Visible">
          <input type="checkbox" defaultChecked />
        </FieldRow>
        <FieldRow label="Locked">
          <input type="checkbox" />
        </FieldRow>
      </CollapsibleSection>

      <CollapsibleSection title="Transform" icon="move" defaultExpanded>
        <FieldRow label="Position">
          <input
            type="number"
            defaultValue={widget.x || 0}
            style={{
              width: 60,
              padding: '4px 8px',
              background: theme.bg.tertiary,
              border: `1px solid ${theme.border}`,
              borderRadius: 4,
              color: theme.text.primary,
              fontSize: 11,
            }}
          />
          <input
            type="number"
            defaultValue={widget.y || 0}
            style={{
              width: 60,
              padding: '4px 8px',
              background: theme.bg.tertiary,
              border: `1px solid ${theme.border}`,
              borderRadius: 4,
              color: theme.text.primary,
              fontSize: 11,
            }}
          />
        </FieldRow>
        <FieldRow label="Size">
          <input
            type="number"
            defaultValue={widget.width || 200}
            style={{
              width: 60,
              padding: '4px 8px',
              background: theme.bg.tertiary,
              border: `1px solid ${theme.border}`,
              borderRadius: 4,
              color: theme.text.primary,
              fontSize: 11,
            }}
          />
          <input
            type="number"
            defaultValue={widget.height || 200}
            style={{
              width: 60,
              padding: '4px 8px',
              background: theme.bg.tertiary,
              border: `1px solid ${theme.border}`,
              borderRadius: 4,
              color: theme.text.primary,
              fontSize: 11,
            }}
          />
        </FieldRow>
      </CollapsibleSection>
    </div>
  );
};

const OutputsTabContent: React.FC = () => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <CollapsibleSection title="Outputs" icon="share2" defaultExpanded>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: 10,
          background: theme.bg.tertiary,
          borderRadius: 8,
          marginBottom: 8,
        }}>
          <span style={{ flex: 1, fontSize: 12, color: theme.text.secondary }}>
            Use do on alert message
          </span>
          <button style={{
            padding: '4px 8px',
            background: theme.bg.secondary,
            border: `1px solid ${theme.border}`,
            borderRadius: 4,
            color: theme.text.tertiary,
            fontSize: 10,
            cursor: 'pointer',
          }}>
            Configure
          </button>
        </div>
      </CollapsibleSection>
    </div>
  );
};

// =============================================================================
// HELPER COMPONENTS
// =============================================================================

interface CollapsibleSectionProps {
  title: string;
  icon: string;
  defaultExpanded?: boolean;
  children: React.ReactNode;
}

const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  title,
  icon,
  defaultExpanded = false,
  children,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div style={{
      background: theme.bg.secondary,
      border: `1px solid ${theme.border}`,
      borderRadius: 8,
      overflow: 'hidden',
    }}>
      <button
        onClick={() => setExpanded(!expanded)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          width: '100%',
          padding: '10px 12px',
          background: 'transparent',
          border: 'none',
          color: theme.text.primary,
          fontSize: 12,
          fontWeight: 500,
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <SNIcon
          name="chevronDown"
          size="xs"
          style={{
            transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)',
            transition: 'transform 0.15s',
          }}
        />
        <SNIcon name={icon as any} size="sm" />
        {title}
      </button>
      {expanded && (
        <div style={{
          padding: '0 12px 12px',
        }}>
          {children}
        </div>
      )}
    </div>
  );
};

interface FieldRowProps {
  label: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}

const FieldRow: React.FC<FieldRowProps> = ({ label, children, style }) => (
  <div style={{
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
    ...style,
  }}>
    <span style={{
      width: 80,
      fontSize: 11,
      color: theme.text.tertiary,
    }}>
      {label}
    </span>
    {children}
  </div>
);

export default LabInspector;
