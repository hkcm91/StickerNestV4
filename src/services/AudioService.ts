/**
 * StickerNest v2 - AudioService
 *
 * Core audio playback service with:
 * - MP3, WAV, OGG file support via HTMLAudioElement for streaming
 * - Web Audio API for effects and SFX pooling
 * - Volume control (per-track and master)
 * - Looping for background music
 * - SFX pooling (fire-and-forget, overlapping)
 * - EventBus command handling and state events
 * - Browser autoplay restriction handling
 */

import { eventBus } from '../runtime/EventBus';
import type {
  AudioTrack,
  AudioTrackState,
  PlayOptions,
  AudioCommand,
  AudioStateEvent,
  IAudioService,
} from '../types/audio';

// =============================================================================
// Constants
// =============================================================================

const SFX_POOL_SIZE = 8;
const PROGRESS_INTERVAL_MS = 250;

// =============================================================================
// Track Manager (uses HTMLAudioElement for streaming playback)
// =============================================================================

interface ManagedTrack {
  id: string;
  src: string;
  audio: HTMLAudioElement;
  gainNode: GainNode | null;
  mediaSource: MediaElementAudioSourceNode | null;
  volume: number;
  loop: boolean;
  state: AudioTrackState;
  progressInterval: number | null;
}

// =============================================================================
// SFX Pool Entry
// =============================================================================

interface SfxPoolEntry {
  buffer: AudioBuffer;
  lastUsed: number;
}

// =============================================================================
// AudioService Implementation
// =============================================================================

class AudioServiceImpl implements IAudioService {
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private tracks: Map<string, ManagedTrack> = new Map();
  private bufferCache: Map<string, AudioBuffer> = new Map();
  private sfxPool: Map<string, SfxPoolEntry> = new Map();
  private masterVolume = 1.0;
  private muted = false;
  private initialized = false;
  private pendingInit: Promise<void> | null = null;
  private unsubscribers: Array<() => void> = [];

  // ===========================================================================
  // Initialization
  // ===========================================================================

  async initialize(): Promise<void> {
    if (this.initialized) return;
    if (this.pendingInit) return this.pendingInit;

    this.pendingInit = this.doInitialize();
    await this.pendingInit;
    this.pendingInit = null;
  }

  private async doInitialize(): Promise<void> {
    // Create AudioContext lazily
    this.ensureAudioContext();

    // Subscribe to EventBus commands
    this.subscribeToCommands();

    // Set up user gesture listener for AudioContext resume
    this.setupGestureListener();

    this.initialized = true;
    console.log('[AudioService] Initialized');
  }

