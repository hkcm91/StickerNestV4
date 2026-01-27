/**
 * StickerNest - Environment Theme Selector Widget
 *
 * Control the 3D/VR environment theme with beautiful visual previews.
 * Switch between different immersive environments:
 * - Cosmos: Purple geometric meshes, aurora, nebulae
 * - Forest: Procedural trees, grass, fireflies
 * - Galaxy: Deep space milky way, shooting stars
 * - Interior: Cozy explorable room
 * - Earth Orbit: Realistic Earth view from space
 * - Colorful Starfield: Dark blue sky with twinkling colorful stars
 *
 * Features:
 * - Visual preview cards for each theme
 * - Intensity and animation controls
 * - Scene-specific options
 * - Quick access to lighting presets
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../index';

export const EnvironmentThemeSelectorWidgetManifest: WidgetManifest = {
  id: 'stickernest.environment-theme-selector',
  name: 'Environment Themes',
  version: '1.0.0',
  kind: 'control',
  category: 'spatial',
  entry: 'index.html',
  description: 'Switch between immersive 3D environment themes: Cosmos, Forest, Galaxy, Interior, Earth Orbit, and Colorful Starfield',
  author: 'StickerNest',
  tags: ['spatial', 'environment', 'theme', 'vr', 'ar', '3d', 'scene', 'atmosphere'],
  inputs: {},
  outputs: {
    'scene:changed': {
      type: 'object',
      description: 'Environment scene changed',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    supports3d: true,
  },
  io: {
    inputs: [],
    outputs: ['scene:changed'],
  },
  size: {
    width: 340,
    height: 480,
    minWidth: 300,
    minHeight: 400,
  },
};

export const EnvironmentThemeSelectorWidgetHTML = `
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
      background: var(--sn-bg-primary, #0f0f19);
      color: var(--sn-text-primary, #e2e8f0);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    /* Header */
    .header {
      padding: 14px 16px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border-bottom: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .header-icon { font-size: 20px; }
    .header-title {
      font-size: 14px;
      font-weight: 600;
      flex: 1;
    }

    /* Content area */
    .content {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
    }

    /* Theme Grid */
    .theme-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
      margin-bottom: 20px;
    }

    .theme-card {
      position: relative;
      border-radius: 12px;
      overflow: hidden;
      cursor: pointer;
      transition: all 0.3s ease;
      border: 2px solid transparent;
      aspect-ratio: 1;
    }
    .theme-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
    }
    .theme-card.active {
      border-color: var(--sn-accent-primary, #8b5cf6);
      box-shadow: 0 0 20px rgba(139, 92, 246, 0.3);
    }

    .theme-preview {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
    }

    /* Theme-specific backgrounds */
    .theme-preview.cosmos {
      background: linear-gradient(135deg, #1a1a2e 0%, #2d1b4e 50%, #0a0a15 100%);
    }
    .theme-preview.cosmos::before {
      content: '';
      position: absolute;
      top: 20%; left: 30%;
      width: 40%; height: 40%;
      background: radial-gradient(circle, rgba(139, 92, 246, 0.3) 0%, transparent 70%);
    }
    .theme-preview.cosmos::after {
      content: '';
      position: absolute;
      top: 10%; right: 15%;
      width: 8px; height: 8px;
      background: #a78bfa;
      transform: rotate(45deg);
      box-shadow: 20px 30px 0 #6366f1, -15px 40px 0 #8b5cf6, 30px 60px 0 #a855f7;
    }

    .theme-preview.forest {
      background: linear-gradient(180deg, #87ceeb 0%, #98d8c8 40%, #2d5a27 60%, #1a3a1c 100%);
    }
    .theme-preview.forest::before {
      content: '';
      position: absolute;
      bottom: 15%; left: 20%;
      width: 0; height: 0;
      border-left: 15px solid transparent;
      border-right: 15px solid transparent;
      border-bottom: 35px solid #228b22;
    }
    .theme-preview.forest::after {
      content: '';
      position: absolute;
      bottom: 15%; right: 25%;
      width: 0; height: 0;
      border-left: 12px solid transparent;
      border-right: 12px solid transparent;
      border-bottom: 28px solid #32cd32;
    }

    .theme-preview.galaxy {
      background: linear-gradient(135deg, #000005 0%, #0a0a20 50%, #000010 100%);
    }
    .theme-preview.galaxy::before {
      content: '';
      position: absolute;
      top: 30%; left: 10%; right: 10%;
      height: 30%;
      background: linear-gradient(90deg,
        transparent 0%,
        rgba(139, 92, 246, 0.2) 20%,
        rgba(236, 72, 153, 0.15) 50%,
        rgba(59, 130, 246, 0.2) 80%,
        transparent 100%
      );
      transform: rotate(-10deg);
      filter: blur(8px);
    }
    .theme-preview.galaxy::after {
      content: '';
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      background-image:
        radial-gradient(1px 1px at 20% 30%, white, transparent),
        radial-gradient(1px 1px at 40% 70%, white, transparent),
        radial-gradient(1px 1px at 50% 20%, white, transparent),
        radial-gradient(2px 2px at 70% 50%, rgba(255,255,255,0.8), transparent),
        radial-gradient(1px 1px at 90% 80%, white, transparent),
        radial-gradient(1px 1px at 10% 90%, white, transparent);
    }

    .theme-preview.interior {
      background: linear-gradient(180deg, #4d3b2f 0%, #3d2b1f 50%, #2d1f15 100%);
    }
    .theme-preview.interior::before {
      content: '';
      position: absolute;
      top: 15%; right: 10%;
      width: 25%; height: 35%;
      background: linear-gradient(135deg, rgba(255, 214, 153, 0.4) 0%, transparent 50%);
      border: 2px solid rgba(255, 214, 153, 0.3);
    }
      background: #5d4037;
      border-radius: 2px;
    }

    .theme-preview.earth-orbit {
      background: linear-gradient(135deg, #000000 0%, #0a0a20 100%);
    }
    .theme-preview.earth-orbit::before {
      content: '';
      position: absolute;
      bottom: -40%; left: -20%;
      width: 140%; height: 100%;
      border-radius: 50%;
      background: radial-gradient(circle at 50% 0%, #4b8fcc 0%, #001030 80%);
      box-shadow: 0 -10px 40px rgba(75, 143, 204, 0.4);
    }
    .theme-preview.earth-orbit::after {
      content: '✦';
      color: white;
      position: absolute;
      top: 20%; right: 20%;
      font-size: 10px;
      opacity: 0.8;
      box-shadow: 20px 10px 0 white, -30px 20px 0 white;
    }

    .theme-preview.room-composer {
      background: #1e1e24;
      background-image:
        linear-gradient(rgba(139, 92, 246, 0.1) 1px, transparent 1px),
        linear-gradient(90deg, rgba(139, 92, 246, 0.1) 1px, transparent 1px);
      background-size: 20px 20px;
    }
    .theme-preview.room-composer::before {
      content: '';
      position: absolute;
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      width: 40px; height: 40px;
      border: 2px solid #8b5cf6;
      box-shadow: 0 0 15px rgba(139, 92, 246, 0.5);
    }
    .theme-preview.room-composer::after {
      content: 'MCP';
      position: absolute;
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      color: #8b5cf6;
      font-size: 10px;
      font-weight: bold;
    }

    .theme-preview.colorful-starfield {
      background: linear-gradient(180deg, #0d1120 0%, #050810 50%, #020408 100%);
    }
    .theme-preview.colorful-starfield::before {
      content: '';
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      background-image:
        radial-gradient(2px 2px at 20% 30%, #ff4444, transparent),
        radial-gradient(2px 2px at 40% 70%, #44ff44, transparent),
        radial-gradient(2px 2px at 60% 20%, #4444ff, transparent),
        radial-gradient(3px 3px at 70% 50%, #ffaa44, transparent),
        radial-gradient(2px 2px at 30% 80%, #44ffff, transparent),
        radial-gradient(2px 2px at 80% 30%, #ff44ff, transparent),
        radial-gradient(2px 2px at 15% 50%, #ffff44, transparent),
        radial-gradient(1px 1px at 50% 40%, white, transparent),
        radial-gradient(1px 1px at 90% 80%, white, transparent),
        radial-gradient(1px 1px at 10% 10%, white, transparent);
      animation: twinkle 3s ease-in-out infinite;
    }
    .theme-preview.colorful-starfield::after {
      content: '';
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      background: radial-gradient(ellipse at 50% 50%, rgba(20, 30, 60, 0.3) 0%, transparent 60%);
    }
    @keyframes twinkle {
      0%, 100% { opacity: 0.8; }
      50% { opacity: 1; }
    }

    .theme-info {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      padding: 12px;
      background: linear-gradient(transparent, rgba(0,0,0,0.8));
    }
    .theme-name {
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 2px;
    }
    .theme-desc {
      font-size: 10px;
      color: var(--sn-text-secondary, #94a3b8);
    }

    /* Settings Section */
    .section {
      margin-bottom: 20px;
    }
    .section-title {
      font-size: 12px;
      font-weight: 600;
      color: var(--sn-text-secondary, #94a3b8);
      margin-bottom: 10px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    /* Slider */
    .slider-group {
      margin-bottom: 14px;
    }
    .slider-label {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      margin-bottom: 6px;
      color: var(--sn-text-secondary, #94a3b8);
    }
    .slider-value {
      font-weight: 600;
      color: var(--sn-text-primary, #e2e8f0);
    }
    .slider {
      width: 100%;
      height: 6px;
      -webkit-appearance: none;
      appearance: none;
      background: var(--sn-bg-secondary, #1a1a2e);
      border-radius: 3px;
      outline: none;
    }
    .slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: 16px;
      height: 16px;
      background: var(--sn-accent-primary, #8b5cf6);
      border-radius: 50%;
      cursor: pointer;
    }
    .slider::-moz-range-thumb {
      width: 16px;
      height: 16px;
      background: var(--sn-accent-primary, #8b5cf6);
      border-radius: 50%;
      cursor: pointer;
      border: none;
    }

    /* Toggle */
    .toggle-group {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      border-radius: 6px;
      margin-bottom: 8px;
    }
    .toggle-label {
      font-size: 12px;
      color: var(--sn-text-primary, #e2e8f0);
    }
    .toggle {
      position: relative;
      width: 40px;
      height: 22px;
      cursor: pointer;
    }
    .toggle input {
      opacity: 0;
      width: 0;
      height: 0;
    }
    .toggle-slider {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: var(--sn-bg-tertiary, #252538);
      border-radius: 22px;
      transition: 0.2s;
    }
    .toggle-slider:before {
      position: absolute;
      content: "";
      height: 16px;
      width: 16px;
      left: 3px;
      bottom: 3px;
      background: white;
      border-radius: 50%;
      transition: 0.2s;
    }
    .toggle input:checked + .toggle-slider {
      background: var(--sn-accent-primary, #8b5cf6);
    }
    .toggle input:checked + .toggle-slider:before {
      transform: translateX(18px);
    }

    /* Scene Options */
    .scene-options {
      padding: 12px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border-radius: 8px;
      margin-top: 12px;
    }
    .scene-options-title {
      font-size: 11px;
      font-weight: 600;
      color: var(--sn-accent-primary, #8b5cf6);
      margin-bottom: 10px;
    }

    /* Select */
    .select-group {
      margin-bottom: 12px;
    }
    .select-label {
      font-size: 11px;
      color: var(--sn-text-secondary, #94a3b8);
      margin-bottom: 4px;
      display: block;
    }
    .select {
      width: 100%;
      padding: 8px 10px;
      background: var(--sn-bg-tertiary, #252538);
      border: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      border-radius: 6px;
      color: var(--sn-text-primary, #e2e8f0);
      font-size: 12px;
      cursor: pointer;
    }
    .select:focus {
      outline: none;
      border-color: var(--sn-accent-primary, #8b5cf6);
    }

    /* Quick Presets */
    .presets-row {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .preset-chip {
      padding: 6px 12px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      border-radius: 16px;
      font-size: 11px;
      color: var(--sn-text-primary, #e2e8f0);
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .preset-chip:hover {
      border-color: var(--sn-accent-primary, #8b5cf6);
      background: rgba(139, 92, 246, 0.1);
    }
    .preset-chip.active {
      border-color: var(--sn-accent-primary, #8b5cf6);
      background: rgba(139, 92, 246, 0.2);
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <span class="header-icon">🌌</span>
      <span class="header-title">Environment Themes</span>
    </div>

    <div class="content">
      <!-- Theme Selection Grid -->
      <div class="theme-grid">
        <div class="theme-card" data-theme="cosmos">
          <div class="theme-preview cosmos"></div>
          <div class="theme-info">
            <div class="theme-name">Cosmos</div>
            <div class="theme-desc">Geometric shapes & aurora</div>
          </div>
        </div>

        <div class="theme-card" data-theme="forest">
          <div class="theme-preview forest"></div>
          <div class="theme-info">
            <div class="theme-name">Forest</div>
            <div class="theme-desc">Trees, grass & fireflies</div>
          </div>
        </div>

        <div class="theme-card" data-theme="galaxy">
          <div class="theme-preview galaxy"></div>
          <div class="theme-info">
            <div class="theme-name">Galaxy</div>
            <div class="theme-desc">Milky way & nebulae</div>
          </div>
        </div>

        <div class="theme-card" data-theme="interior">
          <div class="theme-preview interior"></div>
          <div class="theme-info">
            <div class="theme-name">Interior</div>
            <div class="theme-desc">Cozy room to explore</div>
          </div>
        </div>

        <div class="theme-card" data-theme="earth-orbit">
          <div class="theme-preview earth-orbit"></div>
          <div class="theme-info">
            <div class="theme-name">Earth Orbit</div>
            <div class="theme-desc">View from space</div>
          </div>
        </div>

        <div class="theme-card" data-theme="room-composer">
          <div class="theme-preview room-composer"></div>
          <div class="theme-info">
            <div class="theme-name">Custom Room</div>
            <div class="theme-desc">Composer Room</div>
          </div>
        </div>

        <div class="theme-card" data-theme="colorful-starfield">
          <div class="theme-preview colorful-starfield"></div>
          <div class="theme-info">
            <div class="theme-name">Starfield</div>
            <div class="theme-desc">Colorful twinkling stars</div>
          </div>
        </div>
      </div>

      <!-- Scene Settings -->
      <div class="section">
        <div class="section-title">Scene Settings</div>

        <div class="slider-group">
          <div class="slider-label">
            <span>Intensity</span>
            <span class="slider-value" id="intensity-value">100%</span>
          </div>
          <input type="range" class="slider" id="intensity-slider" min="0" max="100" value="100">
        </div>

        <div class="toggle-group">
          <span class="toggle-label">Animations</span>
          <label class="toggle">
            <input type="checkbox" id="animate-toggle" checked>
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>

      <!-- Scene-Specific Options -->
      <div class="scene-options" id="scene-options">
        <div class="scene-options-title">Cosmos Options</div>

        <div class="toggle-group" data-option="showParticles">
          <span class="toggle-label">Particles</span>
          <label class="toggle">
            <input type="checkbox" checked>
            <span class="toggle-slider"></span>
          </label>
        </div>

        <div class="toggle-group" data-option="showStructures">
          <span class="toggle-label">Geometric Shapes</span>
          <label class="toggle">
            <input type="checkbox" checked>
            <span class="toggle-slider"></span>
          </label>
        </div>

        <div class="toggle-group" data-option="showAurora">
          <span class="toggle-label">Aurora Ribbons</span>
          <label class="toggle">
            <input type="checkbox" checked>
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>

      <!-- Quick Lighting Presets -->
      <div class="section">
        <div class="section-title">Quick Lighting</div>
        <div class="presets-row">
          <button class="preset-chip" data-preset="default">Default</button>
          <button class="preset-chip" data-preset="dark">Dark</button>
          <button class="preset-chip" data-preset="neon">Neon</button>
          <button class="preset-chip" data-preset="nature">Nature</button>
        </div>
      </div>
    </div>
  </div>

  <script>
    (function() {
      'use strict';

      // ================================================================
      // State
      // ================================================================
      const state = {
        currentTheme: 'cosmos',
        intensity: 1.0,
        animate: true,
        options: {
          // Cosmos
          showParticles: true,
          showNebulae: true,
          showStructures: true,
          showAurora: true,
          showRings: true,
          // Forest
          treeDensity: 0.7,
          showGrass: true,
          showFireflies: true,
          timeOfDay: 'day',
          // Galaxy
          showMilkyWay: true,
          showShootingStars: true,
          nebulaIntensity: 0.8,
          // Interior
          roomStyle: 'cozy',
          showWindowLight: true,
          showDustMotes: true,
          // Earth Orbit
          rotationSpeed: 0.5,
          showClouds: true,
          showAtmosphere: true,
        },
        lightingPreset: null,
      };

      // Scene-specific option configurations
      const SCENE_OPTIONS = {
        cosmos: [
          { key: 'showParticles', label: 'Particles', type: 'toggle' },
          { key: 'showStructures', label: 'Geometric Shapes', type: 'toggle' },
          { key: 'showAurora', label: 'Aurora Ribbons', type: 'toggle' },
          { key: 'showNebulae', label: 'Nebula Clouds', type: 'toggle' },
          { key: 'showRings', label: 'Orbital Rings', type: 'toggle' },
        ],
        forest: [
          { key: 'showGrass', label: 'Grass Field', type: 'toggle' },
          { key: 'showFireflies', label: 'Fireflies', type: 'toggle' },
          { key: 'treeDensity', label: 'Tree Density', type: 'slider', min: 0.1, max: 1.0, step: 0.1 },
          { key: 'timeOfDay', label: 'Time of Day', type: 'select', options: ['day', 'sunset', 'night'] },
        ],
        galaxy: [
          { key: 'showMilkyWay', label: 'Milky Way', type: 'toggle' },
          { key: 'showShootingStars', label: 'Shooting Stars', type: 'toggle' },
          { key: 'nebulaIntensity', label: 'Nebula Intensity', type: 'slider', min: 0, max: 1, step: 0.1 },
        ],
        interior: [
          { key: 'showWindowLight', label: 'Window Light', type: 'toggle' },
          { key: 'showDustMotes', label: 'Dust Motes', type: 'toggle' },
          { key: 'roomStyle', label: 'Room Style', type: 'select', options: ['modern', 'cozy', 'minimal'] },
        ],
        'earth-orbit': [
          { key: 'showClouds', label: 'Cloud Layer', type: 'toggle' },
          { key: 'showAtmosphere', label: 'Atmosphere', type: 'toggle' },
          { key: 'rotationSpeed', label: 'Rotation Speed', type: 'slider', min: 0, max: 2, step: 0.1 },
        ],
        'room-composer': [
          { key: 'debug', label: 'Debug Info', type: 'toggle' } // Placeholder options
        ],
        'colorful-starfield': [
          { key: 'showParticles', label: 'Floating Particles', type: 'toggle' },
          { key: 'particleCount', label: 'Particle Count', type: 'slider', min: 50, max: 500, step: 50 },
        ],
      };

      // ================================================================
      // DOM Elements
      // ================================================================
      const themeCards = document.querySelectorAll('.theme-card');
      const intensitySlider = document.getElementById('intensity-slider');
      const intensityValue = document.getElementById('intensity-value');
      const animateToggle = document.getElementById('animate-toggle');
      const sceneOptionsContainer = document.getElementById('scene-options');
      const presetChips = document.querySelectorAll('.preset-chip');

      // ================================================================
      // API Functions
      // ================================================================

      async function setScene(theme) {
        try {
          await API.request('environment:scene', { type: theme, applyEnvironment: true });
          state.currentTheme = theme;
          updateThemeUI();
          renderSceneOptions();
          API.emitOutput('scene:changed', { theme, intensity: state.intensity });
          API.log('Scene changed to: ' + theme);
        } catch (error) {
          API.log('Error setting scene: ' + error.message);
        }
      }

      async function updateSceneIntensity() {
        try {
          await API.request('environment:scene:intensity', { intensity: state.intensity });
          API.emitOutput('scene:changed', { theme: state.currentTheme, intensity: state.intensity });
        } catch (error) {
          API.log('Error updating intensity: ' + error.message);
        }
      }

      async function updateSceneAnimate() {
        try {
          await API.request('environment:scene:animate', { animate: state.animate });
        } catch (error) {
          API.log('Error updating animation: ' + error.message);
        }
      }

      async function updateSceneOptions(options) {
        try {
          await API.request('environment:scene:options', options);
        } catch (error) {
          API.log('Error updating options: ' + error.message);
        }
      }

      async function applyLightingPreset(preset) {
        try {
          await API.request('environment:preset', { name: preset });
          state.lightingPreset = preset;
          updatePresetUI();
          API.log('Applied lighting preset: ' + preset);
        } catch (error) {
          API.log('Error applying preset: ' + error.message);
        }
      }

      // ================================================================
      // UI Update Functions
      // ================================================================

      function updateThemeUI() {
        themeCards.forEach(card => {
          card.classList.toggle('active', card.dataset.theme === state.currentTheme);
        });
      }

      function updatePresetUI() {
        presetChips.forEach(chip => {
          chip.classList.toggle('active', chip.dataset.preset === state.lightingPreset);
        });
      }

      function renderSceneOptions() {
        const options = SCENE_OPTIONS[state.currentTheme] || [];
        const title = state.currentTheme.charAt(0).toUpperCase() + state.currentTheme.slice(1) + ' Options';

        let html = '<div class="scene-options-title">' + title + '</div>';

        options.forEach(opt => {
          if (opt.type === 'toggle') {
            const checked = state.options[opt.key] ? 'checked' : '';
            html += \`
              <div class="toggle-group" data-option="\${opt.key}">
                <span class="toggle-label">\${opt.label}</span>
                <label class="toggle">
                  <input type="checkbox" \${checked}>
                  <span class="toggle-slider"></span>
                </label>
              </div>
            \`;
          } else if (opt.type === 'slider') {
            const value = state.options[opt.key] || opt.min;
            const percent = Math.round((value - opt.min) / (opt.max - opt.min) * 100);
            html += \`
              <div class="slider-group" data-option="\${opt.key}">
                <div class="slider-label">
                  <span>\${opt.label}</span>
                  <span class="slider-value">\${percent}%</span>
                </div>
                <input type="range" class="slider" min="\${opt.min}" max="\${opt.max}" step="\${opt.step}" value="\${value}">
              </div>
            \`;
          } else if (opt.type === 'select') {
            const current = state.options[opt.key] || opt.options[0];
            html += \`
              <div class="select-group" data-option="\${opt.key}">
                <label class="select-label">\${opt.label}</label>
                <select class="select">
                  \${opt.options.map(o => \`<option value="\${o}" \${o === current ? 'selected' : ''}>\${o.charAt(0).toUpperCase() + o.slice(1)}</option>\`).join('')}
                </select>
              </div>
            \`;
          }
        });

        sceneOptionsContainer.innerHTML = html;
        attachSceneOptionListeners();
      }

      function attachSceneOptionListeners() {
        // Toggle options
        sceneOptionsContainer.querySelectorAll('.toggle-group').forEach(group => {
          const checkbox = group.querySelector('input[type="checkbox"]');
          const key = group.dataset.option;
          checkbox.addEventListener('change', (e) => {
            state.options[key] = e.target.checked;
            updateSceneOptions({ [key]: e.target.checked });
          });
        });

        // Slider options
        sceneOptionsContainer.querySelectorAll('.slider-group').forEach(group => {
          const slider = group.querySelector('input[type="range"]');
          const valueDisplay = group.querySelector('.slider-value');
          const key = group.dataset.option;

          slider.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            const min = parseFloat(slider.min);
            const max = parseFloat(slider.max);
            const percent = Math.round((value - min) / (max - min) * 100);
            valueDisplay.textContent = percent + '%';
          });

          slider.addEventListener('change', (e) => {
            const value = parseFloat(e.target.value);
            state.options[key] = value;
            updateSceneOptions({ [key]: value });
          });
        });

        // Select options
        sceneOptionsContainer.querySelectorAll('.select-group').forEach(group => {
          const select = group.querySelector('select');
          const key = group.dataset.option;
          select.addEventListener('change', (e) => {
            state.options[key] = e.target.value;
            updateSceneOptions({ [key]: e.target.value });
          });
        });
      }

      // ================================================================
      // Event Handlers
      // ================================================================

      // Theme cards
      themeCards.forEach(card => {
        card.addEventListener('click', () => setScene(card.dataset.theme));
      });

      // Intensity slider
      intensitySlider.addEventListener('input', (e) => {
        state.intensity = parseFloat(e.target.value) / 100;
        intensityValue.textContent = e.target.value + '%';
      });
      intensitySlider.addEventListener('change', updateSceneIntensity);

      // Animation toggle
      animateToggle.addEventListener('change', (e) => {
        state.animate = e.target.checked;
        updateSceneAnimate();
      });

      // Lighting presets
      presetChips.forEach(chip => {
        chip.addEventListener('click', () => applyLightingPreset(chip.dataset.preset));
      });

      // ================================================================
      // API Lifecycle
      // ================================================================

      API.onMount(async function(context) {
        if (context.state) {
          Object.assign(state, context.state);
        }

        // Get current scene state
        try {
          const response = await API.request('environment:scene:get');
          if (response && response.scene) {
            state.currentTheme = response.scene.type;
            state.intensity = response.scene.intensity;
            state.animate = response.scene.animate;
            Object.assign(state.options, response.scene.options);

            // Update UI
            intensitySlider.value = state.intensity * 100;
            intensityValue.textContent = Math.round(state.intensity * 100) + '%';
            animateToggle.checked = state.animate;
          }
        } catch (error) {
          API.log('Error fetching scene state: ' + error.message);
        }

        updateThemeUI();
        renderSceneOptions();
        API.log('EnvironmentThemeSelector mounted');
      });

      API.onDestroy(function() {
        API.setState(state);
        API.log('EnvironmentThemeSelector destroyed');
      });
    })();
  </script>
</body>
</html>
`;

// ============================================================================
// Export
// ============================================================================

export const EnvironmentThemeSelectorWidget: BuiltinWidget = {
  manifest: EnvironmentThemeSelectorWidgetManifest,
  html: EnvironmentThemeSelectorWidgetHTML,
};
