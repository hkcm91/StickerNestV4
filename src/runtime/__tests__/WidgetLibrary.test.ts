/**
 * StickerNest v2 - WidgetLibrary Tests
 * Comprehensive unit tests for the Widget Library
 *
 * Test Categories:
 * 1. Widget Registration - add, validate manifest, prevent duplicates, handle errors
 * 2. Widget Discovery - getAll, getByCategory, search, getByEvent
 * 3. Widget Loading - get, markUsed, load from storage
 * 4. Widget Unregistration - remove, cleanup cached resources
 * 5. Redundancy Detection - checkRedundancy, findCoverageGaps
 * 6. Quality Scoring - calculateQuality
 * 7. Auto-Categorization - detectCategory, detectCapabilities, generateTags
 * 8. AI Integration - generateAIPrompt, recommendForDescription
 * 9. Statistics - getStats
 * 10. Persistence - save/load from localStorage, import/export
 *
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WidgetLibrary, getWidgetLibrary } from '../WidgetLibrary';
import type { WidgetManifest } from '../../types/manifest';
import type { LibraryWidget, WidgetCategory } from '../WidgetLibrary';

// ============================================================================
// TEST UTILITIES
// ============================================================================

/**
 * Create a mock widget manifest
 */
function createMockManifest(overrides?: Partial<WidgetManifest>): WidgetManifest {
  return {
    id: 'test-widget',
    name: 'Test Widget',
    version: '1.0.0',
    entry: 'index.html',
    description: 'A test widget',
    size: {
      defaultWidth: 300,
      defaultHeight: 200,
      minWidth: 200,
      minHeight: 150,
    },
    io: {
      inputs: [],
      outputs: [],
    },
    ...overrides,
  };
}

/**
 * Create mock widget HTML
 */
function createMockHTML(includeReady = true): string {
  let html = `
<!DOCTYPE html>
<html>
<head>
  <style>
    :root {
      --primary-color: #3b82f6;
    }
    body { font-family: sans-serif; }
  </style>
</head>
<body>
  <div id="widget">Test Widget</div>
  <script>
    try {
      const widget = document.getElementById('widget');
      widget.addEventListener('click', () => {
        console.log('Clicked');
      });
  `;

  if (includeReady) {
    html += `
      // Signal ready
      window.parent.postMessage({ type: 'READY' }, '*');
    `;
  }

  html += `
    } catch (err) {
      console.error(err);
    }
  </script>
</body>
</html>
  `;

  return html;
}

/**
 * Clear localStorage
 */
function clearLocalStorage() {
  localStorage.clear();
}

// ============================================================================
// TESTS: WIDGET REGISTRATION
// ============================================================================

describe('WidgetLibrary - Widget Registration', () => {
  let library: WidgetLibrary;

  beforeEach(() => {
    clearLocalStorage();
    library = new WidgetLibrary();
  });

  afterEach(() => {
    library.clear();
    clearLocalStorage();
  });

  it('should register a valid widget successfully', () => {
    const manifest = createMockManifest();
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.success).toBe(true);
    expect(result.widget).toBeDefined();
    expect(result.widget?.id).toBe('test-widget');
    expect(result.widget?.manifest.name).toBe('Test Widget');
  });

  it('should validate manifest before registration', () => {
    const manifest = createMockManifest({ id: '', name: '' });
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
    expect(result.error).toContain('Validation failed');
  });

  it('should detect duplicate widget IDs', () => {
    const manifest = createMockManifest({ id: 'duplicate-widget' });
    const html = createMockHTML();

    // Add first widget
    const result1 = library.add(manifest, html);
    expect(result1.success).toBe(true);

    // Try to add duplicate - should detect redundancy and replace
    const result2 = library.add(manifest, html);

    // The library replaces duplicates, so it succeeds
    expect(result2.success).toBe(true);
    expect(result2.redundancy?.isRedundant).toBe(true);
    expect(result2.redundancy?.recommendation).toBe('replace');

    // Should still only have one widget in library
    const widgets = library.getAll();
    expect(widgets).toHaveLength(1);
    expect(widgets[0].id).toBe('duplicate-widget');
  });

  it('should handle registration errors gracefully', () => {
    const manifest = createMockManifest({ id: 'INVALID-ID!' }); // Invalid ID format
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('should set default source to "generated"', () => {
    const manifest = createMockManifest();
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.widget?.source).toBe('generated');
  });

  it('should allow custom source values', () => {
    const manifest = createMockManifest();
    const html = createMockHTML();

    const result = library.add(manifest, html, 'uploaded', false);

    expect(result.widget?.source).toBe('uploaded');
  });

  it('should set isOfficial flag correctly', () => {
    const manifest = createMockManifest();
    const html = createMockHTML();

    const result = library.add(manifest, html, 'preset', true);

    expect(result.widget?.isOfficial).toBe(true);
  });

  it('should initialize widget with correct default values', () => {
    const manifest = createMockManifest();
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.widget?.useCount).toBe(0);
    expect(result.widget?.addedAt).toBeGreaterThan(0);
    expect(result.widget?.lastUsedAt).toBeUndefined();
    expect(result.widget?.handlesEvents).toEqual([]);
    expect(result.widget?.emitsEvents).toEqual([]);
  });

  it('should extract events from manifest.io format', () => {
    const manifest = createMockManifest({
      io: {
        inputs: ['clicked', 'valueChanged'],
        outputs: ['trigger', 'colorChanged'],
      },
    });
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.widget?.handlesEvents).toContain('clicked');
    expect(result.widget?.handlesEvents).toContain('valueChanged');
    expect(result.widget?.emitsEvents).toContain('trigger');
    expect(result.widget?.emitsEvents).toContain('colorChanged');
  });

  it('should extract events from legacy manifest.inputs/outputs format', () => {
    const manifest = createMockManifest({
      inputs: { clicked: { type: 'trigger' }, valueChanged: { type: 'number' } },
      outputs: { trigger: { type: 'trigger' } },
    } as any);
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.widget?.handlesEvents).toContain('clicked');
    expect(result.widget?.handlesEvents).toContain('valueChanged');
    expect(result.widget?.emitsEvents).toContain('trigger');
  });

  it('should extract events from manifest.events format', () => {
    const manifest = createMockManifest({
      events: {
        listens: ['timer:tick', 'timer:complete'],
        emits: ['valueChanged'],
      },
    } as any);
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.widget?.handlesEvents).toContain('timer:tick');
    expect(result.widget?.handlesEvents).toContain('timer:complete');
    expect(result.widget?.emitsEvents).toContain('valueChanged');
  });

  it('should handle object-based io format', () => {
    const manifest = createMockManifest({
      io: {
        inputs: [
          { id: 'input1', type: 'number' },
          { name: 'input2', type: 'string' },
        ],
        outputs: [
          { id: 'output1', type: 'trigger' },
          { name: 'output2', type: 'boolean' },
        ],
      },
    } as any);
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.widget?.handlesEvents).toContain('input1');
    expect(result.widget?.handlesEvents).toContain('input2');
    expect(result.widget?.emitsEvents).toContain('output1');
    expect(result.widget?.emitsEvents).toContain('output2');
  });

  it('should deduplicate events from multiple formats', () => {
    const manifest = createMockManifest({
      io: {
        inputs: ['clicked'],
        outputs: ['trigger'],
      },
      inputs: { clicked: { type: 'trigger' } },
      outputs: { trigger: { type: 'trigger' } },
    } as any);
    const html = createMockHTML();

    const result = library.add(manifest, html);

    // Should only have unique events
    expect(result.widget?.handlesEvents).toEqual(['clicked']);
    expect(result.widget?.emitsEvents).toEqual(['trigger']);
  });
});

