/**
 * StickerNest v2 - Audio Source Widget
 *
 * An audio file player that outputs FFT analysis data for the Creative Suite pipeline.
 * Uses Web Audio API AnalyserNode to provide real-time frequency data.
 */

import type { WidgetManifest } from '../../types/manifest';
import type { BuiltinWidget } from './index';

export const AudioSourceWidgetManifest: WidgetManifest = {
  id: 'stickernest.audio-source',
  name: 'Audio Source',
  version: '1.0.0',
  kind: 'source',
  entry: 'index.html',
  description: 'Audio player with FFT analysis output for pipeline integration',
  author: 'StickerNest',
  tags: ['audio', 'source', 'fft', 'music', 'sound', 'pipeline', 'creative-suite'],
  inputs: {
    src: {
      type: 'string',
      description: 'Audio file URL',
      default: '',
    },
    volume: {
      type: 'number',
      description: 'Volume level (0-1)',
      default: 0.8,
    },
    loop: {
      type: 'boolean',
      description: 'Loop playback',
      default: false,
    },
  },
  outputs: {
    'audio-analysis': {
      type: 'object',
      description: 'Real-time FFT frequency data array',
    },
    playbackState: {
      type: 'object',
      description: 'Current playback state (playing, paused, time, duration)',
    },
    ended: {
      type: 'trigger',
      description: 'Emitted when audio playback ends',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: true,
    supportsAudio: true,
  },
  io: {
    inputs: ['audio.load', 'audio.play', 'audio.pause', 'audio.stop', 'audio.seek', 'volume.set'],
    outputs: ['audio.analysis', 'audio.playbackState', 'audio.ended'],
  },
  size: {
    width: 280,
    height: 160,
    minWidth: 200,
    minHeight: 120,
    aspectRatio: 1.75,
    lockAspectRatio: false,
    scaleMode: 'scale',
  },
};

export const AudioSourceWidgetHTML = `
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
      background: linear-gradient(135deg, #1e1e2e 0%, #2d1b4e 100%);
      padding: 12px;
      gap: 8px;
    }
    .visualizer {
      flex: 1;
      background: rgba(0,0,0,0.3);
      border-radius: 8px;
      position: relative;
      overflow: hidden;
      min-height: 50px;
    }
    .visualizer canvas {
      width: 100%;
      height: 100%;
    }
    .placeholder {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: rgba(255,255,255,0.5);
      font-size: 12px;
      gap: 4px;
    }
    .placeholder-icon { font-size: 24px; }
    .controls {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .btn {
      width: 32px;
      height: 32px;
      border: none;
      border-radius: 50%;
      background: rgba(255,255,255,0.15);
      color: white;
      font-size: 14px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
      flex-shrink: 0;
    }
    .btn:hover { background: rgba(255,255,255,0.25); transform: scale(1.05); }
    .btn.primary { background: #8b5cf6; }
    .btn.primary:hover { background: #7c3aed; }
    .btn.playing { background: #f59e0b; }
    .progress-container {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .progress {
      height: 6px;
      background: rgba(255,255,255,0.1);
      border-radius: 3px;
      cursor: pointer;
      overflow: hidden;
    }
    .progress-bar {
      height: 100%;
      background: linear-gradient(90deg, #8b5cf6, #ec4899);
      border-radius: 3px;
      width: 0%;
      transition: width 0.1s;
    }
    .time {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: rgba(255,255,255,0.6);
      font-variant-numeric: tabular-nums;
    }
    .volume-container {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .volume-slider {
      width: 50px;
      height: 4px;
      -webkit-appearance: none;
      background: rgba(255,255,255,0.2);
      border-radius: 2px;
      cursor: pointer;
    }
    .volume-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 12px;
      height: 12px;
      background: white;
      border-radius: 50%;
      cursor: pointer;
    }
    .file-input {
      display: none;
    }
    .load-btn {
      font-size: 10px;
      padding: 4px 8px;
      border-radius: 4px;
      background: rgba(255,255,255,0.1);
      border: 1px dashed rgba(255,255,255,0.3);
      color: rgba(255,255,255,0.7);
      cursor: pointer;
    }
    .load-btn:hover { background: rgba(255,255,255,0.15); }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="container">
    <div class="visualizer">
      <canvas id="canvas"></canvas>
      <div class="placeholder" id="placeholder">
        <span class="placeholder-icon">🎵</span>
        <span>Load audio file</span>
      </div>
    </div>
    <div class="controls">
      <button class="btn primary" id="playBtn" title="Play/Pause">▶</button>
      <button class="btn" id="stopBtn" title="Stop">■</button>
      <div class="progress-container">
        <div class="progress" id="progress">
          <div class="progress-bar" id="progressBar"></div>
        </div>
        <div class="time">
          <span id="currentTime">0:00</span>
          <span id="duration">0:00</span>
        </div>
      </div>
      <div class="volume-container">
        <span style="color: rgba(255,255,255,0.6); font-size: 12px;">🔊</span>
        <input type="range" class="volume-slider" id="volume" min="0" max="1" step="0.01" value="0.8">
      </div>
      <label class="load-btn" for="fileInput">Load</label>
      <input type="file" class="file-input" id="fileInput" accept="audio/*">
    </div>
  </div>
  <script>
    (function() {
      const API = window.WidgetAPI;
      const canvas = document.getElementById('canvas');
      const ctx = canvas.getContext('2d');
      const placeholder = document.getElementById('placeholder');
      const playBtn = document.getElementById('playBtn');
      const stopBtn = document.getElementById('stopBtn');
      const progress = document.getElementById('progress');
      const progressBar = document.getElementById('progressBar');
      const currentTimeEl = document.getElementById('currentTime');
      const durationEl = document.getElementById('duration');
      const volumeSlider = document.getElementById('volume');
      const fileInput = document.getElementById('fileInput');

      let audioContext = null;
      let analyser = null;
      let source = null;
      let gainNode = null;
      let audio = null;
      let isPlaying = false;
      let animationId = null;
      let dataArray = null;

      function initAudioContext() {
        if (audioContext) return;
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;
        gainNode = audioContext.createGain();
        analyser.connect(gainNode);
        gainNode.connect(audioContext.destination);
        dataArray = new Uint8Array(analyser.frequencyBinCount);
      }

      function resumeContext() {
        if (audioContext && audioContext.state === 'suspended') {
          audioContext.resume();
        }
      }

      function formatTime(seconds) {
        if (!isFinite(seconds)) return '0:00';
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return mins + ':' + String(secs).padStart(2, '0');
      }

      function resizeCanvas() {
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;
      }

      function drawVisualizer() {
        if (!analyser || !dataArray) return;
        analyser.getByteFrequencyData(dataArray);

        const width = canvas.width;
        const height = canvas.height;
        ctx.clearRect(0, 0, width, height);

        const barCount = dataArray.length;
        const barWidth = width / barCount;
        const gradient = ctx.createLinearGradient(0, height, 0, 0);
        gradient.addColorStop(0, '#8b5cf6');
        gradient.addColorStop(0.5, '#ec4899');
        gradient.addColorStop(1, '#f59e0b');

        for (let i = 0; i < barCount; i++) {
          const barHeight = (dataArray[i] / 255) * height;
          ctx.fillStyle = gradient;
          ctx.fillRect(i * barWidth, height - barHeight, barWidth - 1, barHeight);
        }

        // Emit FFT data to pipeline (throttled)
        if (isPlaying) {
          API.emitOutput('audio.analysis', {
            frequencyData: Array.from(dataArray),
            averageFrequency: dataArray.reduce((a, b) => a + b, 0) / dataArray.length / 255,
            bass: dataArray.slice(0, 4).reduce((a, b) => a + b, 0) / 4 / 255,
            mid: dataArray.slice(4, 20).reduce((a, b) => a + b, 0) / 16 / 255,
            treble: dataArray.slice(20).reduce((a, b) => a + b, 0) / (dataArray.length - 20) / 255,
          });
        }

        animationId = requestAnimationFrame(drawVisualizer);
      }

      function loadAudio(src) {
        initAudioContext();
        resumeContext();

        if (audio) {
          audio.pause();
          audio.src = '';
          if (source) {
            source.disconnect();
            source = null;
          }
        }

        audio = new Audio();
        audio.crossOrigin = 'anonymous';
        audio.volume = parseFloat(volumeSlider.value);

        audio.addEventListener('loadedmetadata', function() {
          durationEl.textContent = formatTime(audio.duration);
          placeholder.classList.add('hidden');
          API.log('Audio loaded: ' + src);
        });

        audio.addEventListener('timeupdate', function() {
          const pct = (audio.currentTime / audio.duration) * 100;
          progressBar.style.width = pct + '%';
          currentTimeEl.textContent = formatTime(audio.currentTime);
          API.emitOutput('audio.playbackState', {
            playing: isPlaying,
            currentTime: audio.currentTime,
            duration: audio.duration,
            progress: audio.currentTime / audio.duration
          });
        });

        audio.addEventListener('ended', function() {
          isPlaying = false;
          updateControls();
          API.emitOutput('audio.ended', {});
          if (animationId) {
            cancelAnimationFrame(animationId);
            animationId = null;
          }
        });

        audio.addEventListener('error', function(e) {
          API.warn('Failed to load audio: ' + (e.message || 'Unknown error'));
        });

        const resolvedSrc = API.getAssetUrl ? API.getAssetUrl(src) : src;
        audio.src = resolvedSrc;
        audio.load();

        source = audioContext.createMediaElementSource(audio);
        source.connect(analyser);
      }

      function play() {
        if (!audio) return;
        resumeContext();
        audio.play();
        isPlaying = true;
        updateControls();
        resizeCanvas();
        drawVisualizer();
        API.log('Audio playing');
      }

      function pause() {
        if (!audio) return;
        audio.pause();
        isPlaying = false;
        updateControls();
        if (animationId) {
          cancelAnimationFrame(animationId);
          animationId = null;
        }
        API.log('Audio paused');
      }

      function stop() {
        if (!audio) return;
        audio.pause();
        audio.currentTime = 0;
        isPlaying = false;
        updateControls();
        progressBar.style.width = '0%';
        currentTimeEl.textContent = '0:00';
        if (animationId) {
          cancelAnimationFrame(animationId);
          animationId = null;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }

      function updateControls() {
        playBtn.textContent = isPlaying ? '⏸' : '▶';
        playBtn.classList.toggle('playing', isPlaying);
      }

      // Initialize
      API.onMount(function(context) {
        const state = context.state || {};
        volumeSlider.value = state.volume || 0.8;
        resizeCanvas();
        if (state.src) {
          loadAudio(state.src);
        }
        API.log('AudioSourceWidget mounted');
      });

      // UI Controls
      playBtn.addEventListener('click', function() {
        if (isPlaying) {
          pause();
        } else {
          play();
        }
      });

      stopBtn.addEventListener('click', stop);

      progress.addEventListener('click', function(e) {
        if (!audio || !audio.duration) return;
        const rect = progress.getBoundingClientRect();
        const pct = (e.clientX - rect.left) / rect.width;
        audio.currentTime = pct * audio.duration;
      });

      volumeSlider.addEventListener('input', function() {
        if (audio) audio.volume = parseFloat(volumeSlider.value);
        if (gainNode) gainNode.gain.value = parseFloat(volumeSlider.value);
        API.setState({ volume: parseFloat(volumeSlider.value) });
      });

      fileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
          const url = URL.createObjectURL(file);
          loadAudio(url);
          API.setState({ src: file.name });
        }
      });

      // Pipeline inputs
      API.onInput('audio.load', function(data) {
        const src = typeof data === 'string' ? data : (data && data.src);
        if (src) {
          loadAudio(src);
          API.setState({ src: src });
        }
      });

      API.onInput('audio.play', play);
      API.onInput('audio.pause', pause);
      API.onInput('audio.stop', stop);

      API.onInput('audio.seek', function(value) {
        if (!audio) return;
        const time = typeof value === 'number' ? value :
                     (value && value.time !== undefined) ? value.time :
                     (value && value.progress !== undefined) ? value.progress * audio.duration : null;
        if (time !== null && isFinite(time)) {
          audio.currentTime = Math.max(0, Math.min(time, audio.duration));
        }
      });

      API.onInput('volume.set', function(value) {
        const vol = typeof value === 'number' ? value : (value && value.volume) || 0.8;
        volumeSlider.value = Math.max(0, Math.min(1, vol));
        if (audio) audio.volume = parseFloat(volumeSlider.value);
        if (gainNode) gainNode.gain.value = parseFloat(volumeSlider.value);
        API.setState({ volume: parseFloat(volumeSlider.value) });
      });

      // Handle resize
      window.addEventListener('resize', resizeCanvas);

      API.onDestroy(function() {
        if (animationId) cancelAnimationFrame(animationId);
        if (audio) {
          audio.pause();
          audio.src = '';
        }
        if (source) source.disconnect();
        if (audioContext) audioContext.close();
      });
    })();
  </script>
</body>
</html>
`;

export const AudioSourceWidget: BuiltinWidget = {
  manifest: AudioSourceWidgetManifest,
  html: AudioSourceWidgetHTML,
};
