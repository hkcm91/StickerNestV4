/**
 * RetroTV3D Widget - Types and Constants
 *
 * Type definitions for the 90s-style CRT television widget.
 */

import type * as THREE from 'three';

// ============================================================================
// Props
// ============================================================================

export interface RetroTV3DProps {
  /** Position in 3D space [x, y, z] */
  position?: [number, number, number];
  /** Rotation in radians [x, y, z] */
  rotation?: [number, number, number];
  /** Scale multiplier */
  scale?: number;
  /** Initial power state */
  initialPower?: boolean;
  /** Initial channel number */
  initialChannel?: number;
  /** Initial volume (0-100) */
  initialVolume?: number;
  /** Enable haptic feedback on controls */
  enableHaptics?: boolean;
  /** Enable sound effects */
  enableSound?: boolean;
  /** Widget instance ID for EventBus */
  widgetId?: string;
  /** Callback when power changes */
  onPowerChange?: (power: boolean) => void;
  /** Callback when channel changes */
  onChannelChange?: (channel: number) => void;
  /** Callback when volume changes */
  onVolumeChange?: (volume: number) => void;
}

// ============================================================================
// State Types
// ============================================================================

export interface TVState {
  power: boolean;
  channel: number;
  volume: number;
  videoUrl: string | null;
  videoId: string | null;
  isPlaying: boolean;
}

export interface CRTEffects {
  scanlines: number;           // 0-100
  noise: number;               // 0-100
  chromaticAberration: number; // 0-100
  screenCurve: number;         // 0-100
  brightness: number;          // 0-200
  contrast: number;            // 0-200
  hueShift: number;            // 0-360
}

// ============================================================================
// Event Types
// ============================================================================

export interface YouTubeVideoChangedPayload {
  videoId: string;
  title: string;
  url: string;
  thumbnail?: string;
  duration?: number;
  index: number;
}

export interface YouTubePlaybackStatePayload {
  playing: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  videoId: string;
}

export interface RetroTVRequestPayload {
  action: 'play' | 'pause' | 'next' | 'prev' | 'seek' | 'volume';
  seekTime?: number;
  volume?: number;
}

export interface RetroTVPowerChangedPayload {
  power: boolean;
  channel: number;
}

export interface RetroTVChannelChangedPayload {
  channel: number;
  direction: 'next' | 'prev';
}

// ============================================================================
// Component Props
// ============================================================================

export interface TVBodyModelProps {
  scale?: number;
}

export interface TVScreenModelProps {
  scale?: number;
  power: boolean;
  videoTexture: THREE.VideoTexture | null;
  effects: CRTEffects;
  channel: number;
  isLoading?: boolean;
  showStatic?: boolean;
}

export interface TVControlsModelProps {
  scale?: number;
  power: boolean;
  channel: number;
  volume: number;
  onPowerPress: () => void;
  onChannelChange: (delta: number) => void;
  onVolumeChange: (delta: number) => void;
}

// ============================================================================
// Video Hook Types
// ============================================================================

export interface UseVideoTextureResult {
  videoTexture: THREE.VideoTexture | null;
  videoElement: HTMLVideoElement | null;
  isLoading: boolean;
  isPlaying: boolean;
  error: string | null;
  play: () => Promise<void>;
  pause: () => void;
  seek: (time: number) => void;
  setVolume: (volume: number) => void;
}

// ============================================================================
// Constants - TV Dimensions (90s Plastic CRT Style)
// ============================================================================

export const TV_DIMENSIONS = {
  // Overall TV body
  width: 0.5,              // 50cm wide
  height: 0.45,            // 45cm tall
  depth: 0.4,              // 40cm deep (CRT depth)

  // Screen dimensions (4:3 aspect ratio)
  screenWidth: 0.35,       // 35cm screen width
  screenHeight: 0.2625,    // 26.25cm screen height (4:3)
  screenDepth: 0.02,       // Screen protrusion
  screenCurve: 0.05,       // Screen curvature radius

  // Bezel
  bezelWidth: 0.025,       // 2.5cm bezel
  bezelRadius: 0.015,      // Rounded corners

  // Control panel
  controlPanelWidth: 0.12,
  controlPanelHeight: 0.06,

  // Speaker grille
  speakerWidth: 0.08,
  speakerHeight: 0.12,

  // Dial/button sizes
  powerButtonRadius: 0.012,
  dialRadius: 0.018,
  channelDialRadius: 0.022,
};

// ============================================================================
// Constants - Colors
// ============================================================================

export const TV_COLORS = {
  // Body colors (90s plastic aesthetic)
  plasticGray: '#8a8a8a',
  plasticDarkGray: '#5a5a5a',
  plasticLightGray: '#a5a5a5',
  plasticBeige: '#c9b99a',

  // Accent colors
  bezelBlack: '#1a1a1a',
  speakerGrill: '#2a2a2a',

  // Dials and buttons
  dialGold: '#d4a373',
  dialSilver: '#b0b0b0',
  dialIndicator: '#ffffff',

  // Power LED
  powerLedOn: '#00ff00',
  powerLedOff: '#333333',

  // Screen colors
  screenOff: '#0a0a0a',
  screenGlow: '#003300',
  staticColor: '#1a1a1a',

  // Brand label
  brandColor: '#c0c0c0',
};

// ============================================================================
// Constants - Default States
// ============================================================================

export const DEFAULT_TV_STATE: TVState = {
  power: true,
  channel: 1,
  volume: 50,
  videoUrl: null,
  videoId: null,
  isPlaying: false,
};

export const CRT_EFFECT_DEFAULTS: CRTEffects = {
  scanlines: 40,
  noise: 10,
  chromaticAberration: 15,
  screenCurve: 30,
  brightness: 100,
  contrast: 110,
  hueShift: 0,
};

// ============================================================================
// Constants - Haptic Patterns
// ============================================================================

export const TV_HAPTIC_PATTERNS = {
  powerPress: [
    { intensity: 0.8, duration: 50 },
  ],
  dialClick: [
    { intensity: 0.3, duration: 20 },
  ],
  channelChange: [
    { intensity: 0.5, duration: 30 },
    { intensity: 0, duration: 20 },
    { intensity: 0.3, duration: 20 },
  ],
  volumeChange: [
    { intensity: 0.2, duration: 15 },
  ],
};

// ============================================================================
// Constants - Event Types
// ============================================================================

export const TV_EVENT_TYPES = {
  // Outgoing events (TV emits)
  POWER_CHANGED: 'retrotv:power-changed',
  CHANNEL_CHANGED: 'retrotv:channel-changed',
  REQUEST_VIDEO: 'retrotv:request-video',
  CONTROL_INTERACTED: 'retrotv:control-interacted',

  // Incoming events (TV listens)
  YOUTUBE_VIDEO_CHANGED: 'youtube:video-changed',
  YOUTUBE_PLAYBACK_STATE: 'youtube:playback-state',
};

// ============================================================================
// Constants - Shader Uniforms
// ============================================================================

export const CRT_SHADER_DEFAULTS = {
  uScanlineIntensity: 0.4,
  uScanlineCount: 400,
  uNoiseIntensity: 0.1,
  uChromaticAberration: 0.002,
  uScreenCurve: 0.3,
  uBrightness: 1.0,
  uContrast: 1.1,
  uVignetteIntensity: 0.3,
  uPhosphorGlow: 0.02,
};
