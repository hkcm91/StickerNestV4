/**
 * MediaScreen3D Widget - Types and Constants
 *
 * Type definitions for the modern 3D media screen widget.
 * Includes support for video playback, YouTube, playlists, and the
 * secondary MediaController child widget.
 */

import type * as THREE from 'three';

// ============================================================================
// Props
// ============================================================================

export interface MediaScreen3DProps {
  /** Position in 3D space [x, y, z] */
  position?: [number, number, number];
  /** Rotation in radians [x, y, z] */
  rotation?: [number, number, number];
  /** Scale multiplier */
  scale?: number;
  /** Initial power state */
  initialPower?: boolean;
  /** Initial volume (0-100) */
  initialVolume?: number;
  /** Screen aspect ratio */
  aspectRatio?: '16:9' | '21:9' | '4:3';
  /** Enable ambient light glow from screen */
  enableGlow?: boolean;
  /** Enable haptic feedback on controls */
  enableHaptics?: boolean;
  /** Widget instance ID for EventBus */
  widgetId?: string;
  /** Show controller widget on startup */
  showController?: boolean;
  /** Callback when power changes */
  onPowerChange?: (power: boolean) => void;
  /** Callback when volume changes */
  onVolumeChange?: (volume: number) => void;
  /** Callback when video changes */
  onVideoChange?: (video: PlaylistItem | null) => void;
}

// ============================================================================
// State Types
// ============================================================================

export interface MediaScreenState {
  power: boolean;
  volume: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  currentVideo: PlaylistItem | null;
  playlist: PlaylistItem[];
  playlistIndex: number;
  loopMode: 'none' | 'one' | 'all';
  shuffleEnabled: boolean;
  controllerVisible: boolean;
}

export interface PlaylistItem {
  id: string;
  type: 'youtube' | 'video' | 'stream';
  url: string;
  videoId?: string;
  title: string;
  thumbnail?: string;
  duration?: number;
  channel?: string;
  addedAt: string;
}

