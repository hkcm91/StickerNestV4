/**
 * StickerNest - Entity Bridge Service
 *
 * Bridges existing canvas entities (from useCanvasEntityStore) and widgets
 * (from useCanvasStore) to GameObjects, enabling them to participate
 * in the unified scene hierarchy.
 *
 * The bridge:
 * - Creates GameObjects for existing entities
 * - Syncs transforms bidirectionally
 * - Maintains type-specific components
 * - Handles entity lifecycle (create, update, delete)
 *
 * @module EntityBridge
 * @version 1.0.0
 */

import { eventBus } from './eventBus';
import { getGameObjectManager } from '../gameObjects/GameObjectManager';
import { getTransformService } from './TransformService';
import {
  VectorComponent,
  TextEntityComponent,
  ImageComponent,
  Object3DComponent,
  ButtonComponent,
} from '../gameObjects/components/EntityComponents';
import {
  WidgetComponent,
} from '../gameObjects/components/WidgetComponent';
import type { CanvasEntity, CanvasEntityType } from '../types/canvasEntity';
import type { WidgetInstance } from '../types/domain';
import type { IGameObject } from '../types/gameObject';

// ============================================================================
// TYPES
// ============================================================================

interface BridgedEntity {
  entityId: string;
  gameObjectId: string;
  type: 'canvas-entity' | 'widget';
  entityType?: CanvasEntityType;
}

// ============================================================================
// ENTITY BRIDGE SERVICE
// ============================================================================

class EntityBridgeService {
  private bridgedEntities: Map<string, BridgedEntity> = new Map();
  private gameObjectToEntity: Map<string, string> = new Map();
  private initialized = false;

  constructor() {
    this.handleEntityCreated = this.handleEntityCreated.bind(this);
    this.handleEntityUpdated = this.handleEntityUpdated.bind(this);
    this.handleEntityDeleted = this.handleEntityDeleted.bind(this);
    this.handleWidgetCreated = this.handleWidgetCreated.bind(this);
    this.handleWidgetUpdated = this.handleWidgetUpdated.bind(this);
    this.handleWidgetDeleted = this.handleWidgetDeleted.bind(this);
    this.handleGameObjectTransformChanged = this.handleGameObjectTransformChanged.bind(this);
  }

  /**
   * Initialize the bridge service
   * Sets up event listeners for entity and widget changes
   */
  initialize(): void {
    if (this.initialized) return;

    // Listen for canvas entity events
    eventBus.on('canvasEntity:created', this.handleEntityCreated);
    eventBus.on('canvasEntity:updated', this.handleEntityUpdated);
    eventBus.on('canvasEntity:deleted', this.handleEntityDeleted);

    // Listen for widget events
    eventBus.on('widget:created', this.handleWidgetCreated);
    eventBus.on('widget:updated', this.handleWidgetUpdated);
    eventBus.on('widget:deleted', this.handleWidgetDeleted);

    // Listen for component-driven entity events
    eventBus.on('entityComponent:create', this.handleComponentEntityCreate.bind(this));
    eventBus.on('entityComponent:updateTransform', this.handleComponentTransformUpdate.bind(this));
    eventBus.on('entityComponent:destroy', this.handleComponentEntityDestroy.bind(this));

    this.initialized = true;
  }

  /**
   * Destroy the bridge service
   */
  destroy(): void {
    eventBus.off('canvasEntity:created', this.handleEntityCreated);
    eventBus.off('canvasEntity:updated', this.handleEntityUpdated);
    eventBus.off('canvasEntity:deleted', this.handleEntityDeleted);
    eventBus.off('widget:created', this.handleWidgetCreated);
    eventBus.off('widget:updated', this.handleWidgetUpdated);
    eventBus.off('widget:deleted', this.handleWidgetDeleted);

    this.bridgedEntities.clear();
    this.gameObjectToEntity.clear();
    this.initialized = false;
  }

  /**
   * Bridge an existing canvas entity to a GameObject
   */
  bridgeCanvasEntity(entity: CanvasEntity): IGameObject | null {
    // Check if already bridged
    if (this.bridgedEntities.has(entity.id)) {
      const bridged = this.bridgedEntities.get(entity.id)!;
      return getGameObjectManager().get(bridged.gameObjectId);
    }

    const manager = getGameObjectManager();

    // Create GameObject with matching transform
    const gameObject = manager.create({
      name: entity.name,
      transform: {
        position: { x: entity.x, y: entity.y },
        rotation: entity.rotation,
        scale: { x: entity.width / 100, y: entity.height / 100 }, // Normalize scale
      },
      layer: entity.zIndex,
      tags: [`entity:${entity.type}`, 'canvas-entity'],
    });

    // Add type-specific component
    this.addEntityComponent(gameObject, entity);

    // Track the bridge
    this.bridgedEntities.set(entity.id, {
      entityId: entity.id,
      gameObjectId: gameObject.id,
      type: 'canvas-entity',
      entityType: entity.type,
    });
    this.gameObjectToEntity.set(gameObject.id, entity.id);

    return gameObject;
  }