  private ensureAudioContext(): AudioContext {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.masterGain = this.audioContext.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
      this.masterGain.connect(this.audioContext.destination);
    }
    return this.audioContext;
  }

  private setupGestureListener(): void {
    const resumeContext = () => {
      if (this.audioContext && this.audioContext.state === 'suspended') {
        this.audioContext.resume().catch(() => {});
      }
    };

    // Resume on common user gestures
    const events = ['click', 'touchstart', 'keydown'];
    events.forEach((event) => {
      document.addEventListener(event, resumeContext, { once: false, passive: true });
    });
  }

  private subscribeToCommands(): void {
    // Listen to audio commands
    const commandHandler = (command: AudioCommand) => {
      switch (command.type) {
        case 'audio:play':
          this.play(command.src, command.options);
          break;
        case 'audio:stop':
          this.stop(command.id);
          break;
        case 'audio:pause':
          this.pause(command.id);
          break;
        case 'audio:resume':
          this.resume(command.id);
          break;
        case 'audio:volume':
          if (command.id) {
            this.setVolume(command.id, command.volume);
          } else {
            this.setMasterVolume(command.volume);
          }
          break;
        case 'audio:seek':
          this.seek(command.id, command.time);
          break;
        case 'audio:preload':
          this.preload(command.src);
          break;
        case 'audio:sfx':
          this.playSfx(command.src, command.volume);
          break;
        case 'audio:stop-all':
          this.stopAll();
          break;
        case 'audio:mute':
          this.mute();
          break;
        case 'audio:unmute':
          this.unmute();
          break;
        case 'audio:master-volume':
          this.setMasterVolume(command.volume);
          break;
      }
    };

    // Subscribe to all audio command types
    const unsub1 = eventBus.onSimple('audio:play', (cmd) => commandHandler(cmd as AudioCommand));
    const unsub2 = eventBus.onSimple('audio:stop', (cmd) => commandHandler(cmd as AudioCommand));
    const unsub3 = eventBus.onSimple('audio:pause', (cmd) => commandHandler(cmd as AudioCommand));
    const unsub4 = eventBus.onSimple('audio:resume', (cmd) => commandHandler(cmd as AudioCommand));
    const unsub5 = eventBus.onSimple('audio:volume', (cmd) => commandHandler(cmd as AudioCommand));
    const unsub6 = eventBus.onSimple('audio:seek', (cmd) => commandHandler(cmd as AudioCommand));
    const unsub7 = eventBus.onSimple('audio:preload', (cmd) => commandHandler(cmd as AudioCommand));
    const unsub8 = eventBus.onSimple('audio:sfx', (cmd) => commandHandler(cmd as AudioCommand));
    const unsub9 = eventBus.onSimple('audio:stop-all', (cmd) => commandHandler(cmd as AudioCommand));
    const unsub10 = eventBus.onSimple('audio:mute', (cmd) => commandHandler(cmd as AudioCommand));
    const unsub11 = eventBus.onSimple('audio:unmute', (cmd) => commandHandler(cmd as AudioCommand));
    const unsub12 = eventBus.onSimple('audio:master-volume', (cmd) => commandHandler(cmd as AudioCommand));

    this.unsubscribers.push(unsub1, unsub2, unsub3, unsub4, unsub5, unsub6, unsub7, unsub8, unsub9, unsub10, unsub11, unsub12);
  }

  // ===========================================================================
  // Playback
  // ===========================================================================

  async play(src: string, options: PlayOptions = {}): Promise<string> {
    await this.initialize();

    const id = options.id || this.generateId();
    const volume = options.volume ?? 1.0;
    const loop = options.loop ?? false;
    const startTime = options.startTime ?? 0;

    // Stop existing track with same ID if any
    if (this.tracks.has(id)) {
      this.stop(id);
    }

    // Create HTMLAudioElement for streaming playback
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.loop = loop;
    audio.volume = volume * this.masterVolume * (this.muted ? 0 : 1);

    // Create managed track
    const track: ManagedTrack = {
      id,
      src,
      audio,
      gainNode: null,
      mediaSource: null,
      volume,
      loop,
      state: 'loading',
      progressInterval: null,
    };

    this.tracks.set(id, track);

    // Set up event handlers
    audio.addEventListener('loadedmetadata', () => {
      track.state = 'ready';
      if (startTime > 0) {
        audio.currentTime = startTime;
      }
      this.emitStateEvent('audio:ready', track);
    });

    audio.addEventListener('play', () => {
      track.state = 'playing';
      this.emitStateEvent('audio:started', track);
      this.startProgressReporting(track);
    });

    audio.addEventListener('pause', () => {
      if (track.state !== 'stopped') {
        track.state = 'paused';
        this.emitStateEvent('audio:paused', track);
        this.stopProgressReporting(track);
      }
    });

    audio.addEventListener('ended', () => {
      if (!loop) {
        track.state = 'stopped';
        this.emitStateEvent('audio:ended', track);
        this.stopProgressReporting(track);
        this.tracks.delete(id);
      }
    });

    audio.addEventListener('error', () => {
      track.state = 'error';
      this.emitStateEvent('audio:error', track, audio.error?.message || 'Unknown error');
      this.tracks.delete(id);
    });

    // Connect to Web Audio API for effects (optional, but enables advanced features)
    try {
      const ctx = this.ensureAudioContext();
      track.mediaSource = ctx.createMediaElementSource(audio);
      track.gainNode = ctx.createGain();
      track.gainNode.gain.value = volume;
      track.mediaSource.connect(track.gainNode);
      track.gainNode.connect(this.masterGain!);
    } catch {
      // If Web Audio connection fails, audio will still play directly
      console.warn('[AudioService] Could not connect to Web Audio API, using direct playback');
    }

    // Load and play
    audio.src = src;
    audio.load();

    // Auto-play when ready
    audio.addEventListener('canplaythrough', () => {
      audio.play().catch((err) => {
        console.warn('[AudioService] Autoplay blocked:', err.message);
        track.state = 'ready';
      });
    }, { once: true });

    return id;
  }

  pause(id: string): void {
    const track = this.tracks.get(id);
    if (!track) return;

    track.audio.pause();
  }

  resume(id: string): void {
    const track = this.tracks.get(id);
    if (!track) return;

    track.audio.play().catch((err) => {
      console.warn('[AudioService] Resume blocked:', err.message);
    });
    this.emitStateEvent('audio:resumed', track);
  }

  stop(id: string): void {
    const track = this.tracks.get(id);
    if (!track) return;

    track.state = 'stopped';
    track.audio.pause();
    track.audio.currentTime = 0;
    this.stopProgressReporting(track);
    this.emitStateEvent('audio:stopped', track);

    // Cleanup
    if (track.mediaSource) {
      track.mediaSource.disconnect();
    }
    if (track.gainNode) {
      track.gainNode.disconnect();
    }
    track.audio.src = '';

    this.tracks.delete(id);
  }

  seek(id: string, time: number): void {
    const track = this.tracks.get(id);
    if (!track) return;

    const clampedTime = Math.max(0, Math.min(time, track.audio.duration || 0));
    track.audio.currentTime = clampedTime;
  }

  // ===========================================================================
  // Volume Control
  // ===========================================================================

  setVolume(id: string, volume: number): void {
    const track = this.tracks.get(id);
    if (!track) return;

    const clampedVolume = Math.max(0, Math.min(1, volume));
    track.volume = clampedVolume;

    if (track.gainNode) {
      track.gainNode.gain.value = clampedVolume;
    } else {
      track.audio.volume = clampedVolume * this.masterVolume * (this.muted ? 0 : 1);
    }
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));

    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
    }

    // Update tracks not connected to Web Audio
    this.tracks.forEach((track) => {
      if (!track.gainNode) {
        track.audio.volume = track.volume * this.masterVolume * (this.muted ? 0 : 1);
      }
    });
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  mute(): void {
    this.muted = true;

    if (this.masterGain) {
      this.masterGain.gain.value = 0;
    }

    // Mute tracks not connected to Web Audio
    this.tracks.forEach((track) => {
      if (!track.gainNode) {
        track.audio.volume = 0;
      }
    });
  }

  unmute(): void {
    this.muted = false;

    if (this.masterGain) {
      this.masterGain.gain.value = this.masterVolume;
    }

    // Unmute tracks not connected to Web Audio
    this.tracks.forEach((track) => {
      if (!track.gainNode) {
        track.audio.volume = track.volume * this.masterVolume;
      }
    });
  }

  isMuted(): boolean {
    return this.muted;
  }

  // ===========================================================================
  // Sound Effects (Pooled, fire-and-forget)
  // ===========================================================================

  async preload(src: string): Promise<void> {
    if (this.bufferCache.has(src)) return;

    await this.initialize();
    const ctx = this.ensureAudioContext();

    try {
      const response = await fetch(src);
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      this.bufferCache.set(src, audioBuffer);
      console.log('[AudioService] Preloaded:', src);
    } catch (err) {
      console.warn('[AudioService] Failed to preload:', src, err);
    }
  }

  playSfx(src: string, volume: number = 1.0): void {
    // Ensure initialized
    if (!this.audioContext) {
      this.initialize().then(() => this.playSfxInternal(src, volume));
      return;
    }
    this.playSfxInternal(src, volume);
  }

  private async playSfxInternal(src: string, volume: number): Promise<void> {
    const ctx = this.ensureAudioContext();

    // Check if we have the buffer cached
    let buffer = this.bufferCache.get(src);

    if (!buffer) {
      // Fetch and decode on-the-fly
      try {
        const response = await fetch(src);
        const arrayBuffer = await response.arrayBuffer();
        buffer = await ctx.decodeAudioData(arrayBuffer);
        this.bufferCache.set(src, buffer);
      } catch (err) {
        console.warn('[AudioService] Failed to play SFX:', src, err);
        return;
      }
    }

    // Create buffer source (one-shot, fire-and-forget)
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    // Create gain for volume control
    const gainNode = ctx.createGain();
    gainNode.gain.value = volume * (this.muted ? 0 : this.masterVolume);

    source.connect(gainNode);
    gainNode.connect(this.masterGain || ctx.destination);

    source.start(0);

    // Update pool tracking
    this.sfxPool.set(src, {
      buffer,
      lastUsed: Date.now(),
    });

    // Clean up old pool entries (keep most recent SFX_POOL_SIZE)
    if (this.sfxPool.size > SFX_POOL_SIZE * 2) {
      const entries = Array.from(this.sfxPool.entries())
        .sort((a, b) => b[1].lastUsed - a[1].lastUsed);
      entries.slice(SFX_POOL_SIZE).forEach(([key]) => {
        this.sfxPool.delete(key);
      });
    }
  }

  // ===========================================================================
  // State
  // ===========================================================================

  getTrack(id: string): AudioTrack | undefined {
    const track = this.tracks.get(id);
    if (!track) return undefined;

    return {
      id: track.id,
      src: track.src,
      volume: track.volume,
      loop: track.loop,
      state: track.state,
      currentTime: track.audio.currentTime,
      duration: track.audio.duration || 0,
    };
  }

  getAllTracks(): AudioTrack[] {
    return Array.from(this.tracks.values()).map((track) => ({
      id: track.id,
      src: track.src,
      volume: track.volume,
      loop: track.loop,
      state: track.state,
      currentTime: track.audio.currentTime,
      duration: track.audio.duration || 0,
    }));
  }

  // ===========================================================================
  // Cleanup
  // ===========================================================================

  stopAll(): void {
    const ids = Array.from(this.tracks.keys());
    ids.forEach((id) => this.stop(id));
  }

  dispose(): void {
    this.stopAll();

    // Unsubscribe from EventBus
    this.unsubscribers.forEach((unsub) => unsub());
    this.unsubscribers = [];

    // Clear caches
    this.bufferCache.clear();
    this.sfxPool.clear();

    // Close AudioContext
    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
      this.masterGain = null;
    }

    this.initialized = false;
    console.log('[AudioService] Disposed');
  }

  // ===========================================================================
  // Private Helpers
  // ===========================================================================

  private generateId(): string {
    return `audio_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`;
  }

  private emitStateEvent(type: AudioStateEvent['type'], track: ManagedTrack, error?: string): void {
    const event: AudioStateEvent = {
      type,
      id: track.id,
      src: track.src,
      currentTime: track.audio.currentTime,
      duration: track.audio.duration || 0,
      ...(error && { error }),
    };
    eventBus.emitSimple(type, event);
  }

  private startProgressReporting(track: ManagedTrack): void {
    if (track.progressInterval) return;

    track.progressInterval = window.setInterval(() => {
      if (track.state === 'playing') {
        eventBus.emitSimple('audio:progress', {
          type: 'audio:progress',
          id: track.id,
          currentTime: track.audio.currentTime,
          duration: track.audio.duration || 0,
          progress: track.audio.duration ? track.audio.currentTime / track.audio.duration : 0,
        });
      }
    }, PROGRESS_INTERVAL_MS);
  }

  private stopProgressReporting(track: ManagedTrack): void {
    if (track.progressInterval) {
      clearInterval(track.progressInterval);
      track.progressInterval = null;
    }
  }
}

// =============================================================================
// Singleton Export
// =============================================================================

export const audioService = new AudioServiceImpl();
export default audioService;

// Also export the class for testing
export { AudioServiceImpl };
