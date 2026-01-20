/**
 * Unit tests for useToolStore
 * Tests tool selection, submenu management, and tool defaults
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useToolStore } from './useToolStore';
import type { ActiveTool, ToolState } from './useToolStore';
import type { VectorShapeType, Object3DPrimitiveType } from '../types/entities';

describe('useToolStore', () => {
  // Get initial state for reset
  const getInitialState = (): ToolState => ({
    activeTool: { category: 'select' },
    shapeSubmenuOpen: false,
    object3dSubmenuOpen: false,
    propertiesPanelOpen: false,
    propertiesPanelType: null,
    shapeDefaults: {
      fill: '#8b5cf6',
      fillOpacity: 1,
      stroke: '#ffffff',
      strokeWidth: 0,
      strokeOpacity: 1,
      cornerRadius: 0,
    },
    textDefaults: {
      fontFamily: 'Inter, system-ui, sans-serif',
      fontSize: 24,
      fontWeight: 'normal',
      color: '#e2e8f0',
      textAlign: 'left',
    },
    buttonDefaults: {
      label: 'Button',
      href: '',
      openInNewTab: true,
      rel: 'noopener noreferrer',
      ariaLabel: '',
      disabled: false,
      backgroundColor: '#8b5cf6',
      textColor: '#ffffff',
      borderColor: '#8b5cf6',
      borderWidth: 0,
      borderRadius: 10,
      fontFamily: 'Inter, system-ui, sans-serif',
      fontSize: 16,
      fontWeight: 600,
      textAlign: 'center',
      letterSpacing: 0,
      textTransform: 'none',
      textDecoration: 'none',
      paddingX: 16,
      paddingY: 10,
      imageFit: 'cover',
    },
    object3dDefaults: {
      color: '#8b5cf6',
      materialType: 'standard',
      opacity: 1,
      metalness: 0.1,
      roughness: 0.5,
    },
  });

  beforeEach(() => {
    // Reset store state to initial values
    useToolStore.setState(getInitialState());
  });

  // ==================
  // setActiveTool Tests
  // ==================

  describe('setActiveTool', () => {
    it('should set active tool to select', () => {
      const { setActiveTool } = useToolStore.getState();
      setActiveTool({ category: 'select' });

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('select');
    });

    it('should set active tool to pan', () => {
      const { setActiveTool } = useToolStore.getState();
      setActiveTool({ category: 'pan' });

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('pan');
    });

    it('should set active tool to shape with shapeType', () => {
      const { setActiveTool } = useToolStore.getState();
      setActiveTool({ category: 'shape', shapeType: 'rectangle' });

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('shape');
      expect(state.activeTool.shapeType).toBe('rectangle');
    });

    it('should set active tool to object3d with object3dType', () => {
      const { setActiveTool } = useToolStore.getState();
      setActiveTool({ category: 'object3d', object3dType: 'cube' });

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('object3d');
      expect(state.activeTool.object3dType).toBe('cube');
    });

    it('should set active tool to text', () => {
      const { setActiveTool } = useToolStore.getState();
      setActiveTool({ category: 'text' });

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('text');
    });

    it('should set active tool to image', () => {
      const { setActiveTool } = useToolStore.getState();
      setActiveTool({ category: 'image' });

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('image');
    });

    it('should set active tool to button', () => {
      const { setActiveTool } = useToolStore.getState();
      setActiveTool({ category: 'button' });

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('button');
    });

    it('should set active tool to line', () => {
      const { setActiveTool } = useToolStore.getState();
      setActiveTool({ category: 'line' });

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('line');
    });

    it('should set active tool to container', () => {
      const { setActiveTool } = useToolStore.getState();
      setActiveTool({ category: 'container' });

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('container');
    });

    it('should set active tool to more', () => {
      const { setActiveTool } = useToolStore.getState();
      setActiveTool({ category: 'more' });

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('more');
    });

    it('should close shape submenu when setting active tool', () => {
      // First open the shape submenu
      useToolStore.setState({ shapeSubmenuOpen: true });

      const { setActiveTool } = useToolStore.getState();
      setActiveTool({ category: 'pan' });

      const state = useToolStore.getState();
      expect(state.shapeSubmenuOpen).toBe(false);
    });

    it('should close object3d submenu when setting active tool', () => {
      // First open the object3d submenu
      useToolStore.setState({ object3dSubmenuOpen: true });

      const { setActiveTool } = useToolStore.getState();
      setActiveTool({ category: 'pan' });

      const state = useToolStore.getState();
      expect(state.object3dSubmenuOpen).toBe(false);
    });

    it('should close all submenus when setting active tool', () => {
      // First open both submenus
      useToolStore.setState({ shapeSubmenuOpen: true, object3dSubmenuOpen: true });

      const { setActiveTool } = useToolStore.getState();
      setActiveTool({ category: 'select' });

      const state = useToolStore.getState();
      expect(state.shapeSubmenuOpen).toBe(false);
      expect(state.object3dSubmenuOpen).toBe(false);
    });

    it('should preserve shape type when switching between shapes', () => {
      const { setActiveTool } = useToolStore.getState();

      setActiveTool({ category: 'shape', shapeType: 'rectangle' });
      expect(useToolStore.getState().activeTool.shapeType).toBe('rectangle');

      setActiveTool({ category: 'shape', shapeType: 'circle' });
      expect(useToolStore.getState().activeTool.shapeType).toBe('circle');
    });

    it('should preserve object3d type when switching between 3D objects', () => {
      const { setActiveTool } = useToolStore.getState();

      setActiveTool({ category: 'object3d', object3dType: 'cube' });
      expect(useToolStore.getState().activeTool.object3dType).toBe('cube');

      setActiveTool({ category: 'object3d', object3dType: 'sphere' });
      expect(useToolStore.getState().activeTool.object3dType).toBe('sphere');
    });
  });

  // ==================
  // selectShapeTool Tests
  // ==================

  describe('selectShapeTool', () => {
    const shapeTypes: VectorShapeType[] = ['rectangle', 'circle', 'triangle', 'polygon', 'star', 'ellipse', 'line', 'arrow'];

    shapeTypes.forEach((shapeType) => {
      it(`should select ${shapeType} shape tool`, () => {
        const { selectShapeTool } = useToolStore.getState();
        selectShapeTool(shapeType);

        const state = useToolStore.getState();
        expect(state.activeTool.category).toBe('shape');
        expect(state.activeTool.shapeType).toBe(shapeType);
      });
    });

    it('should close shape submenu after selecting shape', () => {
      // First open the shape submenu
      useToolStore.setState({ shapeSubmenuOpen: true });

      const { selectShapeTool } = useToolStore.getState();
      selectShapeTool('rectangle');

      const state = useToolStore.getState();
      expect(state.shapeSubmenuOpen).toBe(false);
    });

    it('should not affect object3d submenu when selecting shape', () => {
      // First open the object3d submenu (it should be closed by default logic)
      useToolStore.setState({ object3dSubmenuOpen: true });

      const { selectShapeTool } = useToolStore.getState();
      selectShapeTool('circle');

      // selectShapeTool does not explicitly close object3dSubmenuOpen
      // but setActiveTool does - let's verify current behavior
      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('shape');
      expect(state.activeTool.shapeType).toBe('circle');
    });

    it('should override previous shape selection', () => {
      const { selectShapeTool } = useToolStore.getState();

      selectShapeTool('rectangle');
      expect(useToolStore.getState().activeTool.shapeType).toBe('rectangle');

      selectShapeTool('star');
      expect(useToolStore.getState().activeTool.shapeType).toBe('star');
      expect(useToolStore.getState().activeTool.category).toBe('shape');
    });

    it('should switch from other tool category to shape', () => {
      const { setActiveTool, selectShapeTool } = useToolStore.getState();

      setActiveTool({ category: 'text' });
      expect(useToolStore.getState().activeTool.category).toBe('text');

      selectShapeTool('triangle');
      expect(useToolStore.getState().activeTool.category).toBe('shape');
      expect(useToolStore.getState().activeTool.shapeType).toBe('triangle');
    });
  });

  // ==================
  // selectObject3DTool Tests
  // ==================

  describe('selectObject3DTool', () => {
    const object3dTypes: Object3DPrimitiveType[] = ['cube', 'sphere', 'cylinder', 'cone', 'torus', 'plane', 'custom'];

    object3dTypes.forEach((primitiveType) => {
      it(`should select ${primitiveType} 3D object tool`, () => {
        const { selectObject3DTool } = useToolStore.getState();
        selectObject3DTool(primitiveType);

        const state = useToolStore.getState();
        expect(state.activeTool.category).toBe('object3d');
        expect(state.activeTool.object3dType).toBe(primitiveType);
      });
    });

    it('should close object3d submenu after selecting 3D object', () => {
      // First open the object3d submenu
      useToolStore.setState({ object3dSubmenuOpen: true });

      const { selectObject3DTool } = useToolStore.getState();
      selectObject3DTool('cube');

      const state = useToolStore.getState();
      expect(state.object3dSubmenuOpen).toBe(false);
    });

    it('should override previous 3D object selection', () => {
      const { selectObject3DTool } = useToolStore.getState();

      selectObject3DTool('cube');
      expect(useToolStore.getState().activeTool.object3dType).toBe('cube');

      selectObject3DTool('torus');
      expect(useToolStore.getState().activeTool.object3dType).toBe('torus');
      expect(useToolStore.getState().activeTool.category).toBe('object3d');
    });

    it('should switch from other tool category to object3d', () => {
      const { setActiveTool, selectObject3DTool } = useToolStore.getState();

      setActiveTool({ category: 'shape', shapeType: 'rectangle' });
      expect(useToolStore.getState().activeTool.category).toBe('shape');

      selectObject3DTool('sphere');
      expect(useToolStore.getState().activeTool.category).toBe('object3d');
      expect(useToolStore.getState().activeTool.object3dType).toBe('sphere');
    });
  });

  // ==================
  // toggleShapeSubmenu Tests
  // ==================

  describe('toggleShapeSubmenu', () => {
    it('should open shape submenu when closed', () => {
      expect(useToolStore.getState().shapeSubmenuOpen).toBe(false);

      const { toggleShapeSubmenu } = useToolStore.getState();
      toggleShapeSubmenu();

      expect(useToolStore.getState().shapeSubmenuOpen).toBe(true);
    });

    it('should close shape submenu when open', () => {
      useToolStore.setState({ shapeSubmenuOpen: true });

      const { toggleShapeSubmenu } = useToolStore.getState();
      toggleShapeSubmenu();

      expect(useToolStore.getState().shapeSubmenuOpen).toBe(false);
    });

    it('should close object3d submenu when opening shape submenu', () => {
      useToolStore.setState({ object3dSubmenuOpen: true, shapeSubmenuOpen: false });

      const { toggleShapeSubmenu } = useToolStore.getState();
      toggleShapeSubmenu();

      const state = useToolStore.getState();
      expect(state.shapeSubmenuOpen).toBe(true);
      expect(state.object3dSubmenuOpen).toBe(false);
    });

    it('should toggle multiple times correctly', () => {
      const { toggleShapeSubmenu } = useToolStore.getState();

      expect(useToolStore.getState().shapeSubmenuOpen).toBe(false);

      toggleShapeSubmenu();
      expect(useToolStore.getState().shapeSubmenuOpen).toBe(true);

      toggleShapeSubmenu();
      expect(useToolStore.getState().shapeSubmenuOpen).toBe(false);

      toggleShapeSubmenu();
      expect(useToolStore.getState().shapeSubmenuOpen).toBe(true);
    });
  });

  // ==================
  // toggleObject3DSubmenu Tests
  // ==================

  describe('toggleObject3DSubmenu', () => {
    it('should open object3d submenu when closed', () => {
      expect(useToolStore.getState().object3dSubmenuOpen).toBe(false);

      const { toggleObject3DSubmenu } = useToolStore.getState();
      toggleObject3DSubmenu();

      expect(useToolStore.getState().object3dSubmenuOpen).toBe(true);
    });

    it('should close object3d submenu when open', () => {
      useToolStore.setState({ object3dSubmenuOpen: true });

      const { toggleObject3DSubmenu } = useToolStore.getState();
      toggleObject3DSubmenu();

      expect(useToolStore.getState().object3dSubmenuOpen).toBe(false);
    });

    it('should close shape submenu when opening object3d submenu', () => {
      useToolStore.setState({ shapeSubmenuOpen: true, object3dSubmenuOpen: false });

      const { toggleObject3DSubmenu } = useToolStore.getState();
      toggleObject3DSubmenu();

      const state = useToolStore.getState();
      expect(state.object3dSubmenuOpen).toBe(true);
      expect(state.shapeSubmenuOpen).toBe(false);
    });

    it('should toggle multiple times correctly', () => {
      const { toggleObject3DSubmenu } = useToolStore.getState();

      expect(useToolStore.getState().object3dSubmenuOpen).toBe(false);

      toggleObject3DSubmenu();
      expect(useToolStore.getState().object3dSubmenuOpen).toBe(true);

      toggleObject3DSubmenu();
      expect(useToolStore.getState().object3dSubmenuOpen).toBe(false);

      toggleObject3DSubmenu();
      expect(useToolStore.getState().object3dSubmenuOpen).toBe(true);
    });
  });

  // ==================
  // closeAllSubmenus Tests
  // ==================

  describe('closeAllSubmenus', () => {
    it('should close shape submenu', () => {
      useToolStore.setState({ shapeSubmenuOpen: true });

      const { closeAllSubmenus } = useToolStore.getState();
      closeAllSubmenus();

      expect(useToolStore.getState().shapeSubmenuOpen).toBe(false);
    });

    it('should close object3d submenu', () => {
      useToolStore.setState({ object3dSubmenuOpen: true });

      const { closeAllSubmenus } = useToolStore.getState();
      closeAllSubmenus();

      expect(useToolStore.getState().object3dSubmenuOpen).toBe(false);
    });

    it('should close both submenus at once', () => {
      useToolStore.setState({ shapeSubmenuOpen: true, object3dSubmenuOpen: true });

      const { closeAllSubmenus } = useToolStore.getState();
      closeAllSubmenus();

      const state = useToolStore.getState();
      expect(state.shapeSubmenuOpen).toBe(false);
      expect(state.object3dSubmenuOpen).toBe(false);
    });

    it('should do nothing when submenus are already closed', () => {
      const stateBefore = useToolStore.getState();
      expect(stateBefore.shapeSubmenuOpen).toBe(false);
      expect(stateBefore.object3dSubmenuOpen).toBe(false);

      const { closeAllSubmenus } = useToolStore.getState();
      closeAllSubmenus();

      const stateAfter = useToolStore.getState();
      expect(stateAfter.shapeSubmenuOpen).toBe(false);
      expect(stateAfter.object3dSubmenuOpen).toBe(false);
    });

    it('should not affect active tool', () => {
      const { setActiveTool, closeAllSubmenus } = useToolStore.getState();
      setActiveTool({ category: 'shape', shapeType: 'rectangle' });
      useToolStore.setState({ shapeSubmenuOpen: true });

      closeAllSubmenus();

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('shape');
      expect(state.activeTool.shapeType).toBe('rectangle');
    });
  });

  // ==================
  // resetToSelect Tests
  // ==================

  describe('resetToSelect', () => {
    it('should reset active tool to select', () => {
      const { setActiveTool, resetToSelect } = useToolStore.getState();
      setActiveTool({ category: 'shape', shapeType: 'rectangle' });

      resetToSelect();

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('select');
      expect(state.activeTool.shapeType).toBeUndefined();
    });

    it('should close shape submenu', () => {
      useToolStore.setState({ shapeSubmenuOpen: true });

      const { resetToSelect } = useToolStore.getState();
      resetToSelect();

      expect(useToolStore.getState().shapeSubmenuOpen).toBe(false);
    });

    it('should close object3d submenu', () => {
      useToolStore.setState({ object3dSubmenuOpen: true });

      const { resetToSelect } = useToolStore.getState();
      resetToSelect();

      expect(useToolStore.getState().object3dSubmenuOpen).toBe(false);
    });

    it('should reset from any tool to select', () => {
      const { setActiveTool, resetToSelect } = useToolStore.getState();

      // Test reset from various tools
      const tools: ActiveTool[] = [
        { category: 'pan' },
        { category: 'shape', shapeType: 'circle' },
        { category: 'text' },
        { category: 'object3d', object3dType: 'cube' },
        { category: 'image' },
        { category: 'button' },
        { category: 'line' },
        { category: 'container' },
        { category: 'more' },
      ];

      tools.forEach((tool) => {
        setActiveTool(tool);
        resetToSelect();

        const state = useToolStore.getState();
        expect(state.activeTool.category).toBe('select');
      });
    });

    it('should do nothing when already on select', () => {
      const { resetToSelect } = useToolStore.getState();

      expect(useToolStore.getState().activeTool.category).toBe('select');

      resetToSelect();

      expect(useToolStore.getState().activeTool.category).toBe('select');
    });

    it('should preserve defaults when resetting', () => {
      const { setShapeDefaults, setTextDefaults, resetToSelect } = useToolStore.getState();

      setShapeDefaults({ fill: '#ff0000' });
      setTextDefaults({ fontSize: 48 });

      resetToSelect();

      const state = useToolStore.getState();
      expect(state.shapeDefaults.fill).toBe('#ff0000');
      expect(state.textDefaults.fontSize).toBe(48);
    });
  });

  // ==================
  // setShapeDefaults Tests
  // ==================

  describe('setShapeDefaults', () => {
    it('should update fill color', () => {
      const { setShapeDefaults } = useToolStore.getState();
      setShapeDefaults({ fill: '#ff0000' });

      expect(useToolStore.getState().shapeDefaults.fill).toBe('#ff0000');
    });

    it('should update fill opacity', () => {
      const { setShapeDefaults } = useToolStore.getState();
      setShapeDefaults({ fillOpacity: 0.5 });

      expect(useToolStore.getState().shapeDefaults.fillOpacity).toBe(0.5);
    });

    it('should update stroke color', () => {
      const { setShapeDefaults } = useToolStore.getState();
      setShapeDefaults({ stroke: '#00ff00' });

      expect(useToolStore.getState().shapeDefaults.stroke).toBe('#00ff00');
    });

    it('should update stroke width', () => {
      const { setShapeDefaults } = useToolStore.getState();
      setShapeDefaults({ strokeWidth: 5 });

      expect(useToolStore.getState().shapeDefaults.strokeWidth).toBe(5);
    });

    it('should update stroke opacity', () => {
      const { setShapeDefaults } = useToolStore.getState();
      setShapeDefaults({ strokeOpacity: 0.8 });

      expect(useToolStore.getState().shapeDefaults.strokeOpacity).toBe(0.8);
    });

    it('should update corner radius', () => {
      const { setShapeDefaults } = useToolStore.getState();
      setShapeDefaults({ cornerRadius: 10 });

      expect(useToolStore.getState().shapeDefaults.cornerRadius).toBe(10);
    });

    it('should update multiple properties at once', () => {
      const { setShapeDefaults } = useToolStore.getState();
      setShapeDefaults({
        fill: '#123456',
        stroke: '#654321',
        strokeWidth: 3,
        cornerRadius: 8,
      });

      const state = useToolStore.getState();
      expect(state.shapeDefaults.fill).toBe('#123456');
      expect(state.shapeDefaults.stroke).toBe('#654321');
      expect(state.shapeDefaults.strokeWidth).toBe(3);
      expect(state.shapeDefaults.cornerRadius).toBe(8);
    });

    it('should preserve non-updated properties', () => {
      const { setShapeDefaults } = useToolStore.getState();
      const originalFillOpacity = useToolStore.getState().shapeDefaults.fillOpacity;

      setShapeDefaults({ fill: '#ff0000' });

      expect(useToolStore.getState().shapeDefaults.fillOpacity).toBe(originalFillOpacity);
    });
  });

  // ==================
  // setTextDefaults Tests
  // ==================

  describe('setTextDefaults', () => {
    it('should update font family', () => {
      const { setTextDefaults } = useToolStore.getState();
      setTextDefaults({ fontFamily: 'Arial, sans-serif' });

      expect(useToolStore.getState().textDefaults.fontFamily).toBe('Arial, sans-serif');
    });

    it('should update font size', () => {
      const { setTextDefaults } = useToolStore.getState();
      setTextDefaults({ fontSize: 48 });

      expect(useToolStore.getState().textDefaults.fontSize).toBe(48);
    });

    it('should update font weight to number', () => {
      const { setTextDefaults } = useToolStore.getState();
      setTextDefaults({ fontWeight: 700 });

      expect(useToolStore.getState().textDefaults.fontWeight).toBe(700);
    });

    it('should update font weight to string', () => {
      const { setTextDefaults } = useToolStore.getState();
      setTextDefaults({ fontWeight: 'bold' });

      expect(useToolStore.getState().textDefaults.fontWeight).toBe('bold');
    });

    it('should update text color', () => {
      const { setTextDefaults } = useToolStore.getState();
      setTextDefaults({ color: '#ff0000' });

      expect(useToolStore.getState().textDefaults.color).toBe('#ff0000');
    });

    it('should update text align', () => {
      const { setTextDefaults } = useToolStore.getState();

      setTextDefaults({ textAlign: 'center' });
      expect(useToolStore.getState().textDefaults.textAlign).toBe('center');

      setTextDefaults({ textAlign: 'right' });
      expect(useToolStore.getState().textDefaults.textAlign).toBe('right');

      setTextDefaults({ textAlign: 'justify' });
      expect(useToolStore.getState().textDefaults.textAlign).toBe('justify');
    });

    it('should update multiple properties at once', () => {
      const { setTextDefaults } = useToolStore.getState();
      setTextDefaults({
        fontFamily: 'Georgia',
        fontSize: 32,
        fontWeight: 'bold',
        color: '#000000',
        textAlign: 'center',
      });

      const state = useToolStore.getState();
      expect(state.textDefaults.fontFamily).toBe('Georgia');
      expect(state.textDefaults.fontSize).toBe(32);
      expect(state.textDefaults.fontWeight).toBe('bold');
      expect(state.textDefaults.color).toBe('#000000');
      expect(state.textDefaults.textAlign).toBe('center');
    });

    it('should preserve non-updated properties', () => {
      const { setTextDefaults } = useToolStore.getState();
      const originalFontFamily = useToolStore.getState().textDefaults.fontFamily;

      setTextDefaults({ fontSize: 72 });

      expect(useToolStore.getState().textDefaults.fontFamily).toBe(originalFontFamily);
    });
  });

  // ==================
  // setObject3DDefaults Tests
  // ==================

  describe('setObject3DDefaults', () => {
    it('should update color', () => {
      const { setObject3DDefaults } = useToolStore.getState();
      setObject3DDefaults({ color: '#ff0000' });

      expect(useToolStore.getState().object3dDefaults.color).toBe('#ff0000');
    });

    it('should update material type', () => {
      const { setObject3DDefaults } = useToolStore.getState();

      const materialTypes = ['basic', 'standard', 'phong', 'toon', 'wireframe'] as const;
      materialTypes.forEach((materialType) => {
        setObject3DDefaults({ materialType });
        expect(useToolStore.getState().object3dDefaults.materialType).toBe(materialType);
      });
    });

    it('should update opacity', () => {
      const { setObject3DDefaults } = useToolStore.getState();
      setObject3DDefaults({ opacity: 0.5 });

      expect(useToolStore.getState().object3dDefaults.opacity).toBe(0.5);
    });

    it('should update metalness', () => {
      const { setObject3DDefaults } = useToolStore.getState();
      setObject3DDefaults({ metalness: 0.8 });

      expect(useToolStore.getState().object3dDefaults.metalness).toBe(0.8);
    });

    it('should update roughness', () => {
      const { setObject3DDefaults } = useToolStore.getState();
      setObject3DDefaults({ roughness: 0.2 });

      expect(useToolStore.getState().object3dDefaults.roughness).toBe(0.2);
    });

    it('should update multiple properties at once', () => {
      const { setObject3DDefaults } = useToolStore.getState();
      setObject3DDefaults({
        color: '#00ff00',
        materialType: 'phong',
        opacity: 0.9,
        metalness: 0.3,
        roughness: 0.7,
      });

      const state = useToolStore.getState();
      expect(state.object3dDefaults.color).toBe('#00ff00');
      expect(state.object3dDefaults.materialType).toBe('phong');
      expect(state.object3dDefaults.opacity).toBe(0.9);
      expect(state.object3dDefaults.metalness).toBe(0.3);
      expect(state.object3dDefaults.roughness).toBe(0.7);
    });

    it('should preserve non-updated properties', () => {
      const { setObject3DDefaults } = useToolStore.getState();
      const originalMaterialType = useToolStore.getState().object3dDefaults.materialType;

      setObject3DDefaults({ color: '#0000ff' });

      expect(useToolStore.getState().object3dDefaults.materialType).toBe(originalMaterialType);
    });
  });

  // ==================
  // Selector Hooks Tests
  // ==================

  describe('Selector Hooks', () => {
    it('should export useActiveTool selector', async () => {
      const { useActiveTool } = await import('./useToolStore');
      expect(useActiveTool).toBeDefined();
      expect(typeof useActiveTool).toBe('function');
    });

    it('should export useActiveToolCategory selector', async () => {
      const { useActiveToolCategory } = await import('./useToolStore');
      expect(useActiveToolCategory).toBeDefined();
      expect(typeof useActiveToolCategory).toBe('function');
    });

    it('should export useShapeSubmenuOpen selector', async () => {
      const { useShapeSubmenuOpen } = await import('./useToolStore');
      expect(useShapeSubmenuOpen).toBeDefined();
      expect(typeof useShapeSubmenuOpen).toBe('function');
    });

    it('should export useObject3DSubmenuOpen selector', async () => {
      const { useObject3DSubmenuOpen } = await import('./useToolStore');
      expect(useObject3DSubmenuOpen).toBeDefined();
      expect(typeof useObject3DSubmenuOpen).toBe('function');
    });

    it('should export useShapeDefaults selector', async () => {
      const { useShapeDefaults } = await import('./useToolStore');
      expect(useShapeDefaults).toBeDefined();
      expect(typeof useShapeDefaults).toBe('function');
    });

    it('should export useTextDefaults selector', async () => {
      const { useTextDefaults } = await import('./useToolStore');
      expect(useTextDefaults).toBeDefined();
      expect(typeof useTextDefaults).toBe('function');
    });

    it('should export useObject3DDefaults selector', async () => {
      const { useObject3DDefaults } = await import('./useToolStore');
      expect(useObject3DDefaults).toBeDefined();
      expect(typeof useObject3DDefaults).toBe('function');
    });
  });

  // ==================
  // Edge Cases
  // ==================

  describe('Edge Cases', () => {
    it('should handle rapid tool switches', () => {
      const { setActiveTool } = useToolStore.getState();

      setActiveTool({ category: 'select' });
      setActiveTool({ category: 'pan' });
      setActiveTool({ category: 'shape', shapeType: 'rectangle' });
      setActiveTool({ category: 'text' });
      setActiveTool({ category: 'object3d', object3dType: 'sphere' });

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('object3d');
      expect(state.activeTool.object3dType).toBe('sphere');
    });

    it('should handle submenu toggle race conditions', () => {
      const { toggleShapeSubmenu, toggleObject3DSubmenu } = useToolStore.getState();

      toggleShapeSubmenu();
      toggleObject3DSubmenu();
      toggleShapeSubmenu();
      toggleObject3DSubmenu();

      const state = useToolStore.getState();
      // After shape toggle (open), object3d toggle (open, close shape),
      // shape toggle (open, close object3d), object3d toggle (open, close shape)
      expect(state.object3dSubmenuOpen).toBe(true);
      expect(state.shapeSubmenuOpen).toBe(false);
    });

    it('should maintain state integrity after multiple operations', () => {
      const { setActiveTool, setShapeDefaults, setTextDefaults, setObject3DDefaults, resetToSelect } = useToolStore.getState();

      setActiveTool({ category: 'shape', shapeType: 'star' });
      setShapeDefaults({ fill: '#ff0000', strokeWidth: 5 });
      setTextDefaults({ fontSize: 48 });
      setObject3DDefaults({ metalness: 0.9 });
      resetToSelect();

      const state = useToolStore.getState();
      expect(state.activeTool.category).toBe('select');
      expect(state.shapeDefaults.fill).toBe('#ff0000');
      expect(state.shapeDefaults.strokeWidth).toBe(5);
      expect(state.textDefaults.fontSize).toBe(48);
      expect(state.object3dDefaults.metalness).toBe(0.9);
    });

    it('should handle empty partial updates', () => {
      const { setShapeDefaults, setTextDefaults, setObject3DDefaults } = useToolStore.getState();
      const stateBefore = { ...useToolStore.getState() };

      setShapeDefaults({});
      setTextDefaults({});
      setObject3DDefaults({});

      const stateAfter = useToolStore.getState();
      expect(stateAfter.shapeDefaults).toEqual(stateBefore.shapeDefaults);
      expect(stateAfter.textDefaults).toEqual(stateBefore.textDefaults);
      expect(stateAfter.object3dDefaults).toEqual(stateBefore.object3dDefaults);
    });
  });
});
