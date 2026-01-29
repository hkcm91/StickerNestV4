/**
 * StickerNest v2 - Audio Types
 *
 * Command and event types for the AudioService.
 * Widgets emit commands, service emits state events.
 */

// =============================================================================
// Audio Track State
// =============================================================================

export type AudioTrackState = 'loading' | 'ready' | 'playing' | 'paused' | 'stopped' | 'error';

export interface AudioTrack {
  id: string;
  src: string;
  volume: number;
  loop: boolean;
  state: AudioTrackState;
  currentTime: number;
  duration: number;
  error?: string;
}

// =============================================================================
// Play Options
// =============================================================================

export interface PlayOptions {
  id?: string;
  volume?: number;
  loop?: boolean;
  startTime?: number;
}

// =============================================================================
// Commands (widgets emit these via EventBus)
// =============================================================================

export interface AudioPlayCommand {
  type: 'audio:play';
  src: string;
  options?: PlayOptions;
}

export interface AudioStopCommand {
  type: 'audio:stop';
  id: string;
}

export interface AudioPauseCommand {
  type: 'audio:pause';
  id: string;
}

export interface AudioResumeCommand {
  type: 'audio:resume';
  id: string;
}

export interface AudioVolumeCommand {
  type: 'audio:volume';
  id?: string;
  volume: number;
}

export interface AudioSeekCommand {
  type: 'audio:seek';
  id: string;
  time: number;
}

export interface AudioPreloadCommand {
  type: 'audio:preload';
  src: string;
}

export interface AudioSfxCommand {
  type: 'audio:sfx';
  src: string;
  volume?: number;
}

export interface AudioStopAllCommand {
  type: 'audio:stop-all';
}

export interface AudioMuteCommand {
  type: 'audio:mute';
}

export interface AudioUnmuteCommand {
  type: 'audio:unmute';
}

export interface AudioMasterVolumeCommand {
  type: 'audio:master-volume';
  volume: number;
}

export type AudioCommand =
  | AudioPlayCommand
  | AudioStopCommand
  | AudioPauseCommand
  | AudioResumeCommand
  | AudioVolumeCommand
  | AudioSeekCommand
  | AudioPreloadCommand
  | AudioSfxCommand
  | AudioStopAllCommand
  | AudioMuteCommand
  | AudioUnmuteCommand
  | AudioMasterVolumeCommand;

// =============================================================================
// Events (service emits these via EventBus)
// =============================================================================

export type AudioEventType =
  | 'audio:started'
  | 'audio:ended'
  | 'audio:paused'
  | 'audio:resumed'
  | 'audio:stopped'
  | 'audio:error'
  | 'audio:ready'
  | 'audio:progress';

export interface AudioStateEvent {
  type: AudioEventType;
  id: string;
  src: string;
  error?: string;
  currentTime?: number;
  duration?: number;
}

export interface AudioProgressEvent {
  type: 'audio:progress';
  id: string;
  currentTime: number;
  duration: number;
  progress: number;
}

// =============================================================================
// Service Interface
// =============================================================================

export interface IAudioService {
  initialize(): Promise<void>;

  // Playback
  play(src: string, options?: PlayOptions): Promise<string>;
  pause(id: string): void;
  resume(id: string): void;
  stop(id: string): void;
  seek(id: string, time: number): void;

  // Volume
  setVolume(id: string, volume: number): void;
  setMasterVolume(volume: number): void;
  getMasterVolume(): number;
  mute(): void;
  unmute(): void;
  isMuted(): boolean;

  // Sound effects (pooled, fire-and-forget)
  preload(src: string): Promise<void>;
  playSfx(src: string, volume?: number): void;

  // State
  getTrack(id: string): AudioTrack | undefined;
  getAllTracks(): AudioTrack[];

  // Cleanup
  stopAll(): void;
  dispose(): void;
}
