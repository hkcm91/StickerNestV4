/**
 * StickerNest v2 - Story Audio Recorder Widget
 *
 * An audio recording/generation widget for the storybook pipeline.
 * Records audio for text items word-by-word or sentence-by-sentence,
 * generates TTS fallbacks, and creates timestamp data for sync.
 *
 * Pipeline Role: Audio production in the storybook reading pipeline.
 * Inputs: text list from StoryTextListWidget
 * Outputs: audio data with word timings → StoryPlayerWidget
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';
import { COLORS, SIZES, TIMING, CSS, SCROLLBAR_CSS } from './constants';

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
 * Recorded audio item
 */
export interface AudioItem {
  id: string;
  textItemId: string;
  text: string;
  /** Audio blob URL */
  audioUrl: string | null;
  /** Word timings */
  wordTimings: WordTiming[];
  /** Recording status */
  status: 'pending' | 'recording' | 'recorded' | 'generated' | 'error';
  /** Audio duration in seconds */
  duration: number;
  /** Created timestamp */
  createdAt: number;
}

/**
 * Recording mode
 */
export type RecordingMode = 'sentence' | 'word';

export const StoryAudioRecorderWidgetManifest: WidgetManifest = {
  id: 'stickernest.story-audio-recorder',
  name: 'Story Audio Recorder',
  version: '1.0.0',
  kind: 'interactive',
  entry: 'index.html',
  description: 'Record or generate audio for storybook text with word-level timing',
  author: 'StickerNest',
  tags: ['storybook', 'audio', 'recording', 'tts', 'language', 'pipeline', 'reading'],
  inputs: {
    items: {
      type: 'array',
      description: 'Text items to create audio for',
      default: [],
    },
    mode: {
      type: 'string',
      description: 'Recording mode: sentence or word',
      default: 'sentence',
    },
  },
  outputs: {
    audioReady: {
      type: 'object',
      description: 'Emitted when audio is ready { audioUrl, wordTimings[] }',
    },
    wordRecorded: {
      type: 'object',
      description: 'Emitted when a word is recorded { index, word, audioBlob }',
    },
    timelineUpdated: {
      type: 'object',
      description: 'Full word-timestamp mapping updated',
    },
    allAudioReady: {
      type: 'array',
      description: 'All audio items ready for playback',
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
      'text.load',
      'record.start',
      'record.stop',
      'generate.tts',
      'word.record',
      'timeline.adjust',
    ],
    outputs: [
      'audio.ready',
      'word.recorded',
      'timeline.updated',
      'audio.all-ready',
      'data.changed',
    ],
  },
  events: {
    emits: ['story-audio:ready', 'story-audio:word-recorded', 'story-audio:timeline-updated'],
    listens: ['story-text:changed', 'story-text:item-selected'],
  },
  size: {
    width: 360,
    height: 520,
    minWidth: 300,
    minHeight: 400,
    scaleMode: 'stretch',
  },
};

