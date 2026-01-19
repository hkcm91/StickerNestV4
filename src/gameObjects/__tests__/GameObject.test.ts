/**
 * StickerNest - GameObject Unit Tests
 *
 * Tests for the unified component system including:
 * - GameObject creation and lifecycle
 * - Component attachment and removal
 * - Transform integration
 * - Tag management
 * - Hierarchy (parent-child relationships)
 *
 * @module GameObject.test
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameObject } from '../GameObject';
import { Component, componentRegistry } from '../Component';
import { GameObjectManager, resetGameObjectManager } from '../GameObjectManager';
import { resetTransformService } from '../../services/TransformService';
import type { IGameObject } from '../../types/gameObject';
import type { Transform } from '../../types/transform';

// ============================================================================
// TEST COMPONENT
// ============================================================================

class TestComponent extends Component {
  static override readonly TYPE = 'test';

  public startCalled = false;
  public updateCount = 0;
  public destroyCalled = false;
  public lastDeltaTime = 0;

  constructor(name?: string) {
    super(name ?? 'TestComponent');
  }

  override start() {
    this.startCalled = true;
  }

  override update(deltaTime: number) {
    this.updateCount++;
    this.lastDeltaTime = deltaTime;
  }

  override destroy() {
    this.destroyCalled = true;
  }
}

class CounterComponent extends Component {
  static override readonly TYPE = 'counter';

  public count = 0;

  override update() {
    this.count++;
  }
}

// ============================================================================
// SETUP / TEARDOWN
// ============================================================================

describe('GameObject', () => {
  beforeEach(() => {
    // Reset services before each test
    resetTransformService();
    resetGameObjectManager();
    componentRegistry.clear();
  });

  afterEach(() => {
    resetTransformService();
    resetGameObjectManager();
  });

  // ==========================================================================
  // CREATION TESTS
  // ==========================================================================

  describe('creation', () => {
    it('creates a GameObject with default values', () => {
      const go = new GameObject();

      expect(go.id).toBeDefined();
      expect(go.name).toContain('GameObject_');
      expect(go.enabled).toBe(true);
      expect(go.layer).toBe(0);
      expect(go.tags.size).toBe(0);
      expect(go.components.length).toBe(0);
    });

    it('creates a GameObject with custom config', () => {
      const go = new GameObject({
        id: 'custom-id',
        name: 'CustomObject',
        enabled: false,
        layer: 5,
        tags: ['enemy', 'monster'],
        metadata: { health: 100 },
      });

      expect(go.id).toBe('custom-id');
      expect(go.name).toBe('CustomObject');
      expect(go.enabled).toBe(false);
      expect(go.layer).toBe(5);
      expect(go.hasTag('enemy')).toBe(true);
      expect(go.hasTag('monster')).toBe(true);
      expect(go.metadata.health).toBe(100);
    });

    it('creates a GameObject with initial transform', () => {
      const go = new GameObject({
        transform: {
          position: { x: 100, y: 200 },
          rotation: 45,
          scale: { x: 2, y: 2 },
        },
      });

      const transform = go.worldTransform;
      expect(transform.position.x).toBe(100);
      expect(transform.position.y).toBe(200);
      expect(transform.rotation).toBe(45);
      expect(transform.scale.x).toBe(2);
    });
  });

  // ==========================================================================
  // COMPONENT TESTS
  // ==========================================================================

  describe('components', () => {
    it('adds a component', () => {
      const go = new GameObject({ name: 'Test' });
      const component = new TestComponent();

      go.addComponent(component);

      expect(go.components.length).toBe(1);
      expect(go.hasComponent('test')).toBe(true);
      expect(component.gameObject).toBe(go);
    });

    it('gets a component by type', () => {
      const go = new GameObject({ name: 'Test' });
      const component = new TestComponent();
      go.addComponent(component);

      const retrieved = go.getComponent<TestComponent>('test');

      expect(retrieved).toBe(component);
    });

    it('returns null for missing component', () => {
      const go = new GameObject({ name: 'Test' });

      const missing = go.getComponent('nonexistent');

      expect(missing).toBeNull();
    });

    it('removes a component by reference', () => {
      const go = new GameObject({ name: 'Test' });
      const component = new TestComponent();
      go.addComponent(component);

      const result = go.removeComponent(component);

      expect(result).toBe(true);
      expect(go.components.length).toBe(0);
      expect(go.hasComponent('test')).toBe(false);
    });

    it('removes a component by ID', () => {
      const go = new GameObject({ name: 'Test' });
      const component = new TestComponent();
      go.addComponent(component);

      const result = go.removeComponent(component.id);

      expect(result).toBe(true);
      expect(go.components.length).toBe(0);
    });

    it('calls destroy on removed component', () => {
      const go = new GameObject({ name: 'Test' });
      const component = new TestComponent();
      go.addComponent(component);

      go.removeComponent(component);

      expect(component.destroyCalled).toBe(true);
    });

    it('supports multiple components', () => {
      const go = new GameObject({ name: 'Test' });
      const test = new TestComponent();
      const counter = new CounterComponent();

      go.addComponent(test);
      go.addComponent(counter);

      expect(go.components.length).toBe(2);
      expect(go.hasComponent('test')).toBe(true);
      expect(go.hasComponent('counter')).toBe(true);
    });
  });

  // ==========================================================================
  // TAG TESTS
  // ==========================================================================

  describe('tags', () => {
    it('adds a tag', () => {
      const go = new GameObject({ name: 'Test' });

      go.addTag('enemy');

      expect(go.hasTag('enemy')).toBe(true);
      expect(go.tags.size).toBe(1);
    });

    it('removes a tag', () => {
      const go = new GameObject({ name: 'Test', tags: ['enemy'] });

      go.removeTag('enemy');

      expect(go.hasTag('enemy')).toBe(false);
      expect(go.tags.size).toBe(0);
    });

    it('ignores duplicate tags', () => {
      const go = new GameObject({ name: 'Test' });

      go.addTag('enemy');
      go.addTag('enemy');

      expect(go.tags.size).toBe(1);
    });
  });

  // ==========================================================================
  // TRANSFORM TESTS
  // ==========================================================================

  describe('transform', () => {
    it('sets local position', () => {
      const go = new GameObject({ name: 'Test' });

      go.setLocalPosition(100, 200);

      expect(go.localTransform.position.x).toBe(100);
      expect(go.localTransform.position.y).toBe(200);
    });

    it('sets world position', () => {
      const go = new GameObject({ name: 'Test' });

      go.setWorldPosition(150, 250);

      expect(go.worldTransform.position.x).toBe(150);
      expect(go.worldTransform.position.y).toBe(250);
    });

    it('sets rotation', () => {
      const go = new GameObject({ name: 'Test' });

      go.setLocalRotation(90);

      expect(go.localTransform.rotation).toBe(90);
    });

    it('sets scale', () => {
      const go = new GameObject({ name: 'Test' });

      go.setLocalScale(2, 3);

      expect(go.localTransform.scale.x).toBe(2);
      expect(go.localTransform.scale.y).toBe(3);
    });
  });

  // ==========================================================================
  // HIERARCHY TESTS
  // ==========================================================================

  describe('hierarchy', () => {
    it('sets parent', () => {
      const parent = new GameObject({ name: 'Parent' });
      const child = new GameObject({ name: 'Child' });

      child.setParent(parent);

      expect(child.parentId).toBe(parent.id);
      expect(parent.childIds).toContain(child.id);
    });

    it('sets parent by ID', () => {
      const parent = new GameObject({ name: 'Parent' });
      const child = new GameObject({ name: 'Child' });

      child.setParent(parent.id);

      expect(child.parentId).toBe(parent.id);
    });

    it('clears parent', () => {
      const parent = new GameObject({ name: 'Parent' });
      const child = new GameObject({ name: 'Child', parentId: parent.id });

      child.setParent(null);

      expect(child.parentId).toBeNull();
    });

    it('inherits parent transform', () => {
      const parent = new GameObject({
        name: 'Parent',
        transform: { position: { x: 100, y: 100 } },
      });
      const child = new GameObject({
        name: 'Child',
        parentId: parent.id,
        transform: { position: { x: 50, y: 50 } },
      });

      // Child's world position should be parent + local
      expect(child.worldTransform.position.x).toBe(150);
      expect(child.worldTransform.position.y).toBe(150);
    });
  });

  // ==========================================================================
  // LIFECYCLE TESTS
  // ==========================================================================

  describe('lifecycle', () => {
    it('starts components', async () => {
      const go = new GameObject({ name: 'Test' });
      const component = new TestComponent();
      go.addComponent(component);

      await go.start();

      expect(go.isStarted).toBe(true);
      expect(component.startCalled).toBe(true);
    });

    it('stops components', async () => {
      const go = new GameObject({ name: 'Test' });
      const component = new TestComponent();
      go.addComponent(component);

      await go.start();
      await go.stop();

      expect(go.isStarted).toBe(false);
    });

    it('destroys GameObject and components', () => {
      const go = new GameObject({ name: 'Test' });
      const component = new TestComponent();
      go.addComponent(component);

      go.destroy();

      expect(go.isDestroyed).toBe(true);
      expect(component.destroyCalled).toBe(true);
    });

    it('cannot add components after destroy', () => {
      const go = new GameObject({ name: 'Test' });
      go.destroy();

      expect(() => go.addComponent(new TestComponent())).toThrow();
    });
  });

  // ==========================================================================
  // UPDATE TESTS
  // ==========================================================================

  describe('update', () => {
    it('calls update on enabled components', async () => {
      const go = new GameObject({ name: 'Test' });
      const component = new TestComponent();
      go.addComponent(component);
      await go.start();

      go._update(0.016);

      expect(component.updateCount).toBe(1);
      expect(component.lastDeltaTime).toBeCloseTo(0.016);
    });

    it('skips update when disabled', async () => {
      const go = new GameObject({ name: 'Test' });
      const component = new TestComponent();
      go.addComponent(component);
      await go.start();

      go.enabled = false;
      go._update(0.016);

      expect(component.updateCount).toBe(0);
    });

    it('skips disabled components', async () => {
      const go = new GameObject({ name: 'Test' });
      const component = new TestComponent();
      go.addComponent(component);
      await go.start();

      component.enabled = false;
      go._update(0.016);

      expect(component.updateCount).toBe(0);
    });
  });
});

// ============================================================================
// GAMEOBJECT MANAGER TESTS
// ============================================================================

describe('GameObjectManager', () => {
  let manager: GameObjectManager;

  beforeEach(() => {
    resetTransformService();
    resetGameObjectManager();
    manager = new GameObjectManager();
  });

  afterEach(() => {
    manager.clear();
    resetTransformService();
  });

  describe('creation', () => {
    it('creates GameObjects', () => {
      const go = manager.create({ name: 'Test' });

      expect(go).toBeDefined();
      expect(go.name).toBe('Test');
      expect(manager.getCount()).toBe(1);
    });

    it('gets GameObjects by ID', () => {
      const created = manager.create({ name: 'Test' });

      const retrieved = manager.get(created.id);

      expect(retrieved).toBe(created);
    });

    it('returns null for missing ID', () => {
      const result = manager.get('nonexistent');

      expect(result).toBeNull();
    });

    it('destroys GameObjects', () => {
      const go = manager.create({ name: 'Test' });

      const result = manager.destroy(go.id);

      expect(result).toBe(true);
      expect(manager.getCount()).toBe(0);
      expect(manager.get(go.id)).toBeNull();
    });
  });

  describe('queries', () => {
    it('finds by tag', () => {
      manager.create({ name: 'Enemy1', tags: ['enemy'] });
      manager.create({ name: 'Enemy2', tags: ['enemy'] });
      manager.create({ name: 'Player', tags: ['player'] });

      const enemies = manager.findByTag('enemy');

      expect(enemies.length).toBe(2);
    });

    it('finds by name', () => {
      manager.create({ name: 'Goblin' });
      manager.create({ name: 'Goblin King' });
      manager.create({ name: 'Orc' });

      const goblins = manager.findByName('Goblin');

      expect(goblins.length).toBe(2);
    });

    it('finds with complex query', () => {
      manager.create({ name: 'E1', tags: ['enemy', 'flying'], layer: 1 });
      manager.create({ name: 'E2', tags: ['enemy', 'ground'], layer: 1 });
      manager.create({ name: 'E3', tags: ['enemy', 'flying'], layer: 2 });

      const result = manager.find({
        tags: ['enemy', 'flying'],
        layer: 1,
      });

      expect(result.length).toBe(1);
      expect(result[0].name).toBe('E1');
    });

    it('finds with component filter', () => {
      const go1 = manager.create({ name: 'WithTest' });
      go1.addComponent(new TestComponent());
      manager.create({ name: 'WithoutTest' });

      const result = manager.find({ hasComponents: ['test'] });

      expect(result.length).toBe(1);
      expect(result[0].name).toBe('WithTest');
    });
  });

  describe('hierarchy', () => {
    it('gets root GameObjects', () => {
      const parent = manager.create({ name: 'Parent' });
      manager.create({ name: 'Child', parentId: parent.id });
      manager.create({ name: 'Root2' });

      const roots = manager.getRoots();

      expect(roots.length).toBe(2);
    });

    it('destroys children cascading', () => {
      const parent = manager.create({ name: 'Parent' });
      const child1 = manager.create({ name: 'Child1', parentId: parent.id });
      const child2 = manager.create({ name: 'Child2', parentId: parent.id });

      manager.destroy(parent.id, true);

      expect(manager.getCount()).toBe(0);
      expect(manager.get(child1.id)).toBeNull();
      expect(manager.get(child2.id)).toBeNull();
    });
  });

  describe('update loop', () => {
    it('starts and stops', () => {
      expect(manager.isRunning).toBe(false);

      manager.start();
      expect(manager.isRunning).toBe(true);

      manager.stop();
      expect(manager.isRunning).toBe(false);
    });

    it('pauses and resumes', () => {
      manager.start();

      manager.pause();
      expect(manager.isPaused).toBe(true);

      manager.resume();
      expect(manager.isPaused).toBe(false);

      manager.stop();
    });

    it('updates components', async () => {
      const go = manager.create({ name: 'Test' });
      const component = new TestComponent();
      go.addComponent(component);

      manager.start();
      await new Promise((resolve) => setTimeout(resolve, 50));
      manager.stop();

      expect(component.startCalled).toBe(true);
      expect(component.updateCount).toBeGreaterThan(0);
    });
  });

  describe('clear', () => {
    it('removes all GameObjects', () => {
      manager.create({ name: 'Test1' });
      manager.create({ name: 'Test2' });

      manager.clear();

      expect(manager.getCount()).toBe(0);
    });
  });
});

// ============================================================================
// COMPONENT REGISTRY TESTS
// ============================================================================

describe('ComponentRegistry', () => {
  beforeEach(() => {
    componentRegistry.clear();
  });

  it('registers components', () => {
    componentRegistry.register({
      type: 'test',
      displayName: 'Test',
      category: 'test',
      description: 'A test component',
      constructor: TestComponent,
    });

    expect(componentRegistry.has('test')).toBe(true);
  });

  it('creates components by type', () => {
    componentRegistry.register({
      type: 'test',
      displayName: 'Test',
      category: 'test',
      description: 'A test component',
      constructor: TestComponent,
    });

    const component = componentRegistry.create<TestComponent>('test');

    expect(component).toBeInstanceOf(TestComponent);
  });

  it('returns null for unknown types', () => {
    const component = componentRegistry.create('unknown');

    expect(component).toBeNull();
  });

  it('gets components by category', () => {
    componentRegistry.register({
      type: 'test1',
      displayName: 'Test 1',
      category: 'physics',
      description: 'Test',
      constructor: TestComponent,
    });
    componentRegistry.register({
      type: 'test2',
      displayName: 'Test 2',
      category: 'physics',
      description: 'Test',
      constructor: TestComponent,
    });
    componentRegistry.register({
      type: 'test3',
      displayName: 'Test 3',
      category: 'rendering',
      description: 'Test',
      constructor: TestComponent,
    });

    const physics = componentRegistry.getByCategory('physics');

    expect(physics.length).toBe(2);
  });
});
