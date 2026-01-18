/**
 * Passthrough Mixer React Hooks
 * =============================
 * Hooks for Quest passthrough/AR features
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  getPassthroughMixer,
  MixerPresets,
  type PassthroughConfig,
  type OcclusionConfig,
  type EnvironmentLightingConfig,
  type PassthroughRegion,
  type PassthroughColorMode,
  type OcclusionMode,
  type MixerEvent,
} from './PassthroughMixer';

/**
 * Main hook for passthrough mixer
 */
export function usePassthroughMixer() {
  const [passthroughConfig, setPassthroughConfig] = useState<PassthroughConfig | null>(null);
  const [occlusionConfig, setOcclusionConfig] = useState<OcclusionConfig | null>(null);
  const [lightingConfig, setLightingConfig] = useState<EnvironmentLightingConfig | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  const mixer = useMemo(() => getPassthroughMixer(), []);

  useEffect(() => {
    const handleConfig = (event: MixerEvent) => {
      if (event.config) setPassthroughConfig(event.config);
    };

    mixer.on('configChanged', handleConfig);
    mixer.on('passthroughToggled', handleConfig);

    // Get initial configs
    setPassthroughConfig(mixer.getPassthroughConfig());
    setOcclusionConfig(mixer.getOcclusionConfig());
    setLightingConfig(mixer.getEnvironmentLightingConfig());

    return () => {
      mixer.off('configChanged', handleConfig);
      mixer.off('passthroughToggled', handleConfig);
    };
  }, [mixer]);

  const initialize = useCallback(async (session: XRSession) => {
    const success = await mixer.initialize(session);
    setIsInitialized(success);
    return success;
  }, [mixer]);

  const applyPreset = useCallback((presetName: string) => {
    mixer.applyPreset(presetName);
    setPassthroughConfig(mixer.getPassthroughConfig());
    setOcclusionConfig(mixer.getOcclusionConfig());
    setLightingConfig(mixer.getEnvironmentLightingConfig());
  }, [mixer]);

  return {
    // State
    passthroughConfig,
    occlusionConfig,
    lightingConfig,
    isInitialized,

    // Actions
    initialize,
    applyPreset,

    // Presets
    presets: MixerPresets,
    presetNames: Object.keys(MixerPresets),
  };
}

/**
 * Hook for passthrough control
 */
export function usePassthrough() {
  const [enabled, setEnabled] = useState(false);
  const [opacity, setOpacityState] = useState(1);
  const [colorMode, setColorModeState] = useState<PassthroughColorMode>('full_color');

  const mixer = useMemo(() => getPassthroughMixer(), []);

  useEffect(() => {
    const handleToggle = () => {
      const config = mixer.getPassthroughConfig();
      setEnabled(config.enabled);
      setOpacityState(config.opacity);
      setColorModeState(config.colorMode);
    };

    mixer.on('passthroughToggled', handleToggle);
    mixer.on('configChanged', handleToggle);

    // Get initial state
    handleToggle();

    return () => {
      mixer.off('passthroughToggled', handleToggle);
      mixer.off('configChanged', handleToggle);
    };
  }, [mixer]);

  const toggle = useCallback(() => {
    mixer.setPassthroughEnabled(!enabled);
    setEnabled(!enabled);
  }, [mixer, enabled]);

  const setPassthroughEnabled = useCallback((value: boolean) => {
    mixer.setPassthroughEnabled(value);
    setEnabled(value);
  }, [mixer]);

  const setOpacity = useCallback((value: number) => {
    mixer.setPassthroughOpacity(value);
    setOpacityState(value);
  }, [mixer]);

  const setColorMode = useCallback((mode: PassthroughColorMode) => {
    mixer.setPassthroughColorMode(mode);
    setColorModeState(mode);
  }, [mixer]);

  const setAdjustments = useCallback((
    brightness?: number,
    contrast?: number,
    saturation?: number
  ) => {
    mixer.setPassthroughAdjustments(brightness, contrast, saturation);
  }, [mixer]);

  return {
    enabled,
    opacity,
    colorMode,
    toggle,
    setEnabled: setPassthroughEnabled,
    setOpacity,
    setColorMode,
    setAdjustments,
  };
}

/**
 * Hook for occlusion control
 */
export function useOcclusion() {
  const [enabled, setEnabled] = useState(false);
  const [mode, setModeState] = useState<OcclusionMode>('none');
  const [softEdges, setSoftEdgesState] = useState(true);

  const mixer = useMemo(() => getPassthroughMixer(), []);

  useEffect(() => {
    const handleChange = () => {
      const config = mixer.getOcclusionConfig();
      setEnabled(config.enabled);
      setModeState(config.mode);
      setSoftEdgesState(config.softEdges);
    };

    mixer.on('occlusionModeChanged', handleChange);

    // Get initial state
    handleChange();

    return () => {
      mixer.off('occlusionModeChanged', handleChange);
    };
  }, [mixer]);

  const setOcclusionEnabled = useCallback((value: boolean) => {
    mixer.setOcclusionEnabled(value);
    setEnabled(value);
  }, [mixer]);

  const setMode = useCallback((newMode: OcclusionMode) => {
    mixer.setOcclusionMode(newMode);
    setModeState(newMode);
  }, [mixer]);

  const setSoftEdges = useCallback((value: boolean, falloff?: number) => {
    mixer.setSoftEdges(value, falloff);
    setSoftEdgesState(value);
  }, [mixer]);

  return {
    enabled,
    mode,
    softEdges,
    setEnabled: setOcclusionEnabled,
    setMode,
    setSoftEdges,
  };
}

