/**
 * Unit tests for useSpatialModeStore
 * Tests spatial mode management for desktop, VR, and AR modes
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { useSpatialModeStore } from './useSpatialModeStore';
import type { SpatialModeState, SpatialMode, XRSessionState } from './useSpatialModeStore';

// Mock xrStore module
vi.mock('../components/spatial/xrStore', () => ({
  xrStore: {
    getState: vi.fn(() => ({ session: null })),
  },
}));

// Mock localStorage for persist middleware
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

// happy-dom should provide window, but let's ensure localStorage is available
if (typeof window !== 'undefined' && !window.localStorage) {
  Object.defineProperty(window, 'localStorage', {
    value: localStorageMock,
    writable: true,
  });
}

describe('useSpatialModeStore', () => {
  // Get default state for reset
  const getDefaultState = (): SpatialModeState => ({
    activeMode: 'desktop',
    targetMode: null,
    sessionState: 'none',
    capabilities: {
      vrSupported: false,
      arSupported: false,
      webXRAvailable: true,
      lastChecked: 0,
    },
    errorMessage: null,
    reducedMotion: false,
    depthCuesEnabled: true,
    roomScale: {
      referenceSpace: 'local-floor',
      showBoundaries: true,
      scale: 1.0,
      useQuestRoomSetup: true,
      meshDetectionEnabled: true,
      planeDetectionEnabled: true,
    },
    interactionMode: 'edit',
    passthroughEnabled: false,
  });

  beforeEach(() => {
    // Reset store state to default values
    useSpatialModeStore.setState(getDefaultState());
    // Clear localStorage
    localStorageMock.clear();
    // Reset console mocks
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ==================
  // setActiveMode Tests
  // ==================

  describe('setActiveMode', () => {
    it('should set active mode to desktop', () => {
      const { setActiveMode } = useSpatialModeStore.getState();

      setActiveMode('desktop');

      const state = useSpatialModeStore.getState();
      expect(state.activeMode).toBe('desktop');
    });

    it('should set active mode to vr', () => {
      const { setActiveMode } = useSpatialModeStore.getState();

      setActiveMode('vr');

      const state = useSpatialModeStore.getState();
      expect(state.activeMode).toBe('vr');
    });

    it('should set active mode to ar', () => {
      const { setActiveMode } = useSpatialModeStore.getState();

      setActiveMode('ar');

      const state = useSpatialModeStore.getState();
      expect(state.activeMode).toBe('ar');
    });

    it('should clear targetMode when setting active mode', () => {
      useSpatialModeStore.setState({ targetMode: 'vr' });

      const { setActiveMode } = useSpatialModeStore.getState();
      setActiveMode('vr');

      expect(useSpatialModeStore.getState().targetMode).toBeNull();
    });

    it('should set sessionState to none when switching to desktop', () => {
      useSpatialModeStore.setState({ sessionState: 'active', activeMode: 'vr' });

      const { setActiveMode } = useSpatialModeStore.getState();
      setActiveMode('desktop');

      expect(useSpatialModeStore.getState().sessionState).toBe('none');
    });

    it('should set sessionState to active when switching to vr', () => {
      const { setActiveMode } = useSpatialModeStore.getState();
      setActiveMode('vr');

      expect(useSpatialModeStore.getState().sessionState).toBe('active');
    });

    it('should set sessionState to active when switching to ar', () => {
      const { setActiveMode } = useSpatialModeStore.getState();
      setActiveMode('ar');

      expect(useSpatialModeStore.getState().sessionState).toBe('active');
    });

    it('should clear errorMessage when setting active mode', () => {
      useSpatialModeStore.setState({ errorMessage: 'Previous error' });

      const { setActiveMode } = useSpatialModeStore.getState();
      setActiveMode('vr');

      expect(useSpatialModeStore.getState().errorMessage).toBeNull();
    });

    it('should log state transitions', () => {
      const consoleSpy = vi.spyOn(console, 'log');
      const { setActiveMode } = useSpatialModeStore.getState();

      setActiveMode('vr');

      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  // ==================
  // enterPreviewMode Tests
  // ==================

  describe('enterPreviewMode', () => {
    it('should enter VR preview mode', () => {
      const { enterPreviewMode } = useSpatialModeStore.getState();

      enterPreviewMode('vr');

      const state = useSpatialModeStore.getState();
      expect(state.activeMode).toBe('vr');
      expect(state.sessionState).toBe('none'); // Preview mode - no XR session
    });

    it('should enter AR preview mode', () => {
      const { enterPreviewMode } = useSpatialModeStore.getState();

      enterPreviewMode('ar');

      const state = useSpatialModeStore.getState();
      expect(state.activeMode).toBe('ar');
      expect(state.sessionState).toBe('none');
    });

    it('should clear targetMode in preview mode', () => {
      useSpatialModeStore.setState({ targetMode: 'vr' });

      const { enterPreviewMode } = useSpatialModeStore.getState();
      enterPreviewMode('vr');

      expect(useSpatialModeStore.getState().targetMode).toBeNull();
    });

    it('should clear errorMessage in preview mode', () => {
      useSpatialModeStore.setState({ errorMessage: 'Previous error' });

      const { enterPreviewMode } = useSpatialModeStore.getState();
      enterPreviewMode('vr');

      expect(useSpatialModeStore.getState().errorMessage).toBeNull();
    });

    it('should enable passthrough for AR preview mode', () => {
      const { enterPreviewMode } = useSpatialModeStore.getState();

      enterPreviewMode('ar');

      expect(useSpatialModeStore.getState().passthroughEnabled).toBe(true);
    });

    it('should not enable passthrough for VR preview mode', () => {
      const { enterPreviewMode } = useSpatialModeStore.getState();

      enterPreviewMode('vr');

      expect(useSpatialModeStore.getState().passthroughEnabled).toBe(false);
    });

    it('should transition from desktop to VR preview', () => {
      expect(useSpatialModeStore.getState().activeMode).toBe('desktop');

      const { enterPreviewMode } = useSpatialModeStore.getState();
      enterPreviewMode('vr');

      expect(useSpatialModeStore.getState().activeMode).toBe('vr');
    });

    it('should transition from VR to AR preview', () => {
      useSpatialModeStore.setState({ activeMode: 'vr', sessionState: 'active' });

      const { enterPreviewMode } = useSpatialModeStore.getState();
      enterPreviewMode('ar');

      const state = useSpatialModeStore.getState();
      expect(state.activeMode).toBe('ar');
      expect(state.sessionState).toBe('none');
    });
  });

  // ==================
  // toggleVR Tests
  // ==================

  describe('toggleVR', () => {
    it('should switch from desktop to VR', () => {
      // Set capabilities to allow VR
      useSpatialModeStore.setState({
        capabilities: {
          vrSupported: true,
          arSupported: false,
          webXRAvailable: true,
          lastChecked: Date.now(),
        },
      });

      const { toggleVR } = useSpatialModeStore.getState();
      toggleVR();

      const state = useSpatialModeStore.getState();
      expect(state.targetMode).toBe('vr');
      expect(state.sessionState).toBe('requesting');
    });

    it('should switch from VR to desktop', () => {
      useSpatialModeStore.setState({ activeMode: 'vr', sessionState: 'active' });

      const { toggleVR } = useSpatialModeStore.getState();
      toggleVR();

      const state = useSpatialModeStore.getState();
      expect(state.activeMode).toBe('desktop');
    });

    it('should switch from AR to VR', () => {
      useSpatialModeStore.setState({
        activeMode: 'ar',
        sessionState: 'active',
        capabilities: {
          vrSupported: true,
          arSupported: true,
          webXRAvailable: true,
          lastChecked: Date.now(),
        },
      });

      const { toggleVR } = useSpatialModeStore.getState();
      toggleVR();

      const state = useSpatialModeStore.getState();
      expect(state.targetMode).toBe('vr');
      expect(state.sessionState).toBe('requesting');
    });

    it('should set error when VR not supported', () => {
      useSpatialModeStore.setState({
        capabilities: {
          vrSupported: false,
          arSupported: false,
          webXRAvailable: true,
          lastChecked: Date.now(),
        },
      });

      const { toggleVR } = useSpatialModeStore.getState();
      toggleVR();

      expect(useSpatialModeStore.getState().errorMessage).toBe('VR not supported on this device');
    });
  });

  // ==================
  // toggleAR Tests
  // ==================

  describe('toggleAR', () => {
    it('should switch from desktop to AR', () => {
      // Set capabilities to allow AR
      useSpatialModeStore.setState({
        capabilities: {
          vrSupported: false,
          arSupported: true,
          webXRAvailable: true,
          lastChecked: Date.now(),
        },
      });

      const { toggleAR } = useSpatialModeStore.getState();
      toggleAR();

      const state = useSpatialModeStore.getState();
      expect(state.targetMode).toBe('ar');
      expect(state.sessionState).toBe('requesting');
    });

    it('should switch from AR to desktop', () => {
      useSpatialModeStore.setState({ activeMode: 'ar', sessionState: 'active' });

      const { toggleAR } = useSpatialModeStore.getState();
      toggleAR();

      const state = useSpatialModeStore.getState();
      expect(state.activeMode).toBe('desktop');
    });

    it('should switch from VR to AR', () => {
      useSpatialModeStore.setState({
        activeMode: 'vr',
        sessionState: 'active',
        capabilities: {
          vrSupported: true,
          arSupported: true,
          webXRAvailable: true,
          lastChecked: Date.now(),
        },
      });

      const { toggleAR } = useSpatialModeStore.getState();
      toggleAR();

      const state = useSpatialModeStore.getState();
      expect(state.targetMode).toBe('ar');
      expect(state.sessionState).toBe('requesting');
    });

    it('should set error when AR not supported', () => {
      useSpatialModeStore.setState({
        capabilities: {
          vrSupported: false,
          arSupported: false,
          webXRAvailable: true,
          lastChecked: Date.now(),
        },
      });

      const { toggleAR } = useSpatialModeStore.getState();
      toggleAR();

      expect(useSpatialModeStore.getState().errorMessage).toBe('AR not supported on this device');
    });
  });

  // ==================
  // exitImmersive Tests
  // ==================

  describe('exitImmersive', () => {
    it('should set targetMode to desktop', () => {
      useSpatialModeStore.setState({ activeMode: 'vr', sessionState: 'active' });

      const { exitImmersive } = useSpatialModeStore.getState();
      exitImmersive();

      expect(useSpatialModeStore.getState().targetMode).toBe('desktop');
    });

    it('should set sessionState to ending', () => {
      useSpatialModeStore.setState({ activeMode: 'vr', sessionState: 'active' });

      const { exitImmersive } = useSpatialModeStore.getState();
      exitImmersive();

      expect(useSpatialModeStore.getState().sessionState).toBe('ending');
    });

    it('should work from VR mode', () => {
      useSpatialModeStore.setState({ activeMode: 'vr', sessionState: 'active' });

      const { exitImmersive } = useSpatialModeStore.getState();
      exitImmersive();

      const state = useSpatialModeStore.getState();
      expect(state.targetMode).toBe('desktop');
      expect(state.sessionState).toBe('ending');
    });

    it('should work from AR mode', () => {
      useSpatialModeStore.setState({ activeMode: 'ar', sessionState: 'active' });

      const { exitImmersive } = useSpatialModeStore.getState();
      exitImmersive();

      const state = useSpatialModeStore.getState();
      expect(state.targetMode).toBe('desktop');
      expect(state.sessionState).toBe('ending');
    });

    it('should work from desktop mode (no-op effectively)', () => {
      const { exitImmersive } = useSpatialModeStore.getState();
      exitImmersive();

      const state = useSpatialModeStore.getState();
      expect(state.targetMode).toBe('desktop');
      expect(state.sessionState).toBe('ending');
    });
  });

  // ==================
  // requestMode Tests
  // ==================

  describe('requestMode', () => {
    it('should do nothing when already in requested mode', () => {
      const { requestMode } = useSpatialModeStore.getState();
      const stateBefore = useSpatialModeStore.getState();

      requestMode('desktop');

      // Most state should remain unchanged
      expect(useSpatialModeStore.getState().activeMode).toBe(stateBefore.activeMode);
    });

    it('should request VR mode with supported device', () => {
      useSpatialModeStore.setState({
        capabilities: {
          vrSupported: true,
          arSupported: false,
          webXRAvailable: true,
          lastChecked: Date.now(),
        },
      });

      const { requestMode } = useSpatialModeStore.getState();
      requestMode('vr');

      const state = useSpatialModeStore.getState();
      expect(state.targetMode).toBe('vr');
      expect(state.sessionState).toBe('requesting');
      expect(state.errorMessage).toBeNull();
    });

    it('should request AR mode with supported device', () => {
      useSpatialModeStore.setState({
        capabilities: {
          vrSupported: false,
          arSupported: true,
          webXRAvailable: true,
          lastChecked: Date.now(),
        },
      });

      const { requestMode } = useSpatialModeStore.getState();
      requestMode('ar');

      const state = useSpatialModeStore.getState();
      expect(state.targetMode).toBe('ar');
      expect(state.sessionState).toBe('requesting');
    });

    it('should set error for unsupported VR', () => {
      useSpatialModeStore.setState({
        capabilities: {
          vrSupported: false,
          arSupported: false,
          webXRAvailable: true,
          lastChecked: Date.now(),
        },
      });

      const { requestMode } = useSpatialModeStore.getState();
      requestMode('vr');

      expect(useSpatialModeStore.getState().errorMessage).toBe('VR not supported on this device');
    });

    it('should set error for unsupported AR', () => {
      useSpatialModeStore.setState({
        capabilities: {
          vrSupported: false,
          arSupported: false,
          webXRAvailable: true,
          lastChecked: Date.now(),
        },
      });

      const { requestMode } = useSpatialModeStore.getState();
      requestMode('ar');

      expect(useSpatialModeStore.getState().errorMessage).toBe('AR not supported on this device');
    });

    it('should request mode without capability check when capabilities not checked yet', () => {
      // lastChecked is 0, so capabilities haven't been checked
      useSpatialModeStore.setState({
        capabilities: {
          vrSupported: false,
          arSupported: false,
          webXRAvailable: true,
          lastChecked: 0,
        },
      });

      const { requestMode } = useSpatialModeStore.getState();
      requestMode('vr');

      const state = useSpatialModeStore.getState();
      expect(state.targetMode).toBe('vr');
      expect(state.sessionState).toBe('requesting');
      expect(state.errorMessage).toBeNull();
    });
  });

  // ==================
  // setSessionState Tests
  // ==================

  describe('setSessionState', () => {
    it('should set session state to requesting', () => {
      const { setSessionState } = useSpatialModeStore.getState();
      setSessionState('requesting');

      expect(useSpatialModeStore.getState().sessionState).toBe('requesting');
    });

    it('should set session state to active', () => {
      const { setSessionState } = useSpatialModeStore.getState();
      setSessionState('active');

      expect(useSpatialModeStore.getState().sessionState).toBe('active');
    });

    it('should set session state to ending', () => {
      const { setSessionState } = useSpatialModeStore.getState();
      setSessionState('ending');

      expect(useSpatialModeStore.getState().sessionState).toBe('ending');
    });

    it('should set session state to error', () => {
      const { setSessionState } = useSpatialModeStore.getState();
      setSessionState('error');

      expect(useSpatialModeStore.getState().sessionState).toBe('error');
    });
  });

  // ==================
  // setError Tests
  // ==================

  describe('setError', () => {
    it('should set error message', () => {
      const { setError } = useSpatialModeStore.getState();
      setError('Test error message');

      expect(useSpatialModeStore.getState().errorMessage).toBe('Test error message');
    });

    it('should set session state to error when setting error message', () => {
      const { setError } = useSpatialModeStore.getState();
      setError('Test error');

      expect(useSpatialModeStore.getState().sessionState).toBe('error');
    });

    it('should clear error message with null', () => {
      useSpatialModeStore.setState({ errorMessage: 'Existing error' });

      const { setError } = useSpatialModeStore.getState();
      setError(null);

      expect(useSpatialModeStore.getState().errorMessage).toBeNull();
    });

    it('should not change session state when clearing error', () => {
      useSpatialModeStore.setState({ errorMessage: 'Existing error', sessionState: 'active' });

      const { setError } = useSpatialModeStore.getState();
      setError(null);

      expect(useSpatialModeStore.getState().sessionState).toBe('active');
    });
  });

  // ==================
  // setCapabilities Tests
  // ==================

  describe('setCapabilities', () => {
    it('should update VR support capability', () => {
      const { setCapabilities } = useSpatialModeStore.getState();
      setCapabilities({ vrSupported: true });

      expect(useSpatialModeStore.getState().capabilities.vrSupported).toBe(true);
    });

    it('should update AR support capability', () => {
      const { setCapabilities } = useSpatialModeStore.getState();
      setCapabilities({ arSupported: true });

      expect(useSpatialModeStore.getState().capabilities.arSupported).toBe(true);
    });

    it('should update webXRAvailable capability', () => {
      const { setCapabilities } = useSpatialModeStore.getState();
      setCapabilities({ webXRAvailable: false });

      expect(useSpatialModeStore.getState().capabilities.webXRAvailable).toBe(false);
    });

    it('should update lastChecked timestamp', () => {
      const beforeTime = Date.now();
      const { setCapabilities } = useSpatialModeStore.getState();
      setCapabilities({ vrSupported: true });
      const afterTime = Date.now();

      const lastChecked = useSpatialModeStore.getState().capabilities.lastChecked;
      expect(lastChecked).toBeGreaterThanOrEqual(beforeTime);
      expect(lastChecked).toBeLessThanOrEqual(afterTime);
    });

    it('should merge capabilities without overwriting other properties', () => {
      useSpatialModeStore.setState({
        capabilities: {
          vrSupported: true,
          arSupported: false,
          webXRAvailable: true,
          lastChecked: 1000,
        },
      });

      const { setCapabilities } = useSpatialModeStore.getState();
      setCapabilities({ arSupported: true });

      const caps = useSpatialModeStore.getState().capabilities;
      expect(caps.vrSupported).toBe(true);
      expect(caps.arSupported).toBe(true);
      expect(caps.webXRAvailable).toBe(true);
    });
  });

  // ==================
  // Accessibility Settings Tests
  // ==================

  describe('Accessibility Settings', () => {
    describe('setReducedMotion', () => {
      it('should enable reduced motion', () => {
        const { setReducedMotion } = useSpatialModeStore.getState();
        setReducedMotion(true);

        expect(useSpatialModeStore.getState().reducedMotion).toBe(true);
      });

      it('should disable reduced motion', () => {
        useSpatialModeStore.setState({ reducedMotion: true });

        const { setReducedMotion } = useSpatialModeStore.getState();
        setReducedMotion(false);

        expect(useSpatialModeStore.getState().reducedMotion).toBe(false);
      });
    });

    describe('toggleDepthCues', () => {
      it('should toggle depth cues off', () => {
        expect(useSpatialModeStore.getState().depthCuesEnabled).toBe(true);

        const { toggleDepthCues } = useSpatialModeStore.getState();
        toggleDepthCues();

        expect(useSpatialModeStore.getState().depthCuesEnabled).toBe(false);
      });

      it('should toggle depth cues on', () => {
        useSpatialModeStore.setState({ depthCuesEnabled: false });

        const { toggleDepthCues } = useSpatialModeStore.getState();
        toggleDepthCues();

        expect(useSpatialModeStore.getState().depthCuesEnabled).toBe(true);
      });
    });
  });

  // ==================
  // Room Scale Settings Tests
  // ==================

  describe('Room Scale Settings', () => {
    describe('setRoomScaleSettings', () => {
      it('should update reference space', () => {
        const { setRoomScaleSettings } = useSpatialModeStore.getState();
        setRoomScaleSettings({ referenceSpace: 'bounded-floor' });

        expect(useSpatialModeStore.getState().roomScale.referenceSpace).toBe('bounded-floor');
      });

      it('should update show boundaries', () => {
        const { setRoomScaleSettings } = useSpatialModeStore.getState();
        setRoomScaleSettings({ showBoundaries: false });

        expect(useSpatialModeStore.getState().roomScale.showBoundaries).toBe(false);
      });

      it('should update scale', () => {
        const { setRoomScaleSettings } = useSpatialModeStore.getState();
        setRoomScaleSettings({ scale: 2.0 });

        expect(useSpatialModeStore.getState().roomScale.scale).toBe(2.0);
      });

      it('should update Quest room setup preference', () => {
        const { setRoomScaleSettings } = useSpatialModeStore.getState();
        setRoomScaleSettings({ useQuestRoomSetup: false });

        expect(useSpatialModeStore.getState().roomScale.useQuestRoomSetup).toBe(false);
      });

      it('should update mesh detection', () => {
        const { setRoomScaleSettings } = useSpatialModeStore.getState();
        setRoomScaleSettings({ meshDetectionEnabled: false });

        expect(useSpatialModeStore.getState().roomScale.meshDetectionEnabled).toBe(false);
      });

      it('should update plane detection', () => {
        const { setRoomScaleSettings } = useSpatialModeStore.getState();
        setRoomScaleSettings({ planeDetectionEnabled: false });

        expect(useSpatialModeStore.getState().roomScale.planeDetectionEnabled).toBe(false);
      });

      it('should merge settings without overwriting others', () => {
        const { setRoomScaleSettings } = useSpatialModeStore.getState();
        setRoomScaleSettings({ scale: 1.5 });

        const roomScale = useSpatialModeStore.getState().roomScale;
        expect(roomScale.scale).toBe(1.5);
        expect(roomScale.referenceSpace).toBe('local-floor');
        expect(roomScale.showBoundaries).toBe(true);
      });
    });

    describe('setReferenceSpace', () => {
      it('should set reference space to viewer', () => {
        const { setReferenceSpace } = useSpatialModeStore.getState();
        setReferenceSpace('viewer');

        expect(useSpatialModeStore.getState().roomScale.referenceSpace).toBe('viewer');
      });

      it('should set reference space to local', () => {
        const { setReferenceSpace } = useSpatialModeStore.getState();
        setReferenceSpace('local');

        expect(useSpatialModeStore.getState().roomScale.referenceSpace).toBe('local');
      });

      it('should set reference space to local-floor', () => {
        useSpatialModeStore.setState({
          roomScale: { ...useSpatialModeStore.getState().roomScale, referenceSpace: 'viewer' },
        });

        const { setReferenceSpace } = useSpatialModeStore.getState();
        setReferenceSpace('local-floor');

        expect(useSpatialModeStore.getState().roomScale.referenceSpace).toBe('local-floor');
      });

      it('should set reference space to bounded-floor', () => {
        const { setReferenceSpace } = useSpatialModeStore.getState();
        setReferenceSpace('bounded-floor');

        expect(useSpatialModeStore.getState().roomScale.referenceSpace).toBe('bounded-floor');
      });

      it('should set reference space to unbounded', () => {
        const { setReferenceSpace } = useSpatialModeStore.getState();
        setReferenceSpace('unbounded');

        expect(useSpatialModeStore.getState().roomScale.referenceSpace).toBe('unbounded');
      });
    });
  });

  // ==================
  // Interaction Mode Tests
  // ==================

  describe('Interaction Mode', () => {
    describe('setInteractionMode', () => {
      it('should set interaction mode to edit', () => {
        useSpatialModeStore.setState({ interactionMode: 'view' });

        const { setInteractionMode } = useSpatialModeStore.getState();
        setInteractionMode('edit');

        expect(useSpatialModeStore.getState().interactionMode).toBe('edit');
      });

      it('should set interaction mode to view', () => {
        const { setInteractionMode } = useSpatialModeStore.getState();
        setInteractionMode('view');

        expect(useSpatialModeStore.getState().interactionMode).toBe('view');
      });
    });

    describe('toggleInteractionMode', () => {
      it('should toggle from edit to view', () => {
        expect(useSpatialModeStore.getState().interactionMode).toBe('edit');

        const { toggleInteractionMode } = useSpatialModeStore.getState();
        toggleInteractionMode();

        expect(useSpatialModeStore.getState().interactionMode).toBe('view');
      });

      it('should toggle from view to edit', () => {
        useSpatialModeStore.setState({ interactionMode: 'view' });

        const { toggleInteractionMode } = useSpatialModeStore.getState();
        toggleInteractionMode();

        expect(useSpatialModeStore.getState().interactionMode).toBe('edit');
      });
    });
  });

  // ==================
  // Passthrough Mode Tests
  // ==================

  describe('Passthrough Mode', () => {
    describe('togglePassthrough', () => {
      it('should enable passthrough when disabled', () => {
        expect(useSpatialModeStore.getState().passthroughEnabled).toBe(false);

        const { togglePassthrough } = useSpatialModeStore.getState();
        togglePassthrough();

        expect(useSpatialModeStore.getState().passthroughEnabled).toBe(true);
      });

      it('should disable passthrough when enabled', () => {
        useSpatialModeStore.setState({ passthroughEnabled: true });

        const { togglePassthrough } = useSpatialModeStore.getState();
        togglePassthrough();

        expect(useSpatialModeStore.getState().passthroughEnabled).toBe(false);
      });
    });

    describe('setPassthrough', () => {
      it('should set passthrough to true', () => {
        const { setPassthrough } = useSpatialModeStore.getState();
        setPassthrough(true);

        expect(useSpatialModeStore.getState().passthroughEnabled).toBe(true);
      });

      it('should set passthrough to false', () => {
        useSpatialModeStore.setState({ passthroughEnabled: true });

        const { setPassthrough } = useSpatialModeStore.getState();
        setPassthrough(false);

        expect(useSpatialModeStore.getState().passthroughEnabled).toBe(false);
      });
    });
  });

  // ==================
  // activateSession Tests
  // ==================

  describe('activateSession', () => {
    it('should activate VR session', () => {
      const { activateSession } = useSpatialModeStore.getState();
      activateSession('vr');

      const state = useSpatialModeStore.getState();
      expect(state.activeMode).toBe('vr');
      expect(state.sessionState).toBe('active');
      expect(state.targetMode).toBeNull();
      expect(state.errorMessage).toBeNull();
    });

    it('should activate AR session', () => {
      const { activateSession } = useSpatialModeStore.getState();
      activateSession('ar');

      const state = useSpatialModeStore.getState();
      expect(state.activeMode).toBe('ar');
      expect(state.sessionState).toBe('active');
      expect(state.targetMode).toBeNull();
      expect(state.errorMessage).toBeNull();
    });

    it('should clear previous error when activating session', () => {
      useSpatialModeStore.setState({ errorMessage: 'Previous error' });

      const { activateSession } = useSpatialModeStore.getState();
      activateSession('vr');

      expect(useSpatialModeStore.getState().errorMessage).toBeNull();
    });
  });

  // ==================
  // reset Tests
  // ==================

  describe('reset', () => {
    it('should reset to default state', () => {
      useSpatialModeStore.setState({
        activeMode: 'vr',
        sessionState: 'active',
        errorMessage: 'Some error',
        reducedMotion: true,
        depthCuesEnabled: false,
        interactionMode: 'view',
        passthroughEnabled: true,
      });

      const { reset } = useSpatialModeStore.getState();
      reset();

      const state = useSpatialModeStore.getState();
      expect(state.activeMode).toBe('desktop');
      expect(state.sessionState).toBe('none');
      expect(state.errorMessage).toBeNull();
      expect(state.reducedMotion).toBe(false);
      expect(state.depthCuesEnabled).toBe(true);
      expect(state.interactionMode).toBe('edit');
      expect(state.passthroughEnabled).toBe(false);
    });

    it('should reset room scale settings', () => {
      useSpatialModeStore.setState({
        roomScale: {
          referenceSpace: 'unbounded',
          showBoundaries: false,
          scale: 2.0,
          useQuestRoomSetup: false,
          meshDetectionEnabled: false,
          planeDetectionEnabled: false,
        },
      });

      const { reset } = useSpatialModeStore.getState();
      reset();

      const roomScale = useSpatialModeStore.getState().roomScale;
      expect(roomScale.referenceSpace).toBe('local-floor');
      expect(roomScale.showBoundaries).toBe(true);
      expect(roomScale.scale).toBe(1.0);
      expect(roomScale.useQuestRoomSetup).toBe(true);
      expect(roomScale.meshDetectionEnabled).toBe(true);
      expect(roomScale.planeDetectionEnabled).toBe(true);
    });
  });

  // ==================
  // Selector Hooks Tests
  // ==================

  describe('Selector Hooks', () => {
    it('should export useActiveSpatialMode selector', async () => {
      const { useActiveSpatialMode } = await import('./useSpatialModeStore');
      expect(useActiveSpatialMode).toBeDefined();
      expect(typeof useActiveSpatialMode).toBe('function');
    });

    it('should export useIsDesktopMode selector', async () => {
      const { useIsDesktopMode } = await import('./useSpatialModeStore');
      expect(useIsDesktopMode).toBeDefined();
      expect(typeof useIsDesktopMode).toBe('function');
    });

    it('should export useIsVRMode selector', async () => {
      const { useIsVRMode } = await import('./useSpatialModeStore');
      expect(useIsVRMode).toBeDefined();
      expect(typeof useIsVRMode).toBe('function');
    });

    it('should export useIsARMode selector', async () => {
      const { useIsARMode } = await import('./useSpatialModeStore');
      expect(useIsARMode).toBeDefined();
      expect(typeof useIsARMode).toBe('function');
    });

    it('should export useIsImmersiveMode selector', async () => {
      const { useIsImmersiveMode } = await import('./useSpatialModeStore');
      expect(useIsImmersiveMode).toBeDefined();
      expect(typeof useIsImmersiveMode).toBe('function');
    });

    it('should export useXRSessionState selector', async () => {
      const { useXRSessionState } = await import('./useSpatialModeStore');
      expect(useXRSessionState).toBeDefined();
      expect(typeof useXRSessionState).toBe('function');
    });

    it('should export useXRCapabilities selector', async () => {
      const { useXRCapabilities } = await import('./useSpatialModeStore');
      expect(useXRCapabilities).toBeDefined();
      expect(typeof useXRCapabilities).toBe('function');
    });

    it('should export useIsVRSupported selector', async () => {
      const { useIsVRSupported } = await import('./useSpatialModeStore');
      expect(useIsVRSupported).toBeDefined();
      expect(typeof useIsVRSupported).toBe('function');
    });

    it('should export useIsARSupported selector', async () => {
      const { useIsARSupported } = await import('./useSpatialModeStore');
      expect(useIsARSupported).toBeDefined();
      expect(typeof useIsARSupported).toBe('function');
    });

    it('should export useSpatialError selector', async () => {
      const { useSpatialError } = await import('./useSpatialModeStore');
      expect(useSpatialError).toBeDefined();
      expect(typeof useSpatialError).toBe('function');
    });

    it('should export useIsXRSessionActive selector', async () => {
      const { useIsXRSessionActive } = await import('./useSpatialModeStore');
      expect(useIsXRSessionActive).toBeDefined();
      expect(typeof useIsXRSessionActive).toBe('function');
    });

    it('should export useRoomScaleSettings selector', async () => {
      const { useRoomScaleSettings } = await import('./useSpatialModeStore');
      expect(useRoomScaleSettings).toBeDefined();
      expect(typeof useRoomScaleSettings).toBe('function');
    });

    it('should export useReferenceSpace selector', async () => {
      const { useReferenceSpace } = await import('./useSpatialModeStore');
      expect(useReferenceSpace).toBeDefined();
      expect(typeof useReferenceSpace).toBe('function');
    });

    it('should export useShowRoomBoundaries selector', async () => {
      const { useShowRoomBoundaries } = await import('./useSpatialModeStore');
      expect(useShowRoomBoundaries).toBeDefined();
      expect(typeof useShowRoomBoundaries).toBe('function');
    });

    it('should export useSpatialInteractionMode selector', async () => {
      const { useSpatialInteractionMode } = await import('./useSpatialModeStore');
      expect(useSpatialInteractionMode).toBeDefined();
      expect(typeof useSpatialInteractionMode).toBe('function');
    });

    it('should export useIsSpatialEditMode selector', async () => {
      const { useIsSpatialEditMode } = await import('./useSpatialModeStore');
      expect(useIsSpatialEditMode).toBeDefined();
      expect(typeof useIsSpatialEditMode).toBe('function');
    });

    it('should export useIsSpatialViewMode selector', async () => {
      const { useIsSpatialViewMode } = await import('./useSpatialModeStore');
      expect(useIsSpatialViewMode).toBeDefined();
      expect(typeof useIsSpatialViewMode).toBe('function');
    });

    it('should export usePassthroughEnabled selector', async () => {
      const { usePassthroughEnabled } = await import('./useSpatialModeStore');
      expect(usePassthroughEnabled).toBeDefined();
      expect(typeof usePassthroughEnabled).toBe('function');
    });
  });

  // ==================
  // Edge Cases
  // ==================

  describe('Edge Cases', () => {
    it('should handle rapid mode switches', () => {
      useSpatialModeStore.setState({
        capabilities: {
          vrSupported: true,
          arSupported: true,
          webXRAvailable: true,
          lastChecked: Date.now(),
        },
      });

      const { requestMode, setActiveMode } = useSpatialModeStore.getState();

      requestMode('vr');
      setActiveMode('vr');
      requestMode('ar');
      setActiveMode('ar');
      requestMode('desktop');
      setActiveMode('desktop');
      requestMode('vr');

      const state = useSpatialModeStore.getState();
      expect(state.targetMode).toBe('vr');
      expect(state.sessionState).toBe('requesting');
    });

    it('should maintain state consistency after multiple operations', () => {
      const {
        setActiveMode,
        setCapabilities,
        setRoomScaleSettings,
        setInteractionMode,
        setPassthrough,
        setReducedMotion,
      } = useSpatialModeStore.getState();

      setCapabilities({ vrSupported: true, arSupported: true });
      setRoomScaleSettings({ scale: 1.5 });
      setInteractionMode('view');
      setPassthrough(true);
      setReducedMotion(true);
      setActiveMode('vr');

      const state = useSpatialModeStore.getState();
      expect(state.activeMode).toBe('vr');
      expect(state.capabilities.vrSupported).toBe(true);
      expect(state.capabilities.arSupported).toBe(true);
      expect(state.roomScale.scale).toBe(1.5);
      expect(state.interactionMode).toBe('view');
      expect(state.passthroughEnabled).toBe(true);
      expect(state.reducedMotion).toBe(true);
    });

    it('should handle error state transitions correctly', () => {
      const { setError, setSessionState, requestMode } = useSpatialModeStore.getState();
      useSpatialModeStore.setState({
        capabilities: {
          vrSupported: true,
          arSupported: false,
          webXRAvailable: true,
          lastChecked: Date.now(),
        },
      });

      requestMode('vr');
      setError('Session failed to start');

      let state = useSpatialModeStore.getState();
      expect(state.sessionState).toBe('error');
      expect(state.errorMessage).toBe('Session failed to start');

      // Clear error and retry
      setError(null);
      requestMode('vr');

      state = useSpatialModeStore.getState();
      expect(state.targetMode).toBe('vr');
      expect(state.sessionState).toBe('requesting');
      expect(state.errorMessage).toBeNull();
    });

    it('should handle complete mode cycle', () => {
      useSpatialModeStore.setState({
        capabilities: {
          vrSupported: true,
          arSupported: true,
          webXRAvailable: true,
          lastChecked: Date.now(),
        },
      });

      const { requestMode, setActiveMode, exitImmersive } = useSpatialModeStore.getState();

      // Desktop -> VR
      requestMode('vr');
      setActiveMode('vr');
      expect(useSpatialModeStore.getState().activeMode).toBe('vr');

      // VR -> AR
      requestMode('ar');
      setActiveMode('ar');
      expect(useSpatialModeStore.getState().activeMode).toBe('ar');

      // AR -> Desktop via exitImmersive
      exitImmersive();
      expect(useSpatialModeStore.getState().targetMode).toBe('desktop');
      expect(useSpatialModeStore.getState().sessionState).toBe('ending');

      // Complete exit
      setActiveMode('desktop');
      expect(useSpatialModeStore.getState().activeMode).toBe('desktop');
      expect(useSpatialModeStore.getState().sessionState).toBe('none');
    });

    it('should handle all reference space types', () => {
      const { setReferenceSpace } = useSpatialModeStore.getState();
      const referenceSpaces = ['viewer', 'local', 'local-floor', 'bounded-floor', 'unbounded'] as const;

      referenceSpaces.forEach((space) => {
        setReferenceSpace(space);
        expect(useSpatialModeStore.getState().roomScale.referenceSpace).toBe(space);
      });
    });

    it('should handle all session states', () => {
      const { setSessionState } = useSpatialModeStore.getState();
      const sessionStates: XRSessionState[] = ['none', 'requesting', 'active', 'ending', 'error'];

      sessionStates.forEach((state) => {
        setSessionState(state);
        expect(useSpatialModeStore.getState().sessionState).toBe(state);
      });
    });

    it('should handle all spatial modes', () => {
      const { setActiveMode } = useSpatialModeStore.getState();
      const modes: SpatialMode[] = ['desktop', 'vr', 'ar'];

      modes.forEach((mode) => {
        setActiveMode(mode);
        expect(useSpatialModeStore.getState().activeMode).toBe(mode);
      });
    });
  });
});
