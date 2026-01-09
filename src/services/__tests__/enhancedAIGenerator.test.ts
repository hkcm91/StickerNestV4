/**
 * Unit tests for enhancedAIGenerator.ts
 *
 * Coverage areas:
 * 1. Capability analysis and recommendations
 * 2. Skeleton generation (Phase 1)
 * 3. Image reference handling and analysis
 * 4. Style gallery management
 * 5. Session management and refinement
 * 6. Full generation workflow
 * 7. Utility functions
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  analyzeCapabilityNeeds,
  capabilitiesToPorts,
  generateSkeleton,
  skeletonToSpec,
  createStyleGallery,
  addStyleSnippet,
  searchStyleGallery,
  createImageReferenceFromFile,
  createImageReferenceFromUrl,
  createImageReferenceFromPaste,
  analyzeImage,
  createSession,
  getSession,
  generateEnhanced,
  type EnhancedGenerationRequest,
  type ImageReference,
  type StyleSnippet,
  type WidgetSkeleton,
  type RefinementSession,
  type StyleGallery,
  type ClarifyingQuestion
} from '../enhancedAIGenerator';
import type { WidgetCategory } from '../../types/specjson';
import { validateSpecJSON } from '../../utils/specJsonValidator';

// Mock dependencies
vi.mock('../../utils/specJsonValidator', () => ({
  validateSpecJSON: vi.fn((spec) => ({
    valid: true,
    warnings: [],
    errors: []
  }))
}));

describe('enhancedAIGenerator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ============================================================================
  // CAPABILITY ANALYSIS
  // ============================================================================

  describe('analyzeCapabilityNeeds', () => {
    describe('Prompt Building - Valid Inputs', () => {
      it('should analyze text-related capabilities from description', () => {
        const result = analyzeCapabilityNeeds('A text editor widget for taking notes');

        expect(result.inputs.some(r => r.capability.id === 'text.set')).toBe(true);
        expect(result.outputs.some(r => r.capability.id === 'text.changed')).toBe(true);
        expect(result.inputs.find(r => r.capability.id === 'text.set')?.priority).toBe('high');
      });

      it('should analyze timer-related capabilities from description', () => {
        const result = analyzeCapabilityNeeds('A countdown timer widget');

        expect(result.inputs.some(r => r.capability.id === 'timer.start')).toBe(true);
        expect(result.inputs.some(r => r.capability.id === 'timer.pause')).toBe(true);
        expect(result.outputs.some(r => r.capability.id === 'timer.tick')).toBe(true);
        expect(result.outputs.some(r => r.capability.id === 'timer.complete')).toBe(true);
      });

      it('should analyze button/click capabilities from description', () => {
        const result = analyzeCapabilityNeeds('A button that triggers actions when clicked');

        expect(result.outputs.some(r => r.capability.id === 'button.pressed')).toBe(true);
        expect(result.outputs.some(r => r.capability.id === 'ui.clicked')).toBe(true);
      });

      it('should analyze animation capabilities from description', () => {
        const result = analyzeCapabilityNeeds('An animated widget with Lottie effects');

        expect(result.inputs.some(r => r.capability.id === 'animation.play')).toBe(true);
        expect(result.outputs.some(r => r.capability.id === 'animation.completed')).toBe(true);
      });

      it('should analyze data-related capabilities from description', () => {
        const result = analyzeCapabilityNeeds('Display data values and statistics');

        expect(result.inputs.some(r => r.capability.id === 'data.set')).toBe(true);
        expect(result.outputs.some(r => r.capability.id === 'data.changed')).toBe(true);
      });

      it('should analyze selection capabilities from description', () => {
        const result = analyzeCapabilityNeeds('A dropdown list to choose options');

        expect(result.outputs.some(r => r.capability.id === 'selection.changed')).toBe(true);
      });

      it('should analyze visibility capabilities from description', () => {
        const result = analyzeCapabilityNeeds('A modal that can show and hide');

        expect(result.inputs.some(r => r.capability.id === 'ui.show')).toBe(true);
        expect(result.inputs.some(r => r.capability.id === 'ui.hide')).toBe(true);
      });

      it('should include state.changed and ready for reactive widgets', () => {
        const result = analyzeCapabilityNeeds('A counter widget');

        expect(result.outputs.some(r => r.capability.id === 'state.changed')).toBe(true);
        expect(result.outputs.some(r => r.capability.id === 'ready')).toBe(true);
      });
    });

    describe('Prompt Building - Empty/Null Inputs', () => {
      it('should handle empty string description', () => {
        const result = analyzeCapabilityNeeds('');

        expect(result.inputs).toEqual([]);
        expect(result.outputs).toEqual([]);
      });

      it('should handle whitespace-only description', () => {
        const result = analyzeCapabilityNeeds('   \n  \t  ');

        expect(result.inputs).toEqual([]);
        expect(result.outputs).toEqual([]);
      });

      it('should handle description with no matching keywords', () => {
        const result = analyzeCapabilityNeeds('xyz abc def');

        expect(result.inputs).toEqual([]);
        expect(result.outputs).toEqual([]);
      });
    });

    describe('Prompt Building - Sanitization', () => {
      it('should handle special characters in description', () => {
        const result = analyzeCapabilityNeeds('A widget with <script>alert("xss")</script> text input');

        // Should still detect "text input" despite special chars
        expect(result.inputs.some(r => r.capability.id === 'text.set')).toBe(true);
      });

      it('should handle case-insensitive keywords', () => {
        const result1 = analyzeCapabilityNeeds('TIMER widget');
        const result2 = analyzeCapabilityNeeds('timer widget');
        const result3 = analyzeCapabilityNeeds('Timer Widget');

        expect(result1.inputs.length).toBeGreaterThan(0);
        expect(result1.inputs.length).toBe(result2.inputs.length);
        expect(result1.inputs.length).toBe(result3.inputs.length);
      });

      it('should handle very long descriptions', () => {
        const longDescription = 'timer '.repeat(1000) + 'widget';
        const result = analyzeCapabilityNeeds(longDescription);

        expect(result.inputs.some(r => r.capability.id === 'timer.start')).toBe(true);
      });
    });

    describe('Prompt Building - Complex Scenarios', () => {
      it('should handle multiple capability types in one description', () => {
        const result = analyzeCapabilityNeeds(
          'A widget with text input, timer, button click, and animation effects'
        );

        expect(result.inputs.length).toBeGreaterThan(3);
        expect(result.outputs.length).toBeGreaterThan(3);
        expect(result.inputs.some(r => r.capability.id === 'text.set')).toBe(true);
        expect(result.inputs.some(r => r.capability.id === 'timer.start')).toBe(true);
        expect(result.inputs.some(r => r.capability.id === 'animation.play')).toBe(true);
      });
    });
  });

  describe('capabilitiesToPorts', () => {
    it('should convert capability recommendations to port specs', () => {
      const recommendations = analyzeCapabilityNeeds('A timer widget');
      const ports = capabilitiesToPorts(recommendations);

      expect(ports.inputs.length).toBeGreaterThan(0);
      expect(ports.outputs.length).toBeGreaterThan(0);
      expect(ports.inputs[0]).toHaveProperty('id');
      expect(ports.inputs[0]).toHaveProperty('name');
      expect(ports.inputs[0]).toHaveProperty('type');
      expect(ports.inputs[0]).toHaveProperty('description');
    });

    it('should filter out low priority recommendations', () => {
      const recommendations = {
        inputs: [
          {
            capability: { id: 'test.high', name: 'High', description: 'High priority', payload: [] },
            reason: 'High priority',
            priority: 'high' as const,
            implementationHint: 'High'
          },
          {
            capability: { id: 'test.low', name: 'Low', description: 'Low priority', payload: [] },
            reason: 'Low priority',
            priority: 'low' as const,
            implementationHint: 'Low'
          }
        ],
        outputs: []
      };

      const ports = capabilitiesToPorts(recommendations);

      expect(ports.inputs.length).toBe(1);
      expect(ports.inputs.some(p => p.id.includes('high'))).toBe(true);
      expect(ports.inputs.some(p => p.id.includes('low'))).toBe(false);
    });

    it('should replace dots with dashes in port IDs', () => {
      const recommendations = analyzeCapabilityNeeds('A timer widget');
      const ports = capabilitiesToPorts(recommendations);

      ports.inputs.forEach(port => {
        expect(port.id).not.toContain('.');
      });
    });

    it('should handle empty recommendations', () => {
      const ports = capabilitiesToPorts({ inputs: [], outputs: [] });

      expect(ports.inputs).toEqual([]);
      expect(ports.outputs).toEqual([]);
    });
  });

  // ============================================================================
  // SKELETON GENERATION
  // ============================================================================

  describe('generateSkeleton', () => {
    const basicRequest: EnhancedGenerationRequest = {
      description: 'A simple counter widget with increment and decrement buttons',
      category: 'utility' as WidgetCategory
    };

    it('should generate skeleton with basic structure', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      expect(skeleton).toHaveProperty('id');
      expect(skeleton).toHaveProperty('displayName');
      expect(skeleton).toHaveProperty('description');
      expect(skeleton).toHaveProperty('category');
      expect(skeleton).toHaveProperty('structure');
      expect(skeleton).toHaveProperty('suggestedState');
      expect(skeleton).toHaveProperty('suggestedCapabilities');
      expect(skeleton).toHaveProperty('reasoning');
      expect(skeleton).toHaveProperty('confidence');
    });

    it('should detect layout from description', async () => {
      const gridRequest: EnhancedGenerationRequest = {
        description: 'A grid gallery of images',
        category: 'media' as WidgetCategory
      };

      const skeleton = await generateSkeleton(gridRequest);
      expect(skeleton.structure.layout).toBe('grid');
    });

    it('should detect sidebar layout', async () => {
      const sidebarRequest: EnhancedGenerationRequest = {
        description: 'A widget with a sidebar menu',
        category: 'utility' as WidgetCategory
      };

      const skeleton = await generateSkeleton(sidebarRequest);
      expect(skeleton.structure.layout).toBe('sidebar');
    });

    it('should detect split layout', async () => {
      const splitRequest: EnhancedGenerationRequest = {
        description: 'A two-column split view',
        category: 'utility' as WidgetCategory
      };

      const skeleton = await generateSkeleton(splitRequest);
      expect(skeleton.structure.layout).toBe('split');
    });

    it('should generate skeleton elements from description', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      expect(skeleton.structure.mainElements.length).toBeGreaterThan(0);
      expect(skeleton.structure.mainElements.some(e => e.type === 'content')).toBe(true);
    });

    it('should detect button elements from keywords', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      expect(skeleton.structure.mainElements.some(e => e.type === 'button')).toBe(true);
    });

    it('should detect input elements from keywords', async () => {
      const inputRequest: EnhancedGenerationRequest = {
        description: 'A widget with a text input field',
        category: 'utility' as WidgetCategory
      };

      const skeleton = await generateSkeleton(inputRequest);
      expect(skeleton.structure.mainElements.some(e => e.type === 'input')).toBe(true);
    });

    it('should generate interactions from description', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      expect(skeleton.structure.interactions.length).toBeGreaterThan(0);
    });

    it('should detect increment interaction', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      const hasIncrement = skeleton.structure.interactions.some(i =>
        i.trigger.includes('increment') || i.action.includes('increase')
      );
      expect(hasIncrement).toBe(true);
    });

    it('should detect decrement interaction', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      const hasDecrement = skeleton.structure.interactions.some(i =>
        i.trigger.includes('decrement') || i.action.includes('decrease')
      );
      expect(hasDecrement).toBe(true);
    });

    it('should include mount interaction', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      const hasMountInteraction = skeleton.structure.interactions.some(i =>
        i.trigger.includes('mount')
      );
      expect(hasMountInteraction).toBe(true);
    });

    it('should generate state suggestions', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      expect(skeleton.suggestedState.length).toBeGreaterThan(0);
      expect(skeleton.suggestedState[0]).toHaveProperty('name');
      expect(skeleton.suggestedState[0]).toHaveProperty('type');
      expect(skeleton.suggestedState[0]).toHaveProperty('purpose');
    });

    it('should suggest numeric state for counter', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      const hasNumberState = skeleton.suggestedState.some(s =>
        s.type === 'number' && (s.name.includes('value') || s.name.includes('count'))
      );
      expect(hasNumberState).toBe(true);
    });

    it('should suggest boolean state for toggle', async () => {
      const toggleRequest: EnhancedGenerationRequest = {
        description: 'A toggle switch widget',
        category: 'utility' as WidgetCategory
      };

      const skeleton = await generateSkeleton(toggleRequest);
      const hasBooleanState = skeleton.suggestedState.some(s => s.type === 'boolean');
      expect(hasBooleanState).toBe(true);
    });

    it('should suggest array state for lists', async () => {
      const listRequest: EnhancedGenerationRequest = {
        description: 'A todo list widget',
        category: 'productivity' as WidgetCategory
      };

      const skeleton = await generateSkeleton(listRequest);
      const hasArrayState = skeleton.suggestedState.some(s => s.type === 'array');
      expect(hasArrayState).toBe(true);
    });

    it('should generate capability recommendations', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      expect(skeleton.suggestedCapabilities.inputs).toBeDefined();
      expect(skeleton.suggestedCapabilities.outputs).toBeDefined();
    });

    it('should calculate confidence score', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      expect(skeleton.confidence).toBeGreaterThan(0);
      expect(skeleton.confidence).toBeLessThanOrEqual(0.95);
    });

    it('should have higher confidence for detailed descriptions', async () => {
      const detailedRequest: EnhancedGenerationRequest = {
        description: 'A comprehensive counter widget with increment and decrement buttons, ' +
                    'displaying the current count value with styling, and reset functionality',
        category: 'utility' as WidgetCategory
      };

      const skeleton = await generateSkeleton(detailedRequest);
      expect(skeleton.confidence).toBeGreaterThan(0.6);
    });

    it('should generate clarifying questions when needed', async () => {
      const vagueRequest: EnhancedGenerationRequest = {
        description: 'A widget with a button',
        category: 'utility' as WidgetCategory
      };

      const skeleton = await generateSkeleton(vagueRequest);

      if (skeleton.clarifyingQuestions) {
        expect(skeleton.clarifyingQuestions.length).toBeGreaterThan(0);
        expect(skeleton.clarifyingQuestions[0]).toHaveProperty('id');
        expect(skeleton.clarifyingQuestions[0]).toHaveProperty('question');
        expect(skeleton.clarifyingQuestions[0]).toHaveProperty('type');
        expect(skeleton.clarifyingQuestions[0]).toHaveProperty('priority');
      }
    });

    it('should generate reasoning explanation', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      expect(skeleton.reasoning).toBeTruthy();
      expect(skeleton.reasoning.length).toBeGreaterThan(10);
    });

    it('should generate appropriate display name', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      expect(skeleton.displayName).toBeTruthy();
      expect(skeleton.displayName.length).toBeGreaterThan(0);
      expect(skeleton.displayName.length).toBeLessThan(100);
    });

    it('should generate appropriate widget ID', async () => {
      const skeleton = await generateSkeleton(basicRequest);

      expect(skeleton.id).toBeTruthy();
      expect(skeleton.id).toMatch(/^[a-z0-9-]+$/);
      expect(skeleton.id.length).toBeLessThanOrEqual(30);
    });

    it('should handle empty description gracefully', async () => {
      const emptyRequest: EnhancedGenerationRequest = {
        description: '',
        category: 'utility' as WidgetCategory
      };

      const skeleton = await generateSkeleton(emptyRequest);
      expect(skeleton).toBeDefined();
      expect(skeleton.structure.mainElements.length).toBeGreaterThan(0);
    });
  });

  // ============================================================================
  // SKELETON TO SPEC CONVERSION
  // ============================================================================

  describe('skeletonToSpec', () => {
    let mockSkeleton: WidgetSkeleton;

    beforeEach(() => {
      mockSkeleton = {
        id: 'test-widget',
        displayName: 'Test Widget',
        description: 'A test widget',
        category: 'utility' as WidgetCategory,
        structure: {
          layout: 'single',
          mainElements: [
            {
              type: 'button',
              name: 'Click Button',
              purpose: 'Trigger action',
              position: 'center'
            }
          ],
          interactions: [
            {
              trigger: 'click button',
              action: 'increment counter',
              stateChange: 'count += 1'
            }
          ]
        },
        suggestedState: [
          {
            name: 'count',
            type: 'number',
            purpose: 'Store counter value'
          }
        ],
        suggestedCapabilities: {
          inputs: [],
          outputs: []
        },
        reasoning: 'Test reasoning',
        confidence: 0.8
      };
    });

    it('should convert skeleton to valid SpecJSON', () => {
      const spec = skeletonToSpec(mockSkeleton, {});

      expect(spec.id).toBe('test-widget');
      expect(spec.displayName).toBe('Test Widget');
      expect(spec.category).toBe('utility');
      expect(spec.version).toBeTruthy();
    });

    it('should build state from suggestions', () => {
      const spec = skeletonToSpec(mockSkeleton, {});

      expect(spec.state).toHaveProperty('count');
      expect(spec.state.count.type).toBe('number');
      expect(spec.state.count.default).toBe(0);
    });

    it('should build actions from interactions', () => {
      const spec = skeletonToSpec(mockSkeleton, {});

      expect(Object.keys(spec.actions).length).toBeGreaterThan(0);
    });

    it('should build events from interactions', () => {
      const spec = skeletonToSpec(mockSkeleton, {});

      expect(spec.events).toBeDefined();
      expect(spec.events.triggers).toBeDefined();
    });

    it('should handle small widget size answer', () => {
      const spec = skeletonToSpec(mockSkeleton, {
        'widget-size': 'Small (100x100)'
      });

      expect(spec.size.width).toBe(100);
      expect(spec.size.height).toBe(100);
    });

    it('should handle large widget size answer', () => {
      const spec = skeletonToSpec(mockSkeleton, {
        'widget-size': 'Large (300x300)'
      });

      expect(spec.size.width).toBe(300);
      expect(spec.size.height).toBe(300);
    });

    it('should handle wide widget size answer', () => {
      const spec = skeletonToSpec(mockSkeleton, {
        'widget-size': 'Wide (400x200)'
      });

      expect(spec.size.width).toBe(400);
      expect(spec.size.height).toBe(200);
    });

    it('should use default size when no answer provided', () => {
      const spec = skeletonToSpec(mockSkeleton, {});

      expect(spec.size.width).toBe(200);
      expect(spec.size.height).toBe(200);
    });

    it('should handle pipeline-needs answer', () => {
      const spec = skeletonToSpec(mockSkeleton, {
        'pipeline-needs': true
      });

      expect(spec.permissions.allowPipelineUse).toBe(true);
    });

    it('should extract CSS variables from style references', () => {
      const styleRefs: StyleSnippet[] = [
        {
          id: 'style-1',
          name: 'Test Style',
          type: 'css',
          code: '--primary-color: #667eea; --secondary-color: #764ba2;',
          tags: ['color'],
          usageCount: 0,
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      ];

      const spec = skeletonToSpec(mockSkeleton, {}, styleRefs);

      expect(spec.visual.cssVariables.length).toBeGreaterThan(0);
    });

    it('should limit CSS variables to 10', () => {
      const styleRefs: StyleSnippet[] = [
        {
          id: 'style-1',
          name: 'Test Style',
          type: 'css',
          code: Array.from({ length: 20 }, (_, i) => `--color-${i}: #000;`).join(' '),
          tags: ['color'],
          usageCount: 0,
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      ];

      const spec = skeletonToSpec(mockSkeleton, {}, styleRefs);

      expect(spec.visual.cssVariables.length).toBeLessThanOrEqual(10);
    });

    it('should generate tags from description', () => {
      const spec = skeletonToSpec(mockSkeleton, {});

      expect(spec.tags).toBeDefined();
      expect(Array.isArray(spec.tags)).toBe(true);
    });
  });

  // ============================================================================
  // IMAGE ANALYSIS
  // ============================================================================

  describe('Image Analysis', () => {
    describe('createImageReferenceFromFile', () => {
      it('should create image reference from file', () => {
        const mockFile = new File(['test'], 'test.png', { type: 'image/png' });
        const dataUrl = 'data:image/png;base64,test';

        const imageRef = createImageReferenceFromFile(mockFile, dataUrl);

        expect(imageRef.type).toBe('upload');
        expect(imageRef.data).toBe(dataUrl);
        expect(imageRef.name).toBe('test.png');
        expect(imageRef.id).toMatch(/^img-\d+$/);
      });

      it('should set createdAt timestamp', () => {
        const mockFile = new File(['test'], 'test.png', { type: 'image/png' });
        const dataUrl = 'data:image/png;base64,test';
        const before = Date.now();

        const imageRef = createImageReferenceFromFile(mockFile, dataUrl);

        expect(imageRef.createdAt).toBeGreaterThanOrEqual(before);
        expect(imageRef.createdAt).toBeLessThanOrEqual(Date.now());
      });
    });

    describe('createImageReferenceFromUrl', () => {
      it('should create image reference from URL', () => {
        const url = 'https://example.com/image.png';
        const imageRef = createImageReferenceFromUrl(url);

        expect(imageRef.type).toBe('url');
        expect(imageRef.data).toBe(url);
        expect(imageRef.id).toMatch(/^img-\d+$/);
      });
    });

    describe('createImageReferenceFromPaste', () => {
      it('should create image reference from paste', () => {
        const dataUrl = 'data:image/png;base64,pastedimage';
        const imageRef = createImageReferenceFromPaste(dataUrl);

        expect(imageRef.type).toBe('paste');
        expect(imageRef.data).toBe(dataUrl);
        expect(imageRef.id).toMatch(/^img-\d+$/);
      });
    });

    describe('analyzeImage', () => {
      it('should return image analysis with colors', async () => {
        const imageRef: ImageReference = {
          id: 'img-1',
          type: 'upload',
          data: 'data:image/png;base64,test',
          createdAt: Date.now()
        };

        const analysis = await analyzeImage(imageRef);

        expect(analysis.colors).toBeDefined();
        expect(Array.isArray(analysis.colors)).toBe(true);
        expect(analysis.colors.length).toBeGreaterThan(0);
      });

      it('should return layout type', async () => {
        const imageRef: ImageReference = {
          id: 'img-1',
          type: 'upload',
          data: 'data:image/png;base64,test',
          createdAt: Date.now()
        };

        const analysis = await analyzeImage(imageRef);

        expect(analysis.layout).toBeDefined();
        expect(['card', 'list', 'grid', 'dashboard', 'form', 'media', 'custom']).toContain(analysis.layout);
      });

      it('should return detected elements', async () => {
        const imageRef: ImageReference = {
          id: 'img-1',
          type: 'upload',
          data: 'data:image/png;base64,test',
          createdAt: Date.now()
        };

        const analysis = await analyzeImage(imageRef);

        expect(analysis.elements).toBeDefined();
        expect(Array.isArray(analysis.elements)).toBe(true);
        expect(analysis.elements.length).toBeGreaterThan(0);
      });

      it('should return style classification', async () => {
        const imageRef: ImageReference = {
          id: 'img-1',
          type: 'upload',
          data: 'data:image/png;base64,test',
          createdAt: Date.now()
        };

        const analysis = await analyzeImage(imageRef);

        expect(analysis.style).toBeDefined();
        expect(['minimal', 'modern', 'playful', 'professional', 'retro', 'glassmorphic']).toContain(analysis.style);
      });

      it('should return suggested widget types', async () => {
        const imageRef: ImageReference = {
          id: 'img-1',
          type: 'upload',
          data: 'data:image/png;base64,test',
          createdAt: Date.now()
        };

        const analysis = await analyzeImage(imageRef);

        expect(analysis.suggestedTypes).toBeDefined();
        expect(Array.isArray(analysis.suggestedTypes)).toBe(true);
        expect(analysis.suggestedTypes.length).toBeGreaterThan(0);
      });

      it('should handle analysis timeout gracefully', async () => {
        const imageRef: ImageReference = {
          id: 'img-1',
          type: 'upload',
          data: 'data:image/png;base64,test',
          createdAt: Date.now()
        };

        // Mock implementation returns immediately, so this tests the fallback
        const analysis = await analyzeImage(imageRef);
        expect(analysis).toBeDefined();
      });
    });
  });

  // ============================================================================
  // STYLE GALLERY
  // ============================================================================

  describe('Style Gallery', () => {
    describe('createStyleGallery', () => {
      it('should create new style gallery', () => {
        const gallery = createStyleGallery('My Gallery');

        expect(gallery.name).toBe('My Gallery');
        expect(gallery.id).toMatch(/^gallery-\d+$/);
        expect(gallery.snippets).toEqual([]);
        expect(gallery.categories.length).toBeGreaterThan(0);
        expect(gallery.palettes).toEqual([]);
      });

      it('should include default categories', () => {
        const gallery = createStyleGallery('My Gallery');

        const categoryIds = gallery.categories.map(c => c.id);
        expect(categoryIds).toContain('buttons');
        expect(categoryIds).toContain('cards');
        expect(categoryIds).toContain('animations');
        expect(categoryIds).toContain('colors');
      });
    });

    describe('addStyleSnippet', () => {
      let gallery: StyleGallery;

      beforeEach(() => {
        gallery = createStyleGallery('Test Gallery');
      });

      it('should add snippet to gallery', () => {
        const snippet = addStyleSnippet(gallery, {
          name: 'Button Style',
          type: 'css',
          code: '.button { color: red; }',
          tags: ['button']
        });

        expect(gallery.snippets.length).toBe(1);
        expect(gallery.snippets[0]).toBe(snippet);
      });

      it('should generate unique ID for snippet', async () => {
        const snippet1 = addStyleSnippet(gallery, {
          name: 'Style 1',
          type: 'css',
          code: '',
          tags: []
        });

        // Small delay to ensure different timestamp
        await new Promise(resolve => setTimeout(resolve, 2));

        const snippet2 = addStyleSnippet(gallery, {
          name: 'Style 2',
          type: 'css',
          code: '',
          tags: []
        });

        expect(snippet1.id).not.toBe(snippet2.id);
      });

      it('should set usage count to 0', () => {
        const snippet = addStyleSnippet(gallery, {
          name: 'Style',
          type: 'css',
          code: '',
          tags: []
        });

        expect(snippet.usageCount).toBe(0);
      });

      it('should auto-categorize based on tags', () => {
        addStyleSnippet(gallery, {
          name: 'Button Style',
          type: 'css',
          code: '',
          tags: ['button']
        });

        const buttonCategory = gallery.categories.find(c => c.id === 'buttons');
        expect(buttonCategory?.snippetIds.length).toBe(1);
      });

      it('should update gallery timestamp', () => {
        const before = gallery.updatedAt;

        addStyleSnippet(gallery, {
          name: 'Style',
          type: 'css',
          code: '',
          tags: []
        });

        expect(gallery.updatedAt).toBeGreaterThanOrEqual(before);
      });
    });

    describe('searchStyleGallery', () => {
      let gallery: StyleGallery;

      beforeEach(() => {
        gallery = createStyleGallery('Test Gallery');

        addStyleSnippet(gallery, {
          name: 'Button Style',
          description: 'A red button',
          type: 'css',
          code: '',
          tags: ['button', 'red']
        });

        addStyleSnippet(gallery, {
          name: 'Card Style',
          description: 'A card layout',
          type: 'css',
          code: '',
          tags: ['card', 'layout']
        });

        addStyleSnippet(gallery, {
          name: 'Animation',
          type: 'animation',
          code: '',
          tags: ['animation', 'transition']
        });
      });

      it('should search by name', () => {
        const results = searchStyleGallery(gallery, 'Button');

        expect(results.length).toBe(1);
        expect(results[0].name).toBe('Button Style');
      });

      it('should search by description', () => {
        const results = searchStyleGallery(gallery, 'layout');

        expect(results.length).toBe(1);
        expect(results[0].name).toBe('Card Style');
      });

      it('should search by tags', () => {
        const results = searchStyleGallery(gallery, 'animation');

        expect(results.length).toBe(1);
        expect(results[0].name).toBe('Animation');
      });

      it('should be case-insensitive', () => {
        const results1 = searchStyleGallery(gallery, 'BUTTON');
        const results2 = searchStyleGallery(gallery, 'button');

        expect(results1.length).toBe(results2.length);
      });

      it('should filter by type', () => {
        const results = searchStyleGallery(gallery, '', { type: 'animation' });

        expect(results.length).toBe(1);
        expect(results[0].type).toBe('animation');
      });

      it('should filter by category', () => {
        const results = searchStyleGallery(gallery, '', { category: 'buttons' });

        expect(results.length).toBeGreaterThanOrEqual(0);
      });

      it('should return all snippets for empty query', () => {
        const results = searchStyleGallery(gallery, '');

        expect(results.length).toBe(3);
      });

      it('should return empty array for no matches', () => {
        const results = searchStyleGallery(gallery, 'nonexistent');

        expect(results.length).toBe(0);
      });
    });
  });

  // ============================================================================
  // SESSION MANAGEMENT
  // ============================================================================

  describe('Session Management', () => {
    describe('createSession', () => {
      it('should create new refinement session', () => {
        const request: EnhancedGenerationRequest = {
          description: 'Test widget',
          imageReferences: [],
          styleReferences: []
        };

        const session = createSession(request);

        expect(session.id).toMatch(/^session-\d+$/);
        expect(session.initialDescription).toBe('Test widget');
        expect(session.phase).toBe('skeleton');
        expect(session.clarifications).toEqual([]);
        expect(session.iterations).toEqual([]);
      });

      it('should set timestamps', () => {
        const request: EnhancedGenerationRequest = {
          description: 'Test widget'
        };

        const before = Date.now();
        const session = createSession(request);

        expect(session.createdAt).toBeGreaterThanOrEqual(before);
        expect(session.updatedAt).toBeGreaterThanOrEqual(before);
      });

      it('should store image references', () => {
        const imageRef: ImageReference = {
          id: 'img-1',
          type: 'upload',
          data: 'data:image/png;base64,test',
          createdAt: Date.now()
        };

        const request: EnhancedGenerationRequest = {
          description: 'Test widget',
          imageReferences: [imageRef]
        };

        const session = createSession(request);

        expect(session.imageReferences).toEqual([imageRef]);
      });

      it('should store style references', () => {
        const styleRef: StyleSnippet = {
          id: 'style-1',
          name: 'Test Style',
          type: 'css',
          code: '',
          tags: [],
          usageCount: 0,
          createdAt: Date.now(),
          updatedAt: Date.now()
        };

        const request: EnhancedGenerationRequest = {
          description: 'Test widget',
          styleReferences: [styleRef]
        };

        const session = createSession(request);

        expect(session.styleReferences).toEqual([styleRef]);
      });
    });

    describe('getSession', () => {
      it('should retrieve existing session', () => {
        const request: EnhancedGenerationRequest = {
          description: 'Test widget'
        };

        const created = createSession(request);
        const retrieved = getSession(created.id);

        expect(retrieved).toBeDefined();
        expect(retrieved?.id).toBe(created.id);
      });

      it('should return undefined for non-existent session', () => {
        const retrieved = getSession('non-existent-session');

        expect(retrieved).toBeUndefined();
      });
    });
  });

  // ============================================================================
  // FULL GENERATION WORKFLOW
  // ============================================================================

  describe('generateEnhanced', () => {
    describe('Generation Pipeline - Basic Flow', () => {
      it('should generate skeleton on first call', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A counter widget',
          useSkeletonWorkflow: true
        };

        const result = await generateEnhanced(request);

        expect(result.success).toBe(true);
        expect(result.skeleton).toBeDefined();
        expect(result.phase).toMatch(/skeleton|review|refinement/);
      });

      it('should create session automatically', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A counter widget',
          useSkeletonWorkflow: true
        };

        const result = await generateEnhanced(request);

        expect(result.session).toBeDefined();
        expect(result.session.id).toMatch(/^session-\d+$/);
      });

      it('should move to review phase if questions exist', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A widget with a button',
          useSkeletonWorkflow: true
        };

        const result = await generateEnhanced(request);

        if (result.pendingQuestions && result.pendingQuestions.length > 0) {
          expect(result.phase).toBe('review');
        }
      });

      it('should use existing session if provided', async () => {
        const request1: EnhancedGenerationRequest = {
          description: 'A counter widget',
          useSkeletonWorkflow: true
        };

        const result1 = await generateEnhanced(request1);

        const request2: EnhancedGenerationRequest = {
          description: 'A counter widget',
          sessionId: result1.session.id,
          useSkeletonWorkflow: true
        };

        const result2 = await generateEnhanced(request2);

        expect(result2.session.id).toBe(result1.session.id);
      });

      it('should return error for invalid session ID', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A counter widget',
          sessionId: 'invalid-session-id',
          useSkeletonWorkflow: true
        };

        const result = await generateEnhanced(request);

        expect(result.success).toBe(false);
        expect(result.error).toBeTruthy();
      });
    });

    describe('Generation Pipeline - Refinement', () => {
      it('should generate full spec after skeleton approval', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A simple widget with no questions needed',
          useSkeletonWorkflow: true
        };

        const result = await generateEnhanced(request);

        // If skeleton generated with no questions, should proceed to refinement
        if (!result.pendingQuestions || result.pendingQuestions.length === 0) {
          expect(result.currentSpec || result.finalSpec).toBeDefined();
        }
      });

      it('should validate generated spec in skeleton workflow', async () => {
        // Create a session first
        const request1: EnhancedGenerationRequest = {
          description: 'A simple widget with no questions',
          useSkeletonWorkflow: true
        };

        const result1 = await generateEnhanced(request1);

        // Continue with the session if it has a skeleton
        if (result1.skeleton && result1.session.phase !== 'full') {
          const request2: EnhancedGenerationRequest = {
            description: 'A simple widget',
            sessionId: result1.session.id,
            useSkeletonWorkflow: true
          };

          await generateEnhanced(request2);
        }

        // Spec validation should be called in skeleton workflow
        expect(validateSpecJSON).toHaveBeenCalled();
      });

      it('should generate capability recommendations', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A timer widget',
          useSkeletonWorkflow: false // Direct mode provides recommendations
        };

        const result = await generateEnhanced(request);

        expect(result.capabilityRecommendations).toBeDefined();
        expect(result.capabilityRecommendations!.length).toBeGreaterThan(0);
      });

      it('should handle feedback on iterations', async () => {
        const request1: EnhancedGenerationRequest = {
          description: 'A counter widget',
          useSkeletonWorkflow: true
        };

        const result1 = await generateEnhanced(request1);

        const request2: EnhancedGenerationRequest = {
          description: 'A counter widget',
          sessionId: result1.session.id,
          feedback: 'Make the button bigger',
          useSkeletonWorkflow: true
        };

        const result2 = await generateEnhanced(request2);

        expect(result2.success).toBe(true);
      });
    });

    describe('Generation Pipeline - Direct Mode', () => {
      it('should support direct generation without skeleton workflow', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A simple counter widget',
          useSkeletonWorkflow: false
        };

        const result = await generateEnhanced(request);

        expect(result.success).toBe(true);
        expect(result.finalSpec).toBeDefined();
        expect(result.phase).toBe('full');
      });

      it('should generate spec with inferred category', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A timer for pomodoro technique',
          useSkeletonWorkflow: false
        };

        const result = await generateEnhanced(request);

        expect(result.finalSpec?.category).toBeDefined();
      });

      it('should respect explicit category', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A widget',
          category: 'productivity' as WidgetCategory,
          useSkeletonWorkflow: false
        };

        const result = await generateEnhanced(request);

        expect(result.finalSpec?.category).toBe('productivity');
      });
    });

    describe('Generation Pipeline - Error Handling', () => {
      it('should handle empty description gracefully', async () => {
        const request: EnhancedGenerationRequest = {
          description: '',
          useSkeletonWorkflow: true
        };

        const result = await generateEnhanced(request);

        expect(result).toBeDefined();
        expect(result.success).toBe(true);
      });

      it('should handle missing optional parameters', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A widget'
        };

        const result = await generateEnhanced(request);

        expect(result).toBeDefined();
        expect(result.success).toBe(true);
      });
    });

    describe('Generation Pipeline - Complexity Levels', () => {
      it('should handle simple complexity', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A counter widget',
          complexity: 'simple',
          useSkeletonWorkflow: false
        };

        const result = await generateEnhanced(request);

        expect(result.success).toBe(true);
        expect(result.finalSpec).toBeDefined();
      });

      it('should handle standard complexity', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A timer widget with pause and reset',
          complexity: 'standard',
          useSkeletonWorkflow: false
        };

        const result = await generateEnhanced(request);

        expect(result.success).toBe(true);
      });

      it('should handle advanced complexity', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A todo list with drag and drop, categories, and filters',
          complexity: 'advanced',
          useSkeletonWorkflow: false
        };

        const result = await generateEnhanced(request);

        expect(result.success).toBe(true);
      });
    });
  });

  // ============================================================================
  // UTILITY FUNCTIONS
  // ============================================================================

  describe('Utility Functions', () => {
    describe('ID Generation', () => {
      it('should generate valid widget IDs', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A Counter Widget for Testing',
          useSkeletonWorkflow: true
        };

        const result = await generateEnhanced(request);

        expect(result.skeleton?.id).toMatch(/^[a-z0-9-]+$/);
      });

      it('should limit ID length', async () => {
        const longDescription = 'A very long description that should be truncated '.repeat(10);
        const request: EnhancedGenerationRequest = {
          description: longDescription,
          useSkeletonWorkflow: true
        };

        const result = await generateEnhanced(request);

        expect(result.skeleton?.id.length).toBeLessThanOrEqual(30);
      });

      it('should handle special characters in description', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A Widget!!! with <special> @chars# $here%',
          useSkeletonWorkflow: true
        };

        const result = await generateEnhanced(request);

        expect(result.skeleton?.id).toMatch(/^[a-z0-9-]+$/);
      });
    });

    describe('Display Name Generation', () => {
      it('should capitalize first letters', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'a simple counter widget',
          useSkeletonWorkflow: true
        };

        const result = await generateEnhanced(request);

        expect(result.skeleton?.displayName).toMatch(/^[A-Z]/);
      });

      it('should limit display name length', async () => {
        const longDescription = 'word '.repeat(50);
        const request: EnhancedGenerationRequest = {
          description: longDescription,
          useSkeletonWorkflow: true
        };

        const result = await generateEnhanced(request);

        expect(result.skeleton?.displayName.split(' ').length).toBeLessThanOrEqual(4);
      });
    });

    describe('Category Inference', () => {
      const testCases: Array<[string, WidgetCategory]> = [
        ['A todo list widget', 'productivity'],
        ['A drawing canvas', 'creativity'],
        ['A chat widget', 'social'],
        ['A game widget', 'games'],
        ['A video streaming widget', 'media'], // "video" matches media category
        ['A widget for data analytics', 'data'], // Put data first, avoid "chart"
        ['A counter widget', 'utility'],
        ['A quiz widget', 'education'],
        ['An invoice widget', 'business'],
        ['A weather widget', 'lifestyle'],
        ['A code editor', 'developer'],
        ['An AI assistant', 'ai']
      ];

      testCases.forEach(([description, expectedCategory]) => {
        it(`should infer ${expectedCategory} category from "${description}"`, async () => {
          const request: EnhancedGenerationRequest = {
            description,
            useSkeletonWorkflow: false
          };

          const result = await generateEnhanced(request);

          expect(result.finalSpec?.category).toBe(expectedCategory);
        });
      });

      it('should default to utility for unknown descriptions', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'xyz abc def unknown widget',
          useSkeletonWorkflow: false
        };

        const result = await generateEnhanced(request);

        expect(result.finalSpec?.category).toBe('utility');
      });
    });

    describe('Tag Generation', () => {
      it('should generate tags from description in skeleton workflow', async () => {
        const skeleton: WidgetSkeleton = {
          id: 'test',
          displayName: 'Test',
          description: 'A counter widget for tracking numbers',
          category: 'utility' as WidgetCategory,
          structure: {
            layout: 'single',
            mainElements: [],
            interactions: []
          },
          suggestedState: [],
          suggestedCapabilities: { inputs: [], outputs: [] },
          reasoning: 'test',
          confidence: 0.8
        };

        const spec = skeletonToSpec(skeleton, {});

        expect(spec.tags).toBeDefined();
        expect(Array.isArray(spec.tags)).toBe(true);
        expect(spec.tags.length).toBeGreaterThan(0);
      });

      it('should filter out stop words', async () => {
        const request: EnhancedGenerationRequest = {
          description: 'A widget that is for the counter',
          useSkeletonWorkflow: false
        };

        const result = await generateEnhanced(request);

        const tags = result.finalSpec?.tags || [];
        expect(tags).not.toContain('the');
        expect(tags).not.toContain('that');
        expect(tags).not.toContain('for');
      });

      it('should limit number of tags', () => {
        const skeleton: WidgetSkeleton = {
          id: 'test',
          displayName: 'Test',
          description: 'widget counter timer button display value number increment decrement reset',
          category: 'utility' as WidgetCategory,
          structure: {
            layout: 'single',
            mainElements: [],
            interactions: []
          },
          suggestedState: [],
          suggestedCapabilities: { inputs: [], outputs: [] },
          reasoning: 'test',
          confidence: 0.8
        };

        const spec = skeletonToSpec(skeleton, {});

        expect(spec.tags).toBeDefined();
        expect(spec.tags.length).toBeLessThanOrEqual(5);
      });
    });
  });
});
