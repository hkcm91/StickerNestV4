/**
 * useMediaTexture Hook
 *
 * Manages video element and Three.js VideoTexture for the MediaScreen3D display.
 * Handles video loading, playback controls, and texture updates.
 * Supports both direct video URLs and YouTube content.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { UseMediaTextureResult } from '../types';

interface UseMediaTextureOptions {
  /** Auto-play when video loads */
  autoPlay?: boolean;
  /** Loop the video */
  loop?: boolean;
  /** Initial muted state */
  muted?: boolean;
  /** Initial volume (0-1) */
  volume?: number;
  /** Callback when video ends */
  onEnded?: () => void;
  /** Callback when video errors */
  onError?: (error: string) => void;
  /** Callback when playback state changes */
  onPlaybackChange?: (playing: boolean) => void;
  /** Callback when time updates */
  onTimeUpdate?: (currentTime: number, duration: number) => void;
}

export function useMediaTexture(
  initialUrl: string | null = null,
  options: UseMediaTextureOptions = {}
): UseMediaTextureResult {
  const {
    autoPlay = true,
    loop = false,
    muted = false,
    volume = 0.5,
    onEnded,
    onError,
    onPlaybackChange,
    onTimeUpdate,
  } = options;

  const [videoTexture, setVideoTexture] = useState<THREE.VideoTexture | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [currentUrl, setCurrentUrl] = useState<string | null>(initialUrl);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const textureRef = useRef<THREE.VideoTexture | null>(null);
  const timeUpdateIntervalRef = useRef<number | null>(null);

  // Clean up video element and texture
  const cleanup = useCallback(() => {
    if (timeUpdateIntervalRef.current) {
      clearInterval(timeUpdateIntervalRef.current);
      timeUpdateIntervalRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.src = '';
      videoRef.current.load();
      videoRef.current = null;
    }

    if (textureRef.current) {
      textureRef.current.dispose();
      textureRef.current = null;
    }

    setVideoTexture(null);
  }, []);

  // Set video source
  const setSource = useCallback((url: string | null, type?: 'video' | 'youtube') => {
    cleanup();
    setError(null);
    setCurrentTime(0);
    setDuration(0);

    if (!url) {
      setCurrentUrl(null);
      setIsLoading(false);
      setIsPlaying(false);
      return;
    }

    // Handle YouTube - for now we just store the URL
    // The actual playback is handled by the YouTube iframe in the controller
    // But we can display a placeholder or use a proxy service
    if (type === 'youtube' || url.includes('youtube.com') || url.includes('youtu.be')) {
      // YouTube videos can't be played directly as video textures due to CORS
      // Store URL for reference, actual playback handled via iframe
      setCurrentUrl(url);
      setIsLoading(false);
      return;
    }

    setCurrentUrl(url);
    setIsLoading(true);

    // Create video element for direct video URLs
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.playsInline = true;
    video.muted = muted;
    video.loop = loop;
    video.volume = volume;
    video.preload = 'metadata';

    const handleCanPlay = () => {
      setIsLoading(false);
      setDuration(video.duration || 0);

      // Create Three.js texture
      const texture = new THREE.VideoTexture(video);
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.format = THREE.RGBAFormat;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false;

      textureRef.current = texture;
      setVideoTexture(texture);

      if (autoPlay) {
        video.play().catch((err) => {
          console.warn('[useMediaTexture] Auto-play blocked:', err);
          // Try muted autoplay
          video.muted = true;
          video.play().catch(() => {
            setError('Autoplay blocked. Click to play.');
          });
        });
      }
    };

    const handlePlay = () => {
      setIsPlaying(true);
      onPlaybackChange?.(true);
      startTimeUpdates();
    };

    const handlePause = () => {
      setIsPlaying(false);
      onPlaybackChange?.(false);
      stopTimeUpdates();
    };

    const handleEnded = () => {
      setIsPlaying(false);
      onPlaybackChange?.(false);
      stopTimeUpdates();
      onEnded?.();
    };

    const handleError = () => {
      const errorMsg = video.error?.message || 'Failed to load video';
      setError(errorMsg);
      setIsLoading(false);
      onError?.(errorMsg);
    };

    const handleLoadedMetadata = () => {
      setDuration(video.duration || 0);
    };

    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);
    video.addEventListener('loadedmetadata', handleLoadedMetadata);

    video.src = url;
    video.load();
    videoRef.current = video;

    // Cleanup function for this specific load
    return () => {
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
    };
  }, [autoPlay, loop, muted, volume, onEnded, onError, onPlaybackChange, cleanup]);

  // Time update handling
  const startTimeUpdates = useCallback(() => {
    if (timeUpdateIntervalRef.current) return;

    timeUpdateIntervalRef.current = window.setInterval(() => {
      if (videoRef.current) {
        const time = videoRef.current.currentTime;
        const dur = videoRef.current.duration || 0;
        setCurrentTime(time);
        setDuration(dur);
        onTimeUpdate?.(time, dur);
      }
    }, 250);
  }, [onTimeUpdate]);

  const stopTimeUpdates = useCallback(() => {
    if (timeUpdateIntervalRef.current) {
      clearInterval(timeUpdateIntervalRef.current);
      timeUpdateIntervalRef.current = null;
    }
  }, []);

  // Update texture each frame
  useFrame(() => {
    if (textureRef.current && videoRef.current && !videoRef.current.paused) {
      textureRef.current.needsUpdate = true;
    }
  });

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  // Playback controls
  const play = useCallback(async () => {
    if (videoRef.current) {
      try {
        await videoRef.current.play();
      } catch (err) {
        console.warn('[useMediaTexture] Play failed:', err);
        // Try muted play
        if (videoRef.current) {
          videoRef.current.muted = true;
          await videoRef.current.play().catch(() => {
            setError('Playback failed. Please try again.');
          });
        }
      }
    }
  }, []);

  const pause = useCallback(() => {
    if (videoRef.current) {
      videoRef.current.pause();
    }
  }, []);

  const seek = useCallback((time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = Math.max(0, Math.min(time, videoRef.current.duration || 0));
      setCurrentTime(videoRef.current.currentTime);
    }
  }, []);

  const setVolume = useCallback((newVolume: number) => {
    if (videoRef.current) {
      const normalizedVolume = Math.max(0, Math.min(1, newVolume / 100));
      videoRef.current.volume = normalizedVolume;
      videoRef.current.muted = normalizedVolume === 0;
    }
  }, []);

  return {
    videoTexture,
    videoElement: videoRef.current,
    isLoading,
    isPlaying,
    currentTime,
    duration,
    error,
    play,
    pause,
    seek,
    setVolume,
    setSource,
  };
}

export default useMediaTexture;