export const StoryAudioRecorderWidgetHTML = `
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
      background: linear-gradient(135deg, #1e1e2e 0%, #2d1b4e 100%);
      color: ${COLORS.white.primary};
      border-radius: ${SIZES.borderRadius.lg}px;
      overflow: hidden;
    }

    /* Header */
    .header {
      padding: ${SIZES.padding.lg}px;
      background: ${COLORS.black.subtle};
      border-bottom: 1px solid ${COLORS.white.border};
    }
    .header-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: ${SIZES.gap.sm}px;
    }
    .header h2 {
      font-size: ${SIZES.fontSize.lg}px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: ${SIZES.gap.sm}px;
    }
    .header h2::before {
      content: '🎙️';
    }
    .status-badge {
      font-size: ${SIZES.fontSize.xs}px;
      padding: 4px 10px;
      border-radius: 12px;
      background: ${COLORS.accent.ghost};
    }
    .status-badge.recording {
      background: #dc2626;
      animation: pulse 1s infinite;
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.6; }
    }

    /* Mode selector */
    .mode-selector {
      display: flex;
      gap: ${SIZES.gap.sm}px;
    }
    .mode-btn {
      padding: 6px 14px;
      border: 1px solid ${COLORS.white.border};
      border-radius: 16px;
      background: transparent;
      color: ${COLORS.white.secondary};
      font-size: ${SIZES.fontSize.xs}px;
      cursor: pointer;
      transition: ${CSS.transitionFast};
    }
    .mode-btn:hover {
      background: ${COLORS.white.ghost};
    }
    .mode-btn.active {
      background: ${COLORS.accent.subtle};
      border-color: ${COLORS.accent.medium};
      color: ${COLORS.accent.base};
    }

    /* Text display */
    .text-display {
      padding: ${SIZES.padding.lg}px;
      background: ${COLORS.black.light};
      border-bottom: 1px solid ${COLORS.white.ghost};
    }
    .text-label {
      font-size: ${SIZES.fontSize.xs}px;
      color: ${COLORS.white.muted};
      margin-bottom: 8px;
    }
    .text-content {
      font-size: ${SIZES.fontSize.lg}px;
      line-height: 1.6;
    }
    .text-content .word {
      display: inline;
      padding: 2px 4px;
      margin: 0 1px;
      border-radius: 3px;
      cursor: pointer;
      transition: ${CSS.transitionFast};
    }
    .text-content .word:hover {
      background: ${COLORS.white.faint};
    }
    .text-content .word.recorded {
      background: #22c55e;
      color: #000;
    }
    .text-content .word.recording {
      background: #dc2626;
      color: white;
      animation: pulse 0.5s infinite;
    }
    .text-content .word.pending {
      opacity: 0.6;
    }
    .text-content .word.selected {
      background: ${COLORS.accent.medium};
      color: white;
    }

    /* Audio list */
    .audio-list {
      flex: 1;
      overflow-y: auto;
      padding: ${SIZES.padding.sm}px;
    }

    .audio-item {
      display: flex;
      flex-direction: column;
      gap: ${SIZES.gap.sm}px;
      padding: ${SIZES.padding.md}px;
      margin-bottom: ${SIZES.gap.sm}px;
      background: ${COLORS.white.ghost};
      border-radius: ${SIZES.borderRadius.md}px;
      border: 1px solid transparent;
      cursor: pointer;
      transition: ${CSS.transitionNormal};
    }
    .audio-item:hover {
      border-color: ${COLORS.white.border};
    }
    .audio-item.selected {
      background: ${COLORS.accent.ghost};
      border-color: ${COLORS.accent.medium};
    }

    .audio-item-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .audio-item-text {
      font-size: ${SIZES.fontSize.sm}px;
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .audio-item-status {
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 4px;
    }
    .audio-item-status.pending {
      background: ${COLORS.white.ghost};
      color: ${COLORS.white.muted};
    }
    .audio-item-status.recorded {
      background: #22c55e;
      color: #000;
    }
    .audio-item-status.generated {
      background: #3b82f6;
      color: white;
    }
    .audio-item-status.recording {
      background: #dc2626;
      color: white;
    }

    .audio-item-controls {
      display: flex;
      gap: ${SIZES.gap.xs}px;
    }
    .audio-item-btn {
      padding: 6px 10px;
      border: none;
      border-radius: ${SIZES.borderRadius.sm}px;
      background: ${COLORS.white.ghost};
      color: ${COLORS.white.secondary};
      font-size: ${SIZES.fontSize.xs}px;
      cursor: pointer;
      transition: ${CSS.transitionFast};
    }
    .audio-item-btn:hover {
      background: ${COLORS.white.faint};
      color: white;
    }
    .audio-item-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Timeline editor (mini) */
    .timeline-mini {
      height: 24px;
      background: ${COLORS.black.medium};
      border-radius: 4px;
      overflow: hidden;
      display: flex;
    }
    .timeline-word {
      flex: 1;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 8px;
      border-right: 1px solid ${COLORS.black.light};
      transition: ${CSS.transitionFast};
    }
    .timeline-word:last-child {
      border-right: none;
    }
    .timeline-word.recorded {
      background: rgba(34, 197, 94, 0.3);
    }
    .timeline-word:hover {
      background: ${COLORS.accent.ghost};
    }

    /* Record controls */
    .record-controls {
      padding: ${SIZES.padding.lg}px;
      background: ${COLORS.black.subtle};
      border-top: 1px solid ${COLORS.white.border};
    }

    .record-main {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: ${SIZES.gap.lg}px;
      margin-bottom: ${SIZES.gap.md}px;
    }

    .record-btn {
      width: 64px;
      height: 64px;
      border: none;
      border-radius: 50%;
      background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%);
      color: white;
      font-size: 28px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: ${CSS.transitionNormal};
      box-shadow: 0 4px 12px rgba(220, 38, 38, 0.4);
    }
    .record-btn:hover {
      transform: scale(1.05);
      box-shadow: 0 6px 16px rgba(220, 38, 38, 0.5);
    }
    .record-btn.recording {
      background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
      animation: pulse 1s infinite;
    }

    .secondary-btn {
      width: 48px;
      height: 48px;
      border: none;
      border-radius: 50%;
      background: ${COLORS.white.ghost};
      color: ${COLORS.white.secondary};
      font-size: 20px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: ${CSS.transitionFast};
    }
    .secondary-btn:hover {
      background: ${COLORS.white.faint};
      color: white;
    }
    .secondary-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Generate TTS section */
    .tts-section {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: ${SIZES.gap.sm}px;
      padding-top: ${SIZES.gap.md}px;
      border-top: 1px solid ${COLORS.white.ghost};
    }
    .tts-btn {
      padding: 8px 16px;
      border: 1px solid ${COLORS.accent.medium};
      border-radius: 20px;
      background: transparent;
      color: ${COLORS.accent.light};
      font-size: ${SIZES.fontSize.sm}px;
      cursor: pointer;
      transition: ${CSS.transitionFast};
    }
    .tts-btn:hover {
      background: ${COLORS.accent.ghost};
    }
    .tts-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Empty state */
    .empty {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      color: ${COLORS.white.muted};
      padding: 32px;
    }
    .empty-icon {
      font-size: 48px;
      margin-bottom: 12px;
      opacity: 0.5;
    }

    /* Footer stats */
    .footer-stats {
      padding: ${SIZES.padding.sm}px ${SIZES.padding.lg}px;
      background: ${COLORS.black.medium};
      display: flex;
      justify-content: space-between;
      font-size: ${SIZES.fontSize.xs}px;
      color: ${COLORS.white.muted};
    }

    /* Waveform (simple visualization) */
    .waveform {
      height: 40px;
      background: ${COLORS.black.medium};
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 2px;
      padding: 0 8px;
    }
    .waveform-bar {
      width: 3px;
      background: ${COLORS.accent.medium};
      border-radius: 2px;
      transition: height 0.05s ease;
    }
    .waveform.recording .waveform-bar {
      animation: waveAnim 0.3s infinite alternate;
    }
    @keyframes waveAnim {
      from { height: 10px; }
      to { height: 30px; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="header-top">
        <h2>Audio Recorder</h2>
        <span class="status-badge" id="statusBadge">Ready</span>
      </div>
      <div class="mode-selector">
        <button class="mode-btn active" data-mode="sentence">📝 Sentence</button>
        <button class="mode-btn" data-mode="word">🔤 Word-by-Word</button>
      </div>
    </div>

    <div class="text-display" id="textDisplay">
      <div class="text-label">Current Text:</div>
      <div class="text-content" id="textContent">Select a text item to record</div>
    </div>

    <div class="audio-list" id="audioList">
      <div class="empty">
        <div class="empty-icon">🎤</div>
        <div>No text items loaded</div>
        <div style="font-size: 12px; margin-top: 8px;">Connect to Story Text List widget</div>
      </div>
    </div>

    <div class="record-controls">
      <div class="record-main">
        <button class="secondary-btn" id="prevItemBtn" title="Previous item">⏮️</button>
        <button class="secondary-btn" id="playBtn" title="Play recording" disabled>▶️</button>
        <button class="record-btn" id="recordBtn" title="Record">🎙️</button>
        <button class="secondary-btn" id="stopBtn" title="Stop" disabled>⏹️</button>
        <button class="secondary-btn" id="nextItemBtn" title="Next item">⏭️</button>
      </div>

      <div class="waveform" id="waveform">
        ${Array(20).fill(0).map(() => '<div class="waveform-bar" style="height: 10px;"></div>').join('')}
      </div>

      <div class="tts-section">
        <button class="tts-btn" id="generateTtsBtn">🤖 Generate TTS</button>
        <button class="tts-btn" id="generateAllBtn">📚 Generate All</button>
      </div>
    </div>

    <div class="footer-stats">
      <span id="recordedCount">0 / 0 recorded</span>
      <span id="totalDuration">Total: 0:00</span>
    </div>
  </div>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // DOM elements
      const textDisplay = document.getElementById('textDisplay');
      const textContent = document.getElementById('textContent');
      const audioList = document.getElementById('audioList');
      const statusBadge = document.getElementById('statusBadge');
      const recordBtn = document.getElementById('recordBtn');
      const stopBtn = document.getElementById('stopBtn');
      const playBtn = document.getElementById('playBtn');
      const prevItemBtn = document.getElementById('prevItemBtn');
      const nextItemBtn = document.getElementById('nextItemBtn');
      const generateTtsBtn = document.getElementById('generateTtsBtn');
      const generateAllBtn = document.getElementById('generateAllBtn');
      const waveform = document.getElementById('waveform');
      const recordedCountEl = document.getElementById('recordedCount');
      const totalDurationEl = document.getElementById('totalDuration');
      const modeBtns = document.querySelectorAll('.mode-btn');
      const waveformBars = waveform.querySelectorAll('.waveform-bar');

      // State
      let textItems = [];
      let audioItems = [];
      let selectedItemIndex = 0;
      let recordingMode = 'sentence';
      let selectedWordIndex = -1;
      let isRecording = false;
      let mediaRecorder = null;
      let audioChunks = [];
      let audioContext = null;
      let analyser = null;
      let audioElement = null;
      let recordStartTime = 0;

      // Generate unique ID
      function generateId() {
        return 'audio-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
      }

      // Format time
      function formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return mins + ':' + (secs < 10 ? '0' : '') + secs;
      }

      // Get or create audio item for text item
      function getAudioItem(textItemId) {
        let item = audioItems.find(a => a.textItemId === textItemId);
        if (!item) {
          const textItem = textItems.find(t => t.id === textItemId);
          if (textItem) {
            item = {
              id: generateId(),
              textItemId: textItemId,
              text: textItem.text,
              audioUrl: null,
              wordTimings: [],
              status: 'pending',
              duration: 0,
              createdAt: Date.now()
            };
            audioItems.push(item);
          }
        }
        return item;
      }

      // Render audio list
      function render() {
        if (textItems.length === 0) {
          audioList.innerHTML = \`
            <div class="empty">
              <div class="empty-icon">🎤</div>
              <div>No text items loaded</div>
              <div style="font-size: 12px; margin-top: 8px;">Connect to Story Text List widget</div>
            </div>
          \`;
          return;
        }

        audioList.innerHTML = textItems.map((textItem, idx) => {
          const audioItem = audioItems.find(a => a.textItemId === textItem.id);
          const status = audioItem ? audioItem.status : 'pending';
          const isSelected = idx === selectedItemIndex;

          // Mini timeline
          const words = textItem.text.split(/\\s+/);
          const timelineHtml = words.map((word, wordIdx) => {
            const timing = audioItem && audioItem.wordTimings.find(t => t.index === wordIdx);
            const recordedClass = timing ? ' recorded' : '';
            return '<div class="timeline-word' + recordedClass + '" title="' + escapeHtml(word) + '"></div>';
          }).join('');

          return \`
            <div class="audio-item\${isSelected ? ' selected' : ''}" data-idx="\${idx}">
              <div class="audio-item-header">
                <span class="audio-item-text">\${escapeHtml(textItem.text)}</span>
                <span class="audio-item-status \${status}">\${status}</span>
              </div>
              <div class="timeline-mini">\${timelineHtml}</div>
              <div class="audio-item-controls">
                <button class="audio-item-btn" data-action="record" \${isRecording ? 'disabled' : ''}>🎙️ Record</button>
                <button class="audio-item-btn" data-action="play" \${!audioItem || !audioItem.audioUrl ? 'disabled' : ''}>▶️ Play</button>
                <button class="audio-item-btn" data-action="tts">🤖 TTS</button>
                <button class="audio-item-btn" data-action="clear" \${!audioItem || status === 'pending' ? 'disabled' : ''}>🗑️</button>
              </div>
            </div>
          \`;
        }).join('');

        // Update selected text display
        updateTextDisplay();
        updateStats();
      }

      function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
      }

      // Update text display with word highlighting
      function updateTextDisplay() {
        const textItem = textItems[selectedItemIndex];
        if (!textItem) {
          textContent.textContent = 'Select a text item to record';
          return;
        }

        const audioItem = audioItems.find(a => a.textItemId === textItem.id);
        const words = textItem.text.split(/\\s+/);

        textContent.innerHTML = words.map((word, idx) => {
          const classes = ['word'];
          const timing = audioItem && audioItem.wordTimings.find(t => t.index === idx);

          if (timing) {
            classes.push('recorded');
          } else {
            classes.push('pending');
          }

          if (recordingMode === 'word' && idx === selectedWordIndex) {
            classes.push('selected');
            if (isRecording) {
              classes.push('recording');
            }
          }

          return '<span class="' + classes.join(' ') + '" data-word-idx="' + idx + '">' + escapeHtml(word) + '</span>';
        }).join(' ');
      }

      // Update stats
      function updateStats() {
        const recorded = audioItems.filter(a => a.status === 'recorded' || a.status === 'generated').length;
        recordedCountEl.textContent = recorded + ' / ' + textItems.length + ' recorded';

        const totalDuration = audioItems.reduce((sum, a) => sum + (a.duration || 0), 0);
        totalDurationEl.textContent = 'Total: ' + formatTime(totalDuration);
      }

      // Start recording
      async function startRecording() {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

          audioContext = new (window.AudioContext || window.webkitAudioContext)();
          analyser = audioContext.createAnalyser();
          const source = audioContext.createMediaStreamSource(stream);
          source.connect(analyser);
          analyser.fftSize = 64;

          mediaRecorder = new MediaRecorder(stream);
          audioChunks = [];

          mediaRecorder.ondataavailable = function(e) {
            audioChunks.push(e.data);
          };

          mediaRecorder.onstop = function() {
            const blob = new Blob(audioChunks, { type: 'audio/webm' });
            const audioUrl = URL.createObjectURL(blob);
            const duration = (Date.now() - recordStartTime) / 1000;

            saveRecording(audioUrl, duration);

            stream.getTracks().forEach(track => track.stop());
            isRecording = false;
            updateUI();
          };

          mediaRecorder.start();
          recordStartTime = Date.now();
          isRecording = true;
          updateUI();
          startVisualization();

          API.log('Recording started');
        } catch (err) {
          API.log('Failed to start recording: ' + err.message, 'error');
          alert('Microphone access denied. Please allow microphone access.');
        }
      }

      // Stop recording
      function stopRecording() {
        if (mediaRecorder && mediaRecorder.state === 'recording') {
          mediaRecorder.stop();
        }
      }

      // Save recording
      function saveRecording(audioUrl, duration) {
        const textItem = textItems[selectedItemIndex];
        if (!textItem) return;

        let audioItem = getAudioItem(textItem.id);
        audioItem.audioUrl = audioUrl;
        audioItem.duration = duration;
        audioItem.status = 'recorded';

        // Generate simple word timings (evenly distributed)
        const words = textItem.text.split(/\\s+/);
        const msPerWord = (duration * 1000) / words.length;

        audioItem.wordTimings = words.map((word, idx) => ({
          word,
          index: idx,
          startTime: (idx * msPerWord) / 1000,
          endTime: ((idx + 1) * msPerWord) / 1000
        }));

        render();
        emitAudioReady(audioItem);

        API.log('Recording saved: ' + formatTime(duration));
      }

      // Generate TTS for item
      async function generateTTS(itemIndex) {
        const textItem = textItems[itemIndex];
        if (!textItem) return;

        let audioItem = getAudioItem(textItem.id);
        audioItem.status = 'generating';
        render();

        try {
          // Use Web Speech API for TTS
          const utterance = new SpeechSynthesisUtterance(textItem.text);
          utterance.rate = 0.9;
          utterance.pitch = 1;

          // Record the TTS output
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          // Note: This is a simplified approach. Real TTS would need audio capture from system audio

          // For demo purposes, we'll simulate TTS completion
          await new Promise((resolve) => {
            utterance.onend = resolve;
            speechSynthesis.speak(utterance);
          });

          // Simulate audio data
          const words = textItem.text.split(/\\s+/);
          const estimatedDuration = words.length * 0.4; // ~400ms per word

          audioItem.duration = estimatedDuration;
          audioItem.status = 'generated';
          audioItem.wordTimings = words.map((word, idx) => ({
            word,
            index: idx,
            startTime: idx * 0.4,
            endTime: (idx + 1) * 0.4
          }));

          render();
          emitAudioReady(audioItem);

          API.log('TTS generated for: ' + textItem.text.substring(0, 30) + '...');
        } catch (err) {
          audioItem.status = 'error';
          render();
          API.log('TTS generation failed: ' + err.message, 'error');
        }
      }

      // Generate TTS for all items
      async function generateAllTTS() {
        generateAllBtn.disabled = true;
        generateAllBtn.textContent = '⏳ Generating...';

        for (let i = 0; i < textItems.length; i++) {
          const audioItem = audioItems.find(a => a.textItemId === textItems[i].id);
          if (!audioItem || audioItem.status === 'pending') {
            await generateTTS(i);
            await new Promise(r => setTimeout(r, 500)); // Delay between items
          }
        }

        generateAllBtn.disabled = false;
        generateAllBtn.textContent = '📚 Generate All';

        // Emit all audio ready
        API.emitOutput('audio.all-ready', audioItems);
        API.emit('story-audio:ready', { items: audioItems });
      }

      // Play audio
      function playAudio(itemIndex) {
        const textItem = textItems[itemIndex];
        const audioItem = audioItems.find(a => a.textItemId === textItem.id);

        if (!audioItem) return;

        if (audioItem.audioUrl) {
          if (!audioElement) {
            audioElement = new Audio();
          }
          audioElement.src = audioItem.audioUrl;
          audioElement.play();
        } else if (audioItem.status === 'generated') {
          // Play TTS
          const utterance = new SpeechSynthesisUtterance(textItem.text);
          utterance.rate = 0.9;
          speechSynthesis.speak(utterance);
        }
      }

      // Clear recording
      function clearRecording(itemIndex) {
        const textItem = textItems[itemIndex];
        const audioItem = audioItems.find(a => a.textItemId === textItem.id);

        if (audioItem) {
          if (audioItem.audioUrl) {
            URL.revokeObjectURL(audioItem.audioUrl);
          }
          audioItem.audioUrl = null;
          audioItem.wordTimings = [];
          audioItem.status = 'pending';
          audioItem.duration = 0;
          render();
        }
      }

      // Emit audio ready event
      function emitAudioReady(audioItem) {
        API.emitOutput('audio.ready', {
          id: audioItem.id,
          textItemId: audioItem.textItemId,
          audioUrl: audioItem.audioUrl,
          wordTimings: audioItem.wordTimings,
          duration: audioItem.duration
        });

        API.emitOutput('timeline.updated', {
          itemId: audioItem.textItemId,
          wordTimings: audioItem.wordTimings
        });

        API.emit('story-audio:timeline-updated', {
          itemId: audioItem.textItemId,
          wordTimings: audioItem.wordTimings
        });
      }

      // Update UI state
      function updateUI() {
        statusBadge.textContent = isRecording ? 'Recording...' : 'Ready';
        statusBadge.classList.toggle('recording', isRecording);
        recordBtn.classList.toggle('recording', isRecording);
        stopBtn.disabled = !isRecording;
        recordBtn.disabled = isRecording;

        waveform.classList.toggle('recording', isRecording);

        const audioItem = audioItems.find(a => a.textItemId === textItems[selectedItemIndex]?.id);
        playBtn.disabled = !audioItem || !audioItem.audioUrl;

        prevItemBtn.disabled = selectedItemIndex === 0;
        nextItemBtn.disabled = selectedItemIndex >= textItems.length - 1;
      }

      // Waveform visualization
      function startVisualization() {
        if (!analyser) return;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        function draw() {
          if (!isRecording) return;

          analyser.getByteFrequencyData(dataArray);

          waveformBars.forEach((bar, i) => {
            const value = dataArray[i] || 0;
            const height = Math.max(4, (value / 255) * 36);
            bar.style.height = height + 'px';
          });

          requestAnimationFrame(draw);
        }

        draw();
      }

      // Initialize
      API.onMount(function(context) {
        const state = context.state || {};
        if (state.audioItems) audioItems = state.audioItems;
        if (state.recordingMode) recordingMode = state.recordingMode;

        render();
        updateUI();
        API.log('StoryAudioRecorderWidget mounted');
      });

      // Record button
      recordBtn.addEventListener('click', function() {
        if (isRecording) {
          stopRecording();
        } else {
          startRecording();
        }
      });

      // Stop button
      stopBtn.addEventListener('click', stopRecording);

      // Play button
      playBtn.addEventListener('click', function() {
        playAudio(selectedItemIndex);
      });

      // Navigation
      prevItemBtn.addEventListener('click', function() {
        if (selectedItemIndex > 0) {
          selectedItemIndex--;
          selectedWordIndex = -1;
          render();
          updateUI();
        }
      });

      nextItemBtn.addEventListener('click', function() {
        if (selectedItemIndex < textItems.length - 1) {
          selectedItemIndex++;
          selectedWordIndex = -1;
          render();
          updateUI();
        }
      });

      // TTS buttons
      generateTtsBtn.addEventListener('click', function() {
        generateTTS(selectedItemIndex);
      });

      generateAllBtn.addEventListener('click', generateAllTTS);

      // Mode selection
      modeBtns.forEach(btn => {
        btn.addEventListener('click', function() {
          modeBtns.forEach(b => b.classList.remove('active'));
          this.classList.add('active');
          recordingMode = this.dataset.mode;
          selectedWordIndex = -1;
          render();
          API.setState({ recordingMode });
        });
      });

      // Audio list clicks
      audioList.addEventListener('click', function(e) {
        const itemEl = e.target.closest('.audio-item');
        const actionBtn = e.target.closest('.audio-item-btn');

        if (actionBtn && itemEl) {
          const idx = parseInt(itemEl.dataset.idx, 10);
          const action = actionBtn.dataset.action;

          if (action === 'record') {
            selectedItemIndex = idx;
            render();
            updateUI();
            startRecording();
          } else if (action === 'play') {
            playAudio(idx);
          } else if (action === 'tts') {
            generateTTS(idx);
          } else if (action === 'clear') {
            clearRecording(idx);
          }
        } else if (itemEl) {
          selectedItemIndex = parseInt(itemEl.dataset.idx, 10);
          selectedWordIndex = -1;
          render();
          updateUI();
        }
      });

      // Text display word clicks (for word-by-word mode)
      textContent.addEventListener('click', function(e) {
        if (e.target.classList.contains('word') && recordingMode === 'word') {
          selectedWordIndex = parseInt(e.target.dataset.wordIdx, 10);
          updateTextDisplay();
        }
      });

      // Input handlers
      API.onInput('data.set', function(data) {
        if (Array.isArray(data)) {
          textItems = data;
          selectedItemIndex = 0;
          render();
          updateUI();
        }
      });

      API.onInput('text.load', function(data) {
        if (Array.isArray(data)) {
          textItems = data;
        } else if (data && Array.isArray(data.items)) {
          textItems = data.items;
        }
        selectedItemIndex = 0;
        render();
        updateUI();
      });

      API.onInput('record.start', startRecording);
      API.onInput('record.stop', stopRecording);

      API.onInput('generate.tts', function(data) {
        if (typeof data === 'number') {
          generateTTS(data);
        } else if (data === 'all') {
          generateAllTTS();
        } else {
          generateTTS(selectedItemIndex);
        }
      });

      // Event listeners
      API.onEvent('story-text:changed', function(event) {
        if (event.payload && event.payload.items) {
          textItems = event.payload.items;
          render();
          updateUI();
        }
      });

      API.onEvent('story-text:item-selected', function(event) {
        if (event.payload) {
          const idx = textItems.findIndex(t => t.id === event.payload.id);
          if (idx >= 0) {
            selectedItemIndex = idx;
            render();
            updateUI();
          }
        }
      });

      API.onDestroy(function() {
        if (isRecording) {
          stopRecording();
        }
        if (audioElement) {
          audioElement.pause();
          audioElement = null;
        }
        audioItems.forEach(item => {
          if (item.audioUrl) {
            URL.revokeObjectURL(item.audioUrl);
          }
        });
        API.log('StoryAudioRecorderWidget destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const StoryAudioRecorderWidget: BuiltinWidget = {
  manifest: StoryAudioRecorderWidgetManifest,
  html: StoryAudioRecorderWidgetHTML,
};
