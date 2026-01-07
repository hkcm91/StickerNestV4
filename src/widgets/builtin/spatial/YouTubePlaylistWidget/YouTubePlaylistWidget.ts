/**
 * StickerNest - YouTube Playlist Controller Widget
 *
 * A floating 2D panel for YouTube playlist management.
 * Add videos by URL, create playlists, control playback.
 * Broadcasts current video to connected RetroTV3D widgets via EventBus.
 */

import type { WidgetManifest } from '../../../../types/manifest';
import type { BuiltinWidget } from '../../index';
import { YouTubePlaylistWidgetManifest } from './manifest';

export const YouTubePlaylistWidgetHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      background: var(--sn-bg-primary, #0f0f19);
      color: var(--sn-text-primary, #e2e8f0);
      border-radius: 12px;
      overflow: hidden;
    }

    /* Header */
    .header {
      padding: 12px 16px;
      background: linear-gradient(135deg, #ff0000 0%, #cc0000 100%);
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    .header-icon {
      font-size: 20px;
      width: 28px;
      height: 28px;
      background: white;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .header-title {
      font-size: 16px;
      font-weight: 600;
      color: white;
      flex: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .video-count {
      font-size: 12px;
      background: rgba(255,255,255,0.2);
      padding: 4px 8px;
      border-radius: 12px;
      color: white;
    }
    .visibility-btn {
      background: rgba(255,255,255,0.2);
      border: none;
      border-radius: 4px;
      padding: 4px 8px;
      color: white;
      cursor: pointer;
      font-size: 12px;
    }
    .visibility-btn:hover {
      background: rgba(255,255,255,0.3);
    }

    /* Now Playing Section */
    .now-playing {
      padding: 12px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border-bottom: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      flex-shrink: 0;
    }
    .now-playing-label {
      font-size: 10px;
      text-transform: uppercase;
      color: var(--sn-text-secondary, #94a3b8);
      margin-bottom: 6px;
      letter-spacing: 0.5px;
    }
    .now-playing-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--sn-text-primary, #e2e8f0);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-bottom: 8px;
    }
    .playback-controls {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .play-btn {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: #ff0000;
      border: none;
      color: white;
      font-size: 16px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }
    .play-btn:hover {
      background: #cc0000;
      transform: scale(1.05);
    }
    .skip-btn {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: var(--sn-bg-tertiary, #252538);
      border: none;
      color: var(--sn-text-primary, #e2e8f0);
      font-size: 12px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .skip-btn:hover {
      background: var(--sn-bg-primary, #0f0f19);
    }
    .progress-container {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .progress-bar {
      flex: 1;
      height: 4px;
      background: var(--sn-bg-tertiary, #252538);
      border-radius: 2px;
      overflow: hidden;
      cursor: pointer;
    }
    .progress-fill {
      height: 100%;
      background: #ff0000;
      width: 0%;
      transition: width 0.1s;
    }
    .time-display {
      font-size: 11px;
      color: var(--sn-text-secondary, #94a3b8);
      min-width: 80px;
      text-align: right;
    }
    .volume-control {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .volume-btn {
      background: none;
      border: none;
      color: var(--sn-text-secondary, #94a3b8);
      cursor: pointer;
      font-size: 14px;
    }
    .volume-slider {
      width: 60px;
      height: 4px;
      -webkit-appearance: none;
      background: var(--sn-bg-tertiary, #252538);
      border-radius: 2px;
      outline: none;
    }
    .volume-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 12px;
      height: 12px;
      background: #ff0000;
      border-radius: 50%;
      cursor: pointer;
    }

    /* Input Section */
    .input-section {
      padding: 12px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border-bottom: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      flex-shrink: 0;
    }
    .input-row {
      display: flex;
      gap: 8px;
    }
    .url-input {
      flex: 1;
      padding: 10px 12px;
      border: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.3));
      border-radius: 8px;
      background: var(--sn-bg-tertiary, #252538);
      color: var(--sn-text-primary, #e2e8f0);
      font-size: 13px;
      outline: none;
      transition: border-color 0.2s;
    }
    .url-input:focus {
      border-color: #ff0000;
    }
    .url-input::placeholder {
      color: var(--sn-text-secondary, #94a3b8);
    }
    .add-btn {
      padding: 10px 16px;
      background: #ff0000;
      border: none;
      border-radius: 8px;
      color: white;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
      font-size: 13px;
    }
    .add-btn:hover {
      background: #cc0000;
      transform: translateY(-1px);
    }

    /* Toolbar */
    .toolbar {
      display: flex;
      gap: 6px;
      padding: 8px 12px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border-bottom: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      flex-shrink: 0;
    }
    .toolbar-btn {
      padding: 6px 10px;
      background: var(--sn-bg-tertiary, #252538);
      border: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      border-radius: 6px;
      color: var(--sn-text-secondary, #94a3b8);
      font-size: 11px;
      cursor: pointer;
      transition: all 0.2s;
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .toolbar-btn:hover {
      background: var(--sn-bg-primary, #0f0f19);
      color: var(--sn-text-primary, #e2e8f0);
      border-color: #ff0000;
    }
    .toolbar-btn.danger:hover {
      border-color: var(--sn-error, #ef4444);
      color: var(--sn-error, #ef4444);
    }

    /* Video List */
    .video-list {
      flex: 1;
      overflow-y: auto;
      padding: 8px;
    }
    .video-list::-webkit-scrollbar {
      width: 6px;
    }
    .video-list::-webkit-scrollbar-track {
      background: var(--sn-bg-secondary, #1a1a2e);
    }
    .video-list::-webkit-scrollbar-thumb {
      background: var(--sn-border-primary, rgba(139, 92, 246, 0.3));
      border-radius: 3px;
    }

    .video-item {
      display: flex;
      gap: 10px;
      padding: 10px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border-radius: 8px;
      margin-bottom: 8px;
      cursor: pointer;
      transition: all 0.2s;
      border: 1px solid transparent;
    }
    .video-item:hover {
      background: var(--sn-bg-tertiary, #252538);
      border-color: var(--sn-border-primary, rgba(139, 92, 246, 0.3));
    }
    .video-item.playing {
      border-color: #ff0000;
      background: rgba(255, 0, 0, 0.1);
    }

    .video-thumbnail {
      width: 80px;
      height: 45px;
      background: var(--sn-bg-tertiary, #252538);
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      flex-shrink: 0;
      overflow: hidden;
      position: relative;
    }
    .video-thumbnail img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .video-duration {
      position: absolute;
      bottom: 2px;
      right: 2px;
      background: rgba(0,0,0,0.8);
      color: white;
      font-size: 10px;
      padding: 1px 4px;
      border-radius: 2px;
    }

    .video-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .video-title {
      font-size: 13px;
      font-weight: 500;
      color: var(--sn-text-primary, #e2e8f0);
      margin-bottom: 2px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .video-channel {
      font-size: 11px;
      color: var(--sn-text-secondary, #94a3b8);
    }

    .video-actions {
      display: flex;
      gap: 4px;
      align-items: center;
    }
    .video-action-btn {
      width: 24px;
      height: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--sn-bg-tertiary, #252538);
      border: none;
      border-radius: 4px;
      color: var(--sn-text-secondary, #94a3b8);
      cursor: pointer;
      transition: all 0.2s;
      font-size: 12px;
    }
    .video-action-btn:hover {
      color: var(--sn-text-primary, #e2e8f0);
      background: var(--sn-bg-primary, #0f0f19);
    }
    .video-action-btn.delete:hover {
      color: var(--sn-error, #ef4444);
    }

    /* Empty State */
    .empty-state {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 32px;
      text-align: center;
    }
    .empty-icon {
      font-size: 48px;
      margin-bottom: 16px;
      opacity: 0.5;
    }
    .empty-text {
      font-size: 14px;
      color: var(--sn-text-secondary, #94a3b8);
      margin-bottom: 8px;
    }
    .empty-hint {
      font-size: 12px;
      color: var(--sn-text-secondary, #94a3b8);
      opacity: 0.7;
    }

    /* Toast */
    .toast {
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%) translateY(100px);
      background: var(--sn-bg-tertiary, #252538);
      color: var(--sn-text-primary, #e2e8f0);
      padding: 10px 20px;
      border-radius: 8px;
      font-size: 13px;
      opacity: 0;
      transition: all 0.3s;
      z-index: 1001;
      border: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.3));
    }
    .toast.visible {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }
    .toast.success { border-color: var(--sn-success, #22c55e); }
    .toast.error { border-color: var(--sn-error, #ef4444); }

    /* Hidden YouTube Player */
    #youtubePlayer {
      position: absolute;
      top: -9999px;
      left: -9999px;
      width: 1px;
      height: 1px;
      opacity: 0;
      pointer-events: none;
    }
  </style>
</head>
<body>
  <div class="container" id="container">
    <div class="header">
      <div class="header-icon">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="#ff0000">
          <path d="M23.5 6.2c-.3-1-1-1.8-2-2.1C19.6 3.5 12 3.5 12 3.5s-7.6 0-9.5.6c-1 .3-1.8 1.1-2 2.1C0 8.1 0 12 0 12s0 3.9.5 5.8c.3 1 1 1.8 2 2.1 1.9.6 9.5.6 9.5.6s7.6 0 9.5-.6c1-.3 1.8-1.1 2-2.1.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.5 15.5v-7l6.5 3.5-6.5 3.5z"/>
        </svg>
      </div>
      <span class="header-title" id="playlistName">YouTube Playlist</span>
      <span class="video-count" id="videoCount">0 videos</span>
    </div>

    <div class="now-playing" id="nowPlaying">
      <div class="now-playing-label">NOW PLAYING</div>
      <div class="now-playing-title" id="nowPlayingTitle">No video selected</div>
      <div class="playback-controls">
        <button class="skip-btn" id="prevBtn" title="Previous">⏮</button>
        <button class="play-btn" id="playBtn" title="Play/Pause">▶</button>
        <button class="skip-btn" id="nextBtn" title="Next">⏭</button>
        <div class="progress-container">
          <div class="progress-bar" id="progressBar">
            <div class="progress-fill" id="progressFill"></div>
          </div>
          <div class="time-display" id="timeDisplay">0:00 / 0:00</div>
        </div>
        <div class="volume-control">
          <button class="volume-btn" id="muteBtn">🔊</button>
          <input type="range" class="volume-slider" id="volumeSlider" min="0" max="100" value="50" />
        </div>
      </div>
    </div>

    <div class="input-section">
      <div class="input-row">
        <input type="text" class="url-input" id="urlInput" placeholder="Paste YouTube video or playlist URL..." />
        <button class="add-btn" id="addBtn">Add</button>
      </div>
    </div>

    <div class="toolbar">
      <button class="toolbar-btn" id="shuffleBtn">🔀 Shuffle</button>
      <button class="toolbar-btn" id="loopBtn">🔁 Loop</button>
      <button class="toolbar-btn danger" id="clearBtn">🗑️ Clear</button>
    </div>

    <div class="video-list" id="videoList">
      <div class="empty-state" id="emptyState">
        <div class="empty-icon">📺</div>
        <div class="empty-text">No videos yet</div>
        <div class="empty-hint">Paste a YouTube URL above to add videos</div>
      </div>
    </div>
  </div>

  <!-- Hidden YouTube Player -->
  <div id="youtubePlayer"></div>

  <!-- Toast -->
  <div class="toast" id="toast"></div>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // Load YouTube IFrame API
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      const firstScriptTag = document.getElementsByTagName('script')[0];
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);

      // Elements
      const container = document.getElementById('container');
      const playlistNameEl = document.getElementById('playlistName');
      const videoCountEl = document.getElementById('videoCount');
      const nowPlayingTitle = document.getElementById('nowPlayingTitle');
      const urlInput = document.getElementById('urlInput');
      const addBtn = document.getElementById('addBtn');
      const videoList = document.getElementById('videoList');
      const emptyState = document.getElementById('emptyState');
      const playBtn = document.getElementById('playBtn');
      const prevBtn = document.getElementById('prevBtn');
      const nextBtn = document.getElementById('nextBtn');
      const progressBar = document.getElementById('progressBar');
      const progressFill = document.getElementById('progressFill');
      const timeDisplay = document.getElementById('timeDisplay');
      const muteBtn = document.getElementById('muteBtn');
      const volumeSlider = document.getElementById('volumeSlider');
      const shuffleBtn = document.getElementById('shuffleBtn');
      const loopBtn = document.getElementById('loopBtn');
      const clearBtn = document.getElementById('clearBtn');
      const toast = document.getElementById('toast');

      // State
      let videos = [];
      let playlistName = 'YouTube Playlist';
      let currentIndex = -1;
      let isPlaying = false;
      let player = null;
      let playerReady = false;
      let volume = 50;
      let isMuted = false;
      let loopMode = false;
      let updateInterval = null;

      // YouTube API Ready callback
      window.onYouTubeIframeAPIReady = function() {
        player = new YT.Player('youtubePlayer', {
          height: '1',
          width: '1',
          playerVars: {
            'playsinline': 1,
            'controls': 0,
            'disablekb': 1,
            'fs': 0,
            'modestbranding': 1,
            'rel': 0
          },
          events: {
            'onReady': onPlayerReady,
            'onStateChange': onPlayerStateChange,
            'onError': onPlayerError
          }
        });
      };

      function onPlayerReady(event) {
        playerReady = true;
        player.setVolume(volume);
        API.log('YouTube player ready');
      }

      function onPlayerStateChange(event) {
        if (event.data === YT.PlayerState.PLAYING) {
          isPlaying = true;
          playBtn.textContent = '⏸';
          startProgressUpdate();
          emitPlaybackState();
        } else if (event.data === YT.PlayerState.PAUSED) {
          isPlaying = false;
          playBtn.textContent = '▶';
          stopProgressUpdate();
          emitPlaybackState();
        } else if (event.data === YT.PlayerState.ENDED) {
          isPlaying = false;
          playBtn.textContent = '▶';
          stopProgressUpdate();
          // Auto-play next or loop
          if (loopMode) {
            player.seekTo(0);
            player.playVideo();
          } else {
            playNext();
          }
        }
      }

      function onPlayerError(event) {
        showToast('Video playback error', 'error');
        API.log('YouTube player error: ' + event.data);
      }

      function startProgressUpdate() {
        stopProgressUpdate();
        updateInterval = setInterval(updateProgress, 1000);
      }

      function stopProgressUpdate() {
        if (updateInterval) {
          clearInterval(updateInterval);
          updateInterval = null;
        }
      }

      function updateProgress() {
        if (!player || !playerReady) return;
        try {
          const currentTime = player.getCurrentTime() || 0;
          const duration = player.getDuration() || 0;
          const percent = duration > 0 ? (currentTime / duration) * 100 : 0;
          progressFill.style.width = percent + '%';
          timeDisplay.textContent = formatTime(currentTime) + ' / ' + formatTime(duration);

          // Emit playback state periodically
          emitPlaybackState();
        } catch (e) {}
      }

      function formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return mins + ':' + (secs < 10 ? '0' : '') + secs;
      }

      // Utility functions
      function generateId() {
        return 'vid_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      }

      function showToast(message, type) {
        toast.textContent = message;
        toast.className = 'toast visible ' + (type || '');
        setTimeout(function() { toast.className = 'toast'; }, 3000);
      }

      function extractVideoId(url) {
        const patterns = [
          /(?:youtube\\.com\\/watch\\?v=|youtu\\.be\\/|youtube\\.com\\/embed\\/)([a-zA-Z0-9_-]{11})/,
          /youtube\\.com\\/shorts\\/([a-zA-Z0-9_-]{11})/
        ];
        for (const pattern of patterns) {
          const match = url.match(pattern);
          if (match) return match[1];
        }
        // Check if it's just a video ID
        if (/^[a-zA-Z0-9_-]{11}$/.test(url)) return url;
        return null;
      }

      function getVideoInfo(videoId, callback) {
        // Use YouTube oEmbed API for basic info
        fetch('https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=' + videoId + '&format=json')
          .then(r => r.json())
          .then(data => {
            callback({
              title: data.title || 'YouTube Video',
              channel: data.author_name || 'Unknown',
              thumbnail: 'https://img.youtube.com/vi/' + videoId + '/mqdefault.jpg'
            });
          })
          .catch(() => {
            callback({
              title: 'YouTube Video',
              channel: 'Unknown',
              thumbnail: 'https://img.youtube.com/vi/' + videoId + '/mqdefault.jpg'
            });
          });
      }

      function addVideo(url) {
        const videoId = extractVideoId(url);
        if (!videoId) {
          showToast('Invalid YouTube URL', 'error');
          return false;
        }

        // Check for duplicates
        if (videos.some(v => v.videoId === videoId)) {
          showToast('Video already in playlist', 'error');
          return false;
        }

        // Get video info
        getVideoInfo(videoId, function(info) {
          const video = {
            id: generateId(),
            videoId: videoId,
            url: 'https://www.youtube.com/watch?v=' + videoId,
            title: info.title,
            channel: info.channel,
            thumbnail: info.thumbnail,
            addedAt: new Date().toISOString()
          };

          videos.push(video);
          saveState();
          renderVideos();
          emitPlaylistUpdated();
          showToast('Video added!', 'success');

          // Auto-play if first video
          if (videos.length === 1) {
            playVideoAtIndex(0);
          }
        });

        return true;
      }

      function removeVideo(id) {
        const index = videos.findIndex(v => v.id === id);
        if (index === -1) return;

        const wasPlaying = index === currentIndex;
        videos = videos.filter(v => v.id !== id);

        if (wasPlaying) {
          if (videos.length > 0) {
            currentIndex = Math.min(currentIndex, videos.length - 1);
            playVideoAtIndex(currentIndex);
          } else {
            currentIndex = -1;
            if (player && playerReady) {
              player.stopVideo();
            }
            nowPlayingTitle.textContent = 'No video selected';
          }
        } else if (index < currentIndex) {
          currentIndex--;
        }

        saveState();
        renderVideos();
        emitPlaylistUpdated();
        showToast('Video removed', 'success');
      }

      function playVideoAtIndex(index) {
        if (index < 0 || index >= videos.length) return;

        currentIndex = index;
        const video = videos[index];

        nowPlayingTitle.textContent = video.title;

        if (player && playerReady) {
          player.loadVideoById(video.videoId);
        }

        renderVideos();
        emitVideoChanged();
      }

      function playNext() {
        if (videos.length === 0) return;
        const nextIndex = (currentIndex + 1) % videos.length;
        playVideoAtIndex(nextIndex);
      }

      function playPrev() {
        if (videos.length === 0) return;
        const prevIndex = currentIndex > 0 ? currentIndex - 1 : videos.length - 1;
        playVideoAtIndex(prevIndex);
      }

      function togglePlay() {
        if (!player || !playerReady) return;

        if (currentIndex === -1 && videos.length > 0) {
          playVideoAtIndex(0);
          return;
        }

        if (isPlaying) {
          player.pauseVideo();
        } else {
          player.playVideo();
        }
      }

      function setVolume(val) {
        volume = Math.max(0, Math.min(100, val));
        if (player && playerReady) {
          player.setVolume(volume);
          player.unMute();
        }
        isMuted = volume === 0;
        muteBtn.textContent = isMuted ? '🔇' : (volume < 50 ? '🔉' : '🔊');
        volumeSlider.value = volume;
      }

      function toggleMute() {
        if (!player || !playerReady) return;
        if (isMuted) {
          player.unMute();
          player.setVolume(volume || 50);
          isMuted = false;
          muteBtn.textContent = volume < 50 ? '🔉' : '🔊';
        } else {
          player.mute();
          isMuted = true;
          muteBtn.textContent = '🔇';
        }
      }

      function shufflePlaylist() {
        if (videos.length < 2) return;
        // Fisher-Yates shuffle
        for (let i = videos.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [videos[i], videos[j]] = [videos[j], videos[i]];
        }
        saveState();
        renderVideos();
        emitPlaylistUpdated();
        showToast('Playlist shuffled', 'success');
      }

      function toggleLoop() {
        loopMode = !loopMode;
        loopBtn.style.color = loopMode ? '#ff0000' : '';
        showToast(loopMode ? 'Loop enabled' : 'Loop disabled', 'success');
      }

      function saveState() {
        API.setState({ videos, playlistName, currentIndex, volume, loopMode });
      }

      function emitVideoChanged() {
        if (currentIndex < 0 || currentIndex >= videos.length) return;
        const video = videos[currentIndex];

        const payload = {
          videoId: video.videoId,
          title: video.title,
          url: video.url,
          thumbnail: video.thumbnail,
          index: currentIndex
        };

        // Emit to widget output port
        API.emitOutput('video:changed', payload);

        // Emit to EventBus for RetroTV3D
        API.emit('youtube:video-changed', payload);
      }

      function emitPlaybackState() {
        if (!player || !playerReady) return;

        try {
          const payload = {
            playing: isPlaying,
            currentTime: player.getCurrentTime() || 0,
            duration: player.getDuration() || 0,
            volume: volume,
            videoId: currentIndex >= 0 ? videos[currentIndex].videoId : null
          };

          API.emitOutput('playback:state', payload);
          API.emit('youtube:playback-state', payload);
        } catch (e) {}
      }

      function emitPlaylistUpdated() {
        API.emitOutput('playlist:updated', {
          count: videos.length,
          videos: videos.map(v => ({ videoId: v.videoId, title: v.title }))
        });
      }

      function renderVideos() {
        videoCountEl.textContent = videos.length + ' video' + (videos.length !== 1 ? 's' : '');

        if (videos.length === 0) {
          emptyState.style.display = 'flex';
          videoList.innerHTML = '';
          videoList.appendChild(emptyState);
          return;
        }

        emptyState.style.display = 'none';

        videoList.innerHTML = videos.map(function(video, index) {
          const isCurrentlyPlaying = index === currentIndex;
          return '<div class="video-item' + (isCurrentlyPlaying ? ' playing' : '') + '" data-index="' + index + '">' +
            '<div class="video-thumbnail">' +
              '<img src="' + video.thumbnail + '" alt="" onerror="this.style.display=\\'none\\'" />' +
            '</div>' +
            '<div class="video-info">' +
              '<div class="video-title">' + escapeHtml(video.title) + '</div>' +
              '<div class="video-channel">' + escapeHtml(video.channel) + '</div>' +
            '</div>' +
            '<div class="video-actions">' +
              '<button class="video-action-btn delete" data-id="' + video.id + '" title="Remove">✕</button>' +
            '</div>' +
          '</div>';
        }).join('');

        // Attach event listeners
        videoList.querySelectorAll('.video-item').forEach(function(item) {
          item.addEventListener('click', function(e) {
            if (!e.target.closest('.video-action-btn')) {
              playVideoAtIndex(parseInt(item.dataset.index));
            }
          });
        });

        videoList.querySelectorAll('.video-action-btn.delete').forEach(function(btn) {
          btn.addEventListener('click', function(e) {
            e.stopPropagation();
            removeVideo(btn.dataset.id);
          });
        });
      }

      function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
      }

      // Event listeners
      addBtn.addEventListener('click', function() {
        const url = urlInput.value.trim();
        if (url && addVideo(url)) {
          urlInput.value = '';
        }
      });

      urlInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') addBtn.click();
      });

      playBtn.addEventListener('click', togglePlay);
      prevBtn.addEventListener('click', playPrev);
      nextBtn.addEventListener('click', playNext);
      muteBtn.addEventListener('click', toggleMute);
      volumeSlider.addEventListener('input', function() { setVolume(parseInt(this.value)); });
      shuffleBtn.addEventListener('click', shufflePlaylist);
      loopBtn.addEventListener('click', toggleLoop);

      progressBar.addEventListener('click', function(e) {
        if (!player || !playerReady) return;
        const rect = progressBar.getBoundingClientRect();
        const percent = (e.clientX - rect.left) / rect.width;
        const duration = player.getDuration();
        if (duration > 0) {
          player.seekTo(percent * duration);
        }
      });

      clearBtn.addEventListener('click', function() {
        if (videos.length === 0) return;
        if (confirm('Clear all ' + videos.length + ' videos?')) {
          videos = [];
          currentIndex = -1;
          if (player && playerReady) player.stopVideo();
          nowPlayingTitle.textContent = 'No video selected';
          saveState();
          renderVideos();
          emitPlaylistUpdated();
          showToast('Playlist cleared', 'success');
        }
      });

      // Widget API handlers
      API.onMount(function(context) {
        const state = context.state || {};
        videos = state.videos || [];
        playlistName = state.playlistName || 'YouTube Playlist';
        currentIndex = state.currentIndex !== undefined ? state.currentIndex : -1;
        volume = state.volume !== undefined ? state.volume : 50;
        loopMode = state.loopMode || false;

        playlistNameEl.textContent = playlistName;
        volumeSlider.value = volume;
        if (loopMode) loopBtn.style.color = '#ff0000';

        renderVideos();

        if (currentIndex >= 0 && currentIndex < videos.length) {
          nowPlayingTitle.textContent = videos[currentIndex].title;
        }

        API.log('YouTubePlaylistWidget mounted with ' + videos.length + ' videos');
      });

      // Input handlers
      API.onInput('playlist:add', function(data) {
        if (typeof data === 'string') {
          addVideo(data);
        } else if (data && data.url) {
          addVideo(data.url);
        }
      });

      API.onInput('playback:play', function() {
        if (player && playerReady) {
          if (currentIndex === -1 && videos.length > 0) {
            playVideoAtIndex(0);
          } else {
            player.playVideo();
          }
        }
      });

      API.onInput('playback:pause', function() {
        if (player && playerReady) player.pauseVideo();
      });

      API.onInput('playback:toggle', togglePlay);
      API.onInput('playback:next', playNext);
      API.onInput('playback:prev', playPrev);

      API.onInput('playback:seek', function(time) {
        if (player && playerReady && typeof time === 'number') {
          player.seekTo(time);
        }
      });

      API.onInput('volume:set', setVolume);

      API.onInput('ui:show', function() {
        container.style.display = 'flex';
      });

      API.onInput('ui:hide', function() {
        container.style.display = 'none';
      });

      API.onInput('ui:toggle', function() {
        container.style.display = container.style.display === 'none' ? 'flex' : 'none';
      });

      // Listen for RetroTV requests
      API.on('retrotv:request-video', function(event) {
        const payload = event.payload || {};
        switch (payload.action) {
          case 'play': togglePlay(); break;
          case 'pause': if (player && playerReady) player.pauseVideo(); break;
          case 'next': playNext(); break;
          case 'prev': playPrev(); break;
          case 'seek': if (typeof payload.seekTime === 'number') player.seekTo(payload.seekTime); break;
        }
      });

      API.on('retrotv:channel-changed', function(event) {
        const payload = event.payload || {};
        if (payload.direction === 'next') {
          playNext();
        } else if (payload.direction === 'prev') {
          playPrev();
        }
      });

      API.onDestroy(function() {
        stopProgressUpdate();
        if (player) {
          player.destroy();
        }
        API.log('YouTubePlaylistWidget destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const YouTubePlaylistWidget: BuiltinWidget = {
  manifest: YouTubePlaylistWidgetManifest,
  html: YouTubePlaylistWidgetHTML,
};

export default YouTubePlaylistWidget;
