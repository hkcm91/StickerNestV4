/**
 * StickerNest v2 - Story Player Widget
 *
 * A text display/reader widget with karaoke-style highlighting for the
 * storybook pipeline. Displays text with vocabulary highlights and
 * syncs with audio playback for word-by-word highlighting.
 *
 * Pipeline Role: Display/reader in the storybook reading pipeline.
 * Inputs: text list from StoryTextListWidget
 * Outputs: playback events → StoryAudioRecorderWidget
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';
import { COLORS, SIZES, TIMING, CSS, SCROLLBAR_CSS, SHADOWS } from './constants';

/**
 * Word timing for audio sync
 */
export interface WordTiming {
  word: string;
  startTime: number;
  endTime: number;
  index: number;
}

/**
 * Text item with audio data
 */
export interface PlayerTextItem {
  id: string;
  text: string;
  pageNumber: number;
  order: number;
  vocabularyIndices: number[];
  /** Word timings for audio sync (optional) */
  wordTimings?: WordTiming[];
  /** Audio URL for this item */
  audioUrl?: string;
}

/**
 * Playback mode
 */
export type PlaybackMode = 'read' | 'listen' | 'karaoke';

/**
 * Widget State
 */
export interface StoryPlayerState {
  items: PlayerTextItem[];
  currentPage: number;
  currentItemIndex: number;
  currentWordIndex: number;
  playbackMode: PlaybackMode;
  isPlaying: boolean;
  playbackSpeed: number;
}