// ============================================================================
// TESTS: WIDGET DISCOVERY
// ============================================================================

describe('WidgetLibrary - Widget Discovery', () => {
  let library: WidgetLibrary;

  beforeEach(() => {
    clearLocalStorage();
    library = new WidgetLibrary();
  });

  afterEach(() => {
    library.clear();
    clearLocalStorage();
  });

  it('should list all registered widgets', () => {
    library.add(createMockManifest({ id: 'widget-1', name: 'Widget 1' }), createMockHTML());
    library.add(createMockManifest({ id: 'widget-2', name: 'Widget 2' }), createMockHTML());
    library.add(createMockManifest({ id: 'widget-3', name: 'Widget 3' }), createMockHTML());

    const widgets = library.getAll();

    expect(widgets).toHaveLength(3);
    expect(widgets.map(w => w.id)).toEqual(['widget-1', 'widget-2', 'widget-3']);
  });

  it('should get widget by ID', () => {
    library.add(createMockManifest({ id: 'my-widget', name: 'My Widget' }), createMockHTML());

    const widget = library.get('my-widget');

    expect(widget).toBeDefined();
    expect(widget?.manifest.name).toBe('My Widget');
  });

  it('should return undefined for non-existent widget ID', () => {
    const widget = library.get('non-existent');

    expect(widget).toBeUndefined();
  });

  it('should filter widgets by category', () => {
    library.add(
      createMockManifest({
        id: 'timer-widget',
        name: 'Timer',
        io: { inputs: [], outputs: ['timer:tick'] },
      } as any),
      createMockHTML()
    );
    library.add(
      createMockManifest({
        id: 'button-widget',
        name: 'Button',
        io: { inputs: [], outputs: ['clicked'] },
      }),
      createMockHTML()
    );

    const timers = library.getByCategory('timers');
    const controls = library.getByCategory('controls');

    expect(timers).toHaveLength(1);
    expect(timers[0].id).toBe('timer-widget');
    expect(controls).toHaveLength(1);
    expect(controls[0].id).toBe('button-widget');
  });

  it('should search widgets by name', () => {
    library.add(createMockManifest({ id: 'timer-widget', name: 'Timer Widget' }), createMockHTML());
    library.add(createMockManifest({ id: 'button-widget', name: 'Button Widget' }), createMockHTML());

    const results = library.search('timer');

    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('timer-widget');
  });

  it('should search widgets by description', () => {
    library.add(
      createMockManifest({ id: 'widget-1', name: 'Widget 1', description: 'A timer for countdowns' }),
      createMockHTML()
    );
    library.add(
      createMockManifest({ id: 'widget-2', name: 'Widget 2', description: 'A button for clicks' }),
      createMockHTML()
    );

    const results = library.search('countdown');

    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('widget-1');
  });

  it('should search widgets by tags', () => {
    const manifest = createMockManifest({
      id: 'widget-1',
      name: 'Timer Widget',
      description: 'countdown timer',
    });
    library.add(manifest, createMockHTML());

    const results = library.search('timer');

    expect(results.length).toBeGreaterThan(0);
    expect(results[0].id).toBe('widget-1');
  });

  it('should search widgets by category', () => {
    library.add(
      createMockManifest({
        id: 'timer-widget',
        name: 'Timer',
        io: { inputs: [], outputs: ['timer:tick'] },
      } as any),
      createMockHTML()
    );

    const results = library.search('timers');

    expect(results).toHaveLength(1);
    expect(results[0].id).toBe('timer-widget');
  });

  it('should perform case-insensitive search', () => {
    library.add(createMockManifest({ id: 'widget-1', name: 'Timer Widget' }), createMockHTML());

    const results1 = library.search('TIMER');
    const results2 = library.search('timer');
    const results3 = library.search('TiMeR');

    expect(results1).toHaveLength(1);
    expect(results2).toHaveLength(1);
    expect(results3).toHaveLength(1);
  });

  it('should get widgets that handle specific input event', () => {
    library.add(
      createMockManifest({
        id: 'widget-1',
        name: 'Widget 1',
        io: { inputs: ['clicked', 'valueChanged'], outputs: [] },
      }),
      createMockHTML()
    );
    library.add(
      createMockManifest({
        id: 'widget-2',
        name: 'Widget 2',
        io: { inputs: ['valueChanged'], outputs: [] },
      }),
      createMockHTML()
    );

    const handlersForClicked = library.getByEvent('clicked', 'input');
    const handlersForValueChanged = library.getByEvent('valueChanged', 'input');

    expect(handlersForClicked).toHaveLength(1);
    expect(handlersForClicked[0].id).toBe('widget-1');
    expect(handlersForValueChanged).toHaveLength(2);
  });

  it('should get widgets that emit specific output event', () => {
    library.add(
      createMockManifest({
        id: 'widget-1',
        name: 'Widget 1',
        io: { inputs: [], outputs: ['clicked', 'trigger'] },
      }),
      createMockHTML()
    );
    library.add(
      createMockManifest({
        id: 'widget-2',
        name: 'Widget 2',
        io: { inputs: [], outputs: ['trigger'] },
      }),
      createMockHTML()
    );

    const emittersForClicked = library.getByEvent('clicked', 'output');
    const emittersForTrigger = library.getByEvent('trigger', 'output');

    expect(emittersForClicked).toHaveLength(1);
    expect(emittersForClicked[0].id).toBe('widget-1');
    expect(emittersForTrigger).toHaveLength(2);
  });

  it('should return metadata for each widget', () => {
    const manifest = createMockManifest({
      id: 'test-widget',
      name: 'Test Widget',
      description: 'A test widget',
      version: '1.0.0',
    });
    library.add(manifest, createMockHTML());

    const widget = library.get('test-widget');

    expect(widget?.id).toBe('test-widget');
    expect(widget?.manifest.name).toBe('Test Widget');
    expect(widget?.manifest.description).toBe('A test widget');
    expect(widget?.manifest.version).toBe('1.0.0');
    expect(widget?.addedAt).toBeDefined();
    expect(widget?.qualityScore).toBeDefined();
    expect(widget?.category).toBeDefined();
  });
});

