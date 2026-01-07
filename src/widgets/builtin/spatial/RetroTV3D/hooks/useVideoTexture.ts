/**
 * useVideoTexture Hook
 *
 * Manages video element and Three.js VideoTexture for the RetroTV3D screen.
 * Handles video loading, playback controls, and texture updates.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { UseVideoTextureResult } from '../types';

interface UseVideoTextureOptions {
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
}

export function useVideoTexture(
  videoUrl: string | null,
  options: UseVideoTextureOptions = {}
): UseVideoTextureResult {
  const {
    autoPlay = true,
    loop = false,
    muted = false,
    volume = 0.5,
    onEnded,
    onError,
  } = options;

  const [videoTexture, setVideoTexture] = useState<THREE.VideoTexture | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const textureRef = useRef<THREE.VideoTexture | null>(null);

  // Create or update video element when URL changes
  useEffect(() => {
    // Clean up previous video
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.src = '';
      videoRef.current.load();
    }

    if (textureRef.current) {
      textureRef.current.dispose();
      textureRef.current = null;
    }

    setVideoTexture(null);
    setError(null);

    if (!videoUrl) {
      setIsLoading(false);
      setIsPlaying(false);
      return;
    }

    setIsLoading(true);

    // Create new video element
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.playsInline = true;
    video.muted = muted;
    video.loop = loop;
    video.volume = volume;

    // Event handlers
    const handleCanPlay = () => {
      setIsLoading(false);

      // Create texture
      const texture = new THREE.VideoTexture(video);
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.format = THREE.RGBAFormat;
      texture.colorSpace = THREE.SRGBColorSpace;

      textureRef.current = texture;
      setVideoTexture(texture);

      if (autoPlay) {
        video.play().catch((err) => {
          console.warn('Auto-play blocked:', err);
          // Try muted autoplay
          video.muted = true;
          video.play().catch(() => {});
        });
      }
    };

    const handlePlay = () => {
      setIsPlaying(true);
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      onEnded?.();
    };

    const handleError = () => {
      const errorMsg = video.error?.message || 'Failed to load video';
      setError(errorMsg);
      setIsLoading(false);
      onError?.(errorMsg);
    };

    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('ended', handleEnded);
    video.addEventListener('error', handleError);

    // Set source and load
    video.src = videoUrl;
    video.load();

    videoRef.current = video;

    // Cleanup
    return () => {
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('ended', handleEnded);
      video.removeEventListener('error', handleError);

      video.pause();
      video.src = '';
      video.load();

      if (textureRef.current) {
        textureRef.current.dispose();
      }
    };
  }, [videoUrl, autoPlay, loop, muted, onEnded, onError]);

  // Update texture each frame to ensure video plays
  useFrame(() => {
    if (textureRef.current && videoRef.current && !videoRef.current.paused) {
      textureRef.current.needsUpdate = true;
    }
  });

  // Playback controls
  const play = useCallback(async () => {
    if (videoRef.current) {
      try {
        await videoRef.current.play();
      } catch (err) {
        console.warn('Play failed:', err);
        // Try muted play
        if (videoRef.current) {
          videoRef.current.muted = true;
          await videoRef.current.play().catch(() => {});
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
      videoRef.current.currentTime = time;
    }
  }, []);

  const setVolume = useCallback((newVolume: number) => {
    if (videoRef.current) {
      videoRef.current.volume = Math.max(0, Math.min(1, newVolume / 100));
      videoRef.current.muted = newVolume === 0;
    }
  }, []);

  return {
    videoTexture,
    videoElement: videoRef.current,
    isLoading,
    isPlaying,
    error,
    play,
    pause,
    seek,
    setVolume,
  };
}

/**
 * Hook to create a video texture from a YouTube embed URL
 * Note: YouTube embeds don't provide direct video access,
 * so this is primarily for handling video URLs that the
 * YouTubePlaylistWidget provides
 */
export function useYouTubeTexture(
  videoId: string | null,
  options: UseVideoTextureOptions = {}
): UseVideoTextureResult & { embedUrl: string | null } {
  // YouTube IFrame API doesn't allow direct video texture access
  // This hook would need to work with the YouTubePlaylistWidget
  // which handles actual playback and just sends timing info

  // For now, return a placeholder that shows static
  const result = useVideoTexture(null, options);

  const embedUrl = videoId
    ? `https://www.youtube.com/embed/${videoId}?enablejsapi=1&origin=${window.location.origin}`
    : null;

  return {
    ...result,
    embedUrl,
  };
}

export default useVideoTexture;
