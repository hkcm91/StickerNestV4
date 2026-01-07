/**
 * RetroTV3D - Main 3D Component
 *
 * A nostalgic 90s CRT television widget for StickerNest's 3D environment.
 * Features interactive controls, CRT shader effects, and EventBus
 * communication with YouTubePlaylistWidget.
 */

import { useRef, useState, useCallback, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

import { TVBodyModel } from './components/TVBodyModel';
import { TVScreenModel } from './components/TVScreenModel';
import { TVControlsModel } from './components/TVControlsModel';
import { useVideoTexture } from './hooks/useVideoTexture';
import { useSpatial3DContext } from '../../../../components/spatial/scene/Spatial3DContext';
import { useEventBus, useEventSubscription } from '../../../../hooks/useEventBus';
import {
  type RetroTV3DProps,
  type CRTEffects,
  type YouTubeVideoChangedPayload,
  type YouTubePlaybackStatePayload,
  DEFAULT_TV_STATE,
  CRT_EFFECT_DEFAULTS,
  TV_EVENT_TYPES,
} from './types';

export function RetroTV3D({
  position = [0, 1.2, -1.5],
  rotation = [0, 0, 0],
  scale = 1,
  initialPower = true,
  initialChannel = 1,
  initialVolume = 50,
  enableHaptics = true,
  enableSound = true,
  widgetId = 'retro-tv-3d',
  onPowerChange,
  onChannelChange,
  onVolumeChange,
}: RetroTV3DProps) {
  // Context and hooks
  const { emitEvent, canEdit, spatialMode } = useSpatial3DContext();
  const eventBus = useEventBus();

  // Group ref for potential grabbable behavior
  const groupRef = useRef<THREE.Group>(null);

  // State
  const [power, setPower] = useState(initialPower);
  const [channel, setChannel] = useState(initialChannel);
  const [volume, setVolume] = useState(initialVolume);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [videoTitle, setVideoTitle] = useState<string>('');
  const [showStatic, setShowStatic] = useState(true);
  const [crtEffects, setCrtEffects] = useState<CRTEffects>(CRT_EFFECT_DEFAULTS);

  // Video texture hook
  const {
    videoTexture,
    isLoading,
    isPlaying,
    play,
    pause,
    seek,
    setVolume: setVideoVolume,
  } = useVideoTexture(videoUrl, {
    autoPlay: true,
    loop: false,
    muted: volume === 0,
    volume: volume / 100,
    onEnded: handleVideoEnded,
    onError: handleVideoError,
  });

  // Update video volume when volume state changes
  useEffect(() => {
    setVideoVolume(volume);
  }, [volume, setVideoVolume]);

  // =========================================
  // EventBus Subscriptions
  // =========================================

  // Listen for video changes from YouTube widget
  useEventSubscription(TV_EVENT_TYPES.YOUTUBE_VIDEO_CHANGED, (event) => {
    const payload = event.payload as YouTubeVideoChangedPayload;

    if (payload?.videoId) {
      setVideoId(payload.videoId);
      setVideoTitle(payload.title || '');
      setShowStatic(false);

      // If URL provided, use it directly
      if (payload.url) {
        setVideoUrl(payload.url);
      }

      // Auto power on if off
      if (!power) {
        setPower(true);
        emitPowerChanged(true);
      }

      // Update channel to match playlist index
      if (typeof payload.index === 'number') {
        setChannel(payload.index + 1);
      }
    }
  });

  // Listen for playback state changes
  useEventSubscription(TV_EVENT_TYPES.YOUTUBE_PLAYBACK_STATE, (event) => {
    const payload = event.payload as YouTubePlaybackStatePayload;

    if (payload) {
      if (payload.playing && !isPlaying) {
        play();
      } else if (!payload.playing && isPlaying) {
        pause();
      }

      if (typeof payload.volume === 'number') {
        setVolume(payload.volume);
      }
    }
  });

  // =========================================
  // Event Emission Helpers
  // =========================================

  function emitPowerChanged(newPower: boolean) {
    eventBus.emit({
      type: TV_EVENT_TYPES.POWER_CHANGED,
      scope: 'spatial-widget',
      sourceWidgetId: widgetId,
      payload: { power: newPower, channel },
    });

    emitEvent?.(TV_EVENT_TYPES.POWER_CHANGED, { power: newPower, channel }, widgetId);
    onPowerChange?.(newPower);
  }

  function emitChannelChanged(newChannel: number, direction: 'next' | 'prev') {
    eventBus.emit({
      type: TV_EVENT_TYPES.CHANNEL_CHANGED,
      scope: 'spatial-widget',
      sourceWidgetId: widgetId,
      payload: { channel: newChannel, direction },
    });

    emitEvent?.(TV_EVENT_TYPES.CHANNEL_CHANGED, { channel: newChannel, direction }, widgetId);
    onChannelChange?.(newChannel);
  }

  function emitRequestVideo(action: 'play' | 'pause' | 'next' | 'prev' | 'seek', seekTime?: number) {
    eventBus.emit({
      type: TV_EVENT_TYPES.REQUEST_VIDEO,
      scope: 'spatial-widget',
      sourceWidgetId: widgetId,
      payload: { action, seekTime },
    });

    emitEvent?.(TV_EVENT_TYPES.REQUEST_VIDEO, { action, seekTime }, widgetId);
  }

  // =========================================
  // Control Handlers
  // =========================================

  const handlePowerPress = useCallback(() => {
    const newPower = !power;
    setPower(newPower);
    emitPowerChanged(newPower);

    if (newPower && videoUrl) {
      play();
    } else {
      pause();
    }
  }, [power, videoUrl, play, pause]);

  const handleChannelChange = useCallback((delta: number) => {
    const newChannel = Math.max(1, channel + delta);
    const direction = delta > 0 ? 'next' : 'prev';

    setChannel(newChannel);
    emitChannelChanged(newChannel, direction);

    // Request next/prev video from playlist
    emitRequestVideo(direction);

    // Show static briefly during channel change
    setShowStatic(true);
    setTimeout(() => setShowStatic(false), 300);
  }, [channel]);

  const handleVolumeChange = useCallback((delta: number) => {
    const newVolume = Math.max(0, Math.min(100, volume + delta * 10));
    setVolume(newVolume);
    setVideoVolume(newVolume);
    onVolumeChange?.(newVolume);
  }, [volume, setVideoVolume, onVolumeChange]);

  // =========================================
  // Video Event Handlers
  // =========================================

  function handleVideoEnded() {
    // Request next video from playlist
    emitRequestVideo('next');
  }

  function handleVideoError(error: string) {
    console.warn('[RetroTV3D] Video error:', error);
    setShowStatic(true);
  }

  // =========================================
  // Screen click handler (play/pause toggle)
  // =========================================

  const handleScreenClick = useCallback(() => {
    if (!power) return;

    if (isPlaying) {
      pause();
      emitRequestVideo('pause');
    } else {
      play();
      emitRequestVideo('play');
    }
  }, [power, isPlaying, play, pause]);

  // =========================================
  // Render
  // =========================================

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
    >
      {/* TV Body - Boxy 90s CRT case */}
      <TVBodyModel scale={scale} />

      {/* Screen with video texture and CRT shader */}
      <group onClick={handleScreenClick}>
        <TVScreenModel
          scale={scale}
          power={power}
          videoTexture={videoTexture}
          effects={crtEffects}
          channel={channel}
          isLoading={isLoading}
          showStatic={showStatic || !videoUrl}
        />
      </group>

      {/* Interactive controls */}
      <TVControlsModel
        scale={scale}
        power={power}
        channel={channel}
        volume={volume}
        onPowerPress={handlePowerPress}
        onChannelChange={handleChannelChange}
        onVolumeChange={handleVolumeChange}
      />
    </group>
  );
}

export default RetroTV3D;