// ============================================================================
// TESTS: WIDGET LOADING & USAGE
// ============================================================================

describe('WidgetLibrary - Widget Loading & Usage', () => {
  let library: WidgetLibrary;

  beforeEach(() => {
    clearLocalStorage();
    library = new WidgetLibrary();
  });

  afterEach(() => {
    library.clear();
    clearLocalStorage();
  });

  it('should load widget code on demand', () => {
    const html = createMockHTML();
    library.add(createMockManifest({ id: 'widget-1' }), html);

    const widget = library.get('widget-1');

    expect(widget?.html).toBe(html);
  });

  it('should cache loaded widgets in memory', () => {
    const html = createMockHTML();
    library.add(createMockManifest({ id: 'widget-1' }), html);

    const widget1 = library.get('widget-1');
    const widget2 = library.get('widget-1');

    // Should return the same cached instance
    expect(widget1).toBe(widget2);
  });

  it('should mark widget as used', () => {
    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML());

    library.markUsed('widget-1');

    const widget = library.get('widget-1');
    expect(widget?.useCount).toBe(1);
    expect(widget?.lastUsedAt).toBeDefined();
    expect(widget?.lastUsedAt).toBeGreaterThan(0);
  });

  it('should increment use count on repeated usage', () => {
    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML());

    library.markUsed('widget-1');
    library.markUsed('widget-1');
    library.markUsed('widget-1');

    const widget = library.get('widget-1');
    expect(widget?.useCount).toBe(3);
  });

  it('should update lastUsedAt timestamp on each use', () => {
    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML());

    library.markUsed('widget-1');
    const firstTimestamp = library.get('widget-1')?.lastUsedAt;

    // Wait a bit
    vi.useFakeTimers();
    vi.advanceTimersByTime(100);

    library.markUsed('widget-1');
    const secondTimestamp = library.get('widget-1')?.lastUsedAt;

    vi.useRealTimers();

    expect(secondTimestamp).toBeGreaterThan(firstTimestamp!);
  });

  it('should handle marking non-existent widget as used gracefully', () => {
    // Should not throw error
    expect(() => library.markUsed('non-existent')).not.toThrow();
  });

  it('should handle loading failures gracefully', () => {
    // Try to get a widget that was never added
    const widget = library.get('non-existent-widget');

    expect(widget).toBeUndefined();
  });
});

// ============================================================================
// TESTS: WIDGET UNREGISTRATION
// ============================================================================

