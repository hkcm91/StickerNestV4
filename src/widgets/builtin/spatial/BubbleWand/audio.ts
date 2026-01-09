/**
 * BubbleWand Widget - Audio System
 *
 * Procedural audio synthesis for bubble sounds using Web Audio API.
 * All sounds are generated - no external audio files needed.
 */

let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
let gestureListenerAdded = false;

/** Resume AudioContext on user gesture (required by browser autoplay policy) */
function setupGestureListener(): void {
  if (gestureListenerAdded || typeof window === 'undefined') return;
  gestureListenerAdded = true;

  const resumeOnGesture = () => {
    if (audioContext && audioContext.state === 'suspended') {
      audioContext.resume().catch(() => {});
    }
  };

  // Listen for various user gestures
  const events = ['click', 'touchstart', 'keydown', 'pointerdown'];
  events.forEach((event) => {
    document.addEventListener(event, resumeOnGesture, { once: false, passive: true });
  });
}

/** Get or create the AudioContext (lazy initialization) */
function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  if (!audioContext) {
    try {
      audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      masterGain = audioContext.createGain();
      masterGain.gain.value = 0.5;
      masterGain.connect(audioContext.destination);
      // Set up gesture listener to resume if needed
      setupGestureListener();
    } catch {
      console.warn('[BubbleAudio] Web Audio API not supported');
      return null;
    }
  }

  return audioContext;
}

function getMasterGain(): GainNode | null {
  getAudioContext();
  return masterGain;
}

// =============================================================================
// Volume Control
// =============================================================================

let volume = 0.5;
let enabled = true;

export function setVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v));
  if (masterGain) {
    masterGain.gain.value = volume;
  }
}

export function getVolume(): number {
  return volume;
}

export function setEnabled(e: boolean): void {
  enabled = e;
}

export function isEnabled(): boolean {
  return enabled;
}

// =============================================================================
// Bubble Pop Sound
// =============================================================================

/**
 * Play a satisfying bubble pop sound.
 * The pitch and volume scale with bubble size.
 */
export function playPopSound(bubbleRadius: number = 0.05): void {
  const ctx = getAudioContext();
  const gain = getMasterGain();
  if (!ctx || !gain || !enabled) return;

  const now = ctx.currentTime;

  // Scale pitch inversely with size (bigger bubbles = lower pitch)
  const sizeRatio = Math.min(1, bubbleRadius / 0.1);
  const basePitch = 800 - sizeRatio * 400; // 800Hz for small, 400Hz for large

  // Pop oscillator - quick descending chirp
  const popOsc = ctx.createOscillator();
  popOsc.type = 'sine';
  popOsc.frequency.setValueAtTime(basePitch * 1.5, now);
  popOsc.frequency.exponentialRampToValueAtTime(basePitch * 0.3, now + 0.08);

  const popGain = ctx.createGain();
  popGain.gain.setValueAtTime(0.3 * (0.5 + sizeRatio * 0.5), now);
  popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

  popOsc.connect(popGain);
  popGain.connect(gain);
  popOsc.start(now);
  popOsc.stop(now + 0.1);

  // Burst noise - filtered white noise for the "splat"
  const noiseBuffer = createNoiseBuffer(ctx, 0.08);
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'bandpass';
  noiseFilter.frequency.setValueAtTime(2000 + (1 - sizeRatio) * 2000, now);
  noiseFilter.Q.value = 1;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.15 * (0.3 + sizeRatio * 0.7), now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(gain);
  noise.start(now);
}

// =============================================================================
// Bubble Spawn Sound
// =============================================================================

/**
 * Play a subtle bubble formation sound.
 * Soft, wet, stretchy sound.
 */
export function playSpawnSound(bubbleRadius: number = 0.05): void {
  const ctx = getAudioContext();
  const gain = getMasterGain();
  if (!ctx || !gain || !enabled) return;

  const now = ctx.currentTime;
  const sizeRatio = Math.min(1, bubbleRadius / 0.1);

  // Soft ascending tone
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  const baseFreq = 300 + (1 - sizeRatio) * 200;
  osc.frequency.setValueAtTime(baseFreq * 0.8, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.2, now + 0.05);
  osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.1);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0, now);
  oscGain.gain.linearRampToValueAtTime(0.08, now + 0.02);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

  osc.connect(oscGain);
  oscGain.connect(gain);
  osc.start(now);
  osc.stop(now + 0.12);
}

// =============================================================================
// Wand Grab Sound
// =============================================================================

/**
 * Play a sound when grabbing the wand.
 */
