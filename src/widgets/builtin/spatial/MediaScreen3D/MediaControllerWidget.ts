/**
 * StickerNest - Media Controller Widget
 *
 * A companion controller widget for MediaScreen3D.
 * Manages playlists, playback, and YouTube integration.
 * Can be hidden while playback continues on the main screen.
 *
 * This widget uses YouTube's IFrame API for actual playback,
 * while the MediaScreen3D displays visuals and receives sync events.
 */

import type { BuiltinWidget } from '../../types';
import { MediaControllerManifest } from './manifest';

export const MediaControllerWidgetHTML = `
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
    .container.hidden {
      display: none;
    }

    /* Header */
    .header {
      padding: 12px 16px;
      background: linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%);
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    .header-icon {
      font-size: 18px;
    }
    .header-title {
      font-size: 15px;
      font-weight: 600;
      color: white;
      flex: 1;
    }
    .video-count {
      font-size: 11px;
      background: rgba(255,255,255,0.2);
      padding: 3px 8px;
      border-radius: 10px;
      color: white;
    }
    .hide-btn {
      background: rgba(255,255,255,0.2);
      border: none;
      border-radius: 6px;
      padding: 6px 10px;
      color: white;
      cursor: pointer;
      font-size: 11px;
      transition: background 0.2s;
    }
    .hide-btn:hover {
      background: rgba(255,255,255,0.3);
    }

    /* Now Playing */
    .now-playing {
      padding: 12px 16px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border-bottom: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      flex-shrink: 0;
    }
    .np-label {
      font-size: 10px;
      text-transform: uppercase;
      color: var(--sn-text-secondary, #94a3b8);
      letter-spacing: 0.5px;
      margin-bottom: 4px;
    }
    .np-title {
      font-size: 13px;
      font-weight: 600;
      color: var(--sn-text-primary, #e2e8f0);
      margin-bottom: 10px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .controls {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .ctrl-btn {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
      font-size: 14px;
    }
    .ctrl-btn.secondary {
      background: var(--sn-bg-tertiary, #252538);
      color: var(--sn-text-primary, #e2e8f0);
    }
    .ctrl-btn.secondary:hover {
      background: #8b5cf6;
    }
    .ctrl-btn.primary {
      width: 40px;
      height: 40px;
      background: #8b5cf6;
      color: white;
      font-size: 16px;
    }
    .ctrl-btn.primary:hover {
      background: #7c3aed;
      transform: scale(1.05);
    }
    .progress-wrap {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .progress-bar {
      height: 4px;
      background: var(--sn-bg-tertiary, #252538);
      border-radius: 2px;
      cursor: pointer;
      overflow: hidden;
    }
    .progress-fill {
      height: 100%;
      background: #8b5cf6;
      width: 0%;
      transition: width 0.1s linear;
    }
    .time-row {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: var(--sn-text-secondary, #94a3b8);
    }
    .volume-wrap {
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
      padding: 4px;
    }
    .volume-slider {
      width: 60px;
      height: 4px;
      -webkit-appearance: none;
      background: var(--sn-bg-tertiary, #252538);
      border-radius: 2px;
    }
    .volume-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 12px;
      height: 12px;
      background: #8b5cf6;
      border-radius: 50%;
      cursor: pointer;
    }

    /* Add URL Input */
    .add-section {
      padding: 12px 16px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border-bottom: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      flex-shrink: 0;
    }
    .add-row {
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
      font-size: 12px;
      outline: none;
    }
    .url-input:focus {
      border-color: #8b5cf6;
    }
    .url-input::placeholder {
      color: var(--sn-text-secondary, #94a3b8);
    }
    .add-btn {
      padding: 10px 16px;
      background: #8b5cf6;
      border: none;
      border-radius: 8px;
      color: white;
      font-weight: 600;
      cursor: pointer;
      font-size: 12px;
      transition: background 0.2s;
    }
    .add-btn:hover {
      background: #7c3aed;
    }

    /* Toolbar */
    .toolbar {
      display: flex;
      gap: 6px;
      padding: 8px 16px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border-bottom: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      flex-shrink: 0;
    }
    .tool-btn {
      padding: 6px 10px;
      background: var(--sn-bg-tertiary, #252538);
      border: 1px solid transparent;
      border-radius: 6px;
      color: var(--sn-text-secondary, #94a3b8);
      font-size: 11px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 4px;
      transition: all 0.2s;
    }
    .tool-btn:hover {
      color: var(--sn-text-primary, #e2e8f0);
      border-color: #8b5cf6;
    }
    .tool-btn.active {
      background: rgba(139, 92, 246, 0.2);
      color: #8b5cf6;
      border-color: #8b5cf6;
    }
    .tool-btn.danger:hover {
      border-color: #ef4444;
      color: #ef4444;
    }

    /* Playlist Section */
    .playlist-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 16px;
      background: var(--sn-bg-tertiary, #252538);
      flex-shrink: 0;
    }
    .playlist-title {
      font-size: 12px;
      font-weight: 600;
      color: var(--sn-text-primary, #e2e8f0);
    }
    .playlist-actions {
      display: flex;
      gap: 4px;
    }
    .playlist-action-btn {
      background: var(--sn-bg-primary, #0f0f19);
      border: none;
      border-radius: 4px;
      padding: 4px 8px;
      color: var(--sn-text-secondary, #94a3b8);
      font-size: 10px;
      cursor: pointer;
    }
    .playlist-action-btn:hover {
      color: var(--sn-text-primary, #e2e8f0);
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
      background: rgba(139, 92, 246, 0.3);
      border-radius: 3px;
    }
    .video-item {
      display: flex;
      gap: 10px;
      padding: 10px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border-radius: 8px;
      margin-bottom: 6px;
      cursor: pointer;
      transition: all 0.2s;
      border: 1px solid transparent;
    }
    .video-item:hover {
      background: var(--sn-bg-tertiary, #252538);
      border-color: rgba(139, 92, 246, 0.3);
    }
    .video-item.playing {
      border-color: #8b5cf6;
      background: rgba(139, 92, 246, 0.1);
    }
    .video-thumb {
      width: 72px;
      height: 40px;
      background: var(--sn-bg-tertiary, #252538);
      border-radius: 4px;
      flex-shrink: 0;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      position: relative;
    }
    .video-thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .video-type {
      position: absolute;
      bottom: 2px;
      right: 2px;
      background: rgba(0,0,0,0.7);
      color: white;
      font-size: 8px;
      padding: 1px 3px;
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
      font-size: 12px;
      font-weight: 500;
      color: var(--sn-text-primary, #e2e8f0);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      margin-bottom: 2px;
    }
    .video-channel {
      font-size: 10px;
      color: var(--sn-text-secondary, #94a3b8);
    }
    .video-remove {
      width: 24px;
      height: 24px;
      background: var(--sn-bg-tertiary, #252538);
      border: none;
      border-radius: 4px;
      color: var(--sn-text-secondary, #94a3b8);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      align-self: center;
      transition: all 0.2s;
    }
    .video-remove:hover {
      color: #ef4444;
      background: rgba(239, 68, 68, 0.1);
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
      margin-bottom: 12px;
      opacity: 0.5;
    }
    .empty-text {
      font-size: 13px;
      color: var(--sn-text-secondary, #94a3b8);
      margin-bottom: 4px;
    }
    .empty-hint {
      font-size: 11px;
      color: var(--sn-text-secondary, #94a3b8);
      opacity: 0.7;
    }

    /* Saved Playlists */
    .saved-playlists {
      padding: 8px 16px;
      background: var(--sn-bg-tertiary, #252538);
      border-top: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      flex-shrink: 0;
    }
    .saved-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 8px;
    }
    .saved-title {
      font-size: 11px;
      font-weight: 600;
      color: var(--sn-text-secondary, #94a3b8);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .save-current-btn {
      font-size: 10px;
      background: rgba(139, 92, 246, 0.2);
      border: none;
      border-radius: 4px;
      padding: 4px 8px;
      color: #8b5cf6;
      cursor: pointer;
    }
    .saved-list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .saved-item {
      padding: 4px 10px;
      background: var(--sn-bg-primary, #0f0f19);
      border: 1px solid rgba(139, 92, 246, 0.2);
      border-radius: 16px;
      font-size: 10px;
      color: var(--sn-text-primary, #e2e8f0);
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .saved-item:hover {
      border-color: #8b5cf6;
    }
    .saved-item-delete {
      color: var(--sn-text-secondary, #94a3b8);
      cursor: pointer;
    }
    .saved-item-delete:hover {
      color: #ef4444;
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
      font-size: 12px;
      opacity: 0;
      transition: all 0.3s;
      z-index: 100;
      border: 1px solid rgba(139, 92, 246, 0.3);
    }
    .toast.visible {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }
    .toast.success { border-color: #22c55e; }
    .toast.error { border-color: #ef4444; }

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
      <span class="header-icon">🎬</span>
      <span class="header-title">Media Controller</span>
      <span class="video-count" id="videoCount">0 videos</span>
      <button class="hide-btn" id="hideBtn">Hide</button>
    </div>

    <div class="now-playing">
      <div class="np-label">NOW PLAYING</div>
      <div class="np-title" id="npTitle">No media selected</div>
      <div class="controls">
        <button class="ctrl-btn secondary" id="prevBtn" title="Previous">⏮</button>
        <button class="ctrl-btn primary" id="playBtn" title="Play/Pause">▶</button>
        <button class="ctrl-btn secondary" id="nextBtn" title="Next">⏭</button>
        <div class="progress-wrap">
          <div class="progress-bar" id="progressBar">
            <div class="progress-fill" id="progressFill"></div>
          </div>
          <div class="time-row">
            <span id="currentTime">0:00</span>
            <span id="duration">0:00</span>
          </div>
        </div>
        <div class="volume-wrap">
          <button class="volume-btn" id="muteBtn">🔊</button>
          <input type="range" class="volume-slider" id="volumeSlider" min="0" max="100" value="50" />
        </div>
      </div>
    </div>

    <div class="add-section">
      <div class="add-row">
        <input type="text" class="url-input" id="urlInput" placeholder="Paste YouTube URL or video link..." />
        <button class="add-btn" id="addBtn">Add</button>
      </div>
    </div>

    <div class="toolbar">
      <button class="tool-btn" id="shuffleBtn">🔀 Shuffle</button>
      <button class="tool-btn" id="loopBtn">🔁 Loop</button>
      <button class="tool-btn danger" id="clearBtn">🗑️ Clear</button>
    </div>

    <div class="playlist-header">
      <span class="playlist-title">Playlist</span>
    </div>

    <div class="video-list" id="videoList">
      <div class="empty-state" id="emptyState">
        <div class="empty-icon">📺</div>
        <div class="empty-text">No media yet</div>
        <div class="empty-hint">Paste a YouTube URL or video link above</div>
      </div>
    </div>

    <div class="saved-playlists" id="savedSection">
      <div class="saved-header">
        <span class="saved-title">Saved Playlists</span>
        <button class="save-current-btn" id="saveCurrentBtn">Save Current</button>
      </div>
      <div class="saved-list" id="savedList"></div>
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
      const videoCountEl = document.getElementById('videoCount');
      const npTitle = document.getElementById('npTitle');
      const urlInput = document.getElementById('urlInput');
      const addBtn = document.getElementById('addBtn');
      const videoList = document.getElementById('videoList');
      const emptyState = document.getElementById('emptyState');
      const playBtn = document.getElementById('playBtn');
      const prevBtn = document.getElementById('prevBtn');
      const nextBtn = document.getElementById('nextBtn');
      const progressBar = document.getElementById('progressBar');
      const progressFill = document.getElementById('progressFill');
      const currentTimeEl = document.getElementById('currentTime');
      const durationEl = document.getElementById('duration');
      const muteBtn = document.getElementById('muteBtn');
      const volumeSlider = document.getElementById('volumeSlider');
      const shuffleBtn = document.getElementById('shuffleBtn');
      const loopBtn = document.getElementById('loopBtn');
      const clearBtn = document.getElementById('clearBtn');
      const hideBtn = document.getElementById('hideBtn');
      const savedList = document.getElementById('savedList');
      const saveCurrentBtn = document.getElementById('saveCurrentBtn');
      const toast = document.getElementById('toast');

      // State
      let videos = [];
      let currentIndex = -1;
      let isPlaying = false;
      let player = null;
      let playerReady = false;
      let volume = 50;
      let isMuted = false;
      let loopMode = 'none'; // none, one, all
      let updateInterval = null;
      let savedPlaylists = [];
      let isVisible = true;

      // YouTube patterns
      const YT_PATTERNS = [
        /(?:youtube\\.com\\/watch\\?v=|youtu\\.be\\/|youtube\\.com\\/embed\\/)([a-zA-Z0-9_-]{11})/,
        /youtube\\.com\\/shorts\\/([a-zA-Z0-9_-]{11})/,
        /youtube\\.com\\/live\\/([a-zA-Z0-9_-]{11})/
      ];

      // YouTube API Ready
      window.onYouTubeIframeAPIReady = function() {
        player = new YT.Player('youtubePlayer', {
          height: '1',
          width: '1',
          playerVars: {
            playsinline: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0
          },
          events: {
            onReady: onPlayerReady,
            onStateChange: onPlayerStateChange,
            onError: onPlayerError
          }
        });
      };

      function onPlayerReady() {
        playerReady = true;
        player.setVolume(volume);
        API.log('YouTube player ready');
      }

      function onPlayerStateChange(event) {
        if (event.data === YT.PlayerState.PLAYING) {
          isPlaying = true;
          playBtn.textContent = '⏸';
          startProgressUpdate();
          emitPlaybackCommand({ action: 'play' });
        } else if (event.data === YT.PlayerState.PAUSED) {
          isPlaying = false;
          playBtn.textContent = '▶';
          stopProgressUpdate();
          emitPlaybackCommand({ action: 'pause' });
        } else if (event.data === YT.PlayerState.ENDED) {
          isPlaying = false;
          playBtn.textContent = '▶';
          stopProgressUpdate();
          handleVideoEnded();
        }
      }

      function onPlayerError(event) {
        showToast('Playback error', 'error');
        API.log('YouTube error: ' + event.data);
      }

      function startProgressUpdate() {
        stopProgressUpdate();
        updateInterval = setInterval(updateProgress, 500);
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
          const current = player.getCurrentTime() || 0;
          const total = player.getDuration() || 0;
          const percent = total > 0 ? (current / total) * 100 : 0;
          progressFill.style.width = percent + '%';
          currentTimeEl.textContent = formatTime(current);
          durationEl.textContent = formatTime(total);
        } catch (e) {}
      }

      function formatTime(secs) {
        const m = Math.floor(secs / 60);
        const s = Math.floor(secs % 60);
        return m + ':' + (s < 10 ? '0' : '') + s;
      }

      function generateId() {
        return 'vid_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      }

      function showToast(message, type) {
        toast.textContent = message;
        toast.className = 'toast visible ' + (type || '');
        setTimeout(function() { toast.className = 'toast'; }, 2500);
      }

      function extractVideoId(url) {
        for (const pattern of YT_PATTERNS) {
          const match = url.match(pattern);
          if (match) return match[1];
        }
        if (/^[a-zA-Z0-9_-]{11}$/.test(url)) return url;
        return null;
      }

      function isDirectVideoUrl(url) {
        const exts = ['.mp4', '.webm', '.ogg', '.mov', '.m3u8'];
        return exts.some(ext => url.toLowerCase().includes(ext));
      }

      function getVideoInfo(videoId, callback) {
        fetch('https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=' + videoId + '&format=json')
          .then(r => r.json())
          .then(data => callback({
            title: data.title || 'YouTube Video',
            channel: data.author_name || 'Unknown',
            thumbnail: 'https://img.youtube.com/vi/' + videoId + '/mqdefault.jpg'
          }))
          .catch(() => callback({
            title: 'YouTube Video',
            channel: 'Unknown',
            thumbnail: 'https://img.youtube.com/vi/' + videoId + '/mqdefault.jpg'
          }));
      }

      function addVideo(url) {
        url = url.trim();
        if (!url) return false;

        const videoId = extractVideoId(url);
        const isDirect = isDirectVideoUrl(url);

        if (!videoId && !isDirect) {
          showToast('Invalid URL', 'error');
          return false;
        }

        // Check duplicates
        if (videos.some(v => v.videoId === videoId || v.url === url)) {
          showToast('Already in playlist', 'error');
          return false;
        }

        if (videoId) {
          // YouTube video
          getVideoInfo(videoId, function(info) {
            const video = {
              id: generateId(),
              type: 'youtube',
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
            emitPlaylistAction({ action: 'add', item: video });
            showToast('Added!', 'success');
            if (videos.length === 1) playVideoAtIndex(0);
          });
        } else {
          // Direct video
          const filename = url.split('/').pop().split('?')[0] || 'Video';
          const video = {
            id: generateId(),
            type: url.includes('.m3u8') ? 'stream' : 'video',
            videoId: null,
            url: url,
            title: filename,
            channel: 'Direct Link',
            thumbnail: null,
            addedAt: new Date().toISOString()
          };
          videos.push(video);
          saveState();
          renderVideos();
          emitPlaylistAction({ action: 'add', item: video });
          showToast('Added!', 'success');
          if (videos.length === 1) playVideoAtIndex(0);
        }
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
            if (player && playerReady) player.stopVideo();
            npTitle.textContent = 'No media selected';
          }
        } else if (index < currentIndex) {
          currentIndex--;
        }

        saveState();
        renderVideos();
        emitPlaylistAction({ action: 'remove', itemId: id });
        showToast('Removed', 'success');
      }

      function playVideoAtIndex(index) {
        if (index < 0 || index >= videos.length) return;
        currentIndex = index;
        const video = videos[index];

        npTitle.textContent = video.title;

        if (video.type === 'youtube' && player && playerReady) {
          player.loadVideoById(video.videoId);
        }

        renderVideos();
        emitVideoChanged();
      }

      function handleVideoEnded() {
        if (loopMode === 'one') {
          if (player && playerReady) player.seekTo(0);
          if (player && playerReady) player.playVideo();
        } else if (loopMode === 'all' || currentIndex < videos.length - 1) {
          playNext();
        }
      }

      function playNext() {
        if (videos.length === 0) return;
        const next = (currentIndex + 1) % videos.length;
        playVideoAtIndex(next);
      }

      function playPrev() {
        if (videos.length === 0) return;
        const prev = currentIndex > 0 ? currentIndex - 1 : videos.length - 1;
        playVideoAtIndex(prev);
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

      function setVolumeValue(val) {
        volume = Math.max(0, Math.min(100, val));
        if (player && playerReady) {
          player.setVolume(volume);
          player.unMute();
        }
        isMuted = volume === 0;
        muteBtn.textContent = isMuted ? '🔇' : (volume < 50 ? '🔉' : '🔊');
        volumeSlider.value = volume;
        emitPlaybackCommand({ action: 'volume', volume: volume });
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

      function cycleLoopMode() {
        if (loopMode === 'none') {
          loopMode = 'all';
          loopBtn.classList.add('active');
          loopBtn.textContent = '🔁 All';
        } else if (loopMode === 'all') {
          loopMode = 'one';
          loopBtn.textContent = '🔂 One';
        } else {
          loopMode = 'none';
          loopBtn.classList.remove('active');
          loopBtn.textContent = '🔁 Loop';
        }
        showToast('Loop: ' + loopMode, 'success');
      }

      function shufflePlaylist() {
        if (videos.length < 2) return;
        for (let i = videos.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [videos[i], videos[j]] = [videos[j], videos[i]];
        }
        saveState();
        renderVideos();
        emitPlaylistAction({ action: 'shuffle' });
        showToast('Shuffled', 'success');
      }

      function clearPlaylist() {
        if (videos.length === 0) return;
        if (!confirm('Clear all ' + videos.length + ' items?')) return;
        videos = [];
        currentIndex = -1;
        if (player && playerReady) player.stopVideo();
        npTitle.textContent = 'No media selected';
        saveState();
        renderVideos();
        emitPlaylistAction({ action: 'clear' });
        showToast('Cleared', 'success');
      }

      function hideController() {
        isVisible = false;
        container.classList.add('hidden');
        emitVisibilityChanged(false);
        // Note: playback continues even when hidden
      }

      function showController() {
        isVisible = true;
        container.classList.remove('hidden');
        emitVisibilityChanged(true);
      }

      function saveCurrentPlaylist() {
        if (videos.length === 0) {
          showToast('Playlist is empty', 'error');
          return;
        }
        const name = prompt('Playlist name:');
        if (!name) return;
        const playlist = {
          id: generateId(),
          name: name,
          items: [...videos],
          createdAt: new Date().toISOString()
        };
        savedPlaylists.push(playlist);
        saveState();
        renderSavedPlaylists();
        showToast('Saved!', 'success');
      }

      function loadSavedPlaylist(id) {
        const pl = savedPlaylists.find(p => p.id === id);
        if (!pl) return;
        videos = [...pl.items];
        currentIndex = videos.length > 0 ? 0 : -1;
        saveState();
        renderVideos();
        if (videos.length > 0) playVideoAtIndex(0);
        showToast('Loaded: ' + pl.name, 'success');
      }

      function deleteSavedPlaylist(id) {
        savedPlaylists = savedPlaylists.filter(p => p.id !== id);
        saveState();
        renderSavedPlaylists();
        showToast('Deleted', 'success');
      }

      function saveState() {
        API.setState({ videos, currentIndex, volume, loopMode, savedPlaylists });
      }

      function emitVideoChanged() {
        if (currentIndex < 0) return;
        const video = videos[currentIndex];
        API.emitOutput('video:changed', { video, index: currentIndex });
        API.emit('mediacontroller:video-changed', { video, index: currentIndex });
      }

      function emitPlaybackCommand(payload) {
        API.emitOutput('playback:command', payload);
        API.emit('mediacontroller:playback-command', payload);
      }

      function emitPlaylistAction(payload) {
        API.emitOutput('playlist:updated', { count: videos.length, items: videos });
        API.emit('mediacontroller:playlist-action', payload);
      }

      function emitVisibilityChanged(visible) {
        API.emitOutput('visibility:changed', visible);
        API.emit('mediacontroller:visibility', visible);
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
        videoList.innerHTML = videos.map(function(video, idx) {
          const isCurrent = idx === currentIndex;
          const typeLabel = video.type === 'youtube' ? 'YT' : (video.type === 'stream' ? 'LIVE' : 'VID');
          return '<div class="video-item' + (isCurrent ? ' playing' : '') + '" data-index="' + idx + '">' +
            '<div class="video-thumb">' +
              (video.thumbnail ? '<img src="' + video.thumbnail + '" alt="" onerror="this.style.display=\\'none\\'" />' : '🎬') +
              '<span class="video-type">' + typeLabel + '</span>' +
            '</div>' +
            '<div class="video-info">' +
              '<div class="video-title">' + escapeHtml(video.title) + '</div>' +
              '<div class="video-channel">' + escapeHtml(video.channel || '') + '</div>' +
            '</div>' +
            '<button class="video-remove" data-id="' + video.id + '" title="Remove">✕</button>' +
          '</div>';
        }).join('');

        videoList.querySelectorAll('.video-item').forEach(function(item) {
          item.addEventListener('click', function(e) {
            if (!e.target.closest('.video-remove')) {
              playVideoAtIndex(parseInt(item.dataset.index));
            }
          });
        });

        videoList.querySelectorAll('.video-remove').forEach(function(btn) {
          btn.addEventListener('click', function(e) {
            e.stopPropagation();
            removeVideo(btn.dataset.id);
          });
        });
      }

      function renderSavedPlaylists() {
        savedList.innerHTML = savedPlaylists.map(function(pl) {
          return '<div class="saved-item" data-id="' + pl.id + '">' +
            '<span>' + escapeHtml(pl.name) + ' (' + pl.items.length + ')</span>' +
            '<span class="saved-item-delete" data-id="' + pl.id + '">✕</span>' +
          '</div>';
        }).join('');

        savedList.querySelectorAll('.saved-item').forEach(function(item) {
          item.addEventListener('click', function(e) {
            if (!e.target.classList.contains('saved-item-delete')) {
              loadSavedPlaylist(item.dataset.id);
            }
          });
        });

        savedList.querySelectorAll('.saved-item-delete').forEach(function(btn) {
          btn.addEventListener('click', function(e) {
            e.stopPropagation();
            deleteSavedPlaylist(btn.dataset.id);
          });
        });
      }

      function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str || '';
        return div.innerHTML;
      }

      // Event listeners
      addBtn.addEventListener('click', function() {
        if (addVideo(urlInput.value)) urlInput.value = '';
      });
      urlInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') addBtn.click();
      });
      playBtn.addEventListener('click', togglePlay);
      prevBtn.addEventListener('click', playPrev);
      nextBtn.addEventListener('click', playNext);
      muteBtn.addEventListener('click', toggleMute);
      volumeSlider.addEventListener('input', function() { setVolumeValue(parseInt(this.value)); });
      loopBtn.addEventListener('click', cycleLoopMode);
      shuffleBtn.addEventListener('click', shufflePlaylist);
      clearBtn.addEventListener('click', clearPlaylist);
      hideBtn.addEventListener('click', hideController);
      saveCurrentBtn.addEventListener('click', saveCurrentPlaylist);

      progressBar.addEventListener('click', function(e) {
        if (!player || !playerReady) return;
        const rect = progressBar.getBoundingClientRect();
        const percent = (e.clientX - rect.left) / rect.width;
        const dur = player.getDuration();
        if (dur > 0) player.seekTo(percent * dur);
      });

      // Widget API handlers
      API.onMount(function(context) {
        const state = context.state || {};
        videos = state.videos || [];
        currentIndex = state.currentIndex !== undefined ? state.currentIndex : -1;
        volume = state.volume !== undefined ? state.volume : 50;
        loopMode = state.loopMode || 'none';
        savedPlaylists = state.savedPlaylists || [];

        volumeSlider.value = volume;
        if (loopMode !== 'none') {
          loopBtn.classList.add('active');
          loopBtn.textContent = loopMode === 'one' ? '🔂 One' : '🔁 All';
        }

        renderVideos();
        renderSavedPlaylists();

        if (currentIndex >= 0 && currentIndex < videos.length) {
          npTitle.textContent = videos[currentIndex].title;
        }

        API.log('MediaController mounted with ' + videos.length + ' videos');
      });

      // Input handlers
      API.onInput('playlist:add', function(data) {
        if (typeof data === 'string') addVideo(data);
        else if (data && data.url) addVideo(data.url);
      });
      API.onInput('playlist:clear', clearPlaylist);
      API.onInput('playlist:load', function(data) {
        if (data && data.items) {
          videos = data.items;
          currentIndex = videos.length > 0 ? 0 : -1;
          saveState();
          renderVideos();
          if (videos.length > 0) playVideoAtIndex(0);
        }
      });
      API.onInput('playback:play', function() { if (player && playerReady) player.playVideo(); });
      API.onInput('playback:pause', function() { if (player && playerReady) player.pauseVideo(); });
      API.onInput('playback:toggle', togglePlay);
      API.onInput('playback:next', playNext);
      API.onInput('playback:prev', playPrev);
      API.onInput('volume:set', setVolumeValue);
      API.onInput('ui:show', showController);
      API.onInput('ui:hide', hideController);
      API.onInput('ui:toggle', function() { isVisible ? hideController() : showController(); });

      // Listen for MediaScreen3D events
      API.on('mediascreen:playback-state', function(event) {
        // Sync state from screen if needed
      });

      API.onDestroy(function() {
        stopProgressUpdate();
        if (player) player.destroy();
        API.log('MediaController destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const MediaControllerWidget: BuiltinWidget = {
  manifest: MediaControllerManifest,
  html: MediaControllerWidgetHTML,
};

export default MediaControllerWidget;