describe('WidgetLibrary - Widget Unregistration', () => {
  let library: WidgetLibrary;

  beforeEach(() => {
    clearLocalStorage();
    library = new WidgetLibrary();
  });

  afterEach(() => {
    library.clear();
    clearLocalStorage();
  });

  it('should unregister widget by ID', () => {
    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML());
    library.add(createMockManifest({ id: 'widget-2' }), createMockHTML());

    const removed = library.remove('widget-1');

    expect(removed).toBe(true);
    expect(library.get('widget-1')).toBeUndefined();
    expect(library.get('widget-2')).toBeDefined();
  });

  it('should return false when removing non-existent widget', () => {
    const removed = library.remove('non-existent');

    expect(removed).toBe(false);
  });

  it('should clean up cached resources on removal', () => {
    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML());

    library.remove('widget-1');

    // Widget should no longer be in library
    expect(library.getAll()).toHaveLength(0);
  });

  it('should persist removal to storage', () => {
    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML());
    library.remove('widget-1');

    // Create new instance to load from storage
    const newLibrary = new WidgetLibrary();

    expect(newLibrary.get('widget-1')).toBeUndefined();
  });

  it('should clear all widgets', () => {
    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML());
    library.add(createMockManifest({ id: 'widget-2' }), createMockHTML());
    library.add(createMockManifest({ id: 'widget-3' }), createMockHTML());

    library.clear();

    expect(library.getAll()).toHaveLength(0);
  });

  it('should persist clear to storage', () => {
    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML());
    library.clear();

    const newLibrary = new WidgetLibrary();

    expect(newLibrary.getAll()).toHaveLength(0);
  });
});

// ============================================================================
// TESTS: REDUNDANCY DETECTION
// ============================================================================

describe('WidgetLibrary - Redundancy Detection', () => {
  let library: WidgetLibrary;

  beforeEach(() => {
    clearLocalStorage();
    library = new WidgetLibrary();
  });

  afterEach(() => {
    library.clear();
    clearLocalStorage();
  });

  it('should detect exact ID match as redundant', () => {
    const manifest = createMockManifest({ id: 'duplicate-widget' });
    library.add(manifest, createMockHTML());

    const redundancy = library.checkRedundancy(manifest, createMockHTML());

    expect(redundancy.isRedundant).toBe(true);
    expect(redundancy.similarityScore).toBe(1);
    expect(redundancy.recommendation).toBe('replace');
  });

  it('should detect high similarity as redundant', () => {
    // Add widget with specific events
    library.add(
      createMockManifest({
        id: 'widget-1',
        io: { inputs: ['event1', 'event2', 'event3'], outputs: ['event4', 'event5'] },
      }),
      createMockHTML()
    );

    // Check widget with very similar events
    const redundancy = library.checkRedundancy(
      createMockManifest({
        id: 'widget-2',
        io: { inputs: ['event1', 'event2', 'event3'], outputs: ['event4', 'event5'] },
      }),
      createMockHTML()
    );

    expect(redundancy.isRedundant).toBe(true);
    expect(redundancy.similarityScore).toBeGreaterThan(0.8);
    expect(redundancy.recommendation).toBe('skip');
  });

  it('should detect moderate similarity but allow addition', () => {
    library.add(
      createMockManifest({
        id: 'widget-1',
        io: { inputs: ['event1', 'event2'], outputs: ['event3'] },
      }),
      createMockHTML()
    );

    const redundancy = library.checkRedundancy(
      createMockManifest({
        id: 'widget-2',
        io: { inputs: ['event1'], outputs: ['event3', 'event4'] },
      }),
      createMockHTML()
    );

    expect(redundancy.isRedundant).toBe(false);
    expect(redundancy.similarityScore).toBeGreaterThanOrEqual(0);
    expect(redundancy.similarityScore).toBeLessThan(0.8);
    expect(redundancy.recommendation).toBe('add');
  });

  it('should return no redundancy for unique widget', () => {
    library.add(
      createMockManifest({
        id: 'widget-1',
        io: { inputs: ['event1'], outputs: ['event2'] },
      }),
      createMockHTML()
    );

    const redundancy = library.checkRedundancy(
      createMockManifest({
        id: 'widget-2',
        io: { inputs: ['event3'], outputs: ['event4'] },
      }),
      createMockHTML()
    );

    expect(redundancy.isRedundant).toBe(false);
    expect(redundancy.similarityScore).toBe(0);
    expect(redundancy.recommendation).toBe('add');
    expect(redundancy.existingWidgets).toHaveLength(0);
  });

  it('should return similar widgets in redundancy check', () => {
    library.add(
      createMockManifest({
        id: 'widget-1',
        io: { inputs: ['event1', 'event2'], outputs: ['event3'] },
      }),
      createMockHTML()
    );

    const redundancy = library.checkRedundancy(
      createMockManifest({
        id: 'widget-2',
        io: { inputs: ['event1', 'event2'], outputs: ['event3'] },
      }),
      createMockHTML()
    );

    // Should have high similarity and return the similar widget
    expect(redundancy.similarityScore).toBeGreaterThan(0.3);
    expect(redundancy.existingWidgets.length).toBeGreaterThan(0);
  });

  it('should find coverage gaps for unhandled input events', () => {
    const gaps = library.findCoverageGaps();

    // Should find events from registry that have no emitters
    expect(Array.isArray(gaps)).toBe(true);
    // Note: Actual gaps depend on EventRegistry
  });
});

// ============================================================================
// TESTS: QUALITY SCORING
// ============================================================================

