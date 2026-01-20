/**
 * StickerNest v2 - Entity Commands
 * Commands for tracking canvas entity changes (text, shapes, images, etc.)
 */

import type { Command } from '../../canvas/history/Command';
import { generateCommandId, canMergeByTiming } from '../../canvas/history/Command';
import { useCanvasEntityStore } from '../../state/useCanvasEntityStore';
import type { CanvasEntity } from '../../types/canvasEntity';

// ==================
// Types
// ==================

export interface EntityCommandData {
  entityId: string;
  entityType: string;
  beforeData: Partial<CanvasEntity>;
  afterData: Partial<CanvasEntity>;
  changedKeys: string[];
}

export interface EntityCreateDeleteData {
  entity: CanvasEntity;
  action: 'create' | 'delete';
}

// ==================
// Entity Update Command
// ==================

/**
 * Create an entity update command
 */
export function createEntityUpdateCommand(
  data: EntityCommandData,
  displayName?: string
): Command & { _data: EntityCommandData } {
  const { entityId, entityType, beforeData, afterData, changedKeys } = data;
  const id = generateCommandId('property', entityId);
  const timestamp = Date.now();
  const name = displayName || `Update ${entityType}`;

  return {
    id,
    name,
    timestamp,

    execute() {
      const store = useCanvasEntityStore.getState();
      const entity = store.entities.get(entityId);
      if (entity) {
        store.updateEntity(entityId, afterData);
      }
    },

    undo() {
      const store = useCanvasEntityStore.getState();
      const entity = store.entities.get(entityId);
      if (entity) {
        store.updateEntity(entityId, beforeData);
      }
    },

    merge(other: Command): Command | null {
      const otherData = (other as any)._data as EntityCommandData | undefined;
      if (!otherData || otherData.entityId !== entityId || !canMergeByTiming(this, other)) {
        return null;
      }

      // Merge: use original "before" data, current "after" data
      const mergedChangedKeys = [...new Set([...otherData.changedKeys, ...changedKeys])];
      const mergedBeforeData = { ...otherData.beforeData };
      const mergedAfterData = { ...afterData };

      return createEntityUpdateCommand({
        entityId,
        entityType,
        beforeData: mergedBeforeData,
        afterData: mergedAfterData,
        changedKeys: mergedChangedKeys,
      });
    },

    _data: data,
  };
}

// ==================
// Entity Transform Command
// ==================

/**
 * Create an entity transform command (move, resize, rotate)
 */
export function createEntityTransformCommand(
  entityId: string,
  entityType: string,
  beforeTransform: {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    rotation?: number;
  },
  afterTransform: {
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    rotation?: number;
  },
  displayName?: string
): Command & { _data: EntityCommandData } {
  const changedKeys: string[] = [];
  if (beforeTransform.x !== afterTransform.x || beforeTransform.y !== afterTransform.y) {
    changedKeys.push('position');
  }
  if (beforeTransform.width !== afterTransform.width || beforeTransform.height !== afterTransform.height) {
    changedKeys.push('size');
  }
  if (beforeTransform.rotation !== afterTransform.rotation) {
    changedKeys.push('rotation');
  }

  return createEntityUpdateCommand(
    {
      entityId,
      entityType,
      beforeData: beforeTransform,
      afterData: afterTransform,
      changedKeys,
    },
    displayName || `Transform ${entityType}`
  );
}

// ==================
// Entity Create/Delete Commands
// ==================

/**
 * Create an entity creation command
 */
export function createEntityCreateCommand(
  entity: CanvasEntity
): Command & { _data: EntityCreateDeleteData } {
  const id = generateCommandId('add', entity.id);
  const timestamp = Date.now();

  return {
    id,
    name: `Create ${entity.type}`,
    timestamp,

    execute() {
      useCanvasEntityStore.getState().addEntity(entity);
    },

    undo() {
      useCanvasEntityStore.getState().deleteEntity(entity.id);
    },

    _data: { entity, action: 'create' },
  };
}

/**
 * Create an entity deletion command
 */
export function createEntityDeleteCommand(
  entity: CanvasEntity
): Command & { _data: EntityCreateDeleteData } {
  const id = generateCommandId('delete', entity.id);
  const timestamp = Date.now();

  return {
    id,
    name: `Delete ${entity.type}`,
    timestamp,

    execute() {
      useCanvasEntityStore.getState().deleteEntity(entity.id);
    },

    undo() {
      useCanvasEntityStore.getState().addEntity(entity);
    },

    _data: { entity, action: 'delete' },
  };
}

// ==================
// Entity Text Content Command
// ==================

/**
 * Create a text entity content change command
 */
export function createEntityTextCommand(
  entityId: string,
  beforeContent: string,
  afterContent: string
): Command & { _data: EntityCommandData } {
  return createEntityUpdateCommand(
    {
      entityId,
      entityType: 'text',
      beforeData: { content: beforeContent },
      afterData: { content: afterContent },
      changedKeys: ['content'],
    },
    'Edit Text'
  );
}

// ==================
// Entity Style Command
// ==================

/**
 * Create an entity style change command
 */
export function createEntityStyleCommand(
  entityId: string,
  entityType: string,
  beforeStyle: Record<string, unknown>,
  afterStyle: Record<string, unknown>,
  displayName?: string
): Command & { _data: EntityCommandData } {
  const changedKeys = Object.keys(afterStyle).filter(
    key => JSON.stringify(beforeStyle[key]) !== JSON.stringify(afterStyle[key])
  );

  return createEntityUpdateCommand(
    {
      entityId,
      entityType,
      beforeData: beforeStyle,
      afterData: afterStyle,
      changedKeys,
    },
    displayName || 'Change Style'
  );
}

// ==================
// Multi-Entity Commands
// ==================

/**
 * Create a multi-entity update command
 */
export function createMultiEntityUpdateCommand(
  updates: Array<{
    entityId: string;
    entityType: string;
    beforeData: Partial<CanvasEntity>;
    afterData: Partial<CanvasEntity>;
  }>,
  displayName?: string
): Command {
  const id = generateCommandId('batch', 'entities');
  const timestamp = Date.now();

  return {
    id,
    name: displayName || `Update ${updates.length} entities`,
    timestamp,

    execute() {
      const store = useCanvasEntityStore.getState();
      updates.forEach(({ entityId, afterData }) => {
        store.updateEntity(entityId, afterData);
      });
    },

    undo() {
      const store = useCanvasEntityStore.getState();
      updates.forEach(({ entityId, beforeData }) => {
        store.updateEntity(entityId, beforeData);
      });
    },
  };
}

// ==================
// Utility Functions
// ==================

/**
 * Detect changes between two entity states
 */
export function detectEntityChanges(
  beforeEntity: Partial<CanvasEntity>,
  afterEntity: Partial<CanvasEntity>
): { changedKeys: string[]; hasChanges: boolean } {
  const changedKeys: string[] = [];
  const allKeys = new Set([...Object.keys(beforeEntity), ...Object.keys(afterEntity)]);

  for (const key of allKeys) {
    const beforeValue = (beforeEntity as Record<string, unknown>)[key];
    const afterValue = (afterEntity as Record<string, unknown>)[key];

    if (JSON.stringify(beforeValue) !== JSON.stringify(afterValue)) {
      changedKeys.push(key);
    }
  }

  return {
    changedKeys,
    hasChanges: changedKeys.length > 0,
  };
}

export default createEntityUpdateCommand;
