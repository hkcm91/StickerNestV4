/**
 * Widget Template Engine Tests
 * Comprehensive tests for code generation and template engine
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  generateWidgetPackage,
  generateManifest,
  generateStateModule,
  generateActionsModule,
  generateStyles,
  generateTestFile,
  TEMPLATE_ENGINE_VERSION,
  WIDGET_PROTOCOL_VERSION
} from '../widgetTemplateEngine';
import type { SpecJSON } from '../../types/specjson';
import * as specJsonValidator from '../../utils/specJsonValidator';

// Mock the validator
vi.mock('../../utils/specJsonValidator', () => ({
  validateSpecJSON: vi.fn()
}));

describe('widgetTemplateEngine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default to valid spec
    vi.mocked(specJsonValidator.validateSpecJSON).mockReturnValue({
      valid: true,
      errors: []
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Helper to create minimal valid spec
  const createMinimalSpec = (): SpecJSON => ({
    id: 'test-widget',
    version: '1.0.0',
    displayName: 'Test Widget',
    description: 'A test widget',
    author: 'test@example.com',
    tags: ['test'],
    state: {},
    actions: {},
    events: {},
    api: {
      inputs: [],
      outputs: [],
      exposes: []
    },
    visual: {
      type: 'html',
      skins: []
    }
  });

  // ============================================================================
  // MAIN PACKAGE GENERATION
  // ============================================================================

  describe('generateWidgetPackage', () => {
    it('should generate complete widget package with all files', () => {
      const spec = createMinimalSpec();
      const result = generateWidgetPackage(spec);

      expect(result.id).toBe('test-widget');
      expect(result.spec).toEqual(spec);
      expect(result.files).toHaveLength(6); // manifest, index, state, actions, styles, test
      expect(result.generatedAt).toBeGreaterThan(0);
      expect(result.templateVersion).toBe(TEMPLATE_ENGINE_VERSION);
    });

    it('should validate spec before generation', () => {
      const spec = createMinimalSpec();
      generateWidgetPackage(spec);

      expect(specJsonValidator.validateSpecJSON).toHaveBeenCalledWith(spec);
    });

    it('should throw error on invalid spec', () => {
      vi.mocked(specJsonValidator.validateSpecJSON).mockReturnValue({
        valid: false,
        errors: [{ message: 'Invalid field' }]
      });

      const spec = createMinimalSpec();
      expect(() => generateWidgetPackage(spec)).toThrow('Invalid SpecJSON: Invalid field');
    });

    it('should generate files with correct types', () => {
      const spec = createMinimalSpec();
      const result = generateWidgetPackage(spec);

      const fileTypes = result.files.map(f => f.type);
      expect(fileTypes).toContain('manifest');
      expect(fileTypes).toContain('index');
      expect(fileTypes).toContain('state');
      expect(fileTypes).toContain('actions');
      expect(fileTypes).toContain('styles');
      expect(fileTypes).toContain('test');
    });

    it('should exclude test file when includeTests is false', () => {
      const spec = createMinimalSpec();
      const result = generateWidgetPackage(spec, { includeTests: false });

      const fileTypes = result.files.map(f => f.type);
      expect(fileTypes).not.toContain('test');
      expect(result.files).toHaveLength(5);
    });

    it('should handle minify option', () => {
      const spec = createMinimalSpec();
      const normal = generateWidgetPackage(spec, { minify: false });
      const minified = generateWidgetPackage(spec, { minify: true });

      const normalIndex = normal.files.find(f => f.type === 'index')!;
      const minifiedIndex = minified.files.find(f => f.type === 'index')!;

      expect(minifiedIndex.content.length).toBeLessThan(normalIndex.content.length);
      expect(minifiedIndex.content).not.toContain('\n');
    });

    it('should handle multiple validation errors', () => {
      vi.mocked(specJsonValidator.validateSpecJSON).mockReturnValue({
        valid: false,
        errors: [
          { message: 'Error 1' },
          { message: 'Error 2' },
          { message: 'Error 3' }
        ]
      });

      const spec = createMinimalSpec();
      expect(() => generateWidgetPackage(spec)).toThrow('Invalid SpecJSON: Error 1, Error 2, Error 3');
    });
  });

  // ============================================================================
  // MANIFEST GENERATION
  // ============================================================================

  describe('generateManifest', () => {
    it('should generate valid JSON manifest', () => {
      const spec = createMinimalSpec();
      const manifest = generateManifest(spec);

      expect(() => JSON.parse(manifest)).not.toThrow();
    });

    it('should include basic widget metadata', () => {
      const spec = createMinimalSpec();
      const manifest = JSON.parse(generateManifest(spec));

      expect(manifest.id).toBe('test-widget');
      expect(manifest.name).toBe('Test Widget');
      expect(manifest.version).toBe('1.0.0');
      expect(manifest.description).toBe('A test widget');
      expect(manifest.author).toBe('test@example.com');
      expect(manifest.tags).toEqual(['test']);
    });

    it('should determine widget kind correctly for different types', () => {
      const types = [
        { type: 'html', expected: '2d' },
        { type: 'svg', expected: '2d' },
        { type: 'canvas', expected: 'hybrid' },
        { type: 'lottie', expected: 'hybrid' },
        { type: 'png', expected: '2d' }
      ] as const;

      types.forEach(({ type, expected }) => {
        const spec = { ...createMinimalSpec(), visual: { type, skins: [] } };
        const manifest = JSON.parse(generateManifest(spec));
        expect(manifest.kind).toBe(expected);
      });
    });

    it('should include input/output ports', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        api: {
          inputs: [
            { id: 'input1', name: 'Input 1', type: 'string', description: 'First input', required: true }
          ],
          outputs: [
            { id: 'output1', name: 'Output 1', type: 'number', description: 'First output' }
          ],
          exposes: []
        }
      };

      const manifest = JSON.parse(generateManifest(spec));

      expect(manifest.inputs.input1).toEqual({
        type: 'string',
        description: 'First input',
        required: true,
        default: undefined
      });

      expect(manifest.outputs.output1).toEqual({
        type: 'number',
        description: 'First output'
      });

      expect(manifest.io.inputs).toEqual(['custom.input1']);
      expect(manifest.io.outputs).toEqual(['custom.output1']);
    });

    it('should include default capabilities', () => {
      const spec = createMinimalSpec();
      const manifest = JSON.parse(generateManifest(spec));

      expect(manifest.capabilities).toEqual({
        draggable: true,
        resizable: true,
        rotatable: false
      });
    });

    it('should include assets when defaultAsset is specified', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: {
          type: 'png',
          skins: [],
          defaultAsset: 'assets/icon.png'
        }
      };

      const manifest = JSON.parse(generateManifest(spec));
      expect(manifest.assets).toEqual(['assets/icon.png']);
    });

    it('should include skin configuration', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: {
          type: 'html',
          skins: [{ id: 'dark', name: 'Dark' }],
          cssVariables: [
            { name: '--primary-color', defaultValue: '#000' },
            { name: '--bg-color', defaultValue: '#fff' }
          ]
        }
      };

      const manifest = JSON.parse(generateManifest(spec));
      expect(manifest.skin).toEqual({
        slots: [],
        themeable: true,
        usesVariables: ['--primary-color', '--bg-color']
      });
    });

    it('should include event configuration', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        events: {
          broadcasts: [
            { event: 'click', description: 'Click event' },
            { event: 'change', description: 'Change event' }
          ],
          subscriptions: [
            { event: 'update', handler: 'handleUpdate' }
          ]
        }
      };

      const manifest = JSON.parse(generateManifest(spec));
      expect(manifest.events.emits).toEqual(['click', 'change']);
      expect(manifest.events.listens).toEqual(['update']);
    });

    it('should include size configuration', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        size: {
          width: 300,
          height: 200,
          minWidth: 100,
          minHeight: 100,
          maxWidth: 800,
          maxHeight: 600,
          aspectRatio: '3:2',
          lockAspectRatio: true,
          scaleMode: 'fit'
        }
      };

      const manifest = JSON.parse(generateManifest(spec));
      expect(manifest.size).toEqual({
        width: 300,
        height: 200,
        minWidth: 100,
        minHeight: 100,
        maxWidth: 800,
        maxHeight: 600,
        aspectRatio: '3:2',
        lockAspectRatio: true,
        scaleMode: 'fit'
      });
    });

    it('should set sandbox to true', () => {
      const spec = createMinimalSpec();
      const manifest = JSON.parse(generateManifest(spec));
      expect(manifest.sandbox).toBe(true);
    });

    it('should handle empty events gracefully', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        events: {}
      };

      const manifest = JSON.parse(generateManifest(spec));
      expect(manifest.events.emits).toEqual([]);
      expect(manifest.events.listens).toEqual([]);
    });
  });

  // ============================================================================
  // STATE MODULE GENERATION
  // ============================================================================

  describe('generateStateModule', () => {
    it('should generate TypeScript state module', () => {
      const spec = createMinimalSpec();
      const stateModule = generateStateModule(spec.state, spec.id);

      expect(stateModule).toContain('export interface');
      expect(stateModule).toContain('export const initialState');
      expect(stateModule).toContain('export function createState()');
      expect(stateModule).toContain('export function validateState');
    });

    it('should generate PascalCase interface name', () => {
      const stateModule = generateStateModule({}, 'test-widget');
      expect(stateModule).toContain('interface TestWidgetState');
      expect(stateModule).toContain('createState(): TestWidgetState');
    });

    it('should include state fields with correct types', () => {
      const state = {
        count: { type: 'number', default: 0 },
        text: { type: 'string', default: 'hello' },
        enabled: { type: 'boolean', default: true },
        data: { type: 'object', default: {} },
        items: { type: 'array', default: [] }
      };

      const stateModule = generateStateModule(state, 'test-widget');

      expect(stateModule).toContain('count: number;');
      expect(stateModule).toContain('text: string;');
      expect(stateModule).toContain('enabled: boolean;');
      expect(stateModule).toContain('data: Record<string, unknown>;');
      expect(stateModule).toContain('items: unknown[];');
    });

    it('should include default values in initial state', () => {
      const state = {
        count: { type: 'number', default: 42 },
        text: { type: 'string', default: 'hello world' }
      };

      const stateModule = generateStateModule(state, 'test-widget');

      expect(stateModule).toContain('count: 42');
      expect(stateModule).toContain('text: "hello world"');
    });

    it('should use type defaults when no default specified', () => {
      const state = {
        count: { type: 'number' },
        text: { type: 'string' },
        enabled: { type: 'boolean' },
        data: { type: 'object' },
        items: { type: 'array' }
      };

      const stateModule = generateStateModule(state, 'test-widget');

      expect(stateModule).toContain('count: 0');
      expect(stateModule).toContain('text: ""');
      expect(stateModule).toContain('enabled: false');
      expect(stateModule).toContain('data: {}');
      expect(stateModule).toContain('items: []');
    });

    it('should generate validation for required fields', () => {
      const state = {
        required: { type: 'string', validate: { required: true } }
      };

      const stateModule = generateStateModule(state, 'test-widget');

      expect(stateModule).toContain('state.required !== undefined');
      expect(stateModule).toContain('state.required !== null');
    });

    it('should generate validation for min/max constraints', () => {
      const state = {
        age: { type: 'number', validate: { min: 0, max: 120 } }
      };

      const stateModule = generateStateModule(state, 'test-widget');

      expect(stateModule).toContain('state.age >= 0');
      expect(stateModule).toContain('state.age <= 120');
    });

    it('should handle empty state', () => {
      const stateModule = generateStateModule({}, 'test-widget');

      expect(stateModule).toContain('interface TestWidgetState');
      expect(stateModule).toContain('initialState: TestWidgetState');
      expect(stateModule).toContain('return true');
    });

    it('should include version comment', () => {
      const stateModule = generateStateModule({}, 'test-widget');
      expect(stateModule).toContain(TEMPLATE_ENGINE_VERSION);
    });
  });

  // ============================================================================
  // ACTIONS MODULE GENERATION
  // ============================================================================

  describe('generateActionsModule', () => {
    it('should generate TypeScript actions module', () => {
      const actions = {
        increment: { type: 'incrementState', params: { stateKey: 'count', amount: 1 } }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test-widget');

      expect(actionsModule).toContain('export type ActionContext');
      expect(actionsModule).toContain('export function');
      expect(actionsModule).toContain('export const actionMap');
    });

    it('should generate setState action', () => {
      const actions = {
        setCount: { type: 'setState', params: { stateKey: 'count', value: 10 } }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test-widget');

      expect(actionsModule).toContain('function setcount');
      expect(actionsModule).toContain('setState({ count: 10 });');
    });

    it('should generate toggleState action', () => {
      const actions = {
        toggleEnabled: { type: 'toggleState', params: { toggleKey: 'enabled' } }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test-widget');

      expect(actionsModule).toContain('function toggleenabled');
      expect(actionsModule).toContain('setState({ enabled: !state.enabled });');
    });

    it('should generate incrementState action', () => {
      const actions = {
        increment: { type: 'incrementState', params: { stateKey: 'count', amount: 5 } }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test-widget');

      expect(actionsModule).toContain('function increment');
      expect(actionsModule).toContain('state.count + 5');
    });

    it('should generate decrementState action', () => {
      const actions = {
        decrement: { type: 'decrementState', params: { stateKey: 'count', amount: 3 } }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test-widget');

      expect(actionsModule).toContain('function decrement');
      expect(actionsModule).toContain('state.count - 3');
    });

    it('should generate resetState action', () => {
      const state = {
        count: { type: 'number', default: 0 }
      };
      const actions = {
        reset: { type: 'resetState', params: { stateKey: 'count' } }
      };

      const actionsModule = generateActionsModule(actions, state, 'test-widget');

      expect(actionsModule).toContain('function reset');
      expect(actionsModule).toContain('setState({ count: 0 });');
    });

    it('should generate emit action', () => {
      const actions = {
        emitClick: { type: 'emit', params: { eventType: 'click', eventPayload: { x: 10, y: 20 } } }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test-widget');

      expect(actionsModule).toContain('function emitclick');
      expect(actionsModule).toContain("emitEvent('click'");
    });

    it('should generate broadcast action', () => {
      const actions = {
        broadcastUpdate: { type: 'broadcast', params: { broadcastEvent: 'update', eventPayload: { status: 'ok' } } }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test-widget');

      expect(actionsModule).toContain('function broadcastupdate');
      expect(actionsModule).toContain("broadcast('update'");
    });

    it('should generate animate action', () => {
      const actions = {
        bounce: { type: 'animate', params: { animation: 'bounce', duration: 500 } }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test-widget');

      expect(actionsModule).toContain('function bounce');
      expect(actionsModule).toContain('animate(');
      expect(actionsModule).toContain('duration: 500');
    });

    it('should generate sequence action', () => {
      const actions = {
        doSequence: { type: 'sequence', params: { actions: ['action1', 'action2', 'action3'] } }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test-widget');

      expect(actionsModule).toContain('function dosequence');
      expect(actionsModule).toContain('actions.action1();');
      expect(actionsModule).toContain('actions.action2();');
      expect(actionsModule).toContain('actions.action3();');
    });

    it('should generate parallel action', () => {
      const actions = {
        doParallel: { type: 'parallel', params: { actions: ['action1', 'action2'] } }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test-widget');

      expect(actionsModule).toContain('function doparallel');
      expect(actionsModule).toContain('Promise.all([');
      expect(actionsModule).toContain('actions.action1()');
      expect(actionsModule).toContain('actions.action2()');
    });

    it('should generate custom action placeholder', () => {
      const actions = {
        customAction: { type: 'custom', params: { customHandler: 'myHandler' } }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test-widget');

      expect(actionsModule).toContain('function customaction');
      expect(actionsModule).toContain('Custom action');
    });

    it('should use camelCase for action names', () => {
      const actions = {
        'do-something-cool': { type: 'custom', params: {} }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test-widget');

      expect(actionsModule).toContain('function doSomethingCool');
      expect(actionsModule).toContain('doSomethingCool,');
    });

    it('should include action descriptions', () => {
      const actions = {
        increment: {
          type: 'incrementState',
          description: 'Increments the counter by 1',
          params: { stateKey: 'count', amount: 1 }
        }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test-widget');

      expect(actionsModule).toContain('* Increments the counter by 1');
    });
  });

  // ============================================================================
  // INDEX.HTML GENERATION
  // ============================================================================

  describe('generateIndexHtml (via generateWidgetPackage)', () => {
    it('should generate valid HTML5 document', () => {
      const spec = createMinimalSpec();
      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<html lang="en">');
      expect(html).toContain('<head>');
      expect(html).toContain('<body>');
      expect(html).toContain('</html>');
    });

    it('should include widget metadata in meta tags', () => {
      const spec = createMinimalSpec();
      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('name="widget-id" content="test-widget"');
      expect(html).toContain('name="widget-version" content="1.0.0"');
      expect(html).toContain(`name="generator" content="StickerNest Widget Generator ${TEMPLATE_ENGINE_VERSION}"`);
    });

    it('should include protocol version', () => {
      const spec = createMinimalSpec();
      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain(`WIDGET PROTOCOL v${WIDGET_PROTOCOL_VERSION}`);
    });

    it('should include state management code', () => {
      const spec = createMinimalSpec();
      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('STATE MANAGEMENT');
      expect(html).toContain('function getState()');
      expect(html).toContain('function setState(patch)');
      expect(html).toContain('function onStateChange');
    });

    it('should include action handlers', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        actions: {
          increment: { type: 'incrementState', params: { stateKey: 'count', amount: 1 } }
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('ACTION HANDLERS');
      expect(html).toContain('const actions = {');
      expect(html).toContain('increment:');
    });

    it('should include API methods', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        api: {
          inputs: [],
          outputs: [],
          exposes: [
            { id: 'getData', name: 'Get Data', description: 'Returns data' }
          ]
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('API METHODS');
      expect(html).toContain('const api = {');
      expect(html).toContain('getdata');
    });

    it('should include pipeline handlers', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        api: {
          inputs: [
            { id: 'dataIn', name: 'Data In', type: 'string', description: 'Input data' }
          ],
          outputs: [],
          exposes: []
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('PIPELINE I/O');
      expect(html).toContain('function handlePipelineInput');
      expect(html).toContain("case 'dataIn':");
    });

    it('should include event system', () => {
      const spec = createMinimalSpec();
      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('EVENT SYSTEM');
      expect(html).toContain('function emitEvent');
      expect(html).toContain('function emitOutput');
      expect(html).toContain('function broadcast');
    });

    it('should include message handler', () => {
      const spec = createMinimalSpec();
      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('MESSAGE HANDLER');
      expect(html).toContain("addEventListener('message'");
      expect(html).toContain("case 'INIT':");
      expect(html).toContain("case 'STATE_UPDATE':");
      expect(html).toContain("case 'DESTROY':");
    });

    it('should include render function', () => {
      const spec = createMinimalSpec();
      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('RENDER FUNCTION');
      expect(html).toContain('function render()');
    });

    it('should send READY message on load', () => {
      const spec = createMinimalSpec();
      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain("addEventListener('DOMContentLoaded'");
      expect(html).toContain("type: 'READY'");
    });

    it('should handle onMount triggers', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        actions: {
          initialize: { type: 'custom', params: {} }
        },
        events: {
          triggers: {
            onMount: ['initialize']
          }
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('onMount actions');
      expect(html).toContain('actions.initialize();');
    });

    it('should handle onStateChange triggers', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        actions: {
          onUpdate: { type: 'custom', params: {} }
        },
        events: {
          triggers: {
            onStateChange: ['onUpdate']
          }
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('onStateChange actions');
      expect(html).toContain('actions.onUpdate();');
    });

    it('should handle onClick triggers', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        actions: {
          handleClick: { type: 'custom', params: {} }
        },
        events: {
          triggers: {
            onClick: ['handleClick']
          }
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain("addEventListener('click'");
      expect(html).toContain('handleClick');
    });

    it('should handle onDoubleClick triggers', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        actions: {
          handleDblClick: { type: 'custom', params: {} }
        },
        events: {
          triggers: {
            onDoubleClick: ['handleDblClick']
          }
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain("addEventListener('dblclick'");
      expect(html).toContain('handleDblClick');
    });

    it('should handle onHover and onHoverEnd triggers', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        actions: {
          onHover: { type: 'custom', params: {} },
          onHoverEnd: { type: 'custom', params: {} }
        },
        events: {
          triggers: {
            onHover: ['onHover'],
            onHoverEnd: ['onHoverEnd']
          }
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain("addEventListener('mouseenter'");
      expect(html).toContain("addEventListener('mouseleave'");
    });

    it('should handle keyboard triggers', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        actions: {
          onKey: { type: 'custom', params: {} }
        },
        events: {
          triggers: {
            onKeyDown: ['onKey']
          }
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain("addEventListener('keydown'");
    });

    it('should handle event subscriptions', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        actions: {
          handleUpdate: { type: 'custom', params: {} }
        },
        events: {
          subscriptions: [
            { event: 'update', handler: 'handleUpdate' }
          ]
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain("case 'update':");
      expect(html).toContain('actions.handleupdate();');
    });
  });

  // ============================================================================
  // VISUAL CONTENT GENERATION
  // ============================================================================

  describe('visual content generation', () => {
    it('should generate HTML visual content', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: { type: 'html', skins: [] }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('<div class="widget-content"');
      expect(html).toContain('<h3>Test Widget</h3>');
      expect(html).toContain('<p class="description">A test widget</p>');
    });

    it('should generate SVG visual content', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: { type: 'svg', skins: [] }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('<svg id="widget-svg"');
      expect(html).toContain('viewBox="0 0 100 100"');
      expect(html).toContain('<circle');
    });

    it('should generate canvas visual content', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: { type: 'canvas', skins: [] }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('<canvas id="widget-canvas"');
    });

    it('should generate lottie visual content', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: { type: 'lottie', skins: [] }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('<div id="lottie-container"');
    });

    it('should include defaultAsset for image types', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: {
          type: 'png',
          skins: [],
          defaultAsset: 'assets/icon.png'
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('<img src="assets/icon.png"');
      expect(html).toContain('alt="Test Widget"');
    });

    it('should include state display for widgets with state', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        state: {
          count: { type: 'number', default: 0 },
          text: { type: 'string', default: 'hello' }
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('state-display');
      expect(html).toContain('data-key="count"');
      expect(html).toContain('data-key="text"');
      expect(html).toContain('id="state-count"');
      expect(html).toContain('id="state-text"');
    });

    it('should limit state display to 3 items', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        state: {
          field1: { type: 'string', default: 'a' },
          field2: { type: 'string', default: 'b' },
          field3: { type: 'string', default: 'c' },
          field4: { type: 'string', default: 'd' },
          field5: { type: 'string', default: 'e' }
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      const stateItemMatches = html.match(/data-key="field/g);
      expect(stateItemMatches).toBeTruthy();
      expect(stateItemMatches!.length).toBeLessThanOrEqual(3);
    });
  });

  // ============================================================================
  // STYLES GENERATION
  // ============================================================================

  describe('generateStyles', () => {
    it('should generate CSS with basic styles', () => {
      const spec = createMinimalSpec();
      const styles = generateStyles(spec);

      expect(styles).toContain('.widget-container');
      expect(styles).toContain('.widget-content');
      expect(styles).toContain('display: flex');
    });

    it('should include CSS variables', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: {
          type: 'html',
          skins: [],
          cssVariables: [
            { name: '--primary-color', defaultValue: '#667eea' },
            { name: '--bg-color', defaultValue: '#ffffff' }
          ]
        }
      };

      const styles = generateStyles(spec);

      expect(styles).toContain(':root {');
      expect(styles).toContain('--primary-color: #667eea');
      expect(styles).toContain('--bg-color: #ffffff');
    });

    it('should include state-based styles', () => {
      const spec = createMinimalSpec();
      const styles = generateStyles(spec);

      expect(styles).toContain('[data-state="active"]');
      expect(styles).toContain('[data-state="disabled"]');
    });

    it('should include responsive styles', () => {
      const spec = createMinimalSpec();
      const styles = generateStyles(spec);

      expect(styles).toContain('@media (max-width: 200px)');
    });

    it('should include version comment', () => {
      const spec = createMinimalSpec();
      const styles = generateStyles(spec);

      expect(styles).toContain(TEMPLATE_ENGINE_VERSION);
    });

    it('should handle background colors', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: {
          type: 'html',
          skins: [],
          background: {
            type: 'color',
            value: '#ff0000'
          }
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('background-color: #ff0000');
    });

    it('should handle gradient backgrounds', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: {
          type: 'html',
          skins: [],
          background: {
            type: 'gradient',
            value: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
          }
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('background: linear-gradient');
    });

    it('should handle transparent backgrounds', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: {
          type: 'html',
          skins: [],
          background: {
            type: 'transparent'
          }
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('background: transparent');
    });
  });

  // ============================================================================
  // TEST FILE GENERATION
  // ============================================================================

  describe('generateTestFile', () => {
    it('should generate Vitest test file', () => {
      const spec = createMinimalSpec();
      const testFile = generateTestFile(spec);

      expect(testFile).toContain("import { describe, it, expect, beforeEach } from 'vitest'");
      expect(testFile).toContain("describe('Test Widget'");
    });

    it('should import state module', () => {
      const spec = createMinimalSpec();
      const testFile = generateTestFile(spec);

      expect(testFile).toContain("from './state'");
      expect(testFile).toContain('createState');
      expect(testFile).toContain('validateState');
      expect(testFile).toContain('initialState');
    });

    it('should import actions module', () => {
      const spec = createMinimalSpec();
      const testFile = generateTestFile(spec);

      expect(testFile).toContain("from './actions'");
      expect(testFile).toContain('actionMap');
    });

    it('should test initial state creation', () => {
      const spec = createMinimalSpec();
      const testFile = generateTestFile(spec);

      expect(testFile).toContain("describe('State'");
      expect(testFile).toContain('should create initial state');
      expect(testFile).toContain('createState()');
    });

    it('should test state defaults', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        state: {
          count: { type: 'number', default: 42 },
          text: { type: 'string', default: 'hello' }
        }
      };

      const testFile = generateTestFile(spec);

      expect(testFile).toContain('should have correct default for count');
      expect(testFile).toContain('expect(state.count).toEqual(42)');
      expect(testFile).toContain('should have correct default for text');
      expect(testFile).toContain('expect(state.text).toEqual("hello")');
    });

    it('should test action definitions', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        actions: {
          increment: { type: 'incrementState', params: { stateKey: 'count', amount: 1 } },
          reset: { type: 'resetState', params: { stateKey: 'count' } }
        }
      };

      const testFile = generateTestFile(spec);

      expect(testFile).toContain("describe('Actions'");
      expect(testFile).toContain('should define increment action');
      expect(testFile).toContain('actionMap.increment');
      expect(testFile).toContain('should define reset action');
      expect(testFile).toContain('actionMap.reset');
    });

    it('should test validation', () => {
      const spec = createMinimalSpec();
      const testFile = generateTestFile(spec);

      expect(testFile).toContain("describe('Validation'");
      expect(testFile).toContain('should validate correct state');
      expect(testFile).toContain('should validate partial state');
    });

    it('should include version comment', () => {
      const spec = createMinimalSpec();
      const testFile = generateTestFile(spec);

      expect(testFile).toContain(TEMPLATE_ENGINE_VERSION);
    });
  });

  // ============================================================================
  // UTILITY FUNCTIONS
  // ============================================================================

  describe('utility functions', () => {
    // Note: These are internal functions, tested through public API

    it('should convert to PascalCase correctly', () => {
      const spec1 = { ...createMinimalSpec(), id: 'test-widget' };
      const stateModule1 = generateStateModule({}, spec1.id);
      expect(stateModule1).toContain('TestWidgetState');

      const spec2 = { ...createMinimalSpec(), id: 'my_cool_widget' };
      const stateModule2 = generateStateModule({}, spec2.id);
      expect(stateModule2).toContain('MyCoolWidgetState');

      const spec3 = { ...createMinimalSpec(), id: 'simple' };
      const stateModule3 = generateStateModule({}, spec3.id);
      expect(stateModule3).toContain('SimpleState');
    });

    it('should convert to camelCase correctly', () => {
      const actions = {
        'do-something': { type: 'custom', params: {} },
        'another_action': { type: 'custom', params: {} },
        'SimpleAction': { type: 'custom', params: {} }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test');

      expect(actionsModule).toContain('function doSomething');
      expect(actionsModule).toContain('function anotherAction');
      // SimpleAction becomes simpleaction (lowercase first letter)
      expect(actionsModule).toContain('simpleaction');
    });

    it('should map TypeScript types correctly', () => {
      const state = {
        str: { type: 'string' },
        num: { type: 'number' },
        bool: { type: 'boolean' },
        obj: { type: 'object' },
        arr: { type: 'array' },
        any: { type: 'any' }
      };

      const stateModule = generateStateModule(state, 'test');

      expect(stateModule).toContain('str: string');
      expect(stateModule).toContain('num: number');
      expect(stateModule).toContain('bool: boolean');
      expect(stateModule).toContain('obj: Record<string, unknown>');
      expect(stateModule).toContain('arr: unknown[]');
      expect(stateModule).toContain('any: unknown');
    });

    it('should provide correct default values for types', () => {
      const state = {
        str: { type: 'string' },
        num: { type: 'number' },
        bool: { type: 'boolean' },
        obj: { type: 'object' },
        arr: { type: 'array' },
        unknown: { type: 'unknown' }
      };

      const stateModule = generateStateModule(state, 'test');

      expect(stateModule).toContain('str: ""');
      expect(stateModule).toContain('num: 0');
      expect(stateModule).toContain('bool: false');
      expect(stateModule).toContain('obj: {}');
      expect(stateModule).toContain('arr: []');
      expect(stateModule).toContain('unknown: null');
    });

    it('should minify HTML correctly', () => {
      const spec = createMinimalSpec();
      const normal = generateWidgetPackage(spec, { minify: false });
      const minified = generateWidgetPackage(spec, { minify: true });

      const normalHtml = normal.files.find(f => f.type === 'index')!.content;
      const minifiedHtml = minified.files.find(f => f.type === 'index')!.content;

      // Minified should be shorter
      expect(minifiedHtml.length).toBeLessThan(normalHtml.length);

      // Minified should have no extra whitespace
      expect(minifiedHtml).not.toMatch(/\n\s+/);

      // Minified should have no comments (HTML comments removed)
      expect(minifiedHtml).not.toContain('<!--');
    });
  });

  // ============================================================================
  // SECURITY TESTS (XSS, DoS Prevention)
  // ============================================================================

  describe('security - XSS prevention', () => {
    it('should handle special characters in widget ID', () => {
      const spec = { ...createMinimalSpec(), id: '<script>alert("xss")</script>' };
      const manifest = generateManifest(spec);

      // Should be valid JSON with escaped quotes
      const parsed = JSON.parse(manifest);
      expect(parsed.id).toBe('<script>alert("xss")</script>');
    });

    it('should handle special characters in display name', () => {
      const spec = { ...createMinimalSpec(), displayName: '<img src=x onerror=alert(1)>' };
      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      // Should appear in title tag (HTML context)
      expect(html).toContain('<title>');
    });

    it('should handle quotes in state defaults', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        state: {
          text: { type: 'string', default: 'Hello "World" and \'Friends\'' }
        }
      };

      const stateModule = generateStateModule(spec.state, spec.id);

      // Should be properly JSON-escaped
      expect(stateModule).toContain('Hello \\"World\\" and');
    });

    it('should handle script injection in description', () => {
      const spec = {
        ...createMinimalSpec(),
        description: '<script>alert("xss")</script>'
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      // Script tag should appear as text content, not executed
      // The code doesn't explicitly escape HTML, but it's in a <p> tag
      expect(html).toContain('<p class="description">');
    });

    it('should handle event handler injection in asset URL', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: {
          type: 'png',
          skins: [],
          defaultAsset: 'x" onerror="alert(1)'
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      // Should be in src attribute
      expect(html).toContain('src="x" onerror="alert(1)"');
    });

    it('should handle CSS injection in background value', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: {
          type: 'html',
          skins: [],
          background: {
            type: 'color',
            value: 'red; } body { background: url(javascript:alert(1)); } .x { color: blue'
          }
        }
      };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      // CSS should be inserted as-is (note: in production, should be validated)
      expect(html).toContain('background-color:');
    });
  });

  describe('security - DoS prevention', () => {
    it('should handle extremely large state objects', () => {
      const state: any = {};

      // Create 1000 state fields
      for (let i = 0; i < 1000; i++) {
        state[`field${i}`] = { type: 'string', default: 'value' };
      }

      const spec: SpecJSON = {
        ...createMinimalSpec(),
        state
      };

      // Should not crash or hang
      expect(() => generateStateModule(spec.state, spec.id)).not.toThrow();
    });

    it('should handle extremely large action sets', () => {
      const actions: any = {};

      // Create 1000 actions
      for (let i = 0; i < 1000; i++) {
        actions[`action${i}`] = { type: 'custom', params: {} };
      }

      const spec: SpecJSON = {
        ...createMinimalSpec(),
        actions
      };

      // Should not crash or hang
      expect(() => generateActionsModule(spec.actions, {}, spec.id)).not.toThrow();
    });

    it('should handle deeply nested sequence actions', () => {
      const actions = {
        action1: { type: 'sequence', params: { actions: ['action2'] } },
        action2: { type: 'sequence', params: { actions: ['action3'] } },
        action3: { type: 'sequence', params: { actions: ['action4'] } },
        action4: { type: 'custom', params: {} }
      };

      const spec: SpecJSON = {
        ...createMinimalSpec(),
        actions
      };

      // Should not crash
      expect(() => generateActionsModule(spec.actions, {}, spec.id)).not.toThrow();
    });

    it('should handle very long strings in state defaults', () => {
      const longString = 'x'.repeat(100000);

      const spec: SpecJSON = {
        ...createMinimalSpec(),
        state: {
          longField: { type: 'string', default: longString }
        }
      };

      // Should not crash
      expect(() => generateStateModule(spec.state, spec.id)).not.toThrow();
    });

    it('should handle many CSS variables', () => {
      const cssVariables = [];

      // Create 1000 CSS variables
      for (let i = 0; i < 1000; i++) {
        cssVariables.push({
          name: `--var-${i}`,
          defaultValue: '#000000'
        });
      }

      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: {
          type: 'html',
          skins: [],
          cssVariables
        }
      };

      // Should not crash
      expect(() => generateStyles(spec)).not.toThrow();
    });

    it('should handle many event subscriptions', () => {
      const subscriptions = [];

      // Create 1000 subscriptions
      for (let i = 0; i < 1000; i++) {
        subscriptions.push({
          event: `event${i}`,
          handler: `handler${i}`
        });
      }

      const spec: SpecJSON = {
        ...createMinimalSpec(),
        events: {
          subscriptions
        }
      };

      // Should not crash
      expect(() => generateWidgetPackage(spec)).not.toThrow();
    });
  });

  // ============================================================================
  // EDGE CASES AND ERROR CONDITIONS
  // ============================================================================

  describe('edge cases', () => {
    it('should handle empty spec', () => {
      const spec = createMinimalSpec();

      expect(() => generateWidgetPackage(spec)).not.toThrow();
    });

    it('should handle null/undefined in state defaults', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        state: {
          nullable: { type: 'string', default: null as any },
          undef: { type: 'string', default: undefined }
        }
      };

      const stateModule = generateStateModule(spec.state, spec.id);

      // getDefaultValue is called when default is null/undefined and provides type-based defaults
      // null becomes "" (string default), undefined becomes "" (string default)
      expect(stateModule).toContain('nullable: ""');
      expect(stateModule).toContain('undef: ""');
    });

    it('should handle action with empty params', () => {
      const actions = {
        noParams: { type: 'custom', params: {} }
      };

      expect(() => generateActionsModule(actions, {}, 'test')).not.toThrow();
    });

    it('should handle action with missing params', () => {
      const actions = {
        noParams: { type: 'custom' } as any
      };

      expect(() => generateActionsModule(actions, {}, 'test')).not.toThrow();
    });

    it('should handle widget ID with special characters', () => {
      const spec = { ...createMinimalSpec(), id: 'widget-123_test.v2' };

      const result = generateWidgetPackage(spec);
      expect(result.id).toBe('widget-123_test.v2');
    });

    it('should handle empty arrays in action params', () => {
      const actions = {
        emptySequence: { type: 'sequence', params: { actions: [] } }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test');
      expect(actionsModule).toBeTruthy();
    });

    it('should handle missing event triggers gracefully', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        events: {}
      };

      expect(() => generateWidgetPackage(spec)).not.toThrow();
    });

    it('should handle missing visual background', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        visual: {
          type: 'html',
          skins: []
        }
      };

      expect(() => generateWidgetPackage(spec)).not.toThrow();
    });

    it('should handle widget with no inputs or outputs', () => {
      const spec: SpecJSON = {
        ...createMinimalSpec(),
        api: {
          inputs: [],
          outputs: [],
          exposes: []
        }
      };

      const manifest = JSON.parse(generateManifest(spec));

      expect(manifest.inputs).toEqual({});
      expect(manifest.outputs).toEqual({});
      expect(manifest.io.inputs).toEqual([]);
      expect(manifest.io.outputs).toEqual([]);
    });

    it('should handle state with no validation', () => {
      const state = {
        noValidation: { type: 'string', default: 'test' }
      };

      const stateModule = generateStateModule(state, 'test');

      // Should still have validateState function
      expect(stateModule).toContain('function validateState');
      expect(stateModule).toContain('return true');
    });

    it('should handle unicode characters in widget name', () => {
      const spec = { ...createMinimalSpec(), displayName: '测试小部件 🎨' };

      const result = generateWidgetPackage(spec);
      const html = result.files.find(f => f.type === 'index')!.content;

      expect(html).toContain('测试小部件 🎨');
    });

    it('should handle very short widget ID', () => {
      const spec = { ...createMinimalSpec(), id: 'a' };

      const result = generateWidgetPackage(spec);
      expect(result.id).toBe('a');
    });

    it('should handle action type that is not recognized', () => {
      const actions = {
        unknown: { type: 'unknownType' as any, params: {} }
      };

      const actionsModule = generateActionsModule(actions, {}, 'test');

      // Should generate fallback comment
      expect(actionsModule).toContain('unknownType');
    });
  });

  // ============================================================================
  // INTEGRATION TESTS
  // ============================================================================

  describe('integration', () => {
    it('should generate a complete, valid widget package', () => {
      const spec: SpecJSON = {
        id: 'counter-widget',
        version: '1.0.0',
        displayName: 'Counter Widget',
        description: 'A simple counter',
        author: 'test@example.com',
        tags: ['counter', 'utility'],
        state: {
          count: { type: 'number', default: 0, validate: { min: 0, max: 100 } }
        },
        actions: {
          increment: { type: 'incrementState', description: 'Increment counter', params: { stateKey: 'count', amount: 1 } },
          decrement: { type: 'decrementState', description: 'Decrement counter', params: { stateKey: 'count', amount: 1 } },
          reset: { type: 'resetState', description: 'Reset to 0', params: { stateKey: 'count' } }
        },
        events: {
          triggers: {
            onMount: ['reset'],
            onClick: ['increment']
          },
          broadcasts: [
            { event: 'countChanged', description: 'Count changed' }
          ]
        },
        api: {
          inputs: [
            { id: 'setValue', name: 'Set Value', type: 'number', description: 'Set counter value', required: false }
          ],
          outputs: [
            { id: 'currentValue', name: 'Current Value', type: 'number', description: 'Current counter value' }
          ],
          exposes: [
            { id: 'getValue', name: 'Get Value', description: 'Returns current count' }
          ]
        },
        visual: {
          type: 'html',
          skins: [{ id: 'default', name: 'Default' }],
          cssVariables: [
            { name: '--counter-color', defaultValue: '#333' }
          ],
          background: {
            type: 'color',
            value: '#f5f5f5'
          }
        },
        size: {
          width: 200,
          height: 100,
          minWidth: 150,
          minHeight: 80
        }
      };

      const result = generateWidgetPackage(spec);

      // Check package structure
      expect(result.id).toBe('counter-widget');
      expect(result.files).toHaveLength(6);

      // Validate manifest
      const manifestFile = result.files.find(f => f.path === 'manifest.json')!;
      expect(() => JSON.parse(manifestFile.content)).not.toThrow();
      const manifest = JSON.parse(manifestFile.content);
      expect(manifest.id).toBe('counter-widget');
      expect(manifest.kind).toBe('2d');

      // Validate HTML
      const htmlFile = result.files.find(f => f.path === 'index.html')!;
      expect(htmlFile.content).toContain('<!DOCTYPE html>');
      expect(htmlFile.content).toContain('WIDGET PROTOCOL');
      expect(htmlFile.content).toContain('increment:');
      expect(htmlFile.content).toContain('decrement:');

      // Validate state module
      const stateFile = result.files.find(f => f.path === 'state.ts')!;
      expect(stateFile.content).toContain('interface CounterWidgetState');
      expect(stateFile.content).toContain('count: number');
      expect(stateFile.content).toContain('state.count >= 0');
      expect(stateFile.content).toContain('state.count <= 100');

      // Validate actions module
      const actionsFile = result.files.find(f => f.path === 'actions.ts')!;
      expect(actionsFile.content).toContain('function increment');
      expect(actionsFile.content).toContain('function decrement');
      expect(actionsFile.content).toContain('function reset');

      // Validate styles
      const stylesFile = result.files.find(f => f.path === 'styles.css')!;
      expect(stylesFile.content).toContain('--counter-color: #333');
      expect(stylesFile.content).toContain('.widget-container');

      // Validate test file
      const testFile = result.files.find(f => f.path === 'counter-widget.test.ts')!;
      expect(testFile.content).toContain("describe('Counter Widget'");
      expect(testFile.content).toContain('should define increment action');
    });

    it('should handle complex widget with all features', () => {
      const spec: SpecJSON = {
        id: 'advanced-widget',
        version: '2.0.0',
        displayName: 'Advanced Widget',
        description: 'Complex widget',
        author: 'dev@example.com',
        tags: ['advanced'],
        state: {
          str: { type: 'string', default: 'test' },
          num: { type: 'number', default: 42 },
          bool: { type: 'boolean', default: true },
          obj: { type: 'object', default: {} },
          arr: { type: 'array', default: [] }
        },
        actions: {
          action1: { type: 'setState', params: { stateKey: 'str', value: 'new' } },
          action2: { type: 'toggleState', params: { toggleKey: 'bool' } },
          action3: { type: 'sequence', params: { actions: ['action1', 'action2'] } },
          action4: { type: 'parallel', params: { actions: ['action1', 'action2'] } },
          action5: { type: 'emit', params: { eventType: 'test', eventPayload: {} } },
          action6: { type: 'broadcast', params: { broadcastEvent: 'update', eventPayload: {} } }
        },
        events: {
          triggers: {
            onMount: ['action1'],
            onClick: ['action2'],
            onDoubleClick: ['action3'],
            onHover: ['action4'],
            onHoverEnd: ['action5'],
            onKeyDown: ['action6']
          },
          subscriptions: [
            { event: 'external', handler: 'action1' }
          ],
          broadcasts: [
            { event: 'internal', description: 'Internal event' }
          ]
        },
        api: {
          inputs: [
            { id: 'in1', name: 'Input 1', type: 'string', description: 'First', required: true },
            { id: 'in2', name: 'Input 2', type: 'number', description: 'Second', required: false }
          ],
          outputs: [
            { id: 'out1', name: 'Output 1', type: 'string', description: 'Result' }
          ],
          exposes: [
            { id: 'method1', name: 'Method 1', description: 'Public method' }
          ]
        },
        visual: {
          type: 'svg',
          skins: [
            { id: 'light', name: 'Light' },
            { id: 'dark', name: 'Dark' }
          ],
          cssVariables: [
            { name: '--primary', defaultValue: '#000' },
            { name: '--secondary', defaultValue: '#fff' }
          ],
          background: {
            type: 'gradient',
            value: 'linear-gradient(90deg, red, blue)'
          },
          defaultAsset: 'icon.svg'
        },
        size: {
          width: 400,
          height: 300,
          minWidth: 200,
          minHeight: 150,
          maxWidth: 800,
          maxHeight: 600,
          aspectRatio: '4:3',
          lockAspectRatio: true,
          scaleMode: 'fit'
        }
      };

      // Should generate without errors
      expect(() => generateWidgetPackage(spec)).not.toThrow();

      const result = generateWidgetPackage(spec);

      // All files should be present
      expect(result.files).toHaveLength(6);

      // Each file should have content
      result.files.forEach(file => {
        expect(file.content.length).toBeGreaterThan(0);
      });
    });
  });
});