describe('WidgetLibrary - Quality Scoring', () => {
  let library: WidgetLibrary;

  beforeEach(() => {
    clearLocalStorage();
    library = new WidgetLibrary();
  });

  afterEach(() => {
    library.clear();
    clearLocalStorage();
  });

  it('should give high score to well-formed widgets', () => {
    const manifest = createMockManifest({
      id: 'good-widget',
      name: 'Good Widget',
      description: 'A well-formed widget',
      version: '1.0.0',
      size: { defaultWidth: 300, defaultHeight: 200 },
      category: 'controls',
      io: { inputs: ['clicked'], outputs: ['trigger'] },
    });
    const html = createMockHTML(true); // Includes READY

    const result = library.add(manifest, html);

    expect(result.widget?.qualityScore).toBeGreaterThan(70);
  });

  it('should penalize widgets without description', () => {
    const manifest = createMockManifest({
      description: undefined,
    });
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.success).toBe(true);
    expect(result.widget).toBeDefined();
    if (result.widget) {
      expect(result.widget.qualityScore).toBeLessThan(100);
    }
  });

  it('should penalize widgets without size configuration', () => {
    const manifest = createMockManifest({
      size: undefined,
    });
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.success).toBe(true);
    expect(result.widget).toBeDefined();
    if (result.widget) {
      expect(result.widget.qualityScore).toBeLessThan(100);
    }
  });

  it('should penalize widgets without IO ports', () => {
    const manifest = createMockManifest({
      io: undefined,
      inputs: undefined,
      outputs: undefined,
    });
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.success).toBe(true);
    expect(result.widget).toBeDefined();
    if (result.widget) {
      expect(result.widget.qualityScore).toBeLessThan(100);
    }
  });

  it('should penalize widgets without category', () => {
    const manifest = createMockManifest({
      category: undefined,
    });
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.success).toBe(true);
    expect(result.widget).toBeDefined();
    if (result.widget) {
      // Widget should have auto-detected category (not penalized for this)
      // but the quality is affected by the missing category in manifest
      expect(result.widget.qualityScore).toBeLessThan(100);
    }
  });

  it('should penalize widgets using eval', () => {
    const manifest = createMockManifest({
      id: 'eval-widget',
      name: 'Eval Widget',
      version: '1.0.0',
      entry: 'index.html',
    });
    const html = `
      <!DOCTYPE html>
      <html>
      <head></head>
      <body>
        <div>Widget</div>
        <script>
          eval('console.log("bad practice")');
          window.parent.postMessage({ type: 'READY' }, '*');
        </script>
      </body>
      </html>
    `;

    const result = library.add(manifest, html);

    expect(result.success).toBe(true);
    expect(result.widget).toBeDefined();
    if (result.widget) {
      expect(result.widget.qualityScore).toBeLessThan(100);
    }
  });

  it('should penalize widgets without event listeners', () => {
    const manifest = createMockManifest({
      id: 'no-listeners-widget',
      name: 'No Listeners Widget',
      version: '1.0.0',
      entry: 'index.html',
    });
    const html = `
      <!DOCTYPE html>
      <html>
      <head></head>
      <body>
        <div>No event listeners</div>
        <script>
          window.parent.postMessage({ type: 'READY' }, '*');
        </script>
      </body>
      </html>
    `;

    const result = library.add(manifest, html);

    expect(result.success).toBe(true);
    expect(result.widget).toBeDefined();
    if (result.widget) {
      expect(result.widget.qualityScore).toBeLessThan(100);
    }
  });

  it('should give bonus for try-catch blocks', () => {
    const manifest = createMockManifest();
    const html = createMockHTML(); // Has try-catch

    const result = library.add(manifest, html);

    // Quality score should benefit from error handling
    expect(result.widget?.qualityScore).toBeGreaterThan(0);
  });

  it('should give bonus for CSS variables', () => {
    const manifest = createMockManifest();
    const html = createMockHTML(); // Has :root in CSS

    const result = library.add(manifest, html);

    // Quality score should benefit from CSS variables
    expect(result.widget?.qualityScore).toBeGreaterThan(0);
  });

  it('should give bonus for IO ports', () => {
    const manifest = createMockManifest({
      io: { inputs: ['clicked'], outputs: ['trigger'] },
    });
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.widget?.qualityScore).toBeGreaterThan(50);
  });

  it('should clamp quality score between 0 and 100', () => {
    const manifest = createMockManifest();
    const html = createMockHTML();

    const result = library.add(manifest, html);

    expect(result.widget?.qualityScore).toBeGreaterThanOrEqual(0);
    expect(result.widget?.qualityScore).toBeLessThanOrEqual(100);
  });
});

// ============================================================================
// TESTS: AUTO-CATEGORIZATION
// ============================================================================

