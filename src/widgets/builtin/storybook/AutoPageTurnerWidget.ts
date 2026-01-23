/**
 * StickerNest v2 - Auto Page Turner Widget
 *
 * Automatically turns storybook pages on a configurable timer.
 * Can be connected to a storybook widget via pipeline to control page navigation.
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';

export const AutoPageTurnerManifest: WidgetManifest = {
  id: 'stickernest.auto-page-turner',
  name: 'Auto Page Turner',
  version: '1.0.0',
  kind: 'utility',
  entry: 'index.html',
  description: 'Automatically turns storybook pages on a configurable timer - connect to a storybook for hands-free reading',
  author: 'StickerNest',
  tags: ['timer', 'automation', 'pages', 'storybook', 'slideshow', 'presentation'],
  inputs: {
    'timer.start': { type: 'boolean', description: 'Start the auto-turner' },
    'timer.stop': { type: 'boolean', description: 'Stop the auto-turner' },
    'timer.toggle': { type: 'boolean', description: 'Toggle play/pause' },
    'timer.setInterval': { type: 'number', description: 'Set interval in seconds' },
    'page.info': { type: 'object', description: 'Receive page info from storybook { pageIndex, totalPages }' },
  },
  outputs: {
    'page.next': { type: 'boolean', description: 'Signal to go to next page' },
    'page.goto': { type: 'number', description: 'Signal to go to specific page' },
    'timer.started': { type: 'object', description: 'Emitted when timer starts' },
    'timer.stopped': { type: 'object', description: 'Emitted when timer stops' },
    'timer.tick': { type: 'object', description: 'Emitted on each tick with remaining time' },
  },
  capabilities: { draggable: true, resizable: true, rotatable: false },
  io: {
    inputs: ['ui.show', 'ui.hide'],
    outputs: ['ui.clicked'],
  },
  events: {
    emits: ['autoturn:started', 'autoturn:stopped', 'autoturn:page-turn'],
    listens: ['storybook:page-changed'],
  },
  size: { width: 280, height: 200, minWidth: 240, minHeight: 180, scaleMode: 'contain' },
};

export const AutoPageTurnerHTML = `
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
      background: rgba(20, 20, 30, 0.95);
      color: rgba(255,255,255,0.9);
    }

    .turner-container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      padding: 16px;
    }

    .turner-header {
      text-align: center;
      margin-bottom: 16px;
    }

    .turner-header h3 {
      font-size: 14px;
      font-weight: 600;
      color: rgba(255,255,255,0.8);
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
      width: 100px;
      height: 100px;
    }

    .countdown-ring svg {
      transform: rotate(-90deg);
    }

    .countdown-ring circle {
      fill: none;
      stroke-width: 6;
    }

    .countdown-ring .bg {
      stroke: rgba(255,255,255,0.1);
    }

    .countdown-ring .progress {
      stroke: rgba(139, 92, 246, 0.8);
      stroke-linecap: round;
      transition: stroke-dashoffset 0.1s linear;
    }

    .countdown-ring.paused .progress {
      stroke: rgba(255,255,255,0.3);
    }

    .countdown-text {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      font-size: 24px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .page-info {
      font-size: 12px;
      color: rgba(255,255,255,0.5);
      margin-top: 8px;
    }

    .controls {
      display: flex;
      gap: 12px;
      justify-content: center;
      margin-top: 16px;
    }

    .control-btn {
      width: 44px;
      height: 44px;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }

    .play-btn {
      background: rgba(139, 92, 246, 0.3);
      color: rgba(139, 92, 246, 1);
    }

    .play-btn:hover {
      background: rgba(139, 92, 246, 0.5);
      color: white;
    }

    .play-btn.playing {
      background: rgba(239, 68, 68, 0.3);
      color: rgba(239, 68, 68, 1);
    }

    .play-btn.playing:hover {
      background: rgba(239, 68, 68, 0.5);
      color: white;
    }

    .skip-btn {
      background: rgba(255,255,255,0.08);
      color: rgba(255,255,255,0.7);
    }

    .skip-btn:hover {
      background: rgba(255,255,255,0.15);
      color: white;
    }

    .settings {
      margin-top: 16px;
      padding-top: 16px;
      border-top: 1px solid rgba(255,255,255,0.1);
    }

    .setting-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12px;
    }

    .setting-label {
      color: rgba(255,255,255,0.6);
    }

    .interval-control {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .interval-btn {
      width: 24px;
      height: 24px;
      border: none;
      background: rgba(255,255,255,0.08);
      color: rgba(255,255,255,0.7);
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .interval-btn:hover {
      background: rgba(255,255,255,0.15);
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
      border-left: 12px solid currentColor;
      border-top: 8px solid transparent;
      border-bottom: 8px solid transparent;
      margin-left: 3px;
    }

    .icon-pause::before {
      content: '';
      display: block;
      width: 12px;
      height: 14px;
      border-left: 4px solid currentColor;
      border-right: 4px solid currentColor;
    }

    .icon-skip::before {
      content: '';
      display: block;
      width: 0;
      height: 0;
      border-left: 8px solid currentColor;
      border-top: 6px solid transparent;
      border-bottom: 6px solid transparent;
    }

    .icon-skip::after {
      content: '';
      display: block;
      width: 3px;
      height: 12px;
      background: currentColor;
      margin-left: 2px;
    }

    .skip-btn {
      display: flex;
      align-items: center;
    }

    .loop-toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 12px;
      font-size: 12px;
    }

    .loop-toggle input {
      accent-color: rgba(139, 92, 246, 1);
    }
  </style>
</head>
<body>
  <div class="turner-container">
    <div class="turner-header">
      <h3>Auto Page Turner</h3>
    </div>

    <div class="timer-display">
      <div class="countdown-ring" id="countdownRing">
        <svg width="100" height="100">
          <circle class="bg" cx="50" cy="50" r="44"></circle>
          <circle class="progress" id="progressCircle" cx="50" cy="50" r="44"
                  stroke-dasharray="276.46" stroke-dashoffset="0"></circle>
        </svg>
        <div class="countdown-text" id="countdownText">5s</div>
      </div>
      <div class="page-info" id="pageInfo">Connect to Storybook</div>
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

    <div class="settings">
      <div class="setting-row">
        <span class="setting-label">Interval</span>
        <div class="interval-control">
          <button class="interval-btn" id="decreaseBtn">-</button>
          <span class="interval-value" id="intervalValue">5s</span>
          <button class="interval-btn" id="increaseBtn">+</button>
        </div>
      </div>
      <div class="loop-toggle">
        <input type="checkbox" id="loopToggle" checked>
        <label for="loopToggle">Loop when finished</label>
      </div>
    </div>
  </div>

  <script>
    (function() {
      const API = window.WidgetAPI;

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

      const circumference = 2 * Math.PI * 44; // 276.46
      let interval = 5; // seconds
      let remaining = interval;
      let isPlaying = false;
      let timerInterval = null;
      let currentPage = 0;
      let totalPages = 1;
      let loop = true;

      function updateDisplay() {
        countdownText.textContent = remaining + 's';
        intervalValue.textContent = interval + 's';

        const progress = remaining / interval;
        const offset = circumference * (1 - progress);
        progressCircle.style.strokeDashoffset = offset;

        countdownRing.classList.toggle('paused', !isPlaying);
        playIcon.className = isPlaying ? 'icon-pause' : 'icon-play';
        playBtn.title = isPlaying ? 'Pause' : 'Start';
        playBtn.classList.toggle('playing', isPlaying);
      }

      function updatePageInfo() {
        if (totalPages > 0) {
          pageInfo.textContent = 'Page ' + (currentPage + 1) + ' of ' + totalPages;
        } else {
          pageInfo.textContent = 'Connect to Storybook';
        }
      }

      function tick() {
        remaining--;

        if (remaining <= 0) {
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

          remaining = interval;
        }

        API.emitOutput('timer.tick', { remaining, interval, page: currentPage + 1 });
        updateDisplay();
        updatePageInfo();
      }

      function start() {
        if (isPlaying) return;
        isPlaying = true;
        remaining = interval;
        timerInterval = setInterval(tick, 1000);
        updateDisplay();
        API.emitOutput('timer.started', { interval });
        API.emit('autoturn:started', { interval });
      }

      function stop() {
        if (!isPlaying) return;
        isPlaying = false;
        clearInterval(timerInterval);
        timerInterval = null;
        remaining = interval;
        updateDisplay();
        API.emitOutput('timer.stopped', {});
        API.emit('autoturn:stopped', {});
      }

      function toggle() {
        if (isPlaying) {
          stop();
        } else {
          start();
        }
      }

      function setInterval_(seconds) {
        interval = Math.max(1, Math.min(60, seconds));
        remaining = Math.min(remaining, interval);
        updateDisplay();
      }

      // Event listeners
      playBtn.addEventListener('click', toggle);

      skipBackBtn.addEventListener('click', () => {
        if (currentPage > 0) {
          currentPage--;
          remaining = interval;
          API.emitOutput('page.goto', currentPage + 1);
          updateDisplay();
          updatePageInfo();
        }
      });

      skipNextBtn.addEventListener('click', () => {
        if (currentPage < totalPages - 1) {
          currentPage++;
          remaining = interval;
          API.emitOutput('page.next', true);
          updateDisplay();
          updatePageInfo();
        }
      });

      decreaseBtn.addEventListener('click', () => setInterval_(interval - 1));
      increaseBtn.addEventListener('click', () => setInterval_(interval + 1));

      loopToggle.addEventListener('change', () => {
        loop = loopToggle.checked;
      });

      // API handlers
      API.onInput('timer.start', () => start());
      API.onInput('timer.stop', () => stop());
      API.onInput('timer.toggle', () => toggle());
      API.onInput('timer.setInterval', (seconds) => setInterval_(seconds));

      API.onInput('page.info', (info) => {
        if (info) {
          if (typeof info.pageIndex === 'number') currentPage = info.pageIndex;
          if (typeof info.totalPages === 'number') totalPages = info.totalPages;
          updatePageInfo();
        }
      });

      // Listen for storybook page changes
      // Note: onEvent callback receives (payload, fullEvent) - first arg IS the payload
      API.onEvent('storybook:page-changed', (payload, fullEvent) => {
        if (payload) {
          currentPage = payload.pageIndex || 0;
          totalPages = payload.totalPages || 1;
          remaining = interval; // Reset timer on manual page change
          updateDisplay();
          updatePageInfo();
        }
      });

      API.onMount(function(context) {
        if (context.state) {
          interval = context.state.interval || 5;
          loop = context.state.loop !== false;
          loopToggle.checked = loop;
        }
        updateDisplay();
        updatePageInfo();
        API.log('AutoPageTurnerWidget mounted');
      });

      API.onDestroy(function() {
        if (timerInterval) clearInterval(timerInterval);
        API.log('AutoPageTurnerWidget destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const AutoPageTurnerWidget: BuiltinWidget = {
  manifest: AutoPageTurnerManifest,
  html: AutoPageTurnerHTML,
};