export interface Playlist {
  id: string;
  name: string;
  items: PlaylistItem[];
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Event Types
// ============================================================================

export interface MediaVideoChangedPayload {
  video: PlaylistItem;
  index: number;
  playlistLength: number;
}

export interface MediaPlaybackStatePayload {
  playing: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  videoId: string | null;
}

export interface MediaRequestPayload {
  action: 'play' | 'pause' | 'next' | 'prev' | 'seek' | 'volume' | 'toggleController';
  seekTime?: number;
  volume?: number;
}

export interface MediaPlaylistPayload {
  action: 'add' | 'remove' | 'clear' | 'load' | 'save' | 'shuffle';
  item?: PlaylistItem;
  itemId?: string;
  playlist?: Playlist;
  playlistName?: string;
}

// ============================================================================
// Component Props
// ============================================================================

export interface ScreenFrameModelProps {
  scale?: number;
  aspectRatio?: '16:9' | '21:9' | '4:3';
  power: boolean;
  enableGlow?: boolean;
}

export interface ScreenDisplayModelProps {
  scale?: number;
  aspectRatio?: '16:9' | '21:9' | '4:3';
  power: boolean;
  videoTexture: THREE.VideoTexture | null;
  isLoading?: boolean;
  showStandby?: boolean;
  currentVideo?: PlaylistItem | null;
}

export interface ScreenControlsModelProps {
  scale?: number;
  power: boolean;
  volume: number;
  isPlaying: boolean;
  controllerVisible: boolean;
  onPowerPress: () => void;
  onPlayPause: () => void;
  onVolumeChange: (delta: number) => void;
  onToggleController: () => void;
  onSkip: (direction: 'next' | 'prev') => void;
}

// ============================================================================
// Video Hook Types
// ============================================================================

export interface UseMediaTextureResult {
  videoTexture: THREE.VideoTexture | null;
  videoElement: HTMLVideoElement | null;
  isLoading: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  error: string | null;
  play: () => Promise<void>;
  pause: () => void;
  seek: (time: number) => void;
  setVolume: (volume: number) => void;
  setSource: (url: string | null, type?: 'video' | 'youtube') => void;
}

export interface UsePlaylistResult {
  playlist: PlaylistItem[];
  currentIndex: number;
  currentItem: PlaylistItem | null;
  loopMode: 'none' | 'one' | 'all';
  shuffleEnabled: boolean;
  savedPlaylists: Playlist[];
  addItem: (item: Omit<PlaylistItem, 'id' | 'addedAt'>) => void;
  addUrl: (url: string) => Promise<boolean>;
  removeItem: (id: string) => void;
  clearPlaylist: () => void;
  playIndex: (index: number) => void;
  playNext: () => void;
  playPrev: () => void;
  setLoopMode: (mode: 'none' | 'one' | 'all') => void;
  toggleShuffle: () => void;
  shuffle: () => void;
  savePlaylist: (name: string) => Playlist;
  loadPlaylist: (playlist: Playlist) => void;
  deleteSavedPlaylist: (id: string) => void;
  moveItem: (fromIndex: number, toIndex: number) => void;
}

// ============================================================================
// Constants - Screen Dimensions
// ============================================================================

export const SCREEN_DIMENSIONS = {
  '16:9': {
    width: 1.6,
    height: 0.9,
    depth: 0.08,
    bezelWidth: 0.02,
  },
  '21:9': {
    width: 2.1,
    height: 0.9,
    depth: 0.08,
    bezelWidth: 0.02,
  },
  '4:3': {
    width: 1.2,
    height: 0.9,
    depth: 0.08,
    bezelWidth: 0.02,
  },
};

export const SCREEN_STAND = {
  width: 0.4,
  height: 0.3,
  depth: 0.25,
  neckWidth: 0.08,
  neckHeight: 0.15,
};

// ============================================================================
// Constants - Colors
// ============================================================================

export const SCREEN_COLORS = {
  // Frame colors (modern minimal aesthetic)
  frameBlack: '#1a1a1a',
  frameDarkGray: '#2a2a2a',
  frameLightGray: '#3a3a3a',

  // Accent colors
  bezelBlack: '#0d0d0d',
  standMetal: '#4a4a4a',
  standBase: '#2a2a2a',

  // LED indicators
  powerLedOn: '#00ff88',
  powerLedStandby: '#ff6600',
  powerLedOff: '#1a1a1a',

  // Screen colors
  screenOff: '#050505',
  screenStandby: '#0a0a15',
  screenGlow: '#1a1a3a',

  // UI accent
  accentPrimary: '#8b5cf6',
  accentSecondary: '#06b6d4',
};

// ============================================================================
// Constants - Default States
// ============================================================================

export const DEFAULT_MEDIA_STATE: MediaScreenState = {
  power: true,
  volume: 50,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  currentVideo: null,
  playlist: [],
  playlistIndex: -1,
  loopMode: 'none',
  shuffleEnabled: false,
  controllerVisible: true,
};

// ============================================================================
// Constants - Haptic Patterns
// ============================================================================

export const SCREEN_HAPTIC_PATTERNS = {
  powerPress: [
    { intensity: 0.7, duration: 40 },
    { intensity: 0.3, duration: 20 },
  ],
  buttonClick: [
    { intensity: 0.3, duration: 15 },
  ],
  volumeChange: [
    { intensity: 0.15, duration: 10 },
  ],
  videoChange: [
    { intensity: 0.4, duration: 30 },
    { intensity: 0, duration: 15 },
    { intensity: 0.2, duration: 20 },
  ],
};

// ============================================================================
// Constants - Event Types
// ============================================================================

export const MEDIA_EVENT_TYPES = {
  // Outgoing events (MediaScreen3D emits)
  POWER_CHANGED: 'mediascreen:power-changed',
  VIDEO_CHANGED: 'mediascreen:video-changed',
  PLAYBACK_STATE: 'mediascreen:playback-state',
  PLAYLIST_UPDATED: 'mediascreen:playlist-updated',
  CONTROLLER_TOGGLED: 'mediascreen:controller-toggled',

  // Incoming events (MediaScreen3D listens)
  CONTROLLER_VIDEO_CHANGED: 'mediacontroller:video-changed',
  CONTROLLER_PLAYBACK_COMMAND: 'mediacontroller:playback-command',
  CONTROLLER_PLAYLIST_ACTION: 'mediacontroller:playlist-action',
  CONTROLLER_VISIBILITY: 'mediacontroller:visibility',
};

// ============================================================================
// Utility Types
// ============================================================================

export type AspectRatio = '16:9' | '21:9' | '4:3';

export interface MediaSourceInfo {
  type: 'youtube' | 'video' | 'stream' | 'unknown';
  videoId?: string;
  url: string;
  embedUrl?: string;
}

// ============================================================================
// YouTube URL Patterns
// ============================================================================

export const YOUTUBE_URL_PATTERNS = [
  /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
  /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
  /youtube\.com\/live\/([a-zA-Z0-9_-]{11})/,
];

export function extractYouTubeVideoId(url: string): string | null {
  for (const pattern of YOUTUBE_URL_PATTERNS) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  // Check if it's just a video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(url)) return url;
  return null;
}

export function getYouTubeThumbnail(videoId: string, quality: 'default' | 'mq' | 'hq' | 'max' = 'mq'): string {
  const qualityMap = {
    default: 'default',
    mq: 'mqdefault',
    hq: 'hqdefault',
    max: 'maxresdefault',
  };
  return `https://img.youtube.com/vi/${videoId}/${qualityMap[quality]}.jpg`;
}

export function parseMediaSource(url: string): MediaSourceInfo {
  const youtubeId = extractYouTubeVideoId(url);
  if (youtubeId) {
    return {
      type: 'youtube',
      videoId: youtubeId,
      url: url,
      embedUrl: `https://www.youtube.com/embed/${youtubeId}?enablejsapi=1&autoplay=1`,
    };
  }

  // Check for video file extensions
  const videoExtensions = ['.mp4', '.webm', '.ogg', '.mov', '.m3u8'];
  const isVideoFile = videoExtensions.some(ext => url.toLowerCase().includes(ext));
  if (isVideoFile) {
    return {
      type: url.includes('.m3u8') ? 'stream' : 'video',
      url: url,
    };
  }

  return {
    type: 'unknown',
    url: url,
  };
}

export function generateId(): string {
  return 'media_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}