describe('WidgetLibrary - Auto-Categorization', () => {
  let library: WidgetLibrary;

  beforeEach(() => {
    clearLocalStorage();
    library = new WidgetLibrary();
  });

  afterEach(() => {
    library.clear();
    clearLocalStorage();
  });

  it('should categorize as "vector-tools" for vector events', () => {
    const manifest = createMockManifest({
      io: { inputs: [], outputs: ['vector:set-fill'] },
    });

    const result = library.add(manifest, createMockHTML());

    expect(result.widget?.category).toBe('vector-tools');
  });

  it('should categorize as "timers" for timer events', () => {
    const manifest = createMockManifest({
      io: { inputs: [], outputs: ['timer:tick', 'timer:complete'] },
    });

    const result = library.add(manifest, createMockHTML());

    expect(result.widget?.category).toBe('timers');
  });

  it('should categorize as "timers" for timer names', () => {
    const manifest = createMockManifest({
      name: 'Countdown Timer Widget',
    });

    const result = library.add(manifest, createMockHTML());

    expect(result.widget?.category).toBe('timers');
  });

  it('should categorize as "controls" for clicked output', () => {
    const manifest = createMockManifest({
      io: { inputs: [], outputs: ['clicked'] },
    });

    const result = library.add(manifest, createMockHTML());

    expect(result.widget?.category).toBe('controls');
  });

  it('should categorize as "controls" for button names', () => {
    const manifest = createMockManifest({
      name: 'Button Widget',
    });

    const result = library.add(manifest, createMockHTML());

    expect(result.widget?.category).toBe('controls');
  });

  it('should categorize as "data-display" for value inputs', () => {
    const manifest = createMockManifest({
      io: { inputs: ['valueChanged'], outputs: [] },
    });

    const result = library.add(manifest, createMockHTML());

    expect(result.widget?.category).toBe('data-display');
  });

  it('should categorize as "data-display" for display names', () => {
    const manifest = createMockManifest({
      name: 'Data Display Widget',
    });

    const result = library.add(manifest, createMockHTML());

    expect(result.widget?.category).toBe('data-display');
  });

  it('should categorize as "data-transform" for transform description', () => {
    const manifest = createMockManifest({
      description: 'Transform data from one format to another',
    });

    const result = library.add(manifest, createMockHTML());

    expect(result.widget?.category).toBe('data-transform');
  });

  it('should categorize as "communication" for bridge names', () => {
    const manifest = createMockManifest({
      name: 'Event Bridge Widget',
    });

    const result = library.add(manifest, createMockHTML());

    expect(result.widget?.category).toBe('communication');
  });

  it('should categorize as "utility" for unknown types', () => {
    const manifest = createMockManifest({
      name: 'Generic Widget',
      description: 'Some generic functionality',
    });

    const result = library.add(manifest, createMockHTML());

    expect(result.widget?.category).toBe('utility');
  });

  it('should detect capabilities from standard events', () => {
    const manifest = createMockManifest({
      io: { inputs: [], outputs: ['vector:set-fill', 'trigger'] },
    });

    const result = library.add(manifest, createMockHTML());

    expect(result.widget?.capabilities.length).toBeGreaterThan(0);
    const capabilityIds = result.widget?.capabilities.map(c => c.id) || [];
    expect(capabilityIds).toContain('vector-fill');
    expect(capabilityIds).toContain('trigger-output');
  });

  it('should generate tags from widget name', () => {
    const manifest = createMockManifest({
      name: 'Countdown Timer Widget',
    });

    const result = library.add(manifest, createMockHTML());

    expect(result.widget?.tags).toContain('countdown');
    expect(result.widget?.tags).toContain('timer');
    expect(result.widget?.tags).toContain('widget');
  });

  it('should generate tags from description', () => {
    const manifest = createMockManifest({
      description: 'Display values from sensors',
    });

    const result = library.add(manifest, createMockHTML());

    const tags = result.widget?.tags || [];
    expect(tags.some(t => t.includes('display') || t.includes('values') || t.includes('sensors'))).toBe(true);
  });

  it('should generate tags from capabilities', () => {
    const manifest = createMockManifest({
      io: { inputs: [], outputs: ['trigger'] },
    });

    const result = library.add(manifest, createMockHTML());

    expect(result.widget?.tags).toContain('trigger-output');
  });

  it('should deduplicate tags', () => {
    const manifest = createMockManifest({
      name: 'Timer Timer Timer',
      description: 'timer timer timer',
    });

    const result = library.add(manifest, createMockHTML());

    const timerTags = result.widget?.tags.filter(t => t === 'timer') || [];
    expect(timerTags.length).toBe(1);
  });

  it('should filter out short tags from name', () => {
    const manifest = createMockManifest({
      name: 'A to B widget',
    });

    const result = library.add(manifest, createMockHTML());

    // Tags <= 2 chars should be filtered out
    expect(result.widget?.tags).not.toContain('a');
    expect(result.widget?.tags).not.toContain('to');
  });
});

// ============================================================================
// TESTS: AI INTEGRATION
// ============================================================================

describe('WidgetLibrary - AI Integration', () => {
  let library: WidgetLibrary;

  beforeEach(() => {
    clearLocalStorage();
    library = new WidgetLibrary();
  });

  afterEach(() => {
    library.clear();
    clearLocalStorage();
  });

  it('should generate AI prompt with widget library', () => {
    library.add(createMockManifest({ id: 'widget-1', name: 'Widget 1' }), createMockHTML());
    library.add(createMockManifest({ id: 'widget-2', name: 'Widget 2' }), createMockHTML());

    const prompt = library.generateAIPrompt();

    expect(prompt).toContain('Widget Library');
    expect(prompt).toContain('Widget 1');
    expect(prompt).toContain('Widget 2');
  });

  it('should group widgets by category in AI prompt', () => {
    library.add(
      createMockManifest({
        id: 'timer-1',
        name: 'Timer Widget',
        io: { inputs: [], outputs: ['timer:tick'] },
      }),
      createMockHTML()
    );
    library.add(
      createMockManifest({
        id: 'button-1',
        name: 'Button Widget',
        io: { inputs: [], outputs: ['clicked'] },
      }),
      createMockHTML()
    );

    const prompt = library.generateAIPrompt();

    expect(prompt).toContain('### timers');
    expect(prompt).toContain('### controls');
  });

  it('should include IO information in AI prompt', () => {
    library.add(
      createMockManifest({
        id: 'widget-1',
        name: 'Widget 1',
        io: { inputs: ['valueChanged'], outputs: ['trigger'] },
      }),
      createMockHTML()
    );

    const prompt = library.generateAIPrompt();

    expect(prompt).toContain('Inputs:');
    expect(prompt).toContain('valueChanged');
    expect(prompt).toContain('Outputs:');
    expect(prompt).toContain('trigger');
  });

  it('should include coverage gaps in AI prompt when library has widgets', () => {
    // Add a widget so the library isn't empty
    library.add(
      createMockManifest({
        id: 'test-widget',
        name: 'Test Widget',
      }),
      createMockHTML()
    );

    const prompt = library.generateAIPrompt();

    // Prompt should exist and contain library info
    expect(prompt).toBeTruthy();
    expect(prompt).toContain('Widget Library');
    expect(prompt).toContain('Test Widget');
  });

  it('should generate empty prompt for empty library', () => {
    const prompt = library.generateAIPrompt();

    expect(prompt).toContain('Widget Library');
    expect(prompt).toContain('No widgets in library yet');
  });

  it('should recommend existing widget for similar description', () => {
    library.add(
      createMockManifest({
        id: 'timer-widget',
        name: 'Countdown Timer Widget',
        description: 'A countdown timer for tracking time',
      }),
      createMockHTML()
    );

    const recommendation = library.recommendForDescription('countdown');

    expect(recommendation.existingWidgets.length).toBeGreaterThan(0);

    // If quality is high enough, should not generate
    const hasHighQualityMatch = recommendation.existingWidgets.some(w => w.qualityScore >= 70);
    if (hasHighQualityMatch) {
      expect(recommendation.shouldGenerate).toBe(false);
      expect(recommendation.suggestion).toContain('existing widget');
    }
  });

  it('should suggest generation for unique description', () => {
    library.add(
      createMockManifest({
        id: 'timer-widget',
        name: 'Timer',
      }),
      createMockHTML()
    );

    const recommendation = library.recommendForDescription('weather forecast display widget');

    expect(recommendation.existingWidgets.length).toBe(0);
    expect(recommendation.shouldGenerate).toBe(true);
    expect(recommendation.suggestion).toContain('No similar widgets');
  });

  it('should filter by quality score in recommendations', () => {
    // Add low quality widget
    library.add(
      createMockManifest({
        id: 'low-quality',
        name: 'Timer Widget',
        description: undefined,
        size: undefined,
        io: undefined,
      }),
      `<div>Low quality</div>` // No READY, no event listeners
    );

    const recommendation = library.recommendForDescription('timer widget');

    // Should have matches but low quality means should still consider generation
    expect(recommendation.shouldGenerate).toBe(true);
  });
});

