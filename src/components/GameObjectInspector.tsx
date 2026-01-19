/**
 * StickerNest v2 - GameObject Inspector Panel
 *
 * Inspector panel for viewing and editing GameObject properties and components.
 * Similar to Unity's Inspector panel - shows transform, components, and allows
 * adding/removing components from selected GameObjects.
 */

import React, { useState, useCallback, useMemo } from 'react';
import { useGameObjectStore } from '../state/useGameObjectStore';
import { SNIcon } from '../shared-ui/SNIcon';
import { SNIconButton } from '../shared-ui/SNIconButton';
import { ComponentRegistry } from '../gameObjects/Component';
import type { IGameObject, IComponent, ComponentMetadata } from '../types/gameObject';
import type { Transform } from '../types/transform';
import { isTransform3D } from '../types/transform';
import { useViewport, useSafeArea, useScrollLock } from '../hooks/useResponsive';

// ============================================================================
// TYPES
// ============================================================================

interface GameObjectInspectorProps {
  isOpen: boolean;
  onClose: () => void;
}

// ============================================================================
// COMPONENT
// ============================================================================

export const GameObjectInspector: React.FC<GameObjectInspectorProps> = ({
  isOpen,
  onClose,
}) => {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['transform', 'tags', 'components'])
  );
  const [showAddComponent, setShowAddComponent] = useState(false);

  // Responsive
  const { isMobile, isTablet } = useViewport();
  const safeArea = useSafeArea();
  const useMobileLayout = isMobile || isTablet;

  useScrollLock(isOpen && useMobileLayout);

  // Store access
  const selectedIds = useGameObjectStore((s) => Array.from(s.selectedIds));
  const get = useGameObjectStore((s) => s.get);
  const lastUpdate = useGameObjectStore((s) => s.lastUpdate);

  // Get selected GameObjects
  const selectedObjects = useMemo(() => {
    return selectedIds
      .map((id) => get(id))
      .filter((go): go is IGameObject => go !== null);
  }, [selectedIds, get, lastUpdate]);

  const selectedObject = selectedObjects.length === 1 ? selectedObjects[0] : null;

  // Toggle section
  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };

  // Render transform section
  const renderTransformSection = (transform: Transform) => {
    const is3D = isTransform3D(transform);
    const position = transform.position;
    const rotation = is3D ? transform.rotation : { x: 0, y: 0, z: transform.rotation };
    const scale = is3D
      ? transform.scale
      : { x: transform.scale.x, y: transform.scale.y, z: 1 };

    return (
      <div style={{ padding: '8px 0' }}>
        {/* Position */}
        <div style={{ marginBottom: 8 }}>
          <label style={{ fontSize: 10, color: 'var(--sn-text-tertiary)', display: 'block', marginBottom: 4 }}>
            Position
          </label>
          <div style={{ display: 'flex', gap: 4 }}>
            <TransformInput label="X" value={position.x} readOnly />
            <TransformInput label="Y" value={position.y} readOnly />
            {is3D && <TransformInput label="Z" value={(position as { x: number; y: number; z: number }).z} readOnly />}
          </div>
        </div>

        {/* Rotation */}
        <div style={{ marginBottom: 8 }}>
          <label style={{ fontSize: 10, color: 'var(--sn-text-tertiary)', display: 'block', marginBottom: 4 }}>
            Rotation
          </label>
          <div style={{ display: 'flex', gap: 4 }}>
            {is3D ? (
              <>
                <TransformInput label="X" value={rotation.x} readOnly />
                <TransformInput label="Y" value={rotation.y} readOnly />
                <TransformInput label="Z" value={rotation.z} readOnly />
              </>
            ) : (
              <TransformInput label="°" value={typeof transform.rotation === 'number' ? transform.rotation : 0} readOnly />
            )}
          </div>
        </div>

        {/* Scale */}
        <div>
          <label style={{ fontSize: 10, color: 'var(--sn-text-tertiary)', display: 'block', marginBottom: 4 }}>
            Scale
          </label>
          <div style={{ display: 'flex', gap: 4 }}>
            <TransformInput label="X" value={scale.x} readOnly />
            <TransformInput label="Y" value={scale.y} readOnly />
            {is3D && <TransformInput label="Z" value={scale.z} readOnly />}
          </div>
        </div>
      </div>
    );
  };

  // Render component item
  const renderComponent = (component: IComponent) => {
    const metadata = ComponentRegistry.getInstance().get(component.type);

    return (
      <div
        key={component.id}
        style={{
          padding: '8px 10px',
          marginBottom: 4,
          background: 'var(--sn-glass-bg-light)',
          borderRadius: 'var(--sn-radius-md)',
          border: '1px solid var(--sn-border-secondary)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ color: getCategoryColor(metadata?.category ?? 'default') }}>
              <SNIcon name={getCategoryIcon(metadata?.category ?? 'default')} size="sm" />
            </span>
            <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--sn-text-primary)' }}>
              {metadata?.displayName ?? component.type}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <input
              type="checkbox"
              checked={component.enabled}
              onChange={() => {
                // Toggle component enabled
                component.enabled = !component.enabled;
              }}
              style={{ cursor: 'pointer' }}
            />
            <SNIconButton
              icon="moreVertical"
              variant="ghost"
              size="sm"
              tooltip="Options"
              onClick={() => {}}
            />
          </div>
        </div>
        {metadata?.description && (
          <p style={{ fontSize: 9, color: 'var(--sn-text-tertiary)', margin: '4px 0 0' }}>
            {metadata.description}
          </p>
        )}

        {/* Component properties - simplified for now */}
        <div style={{ marginTop: 8 }}>
          {Object.entries(component)
            .filter(([key]) => !['id', 'type', 'name', 'enabled', 'gameObject'].includes(key))
            .slice(0, 5) // Limit displayed properties
            .map(([key, value]) => (
              <div
                key={key}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 10,
                  padding: '2px 0',
                  borderBottom: '1px solid var(--sn-border-secondary)',
                }}
              >
                <span style={{ color: 'var(--sn-text-secondary)' }}>{key}</span>
                <span style={{ color: 'var(--sn-text-tertiary)' }}>
                  {formatValue(value)}
                </span>
              </div>
            ))}
        </div>
      </div>
    );
  };

  // Render add component menu
  const renderAddComponentMenu = () => {
    const registry = ComponentRegistry.getInstance();
    const allMetadata = registry.getAll();
    const grouped: Record<string, Array<{ type: string; metadata: ComponentMetadata | null }>> = {};

    allMetadata.forEach((metadata) => {
      const category = metadata?.category ?? 'misc';
      if (!grouped[category]) grouped[category] = [];
      grouped[category].push({ type: metadata.type, metadata });
    });

    return (
      <div
        style={{
          position: 'absolute',
          top: '100%',
          left: 0,
          right: 0,
          background: 'var(--sn-glass-bg-heavy)',
          border: '1px solid var(--sn-border-primary)',
          borderRadius: 'var(--sn-radius-md)',
          boxShadow: 'var(--sn-shadow-lg)',
          maxHeight: 300,
          overflowY: 'auto',
          zIndex: 10,
        }}
      >
        {Object.entries(grouped).map(([category, components]) => (
          <div key={category}>
            <div
              style={{
                padding: '6px 10px',
                fontSize: 9,
                fontWeight: 600,
                color: 'var(--sn-text-tertiary)',
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
                background: 'var(--sn-glass-bg-light)',
                borderBottom: '1px solid var(--sn-border-secondary)',
              }}
            >
              {category}
            </div>
            {components.map(({ type, metadata }) => (
              <button
                key={type}
                onClick={() => {
                  // TODO: Add component to selected GameObject
                  setShowAddComponent(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  width: '100%',
                  padding: '8px 12px',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <span style={{ color: getCategoryColor(category) }}>
                  <SNIcon name={getCategoryIcon(category)} size="sm" />
                </span>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--sn-text-primary)' }}>
                    {metadata?.displayName ?? type}
                  </div>
                  {metadata?.description && (
                    <div style={{ fontSize: 9, color: 'var(--sn-text-tertiary)' }}>
                      {metadata.description}
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
        ))}
      </div>
    );
  };

  if (!isOpen) return null;

  const panelStyle: React.CSSProperties = useMobileLayout
    ? {
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        maxHeight: '70vh',
        width: '100%',
        backgroundColor: 'var(--sn-glass-bg-heavy)',
        borderRadius: '16px 16px 0 0',
        boxShadow: 'var(--sn-shadow-lg)',
        zIndex: 1001,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        backdropFilter: 'blur(var(--sn-glass-blur-lg))',
        WebkitBackdropFilter: 'blur(var(--sn-glass-blur-lg))',
        border: '1px solid var(--sn-glass-border)',
        borderBottom: 'none',
        paddingBottom: safeArea.bottom || 0,
      }
    : {
        position: 'fixed',
        top: 60,
        right: 16,
        width: 300,
        maxHeight: 'calc(100vh - 120px)',
        backgroundColor: 'var(--sn-glass-bg)',
        borderRadius: 'var(--sn-radius-xl)',
        boxShadow: 'var(--sn-shadow-lg)',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        backdropFilter: 'blur(var(--sn-glass-blur))',
        WebkitBackdropFilter: 'blur(var(--sn-glass-blur))',
        border: '1px solid var(--sn-glass-border)',
      };

  return (
    <>
      {useMobileLayout && (
        <div
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'var(--sn-bg-overlay)',
            zIndex: 1000,
          }}
        />
      )}
      <div
        className={useMobileLayout ? 'sn-panel-enter-up' : 'sn-panel-enter-fade'}
        style={panelStyle}
      >
        {/* Mobile drag handle */}
        {useMobileLayout && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0 4px' }}>
            <div
              style={{
                width: 36,
                height: 4,
                background: 'var(--sn-border-primary)',
                borderRadius: 2,
              }}
            />
          </div>
        )}

        {/* Header */}
        <div
          style={{
            padding: '10px 14px',
            borderBottom: '1px solid var(--sn-border-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--sn-glass-bg-light)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <SNIcon name="sliders" size="sm" />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--sn-text-primary)' }}>
              Inspector
            </span>
          </div>
          <SNIconButton
            icon="close"
            variant="ghost"
            size="sm"
            tooltip="Close"
            onClick={onClose}
          />
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 12px' }}>
          {selectedObjects.length === 0 ? (
            <div
              style={{
                padding: 24,
                textAlign: 'center',
                color: 'var(--sn-text-tertiary)',
              }}
            >
              <SNIcon name="widget" size="xl" />
              <p style={{ fontSize: 11, marginTop: 8 }}>No object selected</p>
              <p style={{ fontSize: 10, opacity: 0.7 }}>
                Select an object to view its properties
              </p>
            </div>
          ) : selectedObjects.length > 1 ? (
            <div
              style={{
                padding: 24,
                textAlign: 'center',
                color: 'var(--sn-text-tertiary)',
              }}
            >
              <SNIcon name="users" size="xl" />
              <p style={{ fontSize: 11, marginTop: 8 }}>
                {selectedObjects.length} objects selected
              </p>
              <p style={{ fontSize: 10, opacity: 0.7 }}>
                Multi-object editing not yet supported
              </p>
            </div>
          ) : selectedObject ? (
            <>
              {/* Object header */}
              <div
                style={{
                  padding: '8px 10px',
                  marginBottom: 8,
                  background: 'var(--sn-glass-bg-light)',
                  borderRadius: 'var(--sn-radius-md)',
                  border: '1px solid var(--sn-border-primary)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <SNIcon name="widget" size="md" />
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: 'var(--sn-text-primary)',
                      }}
                    >
                      {selectedObject.name}
                    </div>
                    <div
                      style={{
                        fontSize: 9,
                        color: 'var(--sn-text-tertiary)',
                        fontFamily: 'monospace',
                      }}
                    >
                      {selectedObject.id.slice(0, 16)}...
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={selectedObject.enabled}
                    onChange={() => {
                      selectedObject.enabled = !selectedObject.enabled;
                    }}
                    title="Enabled"
                  />
                </div>
              </div>

              {/* Transform Section */}
              <CollapsibleSection
                title="Transform"
                icon="move"
                expanded={expandedSections.has('transform')}
                onToggle={() => toggleSection('transform')}
              >
                {renderTransformSection(selectedObject.worldTransform)}
              </CollapsibleSection>

              {/* Tags Section */}
              <CollapsibleSection
                title="Tags"
                icon="flag"
                expanded={expandedSections.has('tags')}
                onToggle={() => toggleSection('tags')}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, padding: '8px 0' }}>
                  {Array.from(selectedObject.tags).map((tag) => (
                    <span
                      key={tag}
                      style={{
                        padding: '2px 8px',
                        fontSize: 10,
                        background: 'var(--sn-accent-primary-20)',
                        color: 'var(--sn-accent-primary)',
                        borderRadius: 'var(--sn-radius-full)',
                        border: '1px solid var(--sn-accent-primary-40)',
                      }}
                    >
                      {tag}
                    </span>
                  ))}
                  {selectedObject.tags.size === 0 && (
                    <span style={{ fontSize: 10, color: 'var(--sn-text-tertiary)' }}>
                      No tags
                    </span>
                  )}
                </div>
              </CollapsibleSection>

              {/* Components Section */}
              <CollapsibleSection
                title={`Components (${selectedObject.components.length})`}
                icon="package"
                expanded={expandedSections.has('components')}
                onToggle={() => toggleSection('components')}
              >
                <div style={{ padding: '8px 0' }}>
                  {selectedObject.components.map((component) =>
                    renderComponent(component)
                  )}

                  {selectedObject.components.length === 0 && (
                    <div
                      style={{
                        padding: 16,
                        textAlign: 'center',
                        color: 'var(--sn-text-tertiary)',
                        fontSize: 10,
                      }}
                    >
                      No components attached
                    </div>
                  )}

                  {/* Add component button */}
                  <div style={{ position: 'relative', marginTop: 8 }}>
                    <button
                      onClick={() => setShowAddComponent(!showAddComponent)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        width: '100%',
                        padding: '8px 12px',
                        fontSize: 11,
                        fontWeight: 500,
                        color: 'var(--sn-accent-primary)',
                        background: 'var(--sn-accent-primary-10)',
                        border: '1px dashed var(--sn-accent-primary-40)',
                        borderRadius: 'var(--sn-radius-md)',
                        cursor: 'pointer',
                        transition: 'all 0.15s',
                      }}
                    >
                      <SNIcon name="add" size="sm" />
                      Add Component
                    </button>
                    {showAddComponent && renderAddComponentMenu()}
                  </div>
                </div>
              </CollapsibleSection>

              {/* Hierarchy Section */}
              <CollapsibleSection
                title="Hierarchy"
                icon="gitBranch"
                expanded={expandedSections.has('hierarchy')}
                onToggle={() => toggleSection('hierarchy')}
              >
                <div style={{ padding: '8px 0', fontSize: 10 }}>
                  <div style={{ marginBottom: 4 }}>
                    <span style={{ color: 'var(--sn-text-tertiary)' }}>Parent: </span>
                    <span style={{ color: 'var(--sn-text-secondary)' }}>
                      {selectedObject.parentId ?? 'None (Root)'}
                    </span>
                  </div>
                  <div style={{ marginBottom: 4 }}>
                    <span style={{ color: 'var(--sn-text-tertiary)' }}>Children: </span>
                    <span style={{ color: 'var(--sn-text-secondary)' }}>
                      {selectedObject.childIds.length}
                    </span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--sn-text-tertiary)' }}>Layer: </span>
                    <span style={{ color: 'var(--sn-text-secondary)' }}>
                      {selectedObject.layer}
                    </span>
                  </div>
                </div>
              </CollapsibleSection>
            </>
          ) : null}
        </div>
      </div>
    </>
  );
};

