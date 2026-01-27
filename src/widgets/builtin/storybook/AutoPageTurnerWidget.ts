/**
 * StickerNest v2 - Auto Page Turner Widget
 *
 * Automatically turns storybook pages on a configurable timer OR
 * syncs with audio playback from the Story Player widget.
 * Can be connected to a storybook widget via pipeline to control page navigation.
 *
 * Modes:
 * - Timer: Turn pages on a configurable interval
 * - Audio Sync: Turn pages when page audio finishes playing
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';
import { COLORS, SIZES, TIMING, CSS } from './constants';

export const AutoPageTurnerManifest: WidgetManifest = {
  id: 'stickernest.auto-page-turner',
  name: 'Auto Page Turner',
  version: '1.1.0',
  kind: 'tool',
  entry: 'index.html',
  description: 'Automatically turns storybook pages on timer or when audio finishes - connect to storybook and story player for hands-free reading',
  author: 'StickerNest',
  tags: ['timer', 'automation', 'pages', 'storybook', 'slideshow', 'presentation', 'audio', 'sync'],
  inputs: {
    'timer.start': { type: 'boolean', description: 'Start the auto-turner' },
    'timer.stop': { type: 'boolean', description: 'Stop the auto-turner' },
    'timer.toggle': { type: 'boolean', description: 'Toggle play/pause' },
    'timer.setInterval': { type: 'number', description: 'Set interval in seconds' },
    'page.info': { type: 'object', description: 'Receive page info from storybook { pageIndex, totalPages }' },
    'mode.set': { type: 'string', description: 'Set mode: "timer" or "audio"' },
    'audio.itemCompleted': { type: 'object', description: 'Receive notification when audio item completes' },
    'audio.pageCompleted': { type: 'object', description: 'Receive notification when all audio for page completes' },
  },
  outputs: {
    'page.next': { type: 'boolean', description: 'Signal to go to next page' },
    'page.goto': { type: 'number', description: 'Signal to go to specific page' },
    'timer.started': { type: 'object', description: 'Emitted when timer starts' },
    'timer.stopped': { type: 'object', description: 'Emitted when timer stops' },
    'timer.tick': { type: 'object', description: 'Emitted on each tick with remaining time' },
    'mode.changed': { type: 'string', description: 'Emitted when mode changes' },
  },
  capabilities: { draggable: true, resizable: true, rotatable: false },
  io: {
    inputs: ['ui.show', 'ui.hide', 'audio.progress', 'audio.completed'],
    outputs: ['ui.clicked'],
  },
  events: {
    emits: ['autoturn:started', 'autoturn:stopped', 'autoturn:page-turn', 'autoturn:mode-changed'],
    listens: ['storybook:page-changed', 'story-player:playback', 'story-player:item-completed', 'story-audio:ready'],
  },
  size: { width: 280, height: 260, minWidth: 240, minHeight: 240, scaleMode: 'contain' },
};

// CSS built using shared constants
const AUTO_TURNER_STYLES = `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      font-family: ${CSS.fontFamily};
      background: ${COLORS.background.dark};
      color: ${COLORS.white.primary};
    }

    .turner-container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      padding: ${SIZES.padding.lg}px;
    }

    .turner-header {
      text-align: center;
      margin-bottom: ${SIZES.padding.md}px;
    }

    .turner-header h3 {
      font-size: ${SIZES.fontSize.md}px;
      font-weight: 600;
      color: ${COLORS.white.secondary};
    }

    /* Mode Tabs */
    .mode-tabs {
      display: flex;
      gap: 4px;
      background: ${COLORS.black.medium};
      padding: 4px;
      border-radius: 20px;
      margin-bottom: ${SIZES.padding.md}px;
    }

    .mode-tab {
      flex: 1;
      padding: 8px 12px;
      border: none;
      border-radius: 16px;
      background: transparent;
      color: ${COLORS.white.muted};
      font-size: ${SIZES.fontSize.sm}px;
      cursor: pointer;
      transition: ${CSS.transitionNormal};
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }

    .mode-tab:hover {
      color: ${COLORS.white.primary};
    }

    .mode-tab.active {
      background: ${COLORS.accent.subtle};
      color: ${COLORS.accent.base};
    }

    .mode-tab.audio.active {
      background: rgba(34, 197, 94, 0.3);
      color: #22c55e;
    }

    .timer-display {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }

    .countdown-ring {
      position: relative;
      width: 90px;
      height: 90px;
    }

    .countdown-ring svg {
      transform: rotate(-90deg);
    }

    .countdown-ring circle {
      fill: none;
      stroke-width: 6;
    }

    .countdown-ring .bg {
      stroke: ${COLORS.white.ghost};
    }

    .countdown-ring .progress {
      stroke: ${COLORS.accent.base};
      stroke-linecap: round;
      transition: stroke-dashoffset 0.1s linear;
    }

    .countdown-ring.paused .progress {
      stroke: ${COLORS.white.muted};
    }

    .countdown-ring.audio-mode .progress {
      stroke: #22c55e;
    }

    .countdown-text {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      font-size: ${SIZES.fontSize.xl}px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .countdown-text.audio-mode {
      font-size: ${SIZES.fontSize.lg}px;
    }

    .page-info {
      font-size: ${SIZES.fontSize.sm}px;
      color: ${COLORS.white.tertiary};
      margin-top: ${SIZES.gap.sm}px;
    }

    /* Audio status indicator */
    .audio-status {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      background: ${COLORS.black.light};
      border-radius: 8px;
      margin-top: 8px;
      font-size: ${SIZES.fontSize.sm}px;
    }

    .audio-status.waiting {
      color: ${COLORS.white.muted};
    }

    .audio-status.playing {
      color: #22c55e;
    }

    .audio-status.ready {
      color: #3b82f6;
    }

    .audio-indicator {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: currentColor;
    }

    .audio-status.playing .audio-indicator {
      animation: audioPlaying 1s ease-in-out infinite;
    }

    @keyframes audioPlaying {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.2); opacity: 0.7; }
    }

    .controls {
      display: flex;
      gap: ${SIZES.gap.sm}px;
      justify-content: center;
      margin-top: ${SIZES.padding.md}px;
    }

    .control-btn {
      width: ${SIZES.button.large}px;
      height: ${SIZES.button.large}px;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: ${CSS.transitionNormal};
    }

    .play-btn {
      background: ${COLORS.accent.subtle};
      color: ${COLORS.accent.base};
    }

    .play-btn:hover {
      background: ${COLORS.accent.medium};
      color: white;
    }

    .play-btn.playing {
      background: ${COLORS.danger.subtle};
      color: ${COLORS.danger.base};
    }

    .play-btn.playing:hover {
      background: ${COLORS.danger.medium};
      color: white;
    }

    .skip-btn {
      background: ${COLORS.white.ghostLight};
      color: ${COLORS.white.tertiary};
      display: flex;
      align-items: center;
    }

    .skip-btn:hover {
      background: ${COLORS.white.border};
      color: white;
    }

    .settings {
      margin-top: ${SIZES.padding.md}px;
      padding-top: ${SIZES.padding.md}px;
      border-top: 1px solid ${COLORS.white.ghost};
    }

    .setting-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: ${SIZES.fontSize.sm}px;
    }

    .setting-label {
      color: ${COLORS.white.muted};
    }

    .interval-control {
      display: flex;
      align-items: center;
      gap: ${SIZES.gap.sm}px;
    }

    .interval-btn {
      width: ${SIZES.button.small}px;
      height: ${SIZES.button.small}px;
      border: none;
      background: ${COLORS.white.ghostLight};
      color: ${COLORS.white.tertiary};
      border-radius: ${SIZES.borderRadius.sm}px;
      cursor: pointer;
      font-size: ${SIZES.fontSize.md}px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .interval-btn:hover {
      background: ${COLORS.white.border};
      color: white;
    }

    .interval-value {
      min-width: 40px;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }

    /* Play/Pause icons */
    .icon-play::before {
      content: '';
      display: block;
      width: 0;
      height: 0;
      border-left: 10px solid currentColor;
      border-top: 7px solid transparent;
      border-bottom: 7px solid transparent;
      margin-left: 3px;
    }

    .icon-pause::before {
      content: '';
      display: block;
      width: 10px;
      height: 12px;
      border-left: 3px solid currentColor;
      border-right: 3px solid currentColor;
    }

    .icon-skip::before {
      content: '';
      display: block;
      width: 0;
      height: 0;
      border-left: 7px solid currentColor;
      border-top: 5px solid transparent;
      border-bottom: 5px solid transparent;
    }

    .icon-skip::after {
      content: '';
      display: block;
      width: 2px;
      height: 10px;
      background: currentColor;
      margin-left: 2px;
    }

    .loop-toggle {
      display: flex;
      align-items: center;
      gap: ${SIZES.gap.sm}px;
      margin-top: ${SIZES.gap.sm}px;
      font-size: ${SIZES.fontSize.xs}px;
    }

    .loop-toggle input {
      accent-color: ${COLORS.accent.base};
    }

    /* Hide timer settings in audio mode */
    .settings.audio-mode .timer-settings {
      display: none;
    }

    .settings.audio-mode .audio-settings {
      display: block;
    }

    .audio-settings {
      display: none;
      font-size: ${SIZES.fontSize.xs}px;
      color: ${COLORS.white.muted};
      text-align: center;
    }
`;

// JavaScript code
const AUTO_TURNER_SCRIPT = `
    (function() {
      const API = window.WidgetAPI;

      // DOM elements
      const countdownRing = document.getElementById('countdownRing');
      const progressCircle = document.getElementById('progressCircle');
      const countdownText = document.getElementById('countdownText');
      const pageInfo = document.getElementById('pageInfo');
      const playBtn = document.getElementById('playBtn');
      const playIcon = document.getElementById('playIcon');
      const skipBackBtn = document.getElementById('skipBackBtn');
      const skipNextBtn = document.getElementById('skipNextBtn');
      const decreaseBtn = document.getElementById('decreaseBtn');
      const increaseBtn = document.getElementById('increaseBtn');
      const intervalValue = document.getElementById('intervalValue');
      const loopToggle = document.getElementById('loopToggle');
      const settingsEl = document.getElementById('settings');
      const audioStatusEl = document.getElementById('audioStatus');
      const audioStatusText = document.getElementById('audioStatusText');
      const modeTimerBtn = document.getElementById('modeTimerBtn');
      const modeAudioBtn = document.getElementById('modeAudioBtn');

      const circumference = 2 * Math.PI * 40; // ~251.33
      let interval = ${TIMING.timer.default}; // seconds
      let remaining = interval;
      let isPlaying = false;
      let timerInterval = null;
      let currentPage = 0;
      let totalPages = 1;
      let loop = true;
      let mode = 'timer'; // 'timer' or 'audio'
      let audioProgress = 0;
      let audioPlaying = false;
      let audioItemsOnPage = 0;
      let audioItemsCompleted = 0;

      function updateDisplay() {
        if (mode === 'timer') {
          countdownText.textContent = remaining + 's';
          countdownText.classList.remove('audio-mode');
          countdownRing.classList.remove('audio-mode');

          const progress = remaining / interval;
          const offset = circumference * (1 - progress);
          progressCircle.style.strokeDashoffset = offset;
        } else {
          // Audio mode
          countdownText.classList.add('audio-mode');
          countdownRing.classList.add('audio-mode');

          if (audioPlaying) {
            countdownText.textContent = Math.round(audioProgress * 100) + '%';
            const offset = circumference * (1 - audioProgress);
            progressCircle.style.strokeDashoffset = offset;
          } else {
            countdownText.textContent = 'Wait';
            progressCircle.style.strokeDashoffset = circumference;
          }
        }

        intervalValue.textContent = interval + 's';

        countdownRing.classList.toggle('paused', !isPlaying);
        playIcon.className = isPlaying ? 'icon-pause' : 'icon-play';
        playBtn.title = isPlaying ? 'Pause' : 'Start';
        playBtn.classList.toggle('playing', isPlaying);

        // Update audio status
        if (mode === 'audio') {
          audioStatusEl.style.display = 'flex';
          if (audioPlaying) {
            audioStatusEl.className = 'audio-status playing';
            audioStatusText.textContent = 'Audio playing...';
          } else if (isPlaying) {
            audioStatusEl.className = 'audio-status waiting';
            audioStatusText.textContent = 'Waiting for audio';
          } else {
            audioStatusEl.className = 'audio-status ready';
            audioStatusText.textContent = 'Ready - start to sync';
          }
        } else {
          audioStatusEl.style.display = 'none';
        }

        // Update settings visibility
        settingsEl.classList.toggle('audio-mode', mode === 'audio');
      }

      function updatePageInfo() {
        if (totalPages > 0) {
          pageInfo.textContent = 'Page ' + (currentPage + 1) + ' of ' + totalPages;
        } else {
          pageInfo.textContent = 'Connect to Storybook';
        }
      }

      function updateModeUI() {
        modeTimerBtn.classList.toggle('active', mode === 'timer');
        modeAudioBtn.classList.toggle('active', mode === 'audio');
        updateDisplay();
      }

      function setMode(newMode) {
        if (newMode !== mode) {
          mode = newMode;
          // Stop current timer when switching modes
          if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
          }
          remaining = interval;
          audioProgress = 0;
          audioPlaying = false;
          updateModeUI();
          API.emitOutput('mode.changed', mode);
          API.emit('autoturn:mode-changed', { mode });
          API.setState({ mode });
          API.log('Mode changed to: ' + mode);
        }
      }

      function tick() {
        remaining--;

        if (remaining <= 0) {
          turnPage();
        }

        API.emitOutput('timer.tick', { remaining, interval, page: currentPage + 1 });
        updateDisplay();
        updatePageInfo();
      }

      function turnPage() {
        // Turn page
        if (currentPage < totalPages - 1) {
          currentPage++;
          API.emitOutput('page.next', true);
          API.emit('autoturn:page-turn', { page: currentPage + 1 });
        } else if (loop) {
          currentPage = 0;
          API.emitOutput('page.goto', 1);
          API.emit('autoturn:page-turn', { page: 1, looped: true });
        } else {
          stop();
          return;
        }

        // Reset for next page
        remaining = interval;
        audioProgress = 0;
        audioPlaying = false;
        audioItemsCompleted = 0;
        updateDisplay();
        updatePageInfo();
      }

      function start() {
        if (isPlaying) return;
        isPlaying = true;

        if (mode === 'timer') {
          remaining = interval;
          timerInterval = setInterval(tick, 1000);
        } else {
          // Audio mode - wait for audio events
          audioProgress = 0;
          audioPlaying = false;
          audioItemsCompleted = 0;
        }

        updateDisplay();
        API.emitOutput('timer.started', { interval, mode });
        API.emit('autoturn:started', { interval, mode });
      }

      function stop() {
        if (!isPlaying) return;
        isPlaying = false;
        clearInterval(timerInterval);
        timerInterval = null;
        remaining = interval;
        audioProgress = 0;
        audioPlaying = false;
        updateDisplay();
        API.emitOutput('timer.stopped', { mode });
        API.emit('autoturn:stopped', { mode });
      }

      function toggle() {
        if (isPlaying) {
          stop();
        } else {
          start();
        }
      }

      function setInterval_(seconds) {
        interval = Math.max(${TIMING.timer.min}, Math.min(${TIMING.timer.max}, seconds));
        remaining = Math.min(remaining, interval);
        updateDisplay();
        API.setState({ interval });
      }

      // Handle audio completion - triggers page turn in audio mode
      function onAudioItemCompleted(data) {
        if (mode !== 'audio' || !isPlaying) return;

        audioItemsCompleted++;
        API.log('Audio item completed: ' + audioItemsCompleted);

        // Check if all items for this page are complete
        // For simplicity, turn page after each item completes
        // A more sophisticated approach would track items per page
        audioProgress = 1;
        audioPlaying = false;
        updateDisplay();

        // Small delay then turn page
        setTimeout(function() {
          if (isPlaying && mode === 'audio') {
            turnPage();
          }
        }, 500);
      }

      // Handle audio progress updates
      function onAudioProgress(data) {
        if (mode !== 'audio' || !isPlaying) return;

        if (data && typeof data.progress === 'number') {
          audioProgress = data.progress;
          audioPlaying = true;
          updateDisplay();
        } else if (data && data.currentTime !== undefined && data.totalTime !== undefined) {
          audioProgress = data.totalTime > 0 ? data.currentTime / data.totalTime : 0;
          audioPlaying = true;
          updateDisplay();
        }
      }

      // Event listeners
      playBtn.addEventListener('click', toggle);

      modeTimerBtn.addEventListener('click', function() {
        setMode('timer');
      });

      modeAudioBtn.addEventListener('click', function() {
        setMode('audio');
      });

      skipBackBtn.addEventListener('click', function() {
        if (currentPage > 0) {
          currentPage--;
          remaining = interval;
          audioProgress = 0;
          audioPlaying = false;
          audioItemsCompleted = 0;
          API.emitOutput('page.goto', currentPage + 1);
          updateDisplay();
          updatePageInfo();
        }
      });

      skipNextBtn.addEventListener('click', function() {
        if (currentPage < totalPages - 1) {
          currentPage++;
          remaining = interval;
          audioProgress = 0;
          audioPlaying = false;
          audioItemsCompleted = 0;
          API.emitOutput('page.next', true);
          updateDisplay();
          updatePageInfo();
        }
      });

      decreaseBtn.addEventListener('click', function() { setInterval_(interval - 1); });
      increaseBtn.addEventListener('click', function() { setInterval_(interval + 1); });

      loopToggle.addEventListener('change', function() {
        loop = loopToggle.checked;
        API.setState({ loop });
      });

      // API handlers
      API.onInput('timer.start', function() { start(); });
      API.onInput('timer.stop', function() { stop(); });
      API.onInput('timer.toggle', function() { toggle(); });
      API.onInput('timer.setInterval', function(seconds) { setInterval_(seconds); });

      API.onInput('mode.set', function(newMode) {
        if (newMode === 'timer' || newMode === 'audio') {
          setMode(newMode);
        }
      });

      API.onInput('page.info', function(info) {
        if (info) {
          if (typeof info.pageIndex === 'number') currentPage = info.pageIndex;
          if (typeof info.totalPages === 'number') totalPages = info.totalPages;
          updatePageInfo();
        }
      });

      API.onInput('audio.itemCompleted', onAudioItemCompleted);
      API.onInput('audio.pageCompleted', function(data) {
        if (mode === 'audio' && isPlaying) {
          audioProgress = 1;
          updateDisplay();
          setTimeout(function() {
            if (isPlaying && mode === 'audio') {
              turnPage();
            }
          }, 500);
        }
      });

      API.onInput('audio.progress', onAudioProgress);

      // Listen for storybook page changes
      API.onEvent('storybook:page-changed', function(payload, fullEvent) {
        if (payload) {
          currentPage = payload.pageIndex || 0;
          totalPages = payload.totalPages || 1;
          remaining = interval; // Reset timer on manual page change
          audioProgress = 0;
          audioPlaying = false;
          audioItemsCompleted = 0;
          updateDisplay();
          updatePageInfo();
        }
      });

      // Listen for story player events (audio sync)
      API.onEvent('story-player:playback', function(payload, fullEvent) {
        if (mode === 'audio' && isPlaying && payload) {
          onAudioProgress(payload);
        }
      });

      // Listen for item completion from story player
      API.onEvent('story-player:item-completed', function(payload, fullEvent) {
        onAudioItemCompleted(payload);
      });

      // Alternative: Listen for the pipeline output
      API.onInput('audio.completed', function(data) {
        onAudioItemCompleted(data);
      });

      API.onMount(function(context) {
        if (context.state) {
          interval = context.state.interval || ${TIMING.timer.default};
          loop = context.state.loop !== false;
          mode = context.state.mode || 'timer';
          loopToggle.checked = loop;
        }
        updateModeUI();
        updateDisplay();
        updatePageInfo();
        API.log('AutoPageTurnerWidget mounted (mode: ' + mode + ')');
      });

      API.onDestroy(function() {
        if (timerInterval) clearInterval(timerInterval);
        API.log('AutoPageTurnerWidget destroyed');
      });
    })();
