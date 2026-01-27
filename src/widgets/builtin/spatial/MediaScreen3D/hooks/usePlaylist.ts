/**
 * usePlaylist Hook
 *
 * Manages playlist state for the MediaScreen3D widget.
 * Handles adding/removing videos, playback order, loop modes,
 * shuffle, and playlist persistence.
 */

import { useState, useCallback, useMemo } from 'react';
import {
  type PlaylistItem,
  type Playlist,
  type UsePlaylistResult,
  generateId,
  parseMediaSource,
  getYouTubeThumbnail,
  extractYouTubeVideoId,
} from '../types';

interface UsePlaylistOptions {
  /** Initial playlist items */
  initialItems?: PlaylistItem[];
  /** Initial loop mode */
  initialLoopMode?: 'none' | 'one' | 'all';
  /** Initial shuffle state */
  initialShuffle?: boolean;
  /** Saved playlists from storage */
  savedPlaylists?: Playlist[];
  /** Callback when playlist changes */
  onPlaylistChange?: (items: PlaylistItem[]) => void;
  /** Callback when current item changes */
  onCurrentItemChange?: (item: PlaylistItem | null, index: number) => void;
}

export function usePlaylist(options: UsePlaylistOptions = {}): UsePlaylistResult {
  const {
    initialItems = [],
    initialLoopMode = 'none',
    initialShuffle = false,
    savedPlaylists: initialSavedPlaylists = [],
    onPlaylistChange,
    onCurrentItemChange,
  } = options;

  const [playlist, setPlaylist] = useState<PlaylistItem[]>(initialItems);
  const [currentIndex, setCurrentIndex] = useState<number>(initialItems.length > 0 ? 0 : -1);
  const [loopMode, setLoopModeState] = useState<'none' | 'one' | 'all'>(initialLoopMode);
  const [shuffleEnabled, setShuffleEnabled] = useState(initialShuffle);
  const [savedPlaylists, setSavedPlaylists] = useState<Playlist[]>(initialSavedPlaylists);
  const [shuffleOrder, setShuffleOrder] = useState<number[]>([]);

  // Current item derived from state
  const currentItem = useMemo(() => {
    if (currentIndex >= 0 && currentIndex < playlist.length) {
      return playlist[currentIndex];
    }
    return null;
  }, [playlist, currentIndex]);

  // Update playlist and notify
  const updatePlaylist = useCallback((newItems: PlaylistItem[]) => {
    setPlaylist(newItems);
    onPlaylistChange?.(newItems);
  }, [onPlaylistChange]);

  // Update current index and notify
  const updateCurrentIndex = useCallback((index: number) => {
    setCurrentIndex(index);
    const item = index >= 0 && index < playlist.length ? playlist[index] : null;
    onCurrentItemChange?.(item, index);
  }, [playlist, onCurrentItemChange]);

  // Fetch video info from YouTube oEmbed API
  const fetchYouTubeInfo = useCallback(async (videoId: string): Promise<{ title: string; channel: string }> => {
    try {
      const response = await fetch(
        `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
      );
      if (response.ok) {
        const data = await response.json();
        return {
          title: data.title || 'YouTube Video',
          channel: data.author_name || 'Unknown',
        };
      }
    } catch (e) {
      // Ignore fetch errors
    }
    return {
      title: 'YouTube Video',
      channel: 'Unknown',
    };
  }, []);

  // Add a single item
  const addItem = useCallback((item: Omit<PlaylistItem, 'id' | 'addedAt'>) => {
    const newItem: PlaylistItem = {
      ...item,
      id: generateId(),
      addedAt: new Date().toISOString(),
    };

    const newPlaylist = [...playlist, newItem];
    updatePlaylist(newPlaylist);

    // If first item, start playing it
    if (playlist.length === 0) {
      updateCurrentIndex(0);
    }

    // Update shuffle order
    if (shuffleEnabled) {
      setShuffleOrder(prev => [...prev, newPlaylist.length - 1]);
    }
  }, [playlist, shuffleEnabled, updatePlaylist, updateCurrentIndex]);

  // Add from URL (with auto-detection)
  const addUrl = useCallback(async (url: string): Promise<boolean> => {
    const sourceInfo = parseMediaSource(url);

    if (sourceInfo.type === 'unknown') {
      return false;
    }

    // Check for duplicates
    const isDuplicate = playlist.some(item => {
      if (sourceInfo.type === 'youtube' && item.type === 'youtube') {
        return item.videoId === sourceInfo.videoId;
      }
      return item.url === url;
    });

    if (isDuplicate) {
      return false;
    }

    let title = 'Video';
    let channel: string | undefined;
    let thumbnail: string | undefined;

    if (sourceInfo.type === 'youtube' && sourceInfo.videoId) {
      const info = await fetchYouTubeInfo(sourceInfo.videoId);
      title = info.title;
      channel = info.channel;
      thumbnail = getYouTubeThumbnail(sourceInfo.videoId, 'mq');
    } else {
      // For direct videos, use filename as title
      const urlParts = url.split('/');
      const filename = urlParts[urlParts.length - 1].split('?')[0];
      title = filename || 'Video';
    }

    addItem({
      type: sourceInfo.type === 'youtube' ? 'youtube' : sourceInfo.type === 'stream' ? 'stream' : 'video',
      url: url,
      videoId: sourceInfo.videoId,
      title,
      channel,
      thumbnail,
    });

    return true;
  }, [playlist, addItem, fetchYouTubeInfo]);

  // Remove item by ID
  const removeItem = useCallback((id: string) => {
    const index = playlist.findIndex(item => item.id === id);
    if (index === -1) return;

    const newPlaylist = playlist.filter(item => item.id !== id);
    updatePlaylist(newPlaylist);

    // Adjust current index
    if (index === currentIndex) {
      // Current item was removed
      if (newPlaylist.length === 0) {
        updateCurrentIndex(-1);
      } else if (index >= newPlaylist.length) {
        updateCurrentIndex(newPlaylist.length - 1);
      } else {
        // Stay at same index (which is now next item)
        onCurrentItemChange?.(newPlaylist[index], index);
      }
    } else if (index < currentIndex) {
      // Item before current was removed
      updateCurrentIndex(currentIndex - 1);
    }

    // Update shuffle order
    if (shuffleEnabled) {
      setShuffleOrder(prev =>
        prev
          .filter(i => i !== index)
          .map(i => (i > index ? i - 1 : i))
      );
    }
  }, [playlist, currentIndex, shuffleEnabled, updatePlaylist, updateCurrentIndex, onCurrentItemChange]);

  // Clear playlist
  const clearPlaylist = useCallback(() => {
    updatePlaylist([]);
    updateCurrentIndex(-1);
    setShuffleOrder([]);
  }, [updatePlaylist, updateCurrentIndex]);

  // Play specific index
  const playIndex = useCallback((index: number) => {
    if (index >= 0 && index < playlist.length) {
      updateCurrentIndex(index);
    }
  }, [playlist.length, updateCurrentIndex]);

  // Generate shuffle order
  const generateShuffleOrder = useCallback(() => {
    const order = Array.from({ length: playlist.length }, (_, i) => i);
    // Fisher-Yates shuffle
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    // Move current index to front if exists
    if (currentIndex >= 0) {
      const currentPos = order.indexOf(currentIndex);
      if (currentPos > 0) {
        order.splice(currentPos, 1);
        order.unshift(currentIndex);
      }
    }
    return order;
  }, [playlist.length, currentIndex]);

  // Get next index based on shuffle/loop state
  const getNextIndex = useCallback((): number => {
    if (playlist.length === 0) return -1;
    if (playlist.length === 1) {
      return loopMode === 'none' ? -1 : 0;
    }

    if (shuffleEnabled && shuffleOrder.length > 0) {
      const currentShufflePos = shuffleOrder.indexOf(currentIndex);
      if (currentShufflePos < shuffleOrder.length - 1) {
        return shuffleOrder[currentShufflePos + 1];
      }
      // End of shuffle order
      if (loopMode === 'all') {
        const newOrder = generateShuffleOrder();
        setShuffleOrder(newOrder);
        return newOrder[0];
      }
      return -1;
    }

    // Normal sequential playback
    if (currentIndex < playlist.length - 1) {
      return currentIndex + 1;
    }

    // At end of playlist
    if (loopMode === 'all') {
      return 0;
    }
    return -1;
  }, [playlist.length, currentIndex, shuffleEnabled, shuffleOrder, loopMode, generateShuffleOrder]);

  // Get previous index
  const getPrevIndex = useCallback((): number => {
    if (playlist.length === 0) return -1;
    if (playlist.length === 1) return 0;

    if (shuffleEnabled && shuffleOrder.length > 0) {
      const currentShufflePos = shuffleOrder.indexOf(currentIndex);
      if (currentShufflePos > 0) {
        return shuffleOrder[currentShufflePos - 1];
      }
      // At start of shuffle order
      if (loopMode === 'all') {
        return shuffleOrder[shuffleOrder.length - 1];
      }
      return currentIndex;
    }

    // Normal sequential playback
    if (currentIndex > 0) {
      return currentIndex - 1;
    }

    // At start of playlist
    if (loopMode === 'all') {
      return playlist.length - 1;
    }
    return 0;
  }, [playlist.length, currentIndex, shuffleEnabled, shuffleOrder, loopMode]);

  // Play next
  const playNext = useCallback(() => {
    if (loopMode === 'one') {
      // Just restart current
      onCurrentItemChange?.(currentItem, currentIndex);
      return;
    }

    const nextIndex = getNextIndex();
    if (nextIndex >= 0) {
      updateCurrentIndex(nextIndex);
    }
  }, [loopMode, currentItem, currentIndex, getNextIndex, updateCurrentIndex, onCurrentItemChange]);

  // Play previous
  const playPrev = useCallback(() => {
    const prevIndex = getPrevIndex();
    updateCurrentIndex(prevIndex);
  }, [getPrevIndex, updateCurrentIndex]);

  // Set loop mode
  const setLoopMode = useCallback((mode: 'none' | 'one' | 'all') => {
    setLoopModeState(mode);
  }, []);

  // Toggle shuffle
  const toggleShuffle = useCallback(() => {
    setShuffleEnabled(prev => {
      const newValue = !prev;
      if (newValue) {
        setShuffleOrder(generateShuffleOrder());
      } else {
        setShuffleOrder([]);
      }
      return newValue;
    });
  }, [generateShuffleOrder]);

  // Shuffle playlist (reorder items)
  const shuffle = useCallback(() => {
    if (playlist.length < 2) return;

    const newPlaylist = [...playlist];
    // Fisher-Yates shuffle
    for (let i = newPlaylist.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newPlaylist[i], newPlaylist[j]] = [newPlaylist[j], newPlaylist[i]];
    }

    updatePlaylist(newPlaylist);

    // Find new index of current item
    if (currentItem) {
      const newIndex = newPlaylist.findIndex(item => item.id === currentItem.id);
      if (newIndex >= 0) {
        setCurrentIndex(newIndex);
      }
    }
  }, [playlist, currentItem, updatePlaylist]);

  // Save current playlist
  const savePlaylist = useCallback((name: string): Playlist => {
    const newPlaylist: Playlist = {
      id: generateId(),
      name,
      items: [...playlist],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setSavedPlaylists(prev => [...prev, newPlaylist]);
    return newPlaylist;
  }, [playlist]);

  // Load a saved playlist
  const loadPlaylist = useCallback((savedPlaylist: Playlist) => {
    updatePlaylist([...savedPlaylist.items]);
    updateCurrentIndex(savedPlaylist.items.length > 0 ? 0 : -1);
    if (shuffleEnabled) {
      setShuffleOrder(generateShuffleOrder());
    }
  }, [shuffleEnabled, generateShuffleOrder, updatePlaylist, updateCurrentIndex]);

  // Delete a saved playlist
  const deleteSavedPlaylist = useCallback((id: string) => {
    setSavedPlaylists(prev => prev.filter(p => p.id !== id));
  }, []);

  // Move item within playlist
  const moveItem = useCallback((fromIndex: number, toIndex: number) => {
    if (
      fromIndex < 0 ||
      fromIndex >= playlist.length ||
      toIndex < 0 ||
      toIndex >= playlist.length ||
      fromIndex === toIndex
    ) {
      return;
    }

    const newPlaylist = [...playlist];
    const [removed] = newPlaylist.splice(fromIndex, 1);
    newPlaylist.splice(toIndex, 0, removed);

    updatePlaylist(newPlaylist);

    // Update current index if affected
    if (fromIndex === currentIndex) {
      setCurrentIndex(toIndex);
    } else if (fromIndex < currentIndex && toIndex >= currentIndex) {
      setCurrentIndex(currentIndex - 1);
    } else if (fromIndex > currentIndex && toIndex <= currentIndex) {
      setCurrentIndex(currentIndex + 1);
    }
  }, [playlist, currentIndex, updatePlaylist]);

  return {
    playlist,
    currentIndex,
    currentItem,
    loopMode,
    shuffleEnabled,
    savedPlaylists,
    addItem,
    addUrl,
    removeItem,
    clearPlaylist,
    playIndex,
    playNext,
    playPrev,
    setLoopMode,
    toggleShuffle,
    shuffle,
    savePlaylist,
    loadPlaylist,
    deleteSavedPlaylist,
    moveItem,
  };
}

export default usePlaylist;
