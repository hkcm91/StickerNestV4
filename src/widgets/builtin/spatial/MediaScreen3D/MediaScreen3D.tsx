/**
 * MediaScreen3D - Main 3D Component
 *
 * A modern flat-screen media display widget for StickerNest's 3D environment.
 * Features video playback, YouTube support, playlist management, and
 * a companion MediaController widget that can be hidden while media plays.
 */

import { useRef, useState, useCallback, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

import { ScreenFrameModel } from './components/ScreenFrameModel';
import { ScreenDisplayModel } from './components/ScreenDisplayModel';
import { ScreenControlsModel } from './components/ScreenControlsModel';
import { useMediaTexture } from './hooks/useMediaTexture';
import { usePlaylist } from './hooks/usePlaylist';
import { useSpatial3DContext } from '../../../../components/spatial/scene/Spatial3DContext';
import { useEventBus, useEventSubscription } from '../../../../hooks/useEventBus';
import {
  type MediaScreen3DProps,
  type PlaylistItem,
  type MediaVideoChangedPayload,
  type MediaPlaybackStatePayload,
  type MediaRequestPayload,
  type MediaPlaylistPayload,
  DEFAULT_MEDIA_STATE,
  MEDIA_EVENT_TYPES,
  parseMediaSource,
} from './types';

export function MediaScreen3D({
  position = [0, 1.5, -2],
  rotation = [0, 0, 0],
  scale = 1,
  initialPower = true,
  initialVolume = 50,
  aspectRatio = '16:9',
  enableGlow = true,
  enableHaptics = true,
  widgetId = 'media-screen-3d',
  showController = true,
  onPowerChange,
  onVolumeChange,
  onVideoChange,
}: MediaScreen3DProps) {
  // Context and hooks
  const { emitEvent, canEdit, spatialMode } = useSpatial3DContext();
  const eventBus = useEventBus();

  // Group ref for potential grabbable behavior
  const groupRef = useRef<THREE.Group>(null);

  // State
  const [power, setPower] = useState(initialPower);
  const [volume, setVolume] = useState(initialVolume);
  const [controllerVisible, setControllerVisible] = useState(showController);

  // Media texture hook
  const {
    videoTexture,
    isLoading,
    isPlaying,
    currentTime,
    duration,
    error,
    play,
    pause,
    seek,
    setVolume: setMediaVolume,
    setSource,
  } = useMediaTexture(null, {
    autoPlay: true,
    volume: volume / 100,
    onEnded: handleVideoEnded,
    onError: handleVideoError,
    onPlaybackChange: handlePlaybackChange,
    onTimeUpdate: handleTimeUpdate,
  });

  // Playlist hook
  const playlist = usePlaylist({
    onPlaylistChange: handlePlaylistChange,
    onCurrentItemChange: handleCurrentItemChange,
  });

  // Update media volume when volume state changes
  useEffect(() => {
    setMediaVolume(volume);
  }, [volume, setMediaVolume]);

  // =========================================
  // EventBus Subscriptions (from MediaController)
  // =========================================

  // Listen for video changes from MediaController
  useEventSubscription(MEDIA_EVENT_TYPES.CONTROLLER_VIDEO_CHANGED, (event) => {
    const payload = event.payload as { video: PlaylistItem; index: number };
    if (payload?.video) {
      playlist.playIndex(payload.index);
    }
  });

  // Listen for playback commands from MediaController
  useEventSubscription(MEDIA_EVENT_TYPES.CONTROLLER_PLAYBACK_COMMAND, (event) => {
    const payload = event.payload as MediaRequestPayload;
    if (!payload) return;

    switch (payload.action) {
      case 'play':
        if (power) play();
        break;
      case 'pause':
        pause();
        break;
      case 'next':
        playlist.playNext();
        break;
      case 'prev':
        playlist.playPrev();
        break;
      case 'seek':
        if (typeof payload.seekTime === 'number') {
          seek(payload.seekTime);
        }
        break;
      case 'volume':
        if (typeof payload.volume === 'number') {
          setVolume(payload.volume);
          onVolumeChange?.(payload.volume);
        }
        break;
      case 'toggleController':
        setControllerVisible(prev => !prev);
        break;
    }
  });

  // Listen for playlist actions from MediaController
  useEventSubscription(MEDIA_EVENT_TYPES.CONTROLLER_PLAYLIST_ACTION, (event) => {
    const payload = event.payload as MediaPlaylistPayload;
    if (!payload) return;

    switch (payload.action) {
      case 'add':
        if (payload.item) {
          playlist.addItem(payload.item);
        }
        break;
      case 'remove':
        if (payload.itemId) {
          playlist.removeItem(payload.itemId);
        }
        break;
      case 'clear':
        playlist.clearPlaylist();
        break;
      case 'load':
        if (payload.playlist) {
          playlist.loadPlaylist(payload.playlist);
        }
        break;
      case 'shuffle':
        playlist.shuffle();
        break;
    }
  });

  // Listen for controller visibility changes
  useEventSubscription(MEDIA_EVENT_TYPES.CONTROLLER_VISIBILITY, (event) => {
    const visible = event.payload as boolean;
    if (typeof visible === 'boolean') {
      setControllerVisible(visible);
      emitControllerToggled(visible);
    }
  });

  // =========================================
  // Event Emission Helpers
  // =========================================

  function emitPowerChanged(newPower: boolean) {
    eventBus.emit({
      type: MEDIA_EVENT_TYPES.POWER_CHANGED,
      scope: 'spatial-widget',
      sourceWidgetId: widgetId,
      payload: { power: newPower },
    });

    emitEvent?.(MEDIA_EVENT_TYPES.POWER_CHANGED, { power: newPower }, widgetId);
    onPowerChange?.(newPower);
  }

  function emitVideoChanged(video: PlaylistItem | null, index: number) {
    const payload: MediaVideoChangedPayload | null = video ? {
      video,
      index,
      playlistLength: playlist.playlist.length,
    } : null;

    eventBus.emit({
      type: MEDIA_EVENT_TYPES.VIDEO_CHANGED,
      scope: 'spatial-widget',
      sourceWidgetId: widgetId,
      payload,
    });

    emitEvent?.(MEDIA_EVENT_TYPES.VIDEO_CHANGED, payload, widgetId);
    onVideoChange?.(video);
  }

  function emitPlaybackState() {
    const payload: MediaPlaybackStatePayload = {
      playing: isPlaying,
      currentTime,
      duration,
      volume,
      videoId: playlist.currentItem?.videoId || null,
    };

    eventBus.emit({
      type: MEDIA_EVENT_TYPES.PLAYBACK_STATE,
      scope: 'spatial-widget',
      sourceWidgetId: widgetId,
      payload,
    });

    emitEvent?.(MEDIA_EVENT_TYPES.PLAYBACK_STATE, payload, widgetId);
  }

  function emitPlaylistUpdated() {
    eventBus.emit({
      type: MEDIA_EVENT_TYPES.PLAYLIST_UPDATED,
      scope: 'spatial-widget',
      sourceWidgetId: widgetId,
      payload: {
        count: playlist.playlist.length,
        items: playlist.playlist,
        currentIndex: playlist.currentIndex,
      },
    });

    emitEvent?.(MEDIA_EVENT_TYPES.PLAYLIST_UPDATED, {
      count: playlist.playlist.length,
      items: playlist.playlist,
    }, widgetId);
  }

  function emitControllerToggled(visible: boolean) {
    eventBus.emit({
      type: MEDIA_EVENT_TYPES.CONTROLLER_TOGGLED,
      scope: 'spatial-widget',
      sourceWidgetId: widgetId,
      payload: visible,
    });

    emitEvent?.(MEDIA_EVENT_TYPES.CONTROLLER_TOGGLED, visible, widgetId);
  }

  // =========================================
  // Callback Handlers
  // =========================================

  function handleVideoEnded() {
    // Play next video based on loop mode
    if (playlist.loopMode === 'one') {
      seek(0);
      play();
    } else {
      playlist.playNext();
    }
  }

  function handleVideoError(errorMsg: string) {
    console.warn('[MediaScreen3D] Video error:', errorMsg);
  }

  function handlePlaybackChange(playing: boolean) {
    emitPlaybackState();
  }

  function handleTimeUpdate(time: number, dur: number) {
    // Emit state periodically for sync
  }

  function handlePlaylistChange(items: PlaylistItem[]) {
    emitPlaylistUpdated();
  }

  function handleCurrentItemChange(item: PlaylistItem | null, index: number) {
    if (item) {
      // Set the video source based on type
      const sourceInfo = parseMediaSource(item.url);
      if (sourceInfo.type === 'youtube') {
        // For YouTube, we store the URL but playback happens via iframe
        // The MediaController handles actual YouTube playback
        setSource(null);
      } else {
        setSource(item.url, sourceInfo.type as 'video');
      }

      emitVideoChanged(item, index);
    } else {
      setSource(null);
      emitVideoChanged(null, -1);
    }
  }

  // =========================================
  // Control Handlers
  // =========================================

  const handlePowerPress = useCallback(() => {
    const newPower = !power;
    setPower(newPower);
    emitPowerChanged(newPower);

    if (newPower && playlist.currentItem) {
      play();
    } else {
      pause();
    }
  }, [power, playlist.currentItem, play, pause]);

  const handlePlayPause = useCallback(() => {
    if (!power) return;

    if (isPlaying) {
      pause();
    } else {
      // If no current item but playlist has items, start from beginning
      if (!playlist.currentItem && playlist.playlist.length > 0) {
        playlist.playIndex(0);
      }
      play();
    }

    emitPlaybackState();
  }, [power, isPlaying, playlist, play, pause]);

  const handleVolumeChange = useCallback((delta: number) => {
    const newVolume = Math.max(0, Math.min(100, volume + delta));
    setVolume(newVolume);
    setMediaVolume(newVolume);
    onVolumeChange?.(newVolume);
  }, [volume, setMediaVolume, onVolumeChange]);

  const handleToggleController = useCallback(() => {
    const newVisible = !controllerVisible;
    setControllerVisible(newVisible);
    emitControllerToggled(newVisible);
  }, [controllerVisible]);

  const handleSkip = useCallback((direction: 'next' | 'prev') => {
    if (direction === 'next') {
      playlist.playNext();
    } else {
      playlist.playPrev();
    }
  }, [playlist]);

  // Handle screen click for play/pause
  const handleScreenClick = useCallback(() => {
    if (!power) return;
    handlePlayPause();
  }, [power, handlePlayPause]);

  // =========================================
  // Render
  // =========================================

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
    >
      {/* Screen Frame (body, stand, bezel) */}
      <ScreenFrameModel
        scale={scale}
        aspectRatio={aspectRatio}
        power={power}
        enableGlow={enableGlow}
      />

      {/* Screen Display (video texture, loading, standby) */}
      <group onClick={handleScreenClick}>
        <ScreenDisplayModel
          scale={scale}
          aspectRatio={aspectRatio}
          power={power}
          videoTexture={videoTexture}
          isLoading={isLoading}
          showStandby={!playlist.currentItem}
          currentVideo={playlist.currentItem}
        />
      </group>

      {/* Screen Controls (power, playback, volume, controller toggle) */}
      <ScreenControlsModel
        scale={scale}
        power={power}
        volume={volume}
        isPlaying={isPlaying}
        controllerVisible={controllerVisible}
        onPowerPress={handlePowerPress}
        onPlayPause={handlePlayPause}
        onVolumeChange={handleVolumeChange}
        onToggleController={handleToggleController}
        onSkip={handleSkip}
      />
    </group>
  );
}

export default MediaScreen3D;