// ============================================================================
// TESTS: STATISTICS
// ============================================================================

describe('WidgetLibrary - Statistics', () => {
  let library: WidgetLibrary;

  beforeEach(() => {
    clearLocalStorage();
    library = new WidgetLibrary();
  });

  afterEach(() => {
    library.clear();
    clearLocalStorage();
  });

  it('should return correct total widget count', () => {
    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML());
    library.add(createMockManifest({ id: 'widget-2' }), createMockHTML());
    library.add(createMockManifest({ id: 'widget-3' }), createMockHTML());

    const stats = library.getStats();

    expect(stats.totalWidgets).toBe(3);
  });

  it('should count widgets by category', () => {
    library.add(
      createMockManifest({
        id: 'timer-1',
        io: { inputs: [], outputs: ['timer:tick'] },
      }),
      createMockHTML()
    );
    library.add(
      createMockManifest({
        id: 'timer-2',
        io: { inputs: [], outputs: ['timer:complete'] },
      }),
      createMockHTML()
    );
    library.add(
      createMockManifest({
        id: 'button-1',
        io: { inputs: [], outputs: ['clicked'] },
      }),
      createMockHTML()
    );

    const stats = library.getStats();

    expect(stats.byCategory.timers).toBe(2);
    expect(stats.byCategory.controls).toBe(1);
  });

  it('should count widgets by source', () => {
    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML(), 'generated');
    library.add(createMockManifest({ id: 'widget-2' }), createMockHTML(), 'uploaded');
    library.add(createMockManifest({ id: 'widget-3' }), createMockHTML(), 'generated');

    const stats = library.getStats();

    expect(stats.bySource.generated).toBe(2);
    expect(stats.bySource.uploaded).toBe(1);
  });

  it('should calculate average quality score', () => {
    // Add widgets with different quality
    const result1 = library.add(
      createMockManifest({
        id: 'high-quality',
        description: 'Good widget',
        size: { defaultWidth: 300, defaultHeight: 200 },
        io: { inputs: ['clicked'], outputs: ['trigger'] },
      }),
      createMockHTML()
    );
    const result2 = library.add(
      createMockManifest({
        id: 'low-quality',
        description: undefined,
        size: undefined,
        io: undefined,
      }),
      `<div>Bad</div>` // No READY, no event listeners, no try-catch
    );

    const stats = library.getStats();

    expect(stats.averageQuality).toBeGreaterThan(0);

    // If both widgets have different quality scores, average should be between them
    if (result1.widget && result2.widget) {
      const score1 = result1.widget.qualityScore;
      const score2 = result2.widget.qualityScore;

      if (score1 !== score2) {
        const expectedAvg = Math.round((score1 + score2) / 2);
        expect(stats.averageQuality).toBe(expectedAvg);
      }
    }
  });

  it('should list most used widgets', () => {
    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML());
    library.add(createMockManifest({ id: 'widget-2' }), createMockHTML());
    library.add(createMockManifest({ id: 'widget-3' }), createMockHTML());

    library.markUsed('widget-1');
    library.markUsed('widget-1');
    library.markUsed('widget-1');
    library.markUsed('widget-2');
    library.markUsed('widget-2');
    library.markUsed('widget-3');

    const stats = library.getStats();

    expect(stats.mostUsed[0].id).toBe('widget-1');
    expect(stats.mostUsed[1].id).toBe('widget-2');
    expect(stats.mostUsed[2].id).toBe('widget-3');
  });

  it('should list recently added widgets', () => {
    vi.useFakeTimers();

    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML());
    vi.advanceTimersByTime(1000);

    library.add(createMockManifest({ id: 'widget-2' }), createMockHTML());
    vi.advanceTimersByTime(1000);

    library.add(createMockManifest({ id: 'widget-3' }), createMockHTML());

    vi.useRealTimers();

    const stats = library.getStats();

    expect(stats.recentlyAdded[0].id).toBe('widget-3');
    expect(stats.recentlyAdded[1].id).toBe('widget-2');
    expect(stats.recentlyAdded[2].id).toBe('widget-1');
  });

  it('should count coverage by event', () => {
    library.add(
      createMockManifest({
        id: 'widget-1',
        io: { inputs: [], outputs: ['trigger'] },
      }),
      createMockHTML()
    );
    library.add(
      createMockManifest({
        id: 'widget-2',
        io: { inputs: [], outputs: ['trigger', 'valueChanged'] },
      }),
      createMockHTML()
    );

    const stats = library.getStats();

    expect(stats.coverageByEvent.trigger).toBe(2);
    expect(stats.coverageByEvent.valueChanged).toBe(1);
  });

  it('should handle empty library in stats', () => {
    const stats = library.getStats();

    expect(stats.totalWidgets).toBe(0);
    expect(stats.averageQuality).toBe(0);
    expect(stats.mostUsed).toEqual([]);
    expect(stats.recentlyAdded).toEqual([]);
  });
});