/**
 * Hook for environment lighting from passthrough
 */
export function useEnvironmentLighting() {
  const [enabled, setEnabled] = useState(false);
  const [intensity, setIntensityState] = useState(1);
  const [colorInfluence, setColorInfluenceState] = useState(0.5);

  const mixer = useMemo(() => getPassthroughMixer(), []);

  useEffect(() => {
    const config = mixer.getEnvironmentLightingConfig();
    setEnabled(config.enabled);
    setIntensityState(config.intensity);
    setColorInfluenceState(config.colorInfluence);
  }, [mixer]);

  const setLightingEnabled = useCallback((value: boolean) => {
    mixer.setEnvironmentLightingEnabled(value);
    setEnabled(value);
  }, [mixer]);

  const setIntensity = useCallback((value: number) => {
    mixer.setLightingIntensity(value);
    setIntensityState(value);
  }, [mixer]);

  const setColorInfluence = useCallback((value: number) => {
    mixer.setColorInfluence(value);
    setColorInfluenceState(value);
  }, [mixer]);

  return {
    enabled,
    intensity,
    colorInfluence,
    setEnabled: setLightingEnabled,
    setIntensity,
    setColorInfluence,
  };
}

/**
 * Hook for passthrough regions (portals/windows)
 */
export function usePassthroughRegions() {
  const [regions, setRegions] = useState<PassthroughRegion[]>([]);

  const mixer = useMemo(() => getPassthroughMixer(), []);

  useEffect(() => {
    const handleAdd = (event: MixerEvent) => {
      if (event.region) {
        setRegions(prev => [...prev, event.region!]);
      }
    };

    const handleRemove = (event: MixerEvent) => {
      if (event.region) {
        setRegions(prev => prev.filter(r => r.id !== event.region!.id));
      }
    };

    mixer.on('regionAdded', handleAdd);
    mixer.on('regionRemoved', handleRemove);

    // Get initial regions
    setRegions(mixer.getRegions());

    return () => {
      mixer.off('regionAdded', handleAdd);
      mixer.off('regionRemoved', handleRemove);
    };
  }, [mixer]);

  const addRegion = useCallback((region: Omit<PassthroughRegion, 'id'>) => {
    return mixer.addRegion(region);
  }, [mixer]);

  const removeRegion = useCallback((id: string) => {
    mixer.removeRegion(id);
  }, [mixer]);

  const updateRegion = useCallback((id: string, updates: Partial<PassthroughRegion>) => {
    mixer.updateRegion(id, updates);
    setRegions(mixer.getRegions());
  }, [mixer]);

  const clearAll = useCallback(() => {
    mixer.clearRegions();
  }, [mixer]);

  // Convenience function to create a portal
  const createPortal = useCallback((
    x: number,
    y: number,
    z: number,
    width: number,
    height: number
  ) => {
    return addRegion({
      type: 'portal',
      shape: 'rectangle',
      position: { x, y, z },
      size: { width, height },
      opacity: 1,
      feather: 0.1,
    });
  }, [addRegion]);

  // Convenience function to create a window
  const createWindow = useCallback((
    x: number,
    y: number,
    z: number,
    radius: number
  ) => {
    return addRegion({
      type: 'window',
      shape: 'circle',
      position: { x, y, z },
      size: { width: radius * 2, height: radius * 2 },
      opacity: 1,
      feather: 0.05,
    });
  }, [addRegion]);

  return {
    regions,
    addRegion,
    removeRegion,
    updateRegion,
    clearAll,
    createPortal,
    createWindow,
  };
}

/**
 * Hook for depth and mesh data
 */
export function useEnvironmentSensing() {
  const [depthAvailable, setDepthAvailable] = useState(false);
  const [meshAvailable, setMeshAvailable] = useState(false);

  const mixer = useMemo(() => getPassthroughMixer(), []);

  useEffect(() => {
    const handleDepth = () => {
      const depth = mixer.getDepthInfo();
      setDepthAvailable(depth.available);
    };

    const handleMesh = () => {
      const mesh = mixer.getEnvironmentMesh();
      setMeshAvailable(mesh.available);
    };

    mixer.on('depthUpdated', handleDepth);
    mixer.on('meshUpdated', handleMesh);

    // Check initial state
    handleDepth();
    handleMesh();

    return () => {
      mixer.off('depthUpdated', handleDepth);
      mixer.off('meshUpdated', handleMesh);
    };
  }, [mixer]);

  const getDepthInfo = useCallback(() => {
    return mixer.getDepthInfo();
  }, [mixer]);

  const getEnvironmentMesh = useCallback(() => {
    return mixer.getEnvironmentMesh();
  }, [mixer]);

  const requestDepthUpdate = useCallback(() => {
    mixer.requestDepthUpdate();
  }, [mixer]);

  const requestMeshUpdate = useCallback(() => {
    mixer.requestMeshUpdate();
  }, [mixer]);

  return {
    depthAvailable,
    meshAvailable,
    getDepthInfo,
    getEnvironmentMesh,
    requestDepthUpdate,
    requestMeshUpdate,
  };
}
