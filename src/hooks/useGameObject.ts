/**
 * StickerNest - useGameObject Hook
 *
 * React hooks for working with GameObjects.
 *
 * @module useGameObject
 * @version 1.0.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  IGameObject,
  IComponent,
  GameObjectConfig,
  GameObjectQuery,
  GameObjectTag,
} from '../types/gameObject';
import type { Transform } from '../types/transform';
import { useGameObjectStore } from '../state/useGameObjectStore';
import { eventBus } from '../runtime/EventBus';

// ============================================================================
// HOOKS
// ============================================================================

/**
 * Hook to access a specific GameObject by ID
 *
 * @example
 * ```tsx
 * function EnemyDisplay({ enemyId }: { enemyId: string }) {
 *   const enemy = useGameObject(enemyId);
 *
 *   if (!enemy) return <div>Enemy not found</div>;
 *
 *   return (
 *     <div>
 *       <h2>{enemy.name}</h2>
 *       <p>Position: ({enemy.worldTransform.position.x}, {enemy.worldTransform.position.y})</p>
 *     </div>
 *   );
 * }
 * ```
 */
export function useGameObject(id: string): IGameObject | null {
  const get = useGameObjectStore((s) => s.get);
  const lastUpdate = useGameObjectStore((s) => s.lastUpdate);

  // Force re-render when lastUpdate changes
  const gameObject = useMemo(() => get(id), [get, id, lastUpdate]);

  return gameObject;
}

/**
 * Hook to create and manage a new GameObject
 *
 * @example
 * ```tsx
 * function SpawnEnemy() {
 *   const [enemy, actions] = useCreateGameObject({
 *     name: 'Goblin',
 *     tags: ['enemy'],
 *     transform: { position: { x: 100, y: 100 } }
 *   });
 *
 *   return (
 *     <div>
 *       <p>Enemy ID: {enemy?.id}</p>
 *       <button onClick={() => actions.setPosition(200, 200)}>Move</button>
 *       <button onClick={actions.destroy}>Destroy</button>
 *     </div>
 *   );
 * }
 * ```
 */