export const StoryPlayerWidgetManifest: WidgetManifest = {
  id: 'stickernest.story-player',
  name: 'Story Player',
  version: '1.0.0',
  kind: 'interactive',
  entry: 'index.html',
  description: 'Text reader with karaoke-style word highlighting and audio sync',
  author: 'StickerNest',
  tags: ['storybook', 'reader', 'player', 'karaoke', 'language', 'pipeline', 'reading', 'audio'],
  inputs: {
    items: {
      type: 'array',
      description: 'Text items to display',
      default: [],
    },
    audioData: {
      type: 'object',
      description: 'Audio data with word timings',
      default: null,
    },
    mode: {
      type: 'string',
      description: 'Playback mode: read, listen, karaoke',
      default: 'read',
    },
  },
  outputs: {
    wordHighlighted: {
      type: 'object',
      description: 'Currently highlighted word info',
    },
    playbackProgress: {
      type: 'object',
      description: 'Playback progress { currentTime, wordIndex, itemIndex }',
    },
    wordTapped: {
      type: 'object',
      description: 'Word tapped by user (for vocabulary lookup)',
    },
    itemCompleted: {
      type: 'object',
      description: 'Emitted when a text item finishes playing',
    },
    modeChanged: {
      type: 'string',
      description: 'Emitted when playback mode changes',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: true,
    supportsAudio: true,
  },
  io: {
    inputs: [
      'data.set',
      'list.load',
      'audio.load',
      'mode.set',
      'playback.play',
      'playback.pause',
      'playback.stop',
      'playback.next',
      'playback.prev',
      'speed.set',
    ],
    outputs: [
      'word.highlighted',
      'playback.progress',
      'word.tapped',
      'item.completed',
      'mode.changed',
      'data.changed',
    ],
  },
  events: {
    emits: ['story-player:word-highlighted', 'story-player:playback', 'story-player:word-tapped'],
    listens: ['story-text:changed', 'story-audio:ready', 'storybook:page-changed'],
  },
  size: {
    width: 400,
    height: 500,
    minWidth: 300,
    minHeight: 350,
    scaleMode: 'stretch',
  },
};

export const StoryPlayerWidgetHTML = `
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
      font-family: ${CSS.fontFamily};
    }
    ${SCROLLBAR_CSS}

    .container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      background: linear-gradient(180deg, #fef3c7 0%, #fde68a 50%, #fbbf24 100%);
      color: #1f2937;
      border-radius: ${SIZES.borderRadius.lg}px;
      overflow: hidden;
      box-shadow: ${SHADOWS.singlePage};
    }

    /* Header */
    .header {
      padding: ${SIZES.padding.lg}px;
      background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
      color: white;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: ${SIZES.gap.sm}px;
    }
    .header h2 {
      font-size: ${SIZES.fontSize.lg}px;
      font-weight: 600;
    }
    .page-indicator {
      font-size: ${SIZES.fontSize.sm}px;
      opacity: 0.9;
      background: rgba(0,0,0,0.2);
      padding: 4px 10px;
      border-radius: 12px;
    }

    /* Mode selector */
    .mode-selector {
      display: flex;
      gap: 4px;
      background: rgba(0,0,0,0.2);
      padding: 3px;
      border-radius: 20px;
    }
    .mode-btn {
      padding: 6px 12px;
      border: none;
      border-radius: 16px;
      background: transparent;
      color: rgba(255,255,255,0.8);
      font-size: ${SIZES.fontSize.xs}px;
      cursor: pointer;
      transition: ${CSS.transitionFast};
    }
    .mode-btn:hover {
      color: white;
    }
    .mode-btn.active {
      background: white;
      color: #d97706;
      font-weight: 600;
    }

    /* Reading area */
    .reading-area {
      flex: 1;
      padding: ${SIZES.padding.xl}px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: ${SIZES.gap.lg}px;
    }

    /* Text block */
    .text-block {
      background: white;
      padding: ${SIZES.padding.xl}px;
      border-radius: ${SIZES.borderRadius.lg}px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      font-size: 18px;
      line-height: 1.8;
      position: relative;
    }
    .text-block.current {
      box-shadow: 0 4px 16px rgba(245, 158, 11, 0.3);
      border: 2px solid #f59e0b;
    }
    .text-block-number {
      position: absolute;
      top: 8px;
      right: 12px;
      font-size: 10px;
      color: #9ca3af;
    }

    /* Words */
    .word {
      display: inline;
      cursor: pointer;
      padding: 2px 4px;
      margin: 0 1px;
      border-radius: 4px;
      transition: all 0.15s ease;
    }
    .word:hover {
      background: #fef3c7;
    }
    .word.vocabulary {
      background: #22c55e;
      color: white;
      font-weight: 500;
    }
    .word.highlighted {
      background: #3b82f6;
      color: white;
      transform: scale(1.05);
      font-weight: 600;
      box-shadow: 0 2px 8px rgba(59, 130, 246, 0.4);
    }
    .word.played {
      color: #6b7280;
    }

    /* Empty state */
    .empty {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #9ca3af;
      text-align: center;
      padding: 32px;
    }
    .empty-icon {
      font-size: 64px;
      margin-bottom: 16px;
    }
    .empty-text {
      font-size: ${SIZES.fontSize.lg}px;
      margin-bottom: 8px;
    }
    .empty-hint {
      font-size: ${SIZES.fontSize.sm}px;
      opacity: 0.8;
    }

    /* Controls */
    .controls {
      padding: ${SIZES.padding.lg}px;
      background: linear-gradient(0deg, #f59e0b 0%, #fbbf24 100%);
      display: flex;
      flex-direction: column;
      gap: ${SIZES.gap.md}px;
    }

    /* Progress bar */
    .progress-container {
      display: flex;
      align-items: center;
      gap: ${SIZES.gap.sm}px;
    }
    .progress-bar {
      flex: 1;
      height: 6px;
      background: rgba(0,0,0,0.2);
      border-radius: 3px;
      overflow: hidden;
      cursor: pointer;
    }
    .progress-fill {
      height: 100%;
      background: white;
      border-radius: 3px;
      transition: width 0.1s linear;
    }
    .progress-time {
      font-size: ${SIZES.fontSize.xs}px;
      color: rgba(255,255,255,0.9);
      min-width: 40px;
    }

    /* Playback controls */
    .playback-controls {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: ${SIZES.gap.md}px;
    }
    .control-btn {
      width: 44px;
      height: 44px;
      border: none;
      border-radius: 50%;
      background: rgba(255,255,255,0.2);
      color: white;
      font-size: 18px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: ${CSS.transitionNormal};
    }
    .control-btn:hover {
      background: rgba(255,255,255,0.3);
      transform: scale(1.05);
    }
    .control-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .control-btn.play {
      width: 56px;
      height: 56px;
      background: white;
      color: #d97706;
      font-size: 24px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    }
    .control-btn.play:hover {
      background: #fef3c7;
      transform: scale(1.1);
    }

    /* Speed control */
    .speed-control {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: ${SIZES.gap.sm}px;
    }
    .speed-label {
      font-size: ${SIZES.fontSize.xs}px;
      color: rgba(255,255,255,0.9);
    }
    .speed-btn {
      padding: 4px 8px;
      border: 1px solid rgba(255,255,255,0.3);
      border-radius: ${SIZES.borderRadius.sm}px;
      background: transparent;
      color: rgba(255,255,255,0.9);
      font-size: ${SIZES.fontSize.xs}px;
      cursor: pointer;
      transition: ${CSS.transitionFast};
    }
    .speed-btn:hover {
      background: rgba(255,255,255,0.2);
    }
    .speed-btn.active {
      background: white;
      color: #d97706;
      border-color: white;
    }

    /* Item navigation */
    .item-nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 8px;
    }
    .item-indicator {
      font-size: ${SIZES.fontSize.sm}px;
      color: rgba(255,255,255,0.9);
    }
    .nav-btn {
      padding: 6px 12px;
      border: none;
      border-radius: ${SIZES.borderRadius.sm}px;
      background: rgba(255,255,255,0.2);
      color: white;
      font-size: ${SIZES.fontSize.sm}px;
      cursor: pointer;
      transition: ${CSS.transitionFast};
    }
    .nav-btn:hover:not(:disabled) {
      background: rgba(255,255,255,0.3);
    }
    .nav-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="header-left">
        <h2>📖 Reader</h2>
        <span class="page-indicator" id="pageIndicator">Page 1</span>
      </div>
      <div class="mode-selector">
        <button class="mode-btn active" data-mode="read">📕 Read</button>
        <button class="mode-btn" data-mode="listen">🎧 Listen</button>
        <button class="mode-btn" data-mode="karaoke">🎤 Karaoke</button>
      </div>
    </div>

    <div class="reading-area" id="readingArea">
      <div class="empty">
        <div class="empty-icon">📚</div>
        <div class="empty-text">No text loaded</div>
        <div class="empty-hint">Connect to a Story Text List widget</div>
      </div>
    </div>

    <div class="controls">
      <div class="progress-container">
        <span class="progress-time" id="currentTime">0:00</span>
        <div class="progress-bar" id="progressBar">
          <div class="progress-fill" id="progressFill" style="width: 0%"></div>
        </div>
        <span class="progress-time" id="totalTime">0:00</span>
      </div>

      <div class="playback-controls">
        <button class="control-btn" id="prevBtn" title="Previous">⏮️</button>
        <button class="control-btn" id="rewindBtn" title="Rewind 5s">⏪</button>
        <button class="control-btn play" id="playBtn" title="Play">▶️</button>
        <button class="control-btn" id="forwardBtn" title="Forward 5s">⏩</button>
        <button class="control-btn" id="nextBtn" title="Next">⏭️</button>
      </div>

      <div class="speed-control">
        <span class="speed-label">Speed:</span>
        <button class="speed-btn" data-speed="0.5">0.5x</button>
        <button class="speed-btn" data-speed="0.75">0.75x</button>
        <button class="speed-btn active" data-speed="1">1x</button>
        <button class="speed-btn" data-speed="1.25">1.25x</button>
        <button class="speed-btn" data-speed="1.5">1.5x</button>
      </div>

      <div class="item-nav">
        <button class="nav-btn" id="prevItemBtn">← Prev</button>
        <span class="item-indicator" id="itemIndicator">Item 1 of 1</span>
        <button class="nav-btn" id="nextItemBtn">Next →</button>
      </div>
    </div>
  </div>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // DOM elements
      const readingArea = document.getElementById('readingArea');
      const pageIndicator = document.getElementById('pageIndicator');
      const playBtn = document.getElementById('playBtn');
      const prevBtn = document.getElementById('prevBtn');
      const nextBtn = document.getElementById('nextBtn');
      const rewindBtn = document.getElementById('rewindBtn');
      const forwardBtn = document.getElementById('forwardBtn');
      const prevItemBtn = document.getElementById('prevItemBtn');
      const nextItemBtn = document.getElementById('nextItemBtn');
      const itemIndicator = document.getElementById('itemIndicator');
      const progressBar = document.getElementById('progressBar');
      const progressFill = document.getElementById('progressFill');
      const currentTimeEl = document.getElementById('currentTime');
      const totalTimeEl = document.getElementById('totalTime');
      const modeBtns = document.querySelectorAll('.mode-btn');
      const speedBtns = document.querySelectorAll('.speed-btn');

      // State
      let items = [];
      let currentPage = 1;
      let currentItemIndex = 0;
      let currentWordIndex = -1;
      let playbackMode = 'read';
      let isPlaying = false;
      let playbackSpeed = 1;
      let audioElement = null;
      let wordTimingInterval = null;
      let simulatedTime = 0;
      let simulatedDuration = 0;

      // Get items for current page
      function getPageItems() {
        return items
          .filter(item => item.pageNumber === currentPage)
          .sort((a, b) => a.order - b.order);
      }

      // Format time
      function formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return mins + ':' + (secs < 10 ? '0' : '') + secs;
      }

      // Render text blocks
      function render() {
        const pageItems = getPageItems();

        if (pageItems.length === 0) {
          readingArea.innerHTML = \`
            <div class="empty">
              <div class="empty-icon">📚</div>
              <div class="empty-text">No text for page \${currentPage}</div>
              <div class="empty-hint">Add text or change page</div>
            </div>
          \`;
          itemIndicator.textContent = 'No items';
          return;
        }

        readingArea.innerHTML = pageItems.map((item, idx) => {
          const isCurrent = idx === currentItemIndex;
          const currentClass = isCurrent ? ' current' : '';

          // Render words with states
          const words = item.text.split(/\\s+/);
          const wordsHtml = words.map((word, wordIdx) => {
            const classes = ['word'];
            if (item.vocabularyIndices && item.vocabularyIndices.includes(wordIdx)) {
              classes.push('vocabulary');
            }
            if (isCurrent && wordIdx === currentWordIndex) {
              classes.push('highlighted');
            } else if (isCurrent && wordIdx < currentWordIndex && currentWordIndex >= 0) {
              classes.push('played');
            }
            return '<span class="' + classes.join(' ') + '" data-word-idx="' + wordIdx + '" data-item-idx="' + idx + '">' + escapeHtml(word) + '</span>';
          }).join(' ');

          return \`
            <div class="text-block\${currentClass}" data-item-idx="\${idx}">
              <span class="text-block-number">\${idx + 1}</span>
              \${wordsHtml}
            </div>
          \`;
        }).join('');

        // Update indicators
        pageIndicator.textContent = 'Page ' + currentPage;
        itemIndicator.textContent = 'Item ' + (currentItemIndex + 1) + ' of ' + pageItems.length;

        // Update nav buttons
        prevItemBtn.disabled = currentItemIndex === 0;
        nextItemBtn.disabled = currentItemIndex >= pageItems.length - 1;
      }

      function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
      }

      // Update progress display
      function updateProgress(current, total) {
        currentTimeEl.textContent = formatTime(current);
        totalTimeEl.textContent = formatTime(total);
        const percent = total > 0 ? (current / total) * 100 : 0;
        progressFill.style.width = percent + '%';
      }

      // Highlight word at index
      function highlightWord(wordIdx) {
        currentWordIndex = wordIdx;
        render();

        const pageItems = getPageItems();
        const currentItem = pageItems[currentItemIndex];
        if (currentItem && wordIdx >= 0) {
          const words = currentItem.text.split(/\\s+/);
          const word = words[wordIdx];
          if (word) {
            API.emitOutput('word.highlighted', {
              word,
              wordIndex: wordIdx,
              itemIndex: currentItemIndex,
              itemId: currentItem.id,
              isVocabulary: currentItem.vocabularyIndices && currentItem.vocabularyIndices.includes(wordIdx)
            });
            API.emit('story-player:word-highlighted', { word, wordIdx, itemId: currentItem.id });
          }
        }
      }

      // Simulated playback (for demo/read mode without audio)
      function startSimulatedPlayback() {
        const pageItems = getPageItems();
        const currentItem = pageItems[currentItemIndex];
        if (!currentItem) return;

        const words = currentItem.text.split(/\\s+/);
        const msPerWord = (1000 / playbackSpeed) * 0.4; // ~400ms per word at 1x
        simulatedDuration = (words.length * msPerWord) / 1000;
        simulatedTime = currentWordIndex >= 0 ? (currentWordIndex * msPerWord) / 1000 : 0;

        isPlaying = true;
        playBtn.textContent = '⏸️';

        function tick() {
          if (!isPlaying) return;

          simulatedTime += 0.1;
          const wordIdx = Math.floor((simulatedTime * 1000) / msPerWord);

          if (wordIdx !== currentWordIndex && wordIdx < words.length) {
            highlightWord(wordIdx);
          }

          updateProgress(simulatedTime, simulatedDuration);

          API.emitOutput('playback.progress', {
            currentTime: simulatedTime,
            totalTime: simulatedDuration,
            wordIndex: currentWordIndex,
            itemIndex: currentItemIndex
          });

          if (wordIdx >= words.length) {
            // Item complete
            API.emitOutput('item.completed', { itemIndex: currentItemIndex, itemId: currentItem.id });

            if (currentItemIndex < pageItems.length - 1) {
              currentItemIndex++;
              currentWordIndex = -1;
              simulatedTime = 0;
              render();
              setTimeout(tick, 500);
            } else {
              stopPlayback();
            }
            return;
          }

          wordTimingInterval = setTimeout(tick, 100);
        }

        tick();
      }

      // Audio playback (when audio is available)
      function startAudioPlayback() {
        const pageItems = getPageItems();
        const currentItem = pageItems[currentItemIndex];
        if (!currentItem || !currentItem.audioUrl) {
          startSimulatedPlayback();
          return;
        }

        if (!audioElement) {
          audioElement = new Audio();
        }

        audioElement.src = currentItem.audioUrl;
        audioElement.playbackRate = playbackSpeed;

        audioElement.onloadedmetadata = function() {
          updateProgress(0, audioElement.duration);
        };

        audioElement.ontimeupdate = function() {
          const current = audioElement.currentTime;
          updateProgress(current, audioElement.duration);

          // Find current word based on timing
          if (currentItem.wordTimings) {
            for (let i = 0; i < currentItem.wordTimings.length; i++) {
              const timing = currentItem.wordTimings[i];
              if (current >= timing.startTime && current < timing.endTime) {
                if (i !== currentWordIndex) {
                  highlightWord(i);
                }
                break;
              }
            }
          }

          API.emitOutput('playback.progress', {
            currentTime: current,
            totalTime: audioElement.duration,
            wordIndex: currentWordIndex,
            itemIndex: currentItemIndex
          });
        };

        audioElement.onended = function() {
          API.emitOutput('item.completed', { itemIndex: currentItemIndex, itemId: currentItem.id });

          if (currentItemIndex < pageItems.length - 1) {
            currentItemIndex++;
            currentWordIndex = -1;
            render();
            startAudioPlayback();
          } else {
            stopPlayback();
          }
        };

        audioElement.play().then(function() {
          isPlaying = true;
          playBtn.textContent = '⏸️';
        }).catch(function(err) {
          API.log('Audio playback failed: ' + err.message, 'warn');
          startSimulatedPlayback();
        });
      }

      // Stop playback
      function stopPlayback() {
        isPlaying = false;
        playBtn.textContent = '▶️';

        if (wordTimingInterval) {
          clearTimeout(wordTimingInterval);
          wordTimingInterval = null;
        }

        if (audioElement) {
          audioElement.pause();
        }
      }

      // Toggle playback
      function togglePlayback() {
        if (isPlaying) {
          stopPlayback();
        } else {
          if (playbackMode === 'read') {
            startSimulatedPlayback();
          } else {
            startAudioPlayback();
          }
        }
      }

      // Navigate items
      function goToItem(idx) {
        const pageItems = getPageItems();
        if (idx >= 0 && idx < pageItems.length) {
          const wasPlaying = isPlaying;
          stopPlayback();
          currentItemIndex = idx;
          currentWordIndex = -1;
          simulatedTime = 0;
          render();

          if (wasPlaying) {
            setTimeout(togglePlayback, 100);
          }
        }
      }

      // Initialize
      API.onMount(function(context) {
        const state = context.state || {};
        if (state.items) items = state.items;
        if (state.currentPage) currentPage = state.currentPage;
        if (state.playbackMode) playbackMode = state.playbackMode;
        if (state.playbackSpeed) playbackSpeed = state.playbackSpeed;

        render();
        API.log('StoryPlayerWidget mounted');
      });

      // Play button
      playBtn.addEventListener('click', togglePlayback);

      // Navigation
      prevBtn.addEventListener('click', function() {
        goToItem(currentItemIndex - 1);
      });
      nextBtn.addEventListener('click', function() {
        goToItem(currentItemIndex + 1);
      });
      prevItemBtn.addEventListener('click', function() {
        goToItem(currentItemIndex - 1);
      });
      nextItemBtn.addEventListener('click', function() {
        goToItem(currentItemIndex + 1);
      });

      // Rewind/forward
      rewindBtn.addEventListener('click', function() {
        if (audioElement && isPlaying) {
          audioElement.currentTime = Math.max(0, audioElement.currentTime - 5);
        } else {
          simulatedTime = Math.max(0, simulatedTime - 5);
        }
      });
      forwardBtn.addEventListener('click', function() {
        if (audioElement && isPlaying) {
          audioElement.currentTime = Math.min(audioElement.duration, audioElement.currentTime + 5);
        } else {
          simulatedTime = Math.min(simulatedDuration, simulatedTime + 5);
        }
      });

      // Mode selection
      modeBtns.forEach(btn => {
        btn.addEventListener('click', function() {
          modeBtns.forEach(b => b.classList.remove('active'));
          this.classList.add('active');
          playbackMode = this.dataset.mode;
          API.emitOutput('mode.changed', playbackMode);
          API.setState({ playbackMode });
          API.log('Mode changed to: ' + playbackMode);
        });
      });

      // Speed selection
      speedBtns.forEach(btn => {
        btn.addEventListener('click', function() {
          speedBtns.forEach(b => b.classList.remove('active'));
          this.classList.add('active');
          playbackSpeed = parseFloat(this.dataset.speed);
          if (audioElement) {
            audioElement.playbackRate = playbackSpeed;
          }
          API.setState({ playbackSpeed });
        });
      });

      // Progress bar click
      progressBar.addEventListener('click', function(e) {
        const rect = this.getBoundingClientRect();
        const percent = (e.clientX - rect.left) / rect.width;

        if (audioElement && audioElement.duration) {
          audioElement.currentTime = percent * audioElement.duration;
        } else if (simulatedDuration > 0) {
          simulatedTime = percent * simulatedDuration;
          const pageItems = getPageItems();
          const currentItem = pageItems[currentItemIndex];
          if (currentItem) {
            const words = currentItem.text.split(/\\s+/);
            const msPerWord = (1000 / playbackSpeed) * 0.4;
            const wordIdx = Math.floor((simulatedTime * 1000) / msPerWord);
            highlightWord(Math.min(wordIdx, words.length - 1));
          }
        }
      });

      // Word click
      readingArea.addEventListener('click', function(e) {
        if (e.target.classList.contains('word')) {
          const wordIdx = parseInt(e.target.dataset.wordIdx, 10);
          const itemIdx = parseInt(e.target.dataset.itemIdx, 10);
          const pageItems = getPageItems();
          const item = pageItems[itemIdx];

          if (item) {
            const words = item.text.split(/\\s+/);
            const word = words[wordIdx];

            API.emitOutput('word.tapped', {
              word,
              wordIndex: wordIdx,
              itemIndex: itemIdx,
              itemId: item.id,
              isVocabulary: item.vocabularyIndices && item.vocabularyIndices.includes(wordIdx)
            });
            API.emit('story-player:word-tapped', { word, wordIdx, itemId: item.id });
          }
        }
      });

      // Input handlers
      API.onInput('data.set', function(data) {
        if (Array.isArray(data)) {
          items = data;
          currentItemIndex = 0;
          currentWordIndex = -1;
          render();
        }
      });

      API.onInput('list.load', function(data) {
        if (Array.isArray(data)) {
          items = data;
        } else if (data && Array.isArray(data.items)) {
          items = data.items;
          if (data.pageNumber) currentPage = data.pageNumber;
        }
        currentItemIndex = 0;
        currentWordIndex = -1;
        render();
      });

      API.onInput('audio.load', function(data) {
        if (data && data.items) {
          // Merge audio data into items
          data.items.forEach(audioItem => {
            const item = items.find(i => i.id === audioItem.id);
            if (item) {
              item.audioUrl = audioItem.audioUrl;
              item.wordTimings = audioItem.wordTimings;
            }
          });
        }
        render();
      });

      API.onInput('mode.set', function(mode) {
        if (['read', 'listen', 'karaoke'].includes(mode)) {
          playbackMode = mode;
          modeBtns.forEach(b => {
            b.classList.toggle('active', b.dataset.mode === mode);
          });
          API.emitOutput('mode.changed', playbackMode);
        }
      });

      API.onInput('playback.play', togglePlayback);
      API.onInput('playback.pause', stopPlayback);
      API.onInput('playback.stop', function() {
        stopPlayback();
        currentWordIndex = -1;
        simulatedTime = 0;
        if (audioElement) audioElement.currentTime = 0;
        render();
        updateProgress(0, simulatedDuration || 0);
      });
      API.onInput('playback.next', function() {
        goToItem(currentItemIndex + 1);
      });
      API.onInput('playback.prev', function() {
        goToItem(currentItemIndex - 1);
      });
      API.onInput('speed.set', function(speed) {
        const s = parseFloat(speed);
        if (s > 0) {
          playbackSpeed = s;
          if (audioElement) audioElement.playbackRate = s;
          speedBtns.forEach(b => {
            b.classList.toggle('active', parseFloat(b.dataset.speed) === s);
          });
        }
      });

      // Event listeners
      API.onEvent('story-text:changed', function(event) {
        if (event.payload && event.payload.items) {
          items = event.payload.items;
          render();
        }
      });

      API.onEvent('story-audio:ready', function(event) {
        if (event.payload && event.payload.items) {
          event.payload.items.forEach(audioItem => {
            const item = items.find(i => i.id === audioItem.id);
            if (item) {
              item.audioUrl = audioItem.audioUrl;
              item.wordTimings = audioItem.wordTimings;
            }
          });
          render();
        }
      });

      API.onEvent('storybook:page-changed', function(event) {
        if (event.payload && typeof event.payload.pageNumber === 'number') {
          stopPlayback();
          currentPage = event.payload.pageNumber;
          currentItemIndex = 0;
          currentWordIndex = -1;
          render();
        }
      });

      API.onDestroy(function() {
        stopPlayback();
        if (audioElement) {
          audioElement.src = '';
          audioElement = null;
        }
        API.log('StoryPlayerWidget destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const StoryPlayerWidget: BuiltinWidget = {
  manifest: StoryPlayerWidgetManifest,
  html: StoryPlayerWidgetHTML,
};