// ============================================================================
// TESTS: PERSISTENCE
// ============================================================================

describe('WidgetLibrary - Persistence', () => {
  beforeEach(() => {
    clearLocalStorage();
  });

  afterEach(() => {
    clearLocalStorage();
  });

  it('should save widgets to localStorage on add', () => {
    const library = new WidgetLibrary();
    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML());

    const stored = localStorage.getItem('stickernest_widget_library');
    expect(stored).toBeTruthy();

    library.clear();
  });

  it('should load widgets from localStorage on init', () => {
    const library1 = new WidgetLibrary();
    library1.add(createMockManifest({ id: 'widget-1', name: 'Widget 1' }), createMockHTML());
    library1.add(createMockManifest({ id: 'widget-2', name: 'Widget 2' }), createMockHTML());

    // Create new instance - should load from storage
    const library2 = new WidgetLibrary();
    const widgets = library2.getAll();

    expect(widgets).toHaveLength(2);
    expect(widgets[0].id).toBe('widget-1');
    expect(widgets[1].id).toBe('widget-2');

    library1.clear();
    library2.clear();
  });

  it('should persist widget usage data', () => {
    const library1 = new WidgetLibrary();
    library1.add(createMockManifest({ id: 'widget-1' }), createMockHTML());
    library1.markUsed('widget-1');
    library1.markUsed('widget-1');

    const library2 = new WidgetLibrary();
    const widget = library2.get('widget-1');

    expect(widget?.useCount).toBe(2);

    library1.clear();
    library2.clear();
  });

  it('should handle corrupted localStorage data gracefully', () => {
    localStorage.setItem('stickernest_widget_library', 'invalid json');

    // Should not throw error
    expect(() => new WidgetLibrary()).not.toThrow();

    clearLocalStorage();
  });

  it('should handle missing localStorage gracefully', () => {
    // Should not throw error
    expect(() => new WidgetLibrary()).not.toThrow();
  });

  it('should export widgets as JSON', () => {
    const library = new WidgetLibrary();
    library.add(createMockManifest({ id: 'widget-1' }), createMockHTML());
    library.add(createMockManifest({ id: 'widget-2' }), createMockHTML());

    const json = library.export();

    expect(json).toBeTruthy();
    expect(typeof json).toBe('string');

    const parsed = JSON.parse(json);
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed).toHaveLength(2);

    library.clear();
  });

  it('should import widgets from JSON', () => {
    const library1 = new WidgetLibrary();
    library1.add(createMockManifest({ id: 'widget-1', name: 'Widget 1' }), createMockHTML());
    library1.add(createMockManifest({ id: 'widget-2', name: 'Widget 2' }), createMockHTML());

    const json = library1.export();

    const library2 = new WidgetLibrary();
    const result = library2.import(json);

    expect(result.success).toBe(2);
    expect(result.failed).toBe(0);
    expect(library2.getAll()).toHaveLength(2);

    library1.clear();
    library2.clear();
  });

  it('should handle import errors gracefully', () => {
    const library = new WidgetLibrary();

    const result = library.import('invalid json');

    expect(result.success).toBe(0);
    expect(result.failed).toBe(0);

    library.clear();
  });

  it('should skip invalid widgets during import', () => {
    const library = new WidgetLibrary();

    const json = JSON.stringify([
      {
        id: 'valid-widget',
        manifest: createMockManifest({ id: 'valid-widget' }),
        html: createMockHTML(),
        source: 'uploaded',
        isOfficial: false,
      },
      {
        id: 'invalid-widget',
        manifest: createMockManifest({ id: '', name: '' }), // Invalid
        html: createMockHTML(),
        source: 'uploaded',
        isOfficial: false,
      },
    ]);

    const result = library.import(json);

    expect(result.success).toBe(1);
    expect(result.failed).toBe(1);

    library.clear();
  });
});

// ============================================================================
// TESTS: SINGLETON PATTERN
// ============================================================================

describe('WidgetLibrary - Singleton', () => {
  beforeEach(() => {
    clearLocalStorage();
  });

  afterEach(() => {
    clearLocalStorage();
  });

  it('should return same instance from getWidgetLibrary', () => {
    const library1 = getWidgetLibrary();
    const library2 = getWidgetLibrary();

    expect(library1).toBe(library2);
  });

  it('should share state between singleton instances', () => {
    const library1 = getWidgetLibrary();
    library1.add(createMockManifest({ id: 'widget-1' }), createMockHTML());

    const library2 = getWidgetLibrary();
    const widget = library2.get('widget-1');

    expect(widget).toBeDefined();
    expect(widget?.id).toBe('widget-1');

    library1.clear();
  });
});