export function useCreateGameObject(config?: GameObjectConfig): [
  IGameObject | null,
  {
    setPosition: (x: number, y: number, z?: number) => void;
    setRotation: (rotation: number | { x: number; y: number; z: number }) => void;
    setScale: (x: number, y: number, z?: number) => void;
    setParent: (parentId: string | null) => void;
    addTag: (tag: string) => void;
    removeTag: (tag: string) => void;
    destroy: () => void;
  }
] {
  const create = useGameObjectStore((s) => s.create);
  const destroy = useGameObjectStore((s) => s.destroy);
  const [gameObjectId, setGameObjectId] = useState<string | null>(null);
  const lastUpdate = useGameObjectStore((s) => s.lastUpdate);

  // Create on mount
  useEffect(() => {
    const gameObject = create(config);
    setGameObjectId(gameObject.id);

    return () => {
      if (gameObject && !gameObject.isDestroyed) {
        destroy(gameObject.id);
      }
    };
    // Only create once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Get current GameObject
  const get = useGameObjectStore((s) => s.get);
  const gameObject = gameObjectId ? get(gameObjectId) : null;

  // Actions
  const actions = useMemo(
    () => ({
      setPosition: (x: number, y: number, z?: number) => {
        gameObject?.setWorldPosition(x, y, z);
      },
      setRotation: (rotation: number | { x: number; y: number; z: number }) => {
        gameObject?.setLocalRotation(rotation);
      },
      setScale: (x: number, y: number, z?: number) => {
        gameObject?.setLocalScale(x, y, z);
      },
      setParent: (parentId: string | null) => {
        gameObject?.setParent(parentId);
      },
      addTag: (tag: string) => {
        gameObject?.addTag(tag);
      },
      removeTag: (tag: string) => {
        gameObject?.removeTag(tag);
      },
      destroy: () => {
        if (gameObjectId) {
          destroy(gameObjectId);
          setGameObjectId(null);
        }
      },
    }),
    [gameObject, gameObjectId, destroy]
  );

  return [gameObject, actions];
}

/**
 * Hook to query GameObjects
 *
 * @example
 * ```tsx
 * function EnemyList() {
 *   const enemies = useGameObjectQuery({ tags: ['enemy'] });
 *
 *   return (
 *     <ul>
 *       {enemies.map(enemy => (
 *         <li key={enemy.id}>{enemy.name}</li>
 *       ))}
 *     </ul>
 *   );
 * }
 * ```
 */
export function useGameObjectQuery(query: GameObjectQuery): IGameObject[] {
  const find = useGameObjectStore((s) => s.find);
  const lastUpdate = useGameObjectStore((s) => s.lastUpdate);

  return useMemo(() => find(query), [find, query, lastUpdate]);
}

/**
 * Hook to find GameObjects by tag
 */
export function useGameObjectsByTag(tag: GameObjectTag): IGameObject[] {
  const findByTag = useGameObjectStore((s) => s.findByTag);
  const lastUpdate = useGameObjectStore((s) => s.lastUpdate);

  return useMemo(() => findByTag(tag), [findByTag, tag, lastUpdate]);
}

/**
 * Hook to get a component from a GameObject
 *
 * @example
 * ```tsx
 * function HealthBar({ gameObjectId }: { gameObjectId: string }) {
 *   const health = useComponent<HealthComponent>(gameObjectId, 'health');
 *
 *   if (!health) return null;
 *
 *   return (
 *     <div className="health-bar">
 *       {health.currentHealth} / {health.maxHealth}
 *     </div>
 *   );
 * }
 * ```
 */
export function useComponent<T extends IComponent>(
  gameObjectId: string,
  componentType: string
): T | null {
  const gameObject = useGameObject(gameObjectId);
  return gameObject?.getComponent<T>(componentType) ?? null;
}

/**
 * Hook to watch a GameObject's transform
 *
 * @example
 * ```tsx
 * function PositionDisplay({ gameObjectId }: { gameObjectId: string }) {
 *   const transform = useGameObjectTransform(gameObjectId);
 *
 *   if (!transform) return null;
 *
 *   return (
 *     <div>
 *       Position: ({transform.position.x.toFixed(2)}, {transform.position.y.toFixed(2)})
 *     </div>
 *   );
 * }
 * ```
 */
export function useGameObjectTransform(gameObjectId: string): Transform | null {
  const [transform, setTransform] = useState<Transform | null>(null);
  const gameObject = useGameObject(gameObjectId);

  // Initial value
  useEffect(() => {
    if (gameObject) {
      setTransform(gameObject.worldTransform);
    }
  }, [gameObject]);

  // Subscribe to transform changes
  useEffect(() => {
    if (!gameObjectId) return;

    const handler = (data: { worldTransform: Transform }) => {
      setTransform(data.worldTransform);
    };

    eventBus.onSimple(`widget:${gameObjectId}:transform`, handler);
    return () => eventBus.off(`widget:${gameObjectId}:transform`, handler);
  }, [gameObjectId]);

  return transform;
}

/**
 * Hook to manage selected GameObjects
 */
export function useGameObjectSelection(): {
  selectedIds: string[];
  selectedObjects: IGameObject[];
  select: (id: string, additive?: boolean) => void;
  deselect: (id: string) => void;
  clearSelection: () => void;
  isSelected: (id: string) => boolean;
} {
  const selectedIds = useGameObjectStore((s) => Array.from(s.selectedIds));
  const select = useGameObjectStore((s) => s.select);
  const deselect = useGameObjectStore((s) => s.deselect);
  const clearSelection = useGameObjectStore((s) => s.clearSelection);
  const getSelected = useGameObjectStore((s) => s.getSelected);
  const lastUpdate = useGameObjectStore((s) => s.lastUpdate);

  const selectedObjects = useMemo(() => getSelected(), [getSelected, lastUpdate]);

  const isSelected = useCallback(
    (id: string) => selectedIds.includes(id),
    [selectedIds]
  );

  return {
    selectedIds,
    selectedObjects,
    select,
    deselect,
    clearSelection,
    isSelected,
  };
}

/**
 * Hook to access the GameObjectManager lifecycle
 */
export function useGameObjectManager(): {
  isRunning: boolean;
  isPaused: boolean;
  count: number;
  start: () => void;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  clear: () => void;
} {
  const isRunning = useGameObjectStore((s) => s.isRunning);
  const isPaused = useGameObjectStore((s) => s.isPaused);
  const count = useGameObjectStore((s) => s.gameObjectIds.length);
  const start = useGameObjectStore((s) => s.start);
  const stop = useGameObjectStore((s) => s.stop);
  const pause = useGameObjectStore((s) => s.pause);
  const resume = useGameObjectStore((s) => s.resume);
  const clear = useGameObjectStore((s) => s.clear);

  return {
    isRunning,
    isPaused,
    count,
    start,
    stop,
    pause,
    resume,
    clear,
  };
}

/**
 * Hook to create a child GameObject under a parent
 */
export function useChildGameObject(
  parentId: string,
  config?: Omit<GameObjectConfig, 'parentId'>
): [IGameObject | null, { destroy: () => void }] {
  return useCreateGameObject({ ...config, parentId });
}

/**
 * Hook to iterate over children of a GameObject
 */
export function useGameObjectChildren(parentId: string): IGameObject[] {
  const gameObject = useGameObject(parentId);
  const get = useGameObjectStore((s) => s.get);
  const lastUpdate = useGameObjectStore((s) => s.lastUpdate);

  return useMemo(() => {
    if (!gameObject) return [];
    return gameObject.childIds
      .map((id) => get(id))
      .filter((go): go is IGameObject => go !== null);
  }, [gameObject, get, lastUpdate]);
}
