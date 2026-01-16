/**
 * Transform Service Tests
 *
 * TDD tests for the TransformService covering:
 * - Hierarchy management (register, unregister, reparent)
 * - Transform computation (world from local + parent)
 * - Dirty flag propagation
 * - Event emission
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  TransformService,
  combineTransforms2D,
  combineTransforms3D,
  resetTransformService,
} from '../TransformService';
import type {
  Transform2D,
  Transform3D,
  TransformChangeEvent,
  HierarchyChangeEvent,
} from '../../types/transform';
import { createDefaultTransform2D, createDefaultTransform3D } from '../../types/transform';

// Mock event bus to avoid side effects
vi.mock('../eventBus', () => ({
  eventBus: {
    emit: vi.fn(),
    on: vi.fn(() => vi.fn()),
    off: vi.fn(),
  },
}));

describe('TransformService', () => {
  let service: TransformService;

  beforeEach(() => {
    resetTransformService();
    service = new TransformService();
  });

  // ============================================
  // Hierarchy Management Tests
  // ============================================

  describe('hierarchy management', () => {
    describe('register', () => {
      it('registers a root widget', () => {
        const transform = createDefaultTransform2D();
        service.register('widget-1', null, transform);

        expect(service.isRegistered('widget-1')).toBe(true);
        expect(service.getRoots()).toContain('widget-1');
        expect(service.getParent('widget-1')).toBeNull();
      });

      it('registers a child widget with parent', () => {
        const transform = createDefaultTransform2D();
        service.register('parent', null, transform);
        service.register('child', 'parent', transform);

        expect(service.isRegistered('child')).toBe(true);
        expect(service.getParent('child')).toBe('parent');
        expect(service.getChildren('parent')).toContain('child');
      });

      it('registers multiple children under same parent', () => {
        const transform = createDefaultTransform2D();
        service.register('parent', null, transform);
        service.register('child-1', 'parent', transform);
        service.register('child-2', 'parent', transform);
        service.register('child-3', 'parent', transform);

        const children = service.getChildren('parent');
        expect(children).toHaveLength(3);
        expect(children).toContain('child-1');
        expect(children).toContain('child-2');
        expect(children).toContain('child-3');
      });

      it('prevents circular references on registration', () => {
        const transform = createDefaultTransform2D();
        service.register('A', null, transform);
        service.register('B', 'A', transform);

        // Try to register A under B (would create A -> B -> A cycle)
        const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

        // This should be prevented
        service.register('A-duplicate', 'B', transform);
        service.setParent('A', 'B');

        // A should still be a root
        expect(service.getParent('A')).toBeNull();
        consoleSpy.mockRestore();
      });
    });

    describe('unregister', () => {
      it('unregisters a widget', () => {
        const transform = createDefaultTransform2D();
        service.register('widget-1', null, transform);
        service.unregister('widget-1');

        expect(service.isRegistered('widget-1')).toBe(false);
        expect(service.getRoots()).not.toContain('widget-1');
      });

      it('cascades unregister to children by default', () => {
        const transform = createDefaultTransform2D();
        service.register('parent', null, transform);
        service.register('child', 'parent', transform);
        service.register('grandchild', 'child', transform);

        service.unregister('parent', true);

        expect(service.isRegistered('parent')).toBe(false);
        expect(service.isRegistered('child')).toBe(false);
        expect(service.isRegistered('grandchild')).toBe(false);
      });

      it('reparents children to grandparent when cascade is false', () => {
        const transform = createDefaultTransform2D();
        service.register('grandparent', null, transform);
        service.register('parent', 'grandparent', transform);
        service.register('child', 'parent', transform);

        service.unregister('parent', false);

        expect(service.isRegistered('parent')).toBe(false);
        expect(service.isRegistered('child')).toBe(true);
        expect(service.getParent('child')).toBe('grandparent');
        expect(service.getChildren('grandparent')).toContain('child');
      });

      it('makes children roots when parent is unregistered without cascade and no grandparent', () => {
        const transform = createDefaultTransform2D();
        service.register('parent', null, transform);
        service.register('child', 'parent', transform);

        service.unregister('parent', false);

        expect(service.isRegistered('child')).toBe(true);
        expect(service.getParent('child')).toBeNull();
        expect(service.getRoots()).toContain('child');
      });
    });

    describe('setParent', () => {
      it('changes a widget parent', () => {
        const transform = createDefaultTransform2D();
        service.register('parent-1', null, transform);
        service.register('parent-2', null, transform);
        service.register('child', 'parent-1', transform);

        service.setParent('child', 'parent-2');

        expect(service.getParent('child')).toBe('parent-2');
        expect(service.getChildren('parent-1')).not.toContain('child');
        expect(service.getChildren('parent-2')).toContain('child');
      });

      it('makes a child a root when parent is set to null', () => {
        const transform = createDefaultTransform2D();
        service.register('parent', null, transform);
        service.register('child', 'parent', transform);

        service.setParent('child', null);

        expect(service.getParent('child')).toBeNull();
        expect(service.getRoots()).toContain('child');
        expect(service.getChildren('parent')).not.toContain('child');
      });

      it('makes a root a child when parent is set', () => {
        const transform = createDefaultTransform2D();
        service.register('widget-1', null, transform);
        service.register('widget-2', null, transform);

        expect(service.getRoots()).toContain('widget-1');
        expect(service.getRoots()).toContain('widget-2');

        service.setParent('widget-2', 'widget-1');

        expect(service.getRoots()).not.toContain('widget-2');
        expect(service.getParent('widget-2')).toBe('widget-1');
      });

      it('prevents circular references when reparenting', () => {
        const transform = createDefaultTransform2D();
        service.register('A', null, transform);
        service.register('B', 'A', transform);
        service.register('C', 'B', transform);

        const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

        // Try to set A's parent to C (would create A -> B -> C -> A cycle)
        service.setParent('A', 'C');

        // A should still be a root
        expect(service.getParent('A')).toBeNull();
        consoleSpy.mockRestore();
      });
    });

    describe('hierarchy queries', () => {
      it('getAncestors returns all ancestors from parent to root', () => {
        const transform = createDefaultTransform2D();
        service.register('root', null, transform);
        service.register('level-1', 'root', transform);
        service.register('level-2', 'level-1', transform);
        service.register('level-3', 'level-2', transform);

        const ancestors = service.getAncestors('level-3');

        expect(ancestors).toEqual(['level-2', 'level-1', 'root']);
      });

      it('getDescendants returns all descendants in BFS order', () => {
        const transform = createDefaultTransform2D();
        service.register('root', null, transform);
        service.register('child-1', 'root', transform);
        service.register('child-2', 'root', transform);
        service.register('grandchild-1a', 'child-1', transform);
        service.register('grandchild-1b', 'child-1', transform);

        const descendants = service.getDescendants('root');

        expect(descendants).toHaveLength(4);
        // BFS order: children before grandchildren
        expect(descendants.indexOf('child-1')).toBeLessThan(descendants.indexOf('grandchild-1a'));
        expect(descendants.indexOf('child-2')).toBeLessThan(descendants.indexOf('grandchild-1a'));
      });

      it('getDepth returns correct hierarchy depth', () => {
        const transform = createDefaultTransform2D();
        service.register('root', null, transform);
        service.register('level-1', 'root', transform);
        service.register('level-2', 'level-1', transform);

        expect(service.getDepth('root')).toBe(0);
        expect(service.getDepth('level-1')).toBe(1);
        expect(service.getDepth('level-2')).toBe(2);
      });
    });
  });

  // ============================================
  // Transform Computation Tests
  // ============================================

  describe('transform computation', () => {
    describe('2D transforms', () => {
      it('world transform equals local for root widgets', () => {
        const transform: Transform2D = {
          position: { x: 100, y: 200 },
          rotation: 45,
          scale: { x: 2, y: 2 },
        };

        service.register('root', null, transform);

        const world = service.getWorldTransform('root') as Transform2D;
        expect(world.position.x).toBe(100);
        expect(world.position.y).toBe(200);
        expect(world.rotation).toBe(45);
        expect(world.scale.x).toBe(2);
      });

      it('computes world position from local + parent (no rotation)', () => {
        const parentTransform: Transform2D = {
          position: { x: 100, y: 100 },
          rotation: 0,
          scale: { x: 1, y: 1 },
        };
        const childTransform: Transform2D = {
          position: { x: 50, y: 50 },
          rotation: 0,
          scale: { x: 1, y: 1 },
        };

        service.register('parent', null, parentTransform);
        service.register('child', 'parent', childTransform);

        const world = service.getWorldTransform('child') as Transform2D;
        expect(world.position.x).toBe(150); // 100 + 50
        expect(world.position.y).toBe(150); // 100 + 50
      });

      it('handles rotation inheritance', () => {
        const parentTransform: Transform2D = {
          position: { x: 0, y: 0 },
          rotation: 90, // 90 degrees
          scale: { x: 1, y: 1 },
        };
        const childTransform: Transform2D = {
          position: { x: 10, y: 0 }, // 10 units to the right
          rotation: 0,
          scale: { x: 1, y: 1 },
        };

        service.register('parent', null, parentTransform);
        service.register('child', 'parent', childTransform);

        const world = service.getWorldTransform('child') as Transform2D;

        // After 90 degree rotation, (10, 0) becomes (0, 10)
        expect(world.position.x).toBeCloseTo(0, 5);
        expect(world.position.y).toBeCloseTo(10, 5);
        expect(world.rotation).toBe(90);
      });

      it('handles scale inheritance', () => {
        const parentTransform: Transform2D = {
          position: { x: 0, y: 0 },
          rotation: 0,
          scale: { x: 2, y: 2 },
        };
        const childTransform: Transform2D = {
          position: { x: 10, y: 10 },
          rotation: 0,
          scale: { x: 0.5, y: 0.5 },
        };

        service.register('parent', null, parentTransform);
        service.register('child', 'parent', childTransform);

        const world = service.getWorldTransform('child') as Transform2D;

        // Position is scaled by parent scale
        expect(world.position.x).toBe(20); // 10 * 2
        expect(world.position.y).toBe(20);
        // Scale is multiplied
        expect(world.scale.x).toBe(1); // 2 * 0.5
        expect(world.scale.y).toBe(1);
      });

      it('handles combined rotation and scale', () => {
        const parentTransform: Transform2D = {
          position: { x: 100, y: 100 },
          rotation: 45,
          scale: { x: 2, y: 2 },
        };
        const childTransform: Transform2D = {
          position: { x: 10, y: 0 },
          rotation: 45,
          scale: { x: 1, y: 1 },
        };

        service.register('parent', null, parentTransform);
        service.register('child', 'parent', childTransform);

        const world = service.getWorldTransform('child') as Transform2D;

        // Rotation should add up
        expect(world.rotation).toBe(90); // 45 + 45

        // Scale should multiply
        expect(world.scale.x).toBe(2);
        expect(world.scale.y).toBe(2);
      });

      it('computes deep hierarchy correctly', () => {
        // Root at (100, 100)
        // Child at (50, 50) relative to root -> world (150, 150)
        // Grandchild at (25, 25) relative to child -> world (175, 175)
        const root: Transform2D = {
          position: { x: 100, y: 100 },
          rotation: 0,
          scale: { x: 1, y: 1 },
        };
        const child: Transform2D = {
          position: { x: 50, y: 50 },
          rotation: 0,
          scale: { x: 1, y: 1 },
        };
        const grandchild: Transform2D = {
          position: { x: 25, y: 25 },
          rotation: 0,
          scale: { x: 1, y: 1 },
        };

        service.register('root', null, root);
        service.register('child', 'root', child);
        service.register('grandchild', 'child', grandchild);

        const gcWorld = service.getWorldTransform('grandchild') as Transform2D;
        expect(gcWorld.position.x).toBe(175);
        expect(gcWorld.position.y).toBe(175);
      });
    });

    describe('3D transforms', () => {
      it('computes world position from local + parent (3D)', () => {
        const parentTransform: Transform3D = {
          position: { x: 100, y: 100, z: 100 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        };
        const childTransform: Transform3D = {
          position: { x: 50, y: 50, z: 50 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        };

        service.register('parent', null, parentTransform);
        service.register('child', 'parent', childTransform);

        const world = service.getWorldTransform('child') as Transform3D;
        expect(world.position.x).toBe(150);
        expect(world.position.y).toBe(150);
        expect(world.position.z).toBe(150);
      });

      it('handles 3D scale inheritance', () => {
        const parentTransform: Transform3D = {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 2, y: 3, z: 4 },
        };
        const childTransform: Transform3D = {
          position: { x: 10, y: 10, z: 10 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 0.5, y: 0.5, z: 0.5 },
        };

        service.register('parent', null, parentTransform);
        service.register('child', 'parent', childTransform);

        const world = service.getWorldTransform('child') as Transform3D;
        expect(world.position.x).toBe(20); // 10 * 2
        expect(world.position.y).toBe(30); // 10 * 3
        expect(world.position.z).toBe(40); // 10 * 4
        expect(world.scale.x).toBe(1);
        expect(world.scale.y).toBe(1.5);
        expect(world.scale.z).toBe(2);
      });
    });

    describe('setWorldTransform', () => {
      it('computes local transform when setting world transform', () => {
        const parentTransform: Transform2D = {
          position: { x: 100, y: 100 },
          rotation: 0,
          scale: { x: 1, y: 1 },
        };
        const childInitial: Transform2D = {
          position: { x: 0, y: 0 },
          rotation: 0,
          scale: { x: 1, y: 1 },
        };

        service.register('parent', null, parentTransform);
        service.register('child', 'parent', childInitial);

        // Set child's world position to (200, 200)
        const desiredWorld: Transform2D = {
          position: { x: 200, y: 200 },
          rotation: 0,
          scale: { x: 1, y: 1 },
        };

        service.setWorldTransform('child', desiredWorld);

        // Local should be (100, 100) since parent is at (100, 100)
        const local = service.getLocalTransform('child') as Transform2D;
        expect(local.position.x).toBeCloseTo(100, 5);
        expect(local.position.y).toBeCloseTo(100, 5);

        // World should be as set
        const world = service.getWorldTransform('child') as Transform2D;
        expect(world.position.x).toBeCloseTo(200, 5);
        expect(world.position.y).toBeCloseTo(200, 5);
      });
    });
  });

  // ============================================
  // Dirty Flag Propagation Tests
  // ============================================

  describe('dirty flag propagation', () => {
    it('marks children dirty when parent moves', () => {
      const transform = createDefaultTransform2D();
      service.register('parent', null, transform);
      service.register('child', 'parent', transform);
      service.register('grandchild', 'child', transform);

      // Get world transforms to clear dirty flags
      service.getWorldTransform('parent');
      service.getWorldTransform('child');
      service.getWorldTransform('grandchild');

      // Move parent
      service.setLocalTransform('parent', { position: { x: 100, y: 100 } });

      // Verify world transforms are updated
      const childWorld = service.getWorldTransform('child') as Transform2D;
      const gcWorld = service.getWorldTransform('grandchild') as Transform2D;

      expect(childWorld.position.x).toBe(100);
      expect(gcWorld.position.x).toBe(100);
    });

    it('only recomputes dirty nodes', () => {
      // This is more of an internal optimization test
      // We verify by checking that moving one branch doesn't affect another
      const transform = createDefaultTransform2D();
      service.register('root', null, transform);
      service.register('branch-a', 'root', { ...transform, position: { x: 10, y: 0 } });
      service.register('branch-b', 'root', { ...transform, position: { x: 0, y: 10 } });

      // Initial computation
      const initialA = service.getWorldTransform('branch-a') as Transform2D;
      const initialB = service.getWorldTransform('branch-b') as Transform2D;

      expect(initialA.position.x).toBe(10);
      expect(initialB.position.y).toBe(10);

      // Move branch-a
      service.setLocalTransform('branch-a', { position: { x: 20, y: 0 } });

      // Branch-b should be unchanged
      const afterB = service.getWorldTransform('branch-b') as Transform2D;
      expect(afterB.position.y).toBe(10);

      // Branch-a should be updated
      const afterA = service.getWorldTransform('branch-a') as Transform2D;
      expect(afterA.position.x).toBe(20);
    });
  });

  // ============================================
  // Event Emission Tests
  // ============================================

  describe('event emission', () => {
    it('emits transform change event when local transform changes', () => {
      const callback = vi.fn();
      const transform = createDefaultTransform2D();

      service.register('widget', null, transform);
      service.onTransformChange('widget', callback);

      service.setLocalTransform('widget', { position: { x: 100, y: 100 } });

      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'widget',
          space: 'local',
        })
      );
    });

    it('emits hierarchy change event when reparenting', () => {
      const callback = vi.fn();
      const transform = createDefaultTransform2D();

      service.register('parent-1', null, transform);
      service.register('parent-2', null, transform);
      service.register('child', 'parent-1', transform);

      service.onHierarchyChange(callback);
      service.setParent('child', 'parent-2');

      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'child',
          previousParentId: 'parent-1',
          newParentId: 'parent-2',
        })
      );
    });

    it('returns unsubscribe function from event subscriptions', () => {
      const callback = vi.fn();
      const transform = createDefaultTransform2D();

      service.register('widget', null, transform);
      const unsubscribe = service.onTransformChange('widget', callback);

      // Should receive event
      service.setLocalTransform('widget', { position: { x: 50, y: 50 } });
      expect(callback).toHaveBeenCalledTimes(1);

      // Unsubscribe
      unsubscribe();

      // Should not receive event
      service.setLocalTransform('widget', { position: { x: 100, y: 100 } });
      expect(callback).toHaveBeenCalledTimes(1); // Still 1
    });
  });

  // ============================================
  // Utility Tests
  // ============================================

  describe('utility methods', () => {
    it('clear removes all nodes', () => {
      const transform = createDefaultTransform2D();
      service.register('a', null, transform);
      service.register('b', null, transform);
      service.register('c', 'a', transform);

      expect(service.getNodeCount()).toBe(3);

      service.clear();

      expect(service.getNodeCount()).toBe(0);
      expect(service.getRoots()).toHaveLength(0);
    });

    it('getNode returns full node data', () => {
      const transform: Transform2D = {
        position: { x: 100, y: 200 },
        rotation: 45,
        scale: { x: 2, y: 2 },
      };

      service.register('widget', null, transform);
      service.getWorldTransform('widget'); // Clear dirty flag

      const node = service.getNode('widget');

      expect(node).not.toBeNull();
      expect(node?.id).toBe('widget');
      expect(node?.parentId).toBeNull();
      expect(node?.childIds).toEqual([]);
      expect(node?.dirty).toBe(false);
      expect((node?.localTransform as Transform2D).position.x).toBe(100);
    });
  });
});

// ============================================
// Transform Math Tests
// ============================================

describe('Transform Math', () => {
  describe('combineTransforms2D', () => {
    it('combines positions without rotation', () => {
      const parent: Transform2D = {
        position: { x: 10, y: 20 },
        rotation: 0,
        scale: { x: 1, y: 1 },
      };
      const local: Transform2D = {
        position: { x: 5, y: 5 },
        rotation: 0,
        scale: { x: 1, y: 1 },
      };

      const result = combineTransforms2D(parent, local);

      expect(result.position.x).toBe(15);
      expect(result.position.y).toBe(25);
    });

    it('applies parent rotation to local position', () => {
      const parent: Transform2D = {
        position: { x: 0, y: 0 },
        rotation: 90,
        scale: { x: 1, y: 1 },
      };
      const local: Transform2D = {
        position: { x: 10, y: 0 },
        rotation: 0,
        scale: { x: 1, y: 1 },
      };

      const result = combineTransforms2D(parent, local);

      // 90 degree rotation: (10, 0) -> (0, 10)
      expect(result.position.x).toBeCloseTo(0, 10);
      expect(result.position.y).toBeCloseTo(10, 10);
    });

    it('multiplies scales', () => {
      const parent: Transform2D = {
        position: { x: 0, y: 0 },
        rotation: 0,
        scale: { x: 2, y: 3 },
      };
      const local: Transform2D = {
        position: { x: 0, y: 0 },
        rotation: 0,
        scale: { x: 4, y: 5 },
      };

      const result = combineTransforms2D(parent, local);

      expect(result.scale.x).toBe(8);
      expect(result.scale.y).toBe(15);
    });

    it('adds rotations', () => {
      const parent: Transform2D = {
        position: { x: 0, y: 0 },
        rotation: 45,
        scale: { x: 1, y: 1 },
      };
      const local: Transform2D = {
        position: { x: 0, y: 0 },
        rotation: 30,
        scale: { x: 1, y: 1 },
      };

      const result = combineTransforms2D(parent, local);

      expect(result.rotation).toBe(75);
    });

    it('normalizes rotation to 0-360', () => {
      const parent: Transform2D = {
        position: { x: 0, y: 0 },
        rotation: 350,
        scale: { x: 1, y: 1 },
      };
      const local: Transform2D = {
        position: { x: 0, y: 0 },
        rotation: 20,
        scale: { x: 1, y: 1 },
      };

      const result = combineTransforms2D(parent, local);

      expect(result.rotation).toBe(10); // (350 + 20) % 360 = 10
    });
  });

  describe('combineTransforms3D', () => {
    it('combines 3D positions', () => {
      const parent: Transform3D = {
        position: { x: 10, y: 20, z: 30 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      };
      const local: Transform3D = {
        position: { x: 5, y: 5, z: 5 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      };

      const result = combineTransforms3D(parent, local);

      expect(result.position.x).toBe(15);
      expect(result.position.y).toBe(25);
      expect(result.position.z).toBe(35);
    });

    it('applies 3D scale to position', () => {
      const parent: Transform3D = {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 2, y: 3, z: 4 },
      };
      const local: Transform3D = {
        position: { x: 10, y: 10, z: 10 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      };

      const result = combineTransforms3D(parent, local);

      expect(result.position.x).toBe(20);
      expect(result.position.y).toBe(30);
      expect(result.position.z).toBe(40);
    });

    it('multiplies 3D scales', () => {
      const parent: Transform3D = {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 2, y: 2, z: 2 },
      };
      const local: Transform3D = {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 3, y: 3, z: 3 },
      };

      const result = combineTransforms3D(parent, local);

      expect(result.scale.x).toBe(6);
      expect(result.scale.y).toBe(6);
      expect(result.scale.z).toBe(6);
    });
  });
});