// ============================================================================
// HELPER COMPONENTS
// ============================================================================

interface CollapsibleSectionProps {
  title: string;
  icon: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  title,
  icon,
  expanded,
  onToggle,
  children,
}) => (
  <div
    style={{
      marginBottom: 8,
      border: '1px solid var(--sn-border-secondary)',
      borderRadius: 'var(--sn-radius-md)',
      overflow: 'hidden',
    }}
  >
    <button
      onClick={onToggle}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        width: '100%',
        padding: '8px 10px',
        background: 'var(--sn-glass-bg-light)',
        border: 'none',
        cursor: 'pointer',
        textAlign: 'left',
      }}
    >
      <span
        style={{
          transition: 'transform 0.15s',
          transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)',
        }}
      >
        <SNIcon name="chevronRight" size="xs" />
      </span>
      <span style={{ color: 'var(--sn-accent-secondary)' }}>
        <SNIcon name={icon} size="sm" />
      </span>
      <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--sn-text-primary)' }}>
        {title}
      </span>
    </button>
    {expanded && <div style={{ padding: '0 10px 8px' }}>{children}</div>}
  </div>
);

interface TransformInputProps {
  label: string;
  value: number;
  readOnly?: boolean;
  onChange?: (value: number) => void;
}

const TransformInput: React.FC<TransformInputProps> = ({
  label,
  value,
  readOnly,
  onChange,
}) => (
  <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
    <span
      style={{
        fontSize: 9,
        fontWeight: 600,
        color: 'var(--sn-text-tertiary)',
        width: 14,
      }}
    >
      {label}
    </span>
    <input
      type="number"
      value={value.toFixed(1)}
      readOnly={readOnly}
      onChange={(e) => onChange?.(parseFloat(e.target.value) || 0)}
      style={{
        flex: 1,
        width: '100%',
        padding: '4px 6px',
        fontSize: 10,
        background: readOnly ? 'var(--sn-bg-secondary)' : 'var(--sn-bg-primary)',
        border: '1px solid var(--sn-border-secondary)',
        borderRadius: 'var(--sn-radius-sm)',
        color: 'var(--sn-text-primary)',
        textAlign: 'right',
      }}
    />
  </div>
);

// ============================================================================
// HELPERS
// ============================================================================

function getCategoryIcon(category: string): string {
  const icons: Record<string, string> = {
    rendering: 'image',
    physics: 'zoomIn',
    media: 'play',
    interactive: 'mouse',
    default: 'package',
    misc: 'package',
  };
  return icons[category] ?? 'package';
}

function getCategoryColor(category: string): string {
  const colors: Record<string, string> = {
    rendering: 'var(--sn-rainbow-blue)',
    physics: 'var(--sn-rainbow-green)',
    media: 'var(--sn-rainbow-purple)',
    interactive: 'var(--sn-rainbow-orange)',
    default: 'var(--sn-text-secondary)',
    misc: 'var(--sn-text-secondary)',
  };
  return colors[category] ?? 'var(--sn-text-secondary)';
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return value.toFixed(2);
  if (typeof value === 'string') return value.length > 20 ? `${value.slice(0, 20)}...` : value;
  if (typeof value === 'object') return '{...}';
  return String(value);
}

export default GameObjectInspector;
