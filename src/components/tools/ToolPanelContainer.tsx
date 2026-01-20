/**
 * StickerNest - Tool Panel Container
 *
 * Container component that renders the appropriate tool panel based on:
 * 1. Explicit propertiesPanelOpen state (highest priority - from entity button click)
 * 2. Active tool (when text/shape/image tool is selected)
 * 3. Selected entity type (when entity is selected with select tool)
 * Displays on the right side of the canvas in edit mode.
 */

import React, { useCallback, useMemo } from 'react';
import { X } from 'lucide-react';
import { useToolStore } from '../../state/useToolStore';
import { useCanvasEntityStore } from '../../state/useCanvasEntityStore';
import { TextToolPanel } from './TextToolPanel';
import { ShapeToolPanel } from './ShapeToolPanel';
import { ImageToolPanel } from './ImageToolPanel';
import { ButtonToolPanel } from './ButtonToolPanel';
import type { EventBus } from '../../runtime/EventBus';
import styles from './ToolPanelContainer.module.css';

interface ToolPanelContainerProps {
  isEditMode: boolean;
  canvasId?: string;
  eventBus?: EventBus | null;
}

export const ToolPanelContainer: React.FC<ToolPanelContainerProps> = ({
  isEditMode,
  canvasId,
  eventBus,
}) => {
  const activeTool = useToolStore((s) => s.activeTool);
  const setActiveTool = useToolStore((s) => s.setActiveTool);
  const propertiesPanelOpen = useToolStore((s) => s.propertiesPanelOpen);
  const propertiesPanelType = useToolStore((s) => s.propertiesPanelType);
  const closePropertiesPanel = useToolStore((s) => s.closePropertiesPanel);

  // Get selected entities to show properties panel
  const selectedIds = useCanvasEntityStore((s) => s.selection.selectedIds);
  const entities = useCanvasEntityStore((s) => s.entities);
  const deselectAll = useCanvasEntityStore((s) => s.deselectAll);

  // Determine if we should show based on selected entity
  const selectedEntity = useMemo(() => {
    if (selectedIds.size === 0) return null;
    const firstId = Array.from(selectedIds)[0];
    return entities.get(firstId) || null;
  }, [selectedIds, entities]);

  // Get the panel type to show (priority: explicit open > tool > selected entity)
  const panelType = useMemo(() => {
    console.log('[ToolPanelContainer] Computing panelType:', {
      propertiesPanelOpen,
      propertiesPanelType,
      activeToolCategory: activeTool.category,
      selectedEntityType: selectedEntity?.type,
    });

    // 1. Explicit properties panel (from button click) takes highest priority
    if (propertiesPanelOpen && propertiesPanelType) {
      console.log('[ToolPanelContainer] Using properties panel:', propertiesPanelType);
      return propertiesPanelType;
    }

    // 2. Tool panel if a creation tool is active
    if (activeTool.category === 'text') return 'text';
    if (activeTool.category === 'shape') return 'shape';
    if (activeTool.category === 'image') {
      console.log('[ToolPanelContainer] ✅ Image tool active - showing ImageToolPanel');
      return 'image';
    }
    if (activeTool.category === 'button') return 'button';

    // 3. Show based on selected entity type
    if (selectedEntity) {
      if (selectedEntity.type === 'text') return 'text';
      if (selectedEntity.type === 'vector') return 'shape';
      if (selectedEntity.type === 'image') return 'image';
      if (selectedEntity.type === 'button') return 'button';
    }

    return null;
  }, [propertiesPanelOpen, propertiesPanelType, activeTool.category, selectedEntity]);

  const handleClose = useCallback(() => {
    closePropertiesPanel();
    if (activeTool.category !== 'select') {
      setActiveTool({ category: 'select' });
    }
    deselectAll();
  }, [activeTool.category, setActiveTool, deselectAll, closePropertiesPanel]);

  // FORCED: Always show shape panel if nothing else selected (for debugging)
  const effectivePanelType = panelType || 'shape';

  const getToolTitle = () => {
    const isPropertiesMode = propertiesPanelOpen || (activeTool.category === 'select' && selectedEntity);

    switch (effectivePanelType) {
      case 'text':
        return isPropertiesMode ? 'Text Properties' : 'Text Tool';
      case 'shape':
        return isPropertiesMode ? 'Shape Properties' : 'Shape Tool';
      case 'image':
        return isPropertiesMode ? 'Image Properties' : 'Image Tool';
      case 'button':
        return isPropertiesMode ? 'Button Properties' : 'Button Tool';
      default:
        return 'Properties';
    }
  };

  const renderToolPanel = () => {
    console.log('[ToolPanelContainer] Rendering panel type:', effectivePanelType);
    switch (effectivePanelType) {
      case 'text':
        return <TextToolPanel canvasId={canvasId} />;
      case 'shape':
        return <ShapeToolPanel canvasId={canvasId} />;
      case 'image':
        console.log('[ToolPanelContainer] ✅ Rendering ImageToolPanel');
        return <ImageToolPanel canvasId={canvasId} eventBus={eventBus} />;
      case 'button':
        return <ButtonToolPanel canvasId={canvasId} />;
      default:
        return null;
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.title}>{getToolTitle()}</span>
        <button
          className={styles.closeButton}
          onClick={handleClose}
          title="Close tool panel"
        >
          <X size={16} />
        </button>
      </div>
      <div className={styles.content}>
        {renderToolPanel()}
      </div>
    </div>
  );
};

export default ToolPanelContainer;