`;

export const AutoPageTurnerHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
${AUTO_TURNER_STYLES}
  </style>
</head>
<body>
  <div class="turner-container">
    <div class="turner-header">
      <h3>Auto Page Turner</h3>
    </div>

    <div class="mode-tabs">
      <button class="mode-tab active" id="modeTimerBtn">
        <span>Timer</span>
      </button>
      <button class="mode-tab audio" id="modeAudioBtn">
        <span>Audio Sync</span>
      </button>
    </div>

    <div class="timer-display">
      <div class="countdown-ring" id="countdownRing">
        <svg width="90" height="90">
          <circle class="bg" cx="45" cy="45" r="40"></circle>
          <circle class="progress" id="progressCircle" cx="45" cy="45" r="40"
                  stroke-dasharray="251.33" stroke-dashoffset="0"></circle>
        </svg>
        <div class="countdown-text" id="countdownText">${TIMING.timer.default}s</div>
      </div>
      <div class="page-info" id="pageInfo">Connect to Storybook</div>

      <div class="audio-status" id="audioStatus" style="display: none;">
        <span class="audio-indicator"></span>
        <span id="audioStatusText">Ready</span>
      </div>
    </div>

    <div class="controls">
      <button class="control-btn skip-btn" id="skipBackBtn" title="Previous Page">
        <span class="icon-skip" style="transform: rotate(180deg);"></span>
      </button>
      <button class="control-btn play-btn" id="playBtn" title="Start">
        <span class="icon-play" id="playIcon"></span>
      </button>
      <button class="control-btn skip-btn" id="skipNextBtn" title="Next Page">
        <span class="icon-skip"></span>
      </button>
    </div>

    <div class="settings" id="settings">
      <div class="timer-settings">
        <div class="setting-row">
          <span class="setting-label">Interval</span>
          <div class="interval-control">
            <button class="interval-btn" id="decreaseBtn">-</button>
            <span class="interval-value" id="intervalValue">${TIMING.timer.default}s</span>
            <button class="interval-btn" id="increaseBtn">+</button>
          </div>
        </div>
      </div>
      <div class="audio-settings">
        Turns page when audio for page completes
      </div>
      <div class="loop-toggle">
        <input type="checkbox" id="loopToggle" checked>
        <label for="loopToggle">Loop when finished</label>
      </div>
    </div>
  </div>

  <script>
${AUTO_TURNER_SCRIPT}
  </script>
</body>
</html>
`;

export const AutoPageTurnerWidget: BuiltinWidget = {
  manifest: AutoPageTurnerManifest,
  html: AutoPageTurnerHTML,
};