  /**
   * Bridge an existing widget to a GameObject
   */
  bridgeWidget(widget: WidgetInstance): IGameObject | null {
    // Check if already bridged
    if (this.bridgedEntities.has(widget.id)) {
      const bridged = this.bridgedEntities.get(widget.id)!;
      return getGameObjectManager().get(bridged.gameObjectId);
    }

    const manager = getGameObjectManager();
    const transformService = getTransformService();

    // Create GameObject with matching transform
    const gameObject = manager.create({
      name: widget.name || `Widget ${widget.id.slice(0, 8)}`,
      transform: {
        position: { x: widget.position.x, y: widget.position.y },
        rotation: widget.rotation,
        scale: { x: widget.width / 100, y: widget.height / 100 },
      },
      layer: widget.zIndex,
      tags: ['widget'],
      parentId: widget.parentId ?? undefined,
    });

    // Add widget component
    const widgetComponent = new WidgetComponent({
      widgetDefId: widget.widgetDefId,
      canvasId: widget.canvasId,
      width: widget.width,
      height: widget.height,
      zIndex: widget.zIndex,
      syncTransform: true,
      state: widget.state,
    });
    gameObject.addComponent(widgetComponent);

    // Track the bridge
    this.bridgedEntities.set(widget.id, {
      entityId: widget.id,
      gameObjectId: gameObject.id,
      type: 'widget',
    });
    this.gameObjectToEntity.set(gameObject.id, widget.id);

    return gameObject;
  }

  /**
   * Get the GameObject for an entity ID
   */
  getGameObjectForEntity(entityId: string): IGameObject | null {
    const bridged = this.bridgedEntities.get(entityId);
    if (!bridged) return null;
    return getGameObjectManager().get(bridged.gameObjectId);
  }

  /**
   * Get the entity ID for a GameObject
   */
  getEntityForGameObject(gameObjectId: string): string | null {
    return this.gameObjectToEntity.get(gameObjectId) ?? null;
  }

  /**
   * Unbridge an entity
   */
  unbridgeEntity(entityId: string): void {
    const bridged = this.bridgedEntities.get(entityId);
    if (!bridged) return;

    // Destroy the GameObject
    getGameObjectManager().destroy(bridged.gameObjectId);

    // Clean up tracking
    this.bridgedEntities.delete(entityId);
    this.gameObjectToEntity.delete(bridged.gameObjectId);
  }

  /**
   * Bridge all existing entities
   */
  bridgeAllExisting(
    entities: CanvasEntity[],
    widgets: WidgetInstance[]
  ): void {
    entities.forEach((entity) => this.bridgeCanvasEntity(entity));
    widgets.forEach((widget) => this.bridgeWidget(widget));
  }

  /**
   * Get all bridged entities
   */
  getAllBridged(): BridgedEntity[] {
    return Array.from(this.bridgedEntities.values());
  }

  // === PRIVATE METHODS ===

  private addEntityComponent(gameObject: IGameObject, entity: CanvasEntity): void {
    switch (entity.type) {
      case 'vector':
        gameObject.addComponent(
          new VectorComponent({
            shapeType: entity.shapeType,
            fill: entity.fill,
            fillOpacity: entity.fillOpacity,
            stroke: entity.stroke,
            strokeWidth: entity.strokeWidth,
            cornerRadius: entity.cornerRadius,
            width: entity.width,
            height: entity.height,
          })
        );
        break;

      case 'text':
        gameObject.addComponent(
          new TextEntityComponent({
            content: entity.content,
            fontFamily: entity.fontFamily,
            fontSize: entity.fontSize,
            fontWeight: entity.fontWeight,
            color: entity.color,
            textAlign: entity.textAlign,
            width: entity.width,
            height: entity.height,
          })
        );
        break;

      case 'image':
        gameObject.addComponent(
          new ImageComponent({
            src: entity.src,
            alt: entity.alt,
            objectFit: entity.objectFit,
            borderRadius: entity.borderRadius,
            width: entity.width,
            height: entity.height,
          })
        );
        break;

      case 'object3d':
        gameObject.addComponent(
          new Object3DComponent({
            primitiveType: entity.primitiveType,
            depth: entity.depth,
            color: entity.color,
            materialType: entity.materialType,
            metalness: entity.metalness,
            roughness: entity.roughness,
            width: entity.width,
            height: entity.height,
          })
        );
        break;

      case 'button':
        gameObject.addComponent(
          new ButtonComponent({
            label: entity.label,
            href: entity.href,
            openInNewTab: entity.openInNewTab,
            rel: entity.rel,
            ariaLabel: entity.ariaLabel,
            disabled: entity.disabled,
            backgroundColor: entity.backgroundColor,
            textColor: entity.textColor,
            borderColor: entity.borderColor,
            borderWidth: entity.borderWidth,
            borderRadius: entity.borderRadius,
            fontFamily: entity.fontFamily,
            fontSize: entity.fontSize,
            fontWeight: entity.fontWeight,
            textAlign: entity.textAlign,
            letterSpacing: entity.letterSpacing,
            textTransform: entity.textTransform,
            textDecoration: entity.textDecoration,
            paddingX: entity.paddingX,
            paddingY: entity.paddingY,
            imageSrc: entity.imageSrc,
            imageFit: entity.imageFit,
            hoverBackgroundColor: entity.hoverBackgroundColor,
            hoverTextColor: entity.hoverTextColor,
            hoverBorderColor: entity.hoverBorderColor,
            activeBackgroundColor: entity.activeBackgroundColor,
            activeTextColor: entity.activeTextColor,
            activeBorderColor: entity.activeBorderColor,
            shadow: entity.shadow,
            width: entity.width,
            height: entity.height,
          })
        );
        break;
    }
  }

