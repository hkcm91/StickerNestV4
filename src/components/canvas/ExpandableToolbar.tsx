/**
 * StickerNest v3 - Expandable Toolbar
 *
 * Collapsible secondary toolbar that slides up/down below the header.
 * Contains tabbed organization: Tools, Transform, Canvas, More
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  // Tool icons
  MousePointer2,
  Square,
  Circle,
  Triangle,
  Hexagon,
  Star,
  Minus,
  ArrowRight,
  RectangleHorizontal,
  Type,
  Image,
  Box,
  // Transform icons
  Scissors,
  Copy,
  ClipboardPaste,
  ArrowUpToLine,
  ArrowDownToLine,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  AlignCenterVertical,
  Trash2,
  Undo2,
  Redo2,
  // Canvas icons
  Monitor,
  Smartphone,
  Tablet,
  Glasses,
  // More icons
  Maximize2,
  Settings,
  Palette,
  PanelRight,
  Layers,
  ChevronDown,
  ChevronUp,
  // Tab icons
  Wrench,
  Move,
  Layout,
  MoreHorizontal,
} from 'lucide-react';
import { useToolStore } from '../../state/useToolStore';
import { useCanvasStore } from '../../state/useCanvasStore';
import { useCanvasEntityStore } from '../../state/useCanvasEntityStore';
import { useClipboardStore } from '../../state/useClipboardStore';
import { useActiveSpatialMode, useSpatialModeStore } from '../../state/useSpatialModeStore';
import type { VectorShapeType } from '../../types/entities';
import styles from './ExpandableToolbar.module.css';

// =============================================================================
// Types
// =============================================================================

type TabId = 'tools' | 'transform' | 'canvas' | 'more';

interface ToolButtonProps {
  icon: React.ElementType;
  label: string;
  active?: boolean;
  disabled?: boolean;
  badge?: number;
  onClick: () => void;
  hasDropdown?: boolean;
}

// =============================================================================
// Tool Button Component
// =============================================================================

const ToolButton: React.FC<ToolButtonProps> = ({
  icon: Icon,
  label,
  active = false,
  disabled = false,
  badge,
  onClick,
  hasDropdown = false,
}) => (
  <button
    className={`${styles.toolButton} ${active ? styles.active : ''} ${disabled ? styles.disabled : ''}`}
    onClick={onClick}
    disabled={disabled}
    title={label}
  >
    <Icon size={18} strokeWidth={1.5} />
    <span className={styles.toolLabel}>{label}</span>
    {badge !== undefined && badge > 0 && (
      <span className={styles.badge}>{badge > 9 ? '9+' : badge}</span>
    )}
    {hasDropdown && <ChevronDown size={12} className={styles.dropdownIcon} />}
  </button>
);

// =============================================================================
// Shape Configurations
// =============================================================================

const SHAPES: Array<{ type: VectorShapeType; icon: React.ElementType; label: string }> = [
  { type: 'rectangle', icon: Square, label: 'Rectangle' },
  { type: 'circle', icon: Circle, label: 'Circle' },
  { type: 'triangle', icon: Triangle, label: 'Triangle' },
  { type: 'polygon', icon: Hexagon, label: 'Polygon' },
  { type: 'star', icon: Star, label: 'Star' },
  { type: 'ellipse', icon: RectangleHorizontal, label: 'Ellipse' },
  { type: 'line', icon: Minus, label: 'Line' },
  { type: 'arrow', icon: ArrowRight, label: 'Arrow' },
];

const OBJECTS_3D = [
  { type: 'cube', icon: Box, label: 'Cube' },
  { type: 'sphere', icon: Circle, label: 'Sphere' },
  { type: 'cylinder', icon: Square, label: 'Cylinder' },
  { type: 'cone', icon: Triangle, label: 'Cone' },
  { type: 'torus', icon: Circle, label: 'Torus' },
  { type: 'plane', icon: Square, label: 'Plane' },
];

// =============================================================================
// Tab Definitions
// =============================================================================

const TABS: Array<{ id: TabId; label: string; icon: React.ElementType }> = [
  { id: 'tools', label: 'Tools', icon: Wrench },
  { id: 'transform', label: 'Transform', icon: Move },
  { id: 'canvas', label: 'Canvas', icon: Layout },
  { id: 'more', label: 'More', icon: MoreHorizontal },
];

// =============================================================================
// Main Component
// =============================================================================

export interface ExpandableToolbarProps {
  isExpanded: boolean;
  onToggle: () => void;
  onOpenStickers?: () => void;
  onOpenDock?: () => void;
  onOpenSettings?: () => void;
  onOpenProperties?: () => void;
  onOpenLayers?: () => void;
  onEnterFullscreen?: () => void;
  onOpenCanvasSize?: () => void;
  isPropertiesOpen?: boolean;
  isDockOpen?: boolean;
}

export const ExpandableToolbar: React.FC<ExpandableToolbarProps> = ({
  isExpanded,
  onToggle,
  onOpenStickers,
  onOpenDock,
  onOpenSettings,
  onOpenProperties,
  onOpenLayers,
  onEnterFullscreen,
  onOpenCanvasSize,
  isPropertiesOpen = false,
  isDockOpen = false,
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('tools');
  const [showShapeDropdown, setShowShapeDropdown] = useState(false);
  const [show3DDropdown, setShow3DDropdown] = useState(false);

  // Tool store
  const activeTool = useToolStore((s) => s.activeTool);
  const setActiveTool = useToolStore((s) => s.setActiveTool);
  const selectShapeTool = useToolStore((s) => s.selectShapeTool);

  // Canvas store
  const mode = useCanvasStore((s) => s.mode);
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);
  const canUndo = useCanvasStore((s) => s.canUndo);
  const canRedo = useCanvasStore((s) => s.canRedo);
  const selection = useCanvasStore((s) => s.selection);

  // Entity store
  const entitySelection = useCanvasEntityStore((s) => s.selection);
  const entities = useCanvasEntityStore((s) => s.entities);
  const deleteSelected = useCanvasEntityStore((s) => s.deleteSelected);
  const copySelected = useCanvasEntityStore((s) => s.copySelected);
  const cutSelected = useCanvasEntityStore((s) => s.cutSelected);
  const paste = useCanvasEntityStore((s) => s.paste);
  const bringToFront = useCanvasEntityStore((s) => s.bringToFront);
  const sendToBack = useCanvasEntityStore((s) => s.sendToBack);
  const lockSelected = useCanvasEntityStore((s) => s.lockSelected);
  const unlockSelected = useCanvasEntityStore((s) => s.unlockSelected);
  const hideSelected = useCanvasEntityStore((s) => s.hideSelected);
  const showSelected = useCanvasEntityStore((s) => s.showSelected);

  // Compute selected entities outside selector to avoid creating new arrays in selector
  const selectedEntities = useMemo(() =>
    Array.from(entitySelection.selectedIds).map(id => entities.get(id)).filter(Boolean),
    [entitySelection.selectedIds, entities]
  );

  // Clipboard - avoid calling functions inside selector, use safe optional chaining
  const clipboard = useClipboardStore((s) => s.clipboard);
  const hasClipboard = Boolean(clipboard?.widgets?.length);
  const clipboardCount = clipboard?.widgets?.length ?? 0;

  // Spatial mode
  const spatialMode = useActiveSpatialMode();
  const setSpatialMode = useSpatialModeStore((s) => s.setMode);

  // Computed
  const isEditMode = mode === 'edit';
  const hasSelection = selection.selectedIds.size > 0 || entitySelection.selectedIds.size > 0;
  const selectionCount = selection.selectedIds.size + entitySelection.selectedIds.size;
  const allLocked = selectedEntities.length > 0 && selectedEntities.every(e => e?.locked);
  const allHidden = selectedEntities.length > 0 && selectedEntities.every(e => !e?.visible);

  // Current shape
  const currentShapeType = activeTool.shapeType || 'rectangle';
  const CurrentShapeIcon = SHAPES.find(s => s.type === currentShapeType)?.icon || Square;

  // Handlers
  const handleShapeSelect = useCallback((type: VectorShapeType) => {
    selectShapeTool(type);
    setShowShapeDropdown(false);
  }, [selectShapeTool]);

  const handle3DSelect = useCallback((type: string) => {
    // TODO: Implement 3D object creation
    setShow3DDropdown(false);
  }, []);

  // =============================================================================
  // Tools Tab Content
  // =============================================================================

  const renderToolsTab = () => (
    <div className={styles.tabContent}>
      <div className={styles.toolGroup}>
        <span className={styles.groupLabel}>Selection</span>
        <ToolButton
          icon={MousePointer2}
          label="Select"
          active={activeTool.category === 'select'}
          onClick={() => setActiveTool({ category: 'select' })}
        />
      </div>

      <div className={styles.toolGroup}>
        <span className={styles.groupLabel}>Create</span>
        <div className={styles.dropdownWrapper}>
          <ToolButton
            icon={CurrentShapeIcon}
            label="Shape"
            active={activeTool.category === 'shape'}
            disabled={!isEditMode}
            onClick={() => {
              if (activeTool.category === 'shape') {
                setShowShapeDropdown(!showShapeDropdown);
              } else {
                selectShapeTool(currentShapeType);
              }
            }}
            hasDropdown
          />
          {showShapeDropdown && (
            <div className={styles.dropdown}>
              {SHAPES.map(({ type, icon: Icon, label }) => (
                <button
                  key={type}
                  className={`${styles.dropdownItem} ${currentShapeType === type ? styles.active : ''}`}
                  onClick={() => handleShapeSelect(type)}
                >
                  <Icon size={16} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <ToolButton
          icon={Type}
          label="Text"
          active={activeTool.category === 'text'}
          disabled={!isEditMode}
          onClick={() => setActiveTool({ category: 'text' })}
        />
        <ToolButton
          icon={Image}
          label="Image"
          active={activeTool.category === 'image'}
          disabled={!isEditMode}
          onClick={() => setActiveTool({ category: 'image' })}
        />
      </div>

      <div className={styles.toolGroup}>
        <span className={styles.groupLabel}>3D Objects</span>
        <div className={styles.dropdownWrapper}>
          <ToolButton
            icon={Box}
            label="3D"
            disabled={!isEditMode || spatialMode === 'desktop'}
            onClick={() => setShow3DDropdown(!show3DDropdown)}
            hasDropdown
          />
          {show3DDropdown && (
            <div className={styles.dropdown}>
              {OBJECTS_3D.map(({ type, icon: Icon, label }) => (
                <button
                  key={type}
                  className={styles.dropdownItem}
                  onClick={() => handle3DSelect(type)}
                >
                  <Icon size={16} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // =============================================================================
  // Transform Tab Content
  // =============================================================================

  const renderTransformTab = () => (
    <div className={styles.tabContent}>
      <div className={styles.toolGroup}>
        <span className={styles.groupLabel}>History</span>
        <ToolButton
          icon={Undo2}
          label="Undo"
          disabled={!canUndo()}
          onClick={undo}
        />
        <ToolButton
          icon={Redo2}
          label="Redo"
          disabled={!canRedo()}
          onClick={redo}
        />
      </div>

      <div className={styles.toolGroup}>
        <span className={styles.groupLabel}>Clipboard</span>
        <ToolButton
          icon={Scissors}
          label="Cut"
          disabled={!hasSelection}
          onClick={cutSelected}
        />
        <ToolButton
          icon={Copy}
          label="Copy"
          disabled={!hasSelection}
          onClick={copySelected}
        />
        <ToolButton
          icon={ClipboardPaste}
          label="Paste"
          disabled={!hasClipboard}
          badge={clipboardCount}
          onClick={() => paste({ x: 20, y: 20 })}
        />
      </div>

      <div className={styles.toolGroup}>
        <span className={styles.groupLabel}>Arrange</span>
        <ToolButton
          icon={ArrowUpToLine}
          label="Front"
          disabled={selectionCount !== 1}
          onClick={() => {
            if (selectedEntities.length === 1 && selectedEntities[0]) {
              bringToFront(selectedEntities[0].id);
            }
          }}
        />
        <ToolButton
          icon={ArrowDownToLine}
          label="Back"
          disabled={selectionCount !== 1}
          onClick={() => {
            if (selectedEntities.length === 1 && selectedEntities[0]) {
              sendToBack(selectedEntities[0].id);
            }
          }}
        />
        <ToolButton
          icon={allLocked ? Unlock : Lock}
          label={allLocked ? 'Unlock' : 'Lock'}
          disabled={!hasSelection}
          onClick={() => allLocked ? unlockSelected() : lockSelected()}
        />
        <ToolButton
          icon={allHidden ? Eye : EyeOff}
          label={allHidden ? 'Show' : 'Hide'}
          disabled={!hasSelection}
          onClick={() => allHidden ? showSelected() : hideSelected()}
        />
      </div>

      <div className={styles.toolGroup}>
        <span className={styles.groupLabel}>Delete</span>
        <ToolButton
          icon={Trash2}
          label="Delete"
          disabled={!hasSelection}
          onClick={deleteSelected}
        />
      </div>
    </div>
  );

  // =============================================================================
  // Canvas Tab Content
  // =============================================================================

  const renderCanvasTab = () => (
    <div className={styles.tabContent}>
      <div className={styles.toolGroup}>
        <span className={styles.groupLabel}>Spatial Mode</span>
        <ToolButton
          icon={Monitor}
          label="2D"
          active={spatialMode === 'desktop'}
          onClick={() => setSpatialMode('desktop')}
        />
        <ToolButton
          icon={Box}
          label="3D"
          active={spatialMode === '3d-preview'}
          onClick={() => setSpatialMode('3d-preview')}
        />
        <ToolButton
          icon={Glasses}
          label="VR"
          active={spatialMode === 'vr'}
          onClick={() => setSpatialMode('vr')}
        />
        <ToolButton
          icon={Smartphone}
          label="AR"
          active={spatialMode === 'ar'}
          onClick={() => setSpatialMode('ar')}
        />
      </div>

      <div className={styles.toolGroup}>
        <span className={styles.groupLabel}>Canvas</span>
        <ToolButton
          icon={Maximize2}
          label="Size"
          onClick={() => onOpenCanvasSize?.()}
        />
        <ToolButton
          icon={Settings}
          label="Settings"
          onClick={() => onOpenSettings?.()}
        />
      </div>
    </div>
  );

  // =============================================================================
  // More Tab Content
  // =============================================================================

  const renderMoreTab = () => (
    <div className={styles.tabContent}>
      <div className={styles.toolGroup}>
        <span className={styles.groupLabel}>Panels</span>
        <ToolButton
          icon={Palette}
          label="Stickers"
          onClick={() => onOpenStickers?.()}
        />
        <ToolButton
          icon={PanelRight}
          label="Dock"
          active={isDockOpen}
          onClick={() => onOpenDock?.()}
        />
        <ToolButton
          icon={Layers}
          label="Layers"
          onClick={() => onOpenLayers?.()}
        />
        <ToolButton
          icon={Settings}
          label="Properties"
          active={isPropertiesOpen}
          onClick={() => onOpenProperties?.()}
        />
      </div>

      <div className={styles.toolGroup}>
        <span className={styles.groupLabel}>View</span>
        <ToolButton
          icon={Maximize2}
          label="Fullscreen"
          onClick={() => onEnterFullscreen?.()}
        />
      </div>
    </div>
  );

  // =============================================================================
  // Render
  // =============================================================================

  return (
    <div className={`${styles.container} ${isExpanded ? styles.expanded : styles.collapsed}`}>
      {/* Toggle Button */}
      <button
        className={styles.toggleButton}
        onClick={onToggle}
        title={isExpanded ? 'Collapse toolbar' : 'Expand toolbar'}
      >
        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        <span>{isExpanded ? 'Less' : 'More Tools'}</span>
      </button>

      {/* Expandable Content */}
      <div className={styles.expandableContent}>
        {/* Tab Navigation */}
        <div className={styles.tabNav}>
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`${styles.tab} ${activeTab === id ? styles.activeTab : ''}`}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={16} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className={styles.tabContentWrapper}>
          {activeTab === 'tools' && renderToolsTab()}
          {activeTab === 'transform' && renderTransformTab()}
          {activeTab === 'canvas' && renderCanvasTab()}
          {activeTab === 'more' && renderMoreTab()}
        </div>
      </div>
    </div>
  );
};

export default ExpandableToolbar;