export function playGrabSound(): void {
  const ctx = getAudioContext();
  const gain = getMasterGain();
  if (!ctx || !gain || !enabled) return;

  const now = ctx.currentTime;

  // Soft thump
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(200, now);
  osc.frequency.exponentialRampToValueAtTime(80, now + 0.1);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.2, now);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

  osc.connect(oscGain);
  oscGain.connect(gain);
  osc.start(now);
  osc.stop(now + 0.15);

  // Subtle click
  const click = ctx.createOscillator();
  click.type = 'square';
  click.frequency.setValueAtTime(2000, now);

  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(0.05, now);
  clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);

  click.connect(clickGain);
  clickGain.connect(gain);
  click.start(now);
  click.stop(now + 0.02);
}

// =============================================================================
// Wand Release Sound
// =============================================================================

/**
 * Play a sound when releasing the wand.
 */
export function playReleaseSound(): void {
  const ctx = getAudioContext();
  const gain = getMasterGain();
  if (!ctx || !gain || !enabled) return;

  const now = ctx.currentTime;

  // Soft ascending whoosh
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(150, now);
  osc.frequency.exponentialRampToValueAtTime(300, now + 0.1);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.1, now);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

  osc.connect(oscGain);
  oscGain.connect(gain);
  osc.start(now);
  osc.stop(now + 0.15);
}

// =============================================================================
// Wand Swoosh Sound
// =============================================================================

/**
 * Play a swoosh sound based on wand velocity.
 * Called continuously during wand movement.
 */
let lastSwooshTime = 0;

export function playSwooshSound(velocity: number): void {
  const ctx = getAudioContext();
  const gain = getMasterGain();
  if (!ctx || !gain || !enabled) return;

  const now = performance.now();

  // Rate limit swoosh sounds
  if (now - lastSwooshTime < 80) return;
  lastSwooshTime = now;

  const audioNow = ctx.currentTime;
  const intensity = Math.min(1, velocity / 2.0);

  if (intensity < 0.1) return;

  // Filtered noise for air movement
  const noiseBuffer = createNoiseBuffer(ctx, 0.05);
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1000 + intensity * 2000, audioNow);
  filter.Q.value = 0.5;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.03 * intensity, audioNow);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, audioNow + 0.05);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(gain);
  noise.start(audioNow);
}

// =============================================================================
// Bubble Wobble/Ambient Sound
// =============================================================================

let ambientOscillator: OscillatorNode | null = null;
let ambientGain: GainNode | null = null;

/**
 * Start ambient bubble wobble sounds.
 * Creates a soft, dreamy background tone.
 */
export function startAmbientSound(): void {
  const ctx = getAudioContext();
  const gain = getMasterGain();
  if (!ctx || !gain || !enabled || ambientOscillator) return;

  ambientOscillator = ctx.createOscillator();
  ambientOscillator.type = 'sine';
  ambientOscillator.frequency.value = 220;

  ambientGain = ctx.createGain();
  ambientGain.gain.value = 0;

  // Add subtle modulation
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.5;

  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 20;

  lfo.connect(lfoGain);
  lfoGain.connect(ambientOscillator.frequency);

  ambientOscillator.connect(ambientGain);
  ambientGain.connect(gain);

  ambientOscillator.start();
  lfo.start();
}

/**
 * Update ambient sound intensity based on bubble count.
 */
export function updateAmbientSound(bubbleCount: number): void {
  if (!ambientGain || !enabled) return;

  const intensity = Math.min(1, bubbleCount / 50);
  const targetGain = 0.02 * intensity;
  ambientGain.gain.value = targetGain;
}

/**
 * Stop ambient sounds.
 */
export function stopAmbientSound(): void {
  if (ambientOscillator) {
    ambientOscillator.stop();
    ambientOscillator = null;
  }
  ambientGain = null;
}

// =============================================================================
// Helpers
// =============================================================================

/** Create a buffer of white noise */
function createNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const bufferSize = Math.ceil(sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  return buffer;
}

// =============================================================================
// Initialize
// =============================================================================

export function initBubbleAudio(): void {
  // Set up gesture listener for resuming AudioContext when user interacts
  // AudioContext will be lazily created on first sound play
  setupGestureListener();
}

// =============================================================================
// Exports
// =============================================================================

export const BubbleSounds = {
  pop: playPopSound,
  spawn: playSpawnSound,
  grab: playGrabSound,
  release: playReleaseSound,
  swoosh: playSwooshSound,
  startAmbient: startAmbientSound,
  updateAmbient: updateAmbientSound,
  stopAmbient: stopAmbientSound,
  setVolume,
  getVolume,
  setEnabled,
  isEnabled,
  init: initBubbleAudio,
};

export default BubbleSounds;