  // === EVENT HANDLERS ===

  private handleEntityCreated(data: { entity: CanvasEntity }): void {
    this.bridgeCanvasEntity(data.entity);
  }

  private handleEntityUpdated(data: { entity: CanvasEntity }): void {
    const bridged = this.bridgedEntities.get(data.entity.id);
    if (!bridged) return;

    const gameObject = getGameObjectManager().get(bridged.gameObjectId);
    if (!gameObject) return;

    // Update transform
    gameObject.setWorldPosition(data.entity.x, data.entity.y);
    gameObject.setLocalRotation(data.entity.rotation);
    gameObject.setLocalScale(
      data.entity.width / 100,
      data.entity.height / 100
    );
  }

  private handleEntityDeleted(data: { entityId: string }): void {
    this.unbridgeEntity(data.entityId);
  }

  private handleWidgetCreated(data: { widget: WidgetInstance }): void {
    this.bridgeWidget(data.widget);
  }

  private handleWidgetUpdated(data: { widget: WidgetInstance }): void {
    const bridged = this.bridgedEntities.get(data.widget.id);
    if (!bridged) return;

    const gameObject = getGameObjectManager().get(bridged.gameObjectId);
    if (!gameObject) return;

    // Update transform
    gameObject.setWorldPosition(data.widget.position.x, data.widget.position.y);
    gameObject.setLocalRotation(data.widget.rotation);
    gameObject.setLocalScale(
      data.widget.width / 100,
      data.widget.height / 100
    );

    // Update parent if changed
    if (data.widget.parentId !== gameObject.parentId) {
      gameObject.setParent(data.widget.parentId ?? null);
    }
  }

  private handleWidgetDeleted(data: { widgetId: string }): void {
    this.unbridgeEntity(data.widgetId);
  }

  private handleGameObjectTransformChanged(data: {
    gameObjectId: string;
    worldTransform: { position: { x: number; y: number } };
  }): void {
    const entityId = this.gameObjectToEntity.get(data.gameObjectId);
    if (!entityId) return;

    const bridged = this.bridgedEntities.get(entityId);
    if (!bridged) return;

    // Emit update event for the entity/widget to sync
    if (bridged.type === 'canvas-entity') {
      eventBus.emit('entityBridge:entityTransformChanged', {
        entityId,
        position: data.worldTransform.position,
      });
    } else if (bridged.type === 'widget') {
      eventBus.emit('entityBridge:widgetTransformChanged', {
        widgetId: entityId,
        position: data.worldTransform.position,
      });
    }
  }

  private handleComponentEntityCreate(data: {
    entityType: string;
    entityData: Record<string, unknown>;
    gameObjectId: string;
    canvasId: string;
  }): void {
    // Emit event for canvas entity store to create the visual
    eventBus.emit('entityBridge:createEntity', data);
  }

  private handleComponentTransformUpdate(data: {
    entityInstanceId: string;
    entityType: string;
    position: { x: number; y: number };
    rotation: number;
  }): void {
    // Emit event for canvas entity store to update position
    eventBus.emit('entityBridge:updateEntityTransform', data);
  }

  private handleComponentEntityDestroy(data: {
    entityInstanceId: string;
    entityType: string;
  }): void {
    // Emit event for canvas entity store to delete
    eventBus.emit('entityBridge:destroyEntity', data);
  }
}

// ============================================================================
// SINGLETON
// ============================================================================

let entityBridgeInstance: EntityBridgeService | null = null;

/**
 * Get the singleton EntityBridge instance
 */
export function getEntityBridge(): EntityBridgeService {
  if (!entityBridgeInstance) {
    entityBridgeInstance = new EntityBridgeService();
  }
  return entityBridgeInstance;
}

/**
 * Reset the EntityBridge instance (for testing)
 */
export function resetEntityBridge(): void {
  entityBridgeInstance?.destroy();
  entityBridgeInstance = null;
}

export { EntityBridgeService };
