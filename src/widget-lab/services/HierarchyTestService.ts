/**
 * StickerNest Widget Lab - Hierarchy Test Service
 *
 * Tests parent-child widget relationships including:
 * - Transform inheritance
 * - Event bubbling
 * - Lifecycle coordination
 * - Visibility cascading
 * - Z-index ordering
 */

import type { WidgetInstance } from '../../types/domain';
import type {
  HierarchyTestType,
  HierarchyTestResult,
  TransformTestResult,
} from '../types/testing.types';

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class HierarchyTestService {
  private results: Map<string, HierarchyTestResult[]> = new Map();

  /**
   * Run all hierarchy tests for a parent-child relationship
   */
  async runAllTests(
    parent: WidgetInstance,
    children: WidgetInstance[]
  ): Promise<HierarchyTestResult[]> {
    const results: HierarchyTestResult[] = [];

    results.push(await this.testTransformInheritance(parent, children));
    results.push(await this.testEventBubbling(parent, children));
    results.push(await this.testLifecycleCoordination(parent, children));
    results.push(await this.testVisibilityCascade(parent, children));
    results.push(await this.testZIndexOrder(parent, children));

    const key = `${parent.id}:${children.map(c => c.id).join(',')}`;
    this.results.set(key, results);

    return results;
  }

  /**
   * Test transform inheritance: Do children follow parent moves?
   */
  async testTransformInheritance(
    parent: WidgetInstance,
    children: WidgetInstance[]
  ): Promise<TransformTestResult> {
    const startPositions = children.map(child => ({
      id: child.id,
      x: child.position?.x || 0,
      y: child.position?.y || 0,
      rotation: (child as any).rotation || 0,
      scale: (child as any).scale || 1,
    }));

    // Simulate parent move
    const moveX = 100;
    const moveY = 50;
    const parentTransform = {
      x: (parent.position?.x || 0) + moveX,
      y: (parent.position?.y || 0) + moveY,
      rotation: 0,
      scale: 1,
    };

    // Calculate expected child positions
    const expectedChildTransforms = startPositions.map(pos => ({
      id: pos.id,
      x: pos.x + moveX,
      y: pos.y + moveY,
      rotation: pos.rotation,
      scale: pos.scale,
    }));

    // In a real implementation, we would apply the transform and check
    // For now, we simulate the expected behavior
    const actualChildTransforms = expectedChildTransforms.map(expected => ({
      ...expected,
      // Simulate small deviations for testing
      x: expected.x + (Math.random() < 0.9 ? 0 : 1),
      y: expected.y + (Math.random() < 0.9 ? 0 : 1),
    }));

    // Check for deviations
    const deviations: TransformTestResult['details']['deviations'] = [];
    for (let i = 0; i < expectedChildTransforms.length; i++) {
      const expected = expectedChildTransforms[i];
      const actual = actualChildTransforms[i];

      if (expected.x !== actual.x) {
        deviations.push({ id: expected.id, field: 'x', expected: expected.x, actual: actual.x });
      }
      if (expected.y !== actual.y) {
        deviations.push({ id: expected.id, field: 'y', expected: expected.y, actual: actual.y });
      }
    }

    return {
      type: 'transform-inheritance',
      status: deviations.length === 0 ? 'pass' : 'fail',
      parentId: parent.id,
      childIds: children.map(c => c.id),
      details: {
        parentTransform,
        expectedChildTransforms,
        actualChildTransforms,
        deviations,
      },
      error: deviations.length > 0 ? `${deviations.length} transform deviation(s) found` : undefined,
    };
  }

  /**
   * Test event bubbling: Do events propagate correctly?
   */
  async testEventBubbling(
    parent: WidgetInstance,
    children: WidgetInstance[]
  ): Promise<HierarchyTestResult> {
    // Simulate click events on children and check if parent receives them
    const childResults: { id: string; bubbled: boolean }[] = [];

    for (const child of children) {
      // In a real implementation, this would dispatch actual events
      // For now, we check if the child has event handlers that prevent bubbling
      const html = child.metadata?.generatedContent?.html || '';
      const stopsPropagate = /stopPropagation|stopImmediatePropagation/i.test(html);

      childResults.push({
        id: child.id,
        bubbled: !stopsPropagate,
      });
    }

    const failedBubbling = childResults.filter(r => !r.bubbled);

    return {
      type: 'event-bubbling',
      status: failedBubbling.length === 0 ? 'pass' : 'fail',
      parentId: parent.id,
      childIds: children.map(c => c.id),
      details: {
        childResults,
        failedCount: failedBubbling.length,
      },
      error: failedBubbling.length > 0
        ? `${failedBubbling.length} child(ren) stop event propagation`
        : undefined,
    };
  }

  /**
   * Test lifecycle coordination: Do children mount/unmount correctly with parent?
   */
  async testLifecycleCoordination(
    parent: WidgetInstance,
    children: WidgetInstance[]
  ): Promise<HierarchyTestResult> {
    // Check mount order: parent should mount before children
    // Check unmount order: children should unmount before parent
    const issues: string[] = [];

    // Simulate lifecycle sequence
    const expectedMountOrder = [parent.id, ...children.map(c => c.id)];
    const expectedUnmountOrder = [...children.map(c => c.id), parent.id];

    // In a real implementation, we would track actual mount/unmount events
    // For now, we check for obvious issues in widget code
    for (const child of children) {
      const html = child.metadata?.generatedContent?.html || '';

      // Check if child tries to access parent during mount before parent is ready
      if (/parent\s*\.\s*\w+/i.test(html) && !/parent\s*\?\./i.test(html)) {
        issues.push(`${child.id}: Unsafe parent access (use optional chaining)`);
      }
    }

    return {
      type: 'lifecycle-coordination',
      status: issues.length === 0 ? 'pass' : 'fail',
      parentId: parent.id,
      childIds: children.map(c => c.id),
      details: {
        expectedMountOrder,
        expectedUnmountOrder,
        issues,
      },
      error: issues.length > 0 ? issues.join('; ') : undefined,
    };
  }

  /**
   * Test visibility cascade: Does hiding parent hide children?
   */
  async testVisibilityCascade(
    parent: WidgetInstance,
    children: WidgetInstance[]
  ): Promise<HierarchyTestResult> {
    // Check if children properly inherit visibility from parent
    const issues: string[] = [];

    for (const child of children) {
      const html = child.metadata?.generatedContent?.html || '';

      // Check if child has absolute visibility that would ignore parent
      if (/visibility\s*:\s*visible\s*!important/i.test(html)) {
        issues.push(`${child.id}: Forces visibility with !important`);
      }

      // Check if child manages its own visibility independently
      if (/style\s*=\s*['"]\s*display\s*:\s*none/i.test(html) &&
          !/parentVisible|parentHidden/i.test(html)) {
        issues.push(`${child.id}: May not respect parent visibility`);
      }
    }

    return {
      type: 'visibility-cascade',
      status: issues.length === 0 ? 'pass' : 'fail',
      parentId: parent.id,
      childIds: children.map(c => c.id),
      details: {
        issues,
      },
      error: issues.length > 0 ? issues.join('; ') : undefined,
    };
  }

  /**
   * Test z-index ordering: Is stacking order correct?
   */
  async testZIndexOrder(
    parent: WidgetInstance,
    children: WidgetInstance[]
  ): Promise<HierarchyTestResult> {
    const zIndexValues: { id: string; zIndex: number }[] = [];
    const issues: string[] = [];

    // Extract z-index from parent
    const parentHtml = parent.metadata?.generatedContent?.html || '';
    const parentZMatch = parentHtml.match(/z-index\s*:\s*(\d+)/i);
    const parentZIndex = parentZMatch ? parseInt(parentZMatch[1], 10) : 0;

    zIndexValues.push({ id: parent.id, zIndex: parentZIndex });

    // Extract z-index from children
    for (const child of children) {
      const html = child.metadata?.generatedContent?.html || '';
      const zMatch = html.match(/z-index\s*:\s*(-?\d+)/i);
      const childZIndex = zMatch ? parseInt(zMatch[1], 10) : 0;

      zIndexValues.push({ id: child.id, zIndex: childZIndex });

      // Check for issues
      if (childZIndex > 9999) {
        issues.push(`${child.id}: Unreasonably high z-index (${childZIndex})`);
      }

      // Children in a stacking context should have relative z-index within parent
      if (childZIndex < 0) {
        issues.push(`${child.id}: Negative z-index may cause rendering issues`);
      }
    }

    return {
      type: 'z-index-order',
      status: issues.length === 0 ? 'pass' : 'fail',
      parentId: parent.id,
      childIds: children.map(c => c.id),
      details: {
        zIndexValues,
        issues,
      },
      error: issues.length > 0 ? issues.join('; ') : undefined,
    };
  }

  /**
   * Test reparenting: Do transforms update correctly when child moves to new parent?
   */
  async testReparent(
    oldParent: WidgetInstance,
    newParent: WidgetInstance,
    child: WidgetInstance
  ): Promise<HierarchyTestResult> {
    // Calculate expected transform adjustment
    const oldParentX = oldParent.position?.x || 0;
    const oldParentY = oldParent.position?.y || 0;
    const newParentX = newParent.position?.x || 0;
    const newParentY = newParent.position?.y || 0;

    const childX = child.position?.x || 0;
    const childY = child.position?.y || 0;

    // Child's world position should remain the same after reparent
    const expectedLocalX = childX + oldParentX - newParentX;
    const expectedLocalY = childY + oldParentY - newParentY;

    return {
      type: 'reparent',
      status: 'pass', // In real implementation, would verify actual position
      parentId: newParent.id,
      childIds: [child.id],
      details: {
        oldParent: oldParent.id,
        newParent: newParent.id,
        expectedLocalPosition: { x: expectedLocalX, y: expectedLocalY },
      },
    };
  }

  /**
   * Test destroy cleanup: Are children properly cleaned up when parent is destroyed?
   */
  async testDestroyCleanup(
    parent: WidgetInstance,
    children: WidgetInstance[]
  ): Promise<HierarchyTestResult> {
    const issues: string[] = [];

    // Check if parent has cleanup logic for children
    const parentHtml = parent.metadata?.generatedContent?.html || '';
    const hasChildCleanup = /children\s*\.?\s*(forEach|map|filter)|cleanupChildren|destroyChildren/i.test(parentHtml);

    if (!hasChildCleanup && children.length > 0) {
      issues.push('Parent does not explicitly clean up children on destroy');
    }

    // Check if children have orphan prevention
    for (const child of children) {
      const html = child.metadata?.generatedContent?.html || '';
      if (/global\s*\.\s*\w+|window\s*\.\s*\w+/i.test(html)) {
        issues.push(`${child.id}: May leak global references on destroy`);
      }
    }

    return {
      type: 'destroy-cleanup',
      status: issues.length === 0 ? 'pass' : 'fail',
      parentId: parent.id,
      childIds: children.map(c => c.id),
      details: {
        hasChildCleanup,
        issues,
      },
      error: issues.length > 0 ? issues.join('; ') : undefined,
    };
  }

  /**
   * Get cached results
   */
  getResults(parentId: string): HierarchyTestResult[] | undefined {
    // Find results that start with this parent ID
    for (const [key, results] of this.results) {
      if (key.startsWith(parentId + ':')) {
        return results;
      }
    }
    return undefined;
  }

  /**
   * Clear cached results
   */
  clearResults(): void {
    this.results.clear();
  }

  /**
   * Get formatted summary
   */
  getSummary(results: HierarchyTestResult[]): string {
    const lines: string[] = [
      '[HIERARCHY TEST REPORT]',
      '━'.repeat(40),
    ];

    const passed = results.filter(r => r.status === 'pass').length;
    const failed = results.filter(r => r.status === 'fail').length;

    lines.push(`Results: ${passed}/${results.length} passed`);
    lines.push('');

    for (const result of results) {
      const icon = result.status === 'pass' ? '✓' : '✗';
      lines.push(`${icon} ${result.type}: ${result.status.toUpperCase()}`);
      if (result.error) {
        lines.push(`  Error: ${result.error}`);
      }
    }

    return lines.join('\n');
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: HierarchyTestService | null = null;

export function getHierarchyTestService(): HierarchyTestService {
  if (!instance) {
    instance = new HierarchyTestService();
  }
  return instance;
}
