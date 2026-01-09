/**
 * SnareDrum Widget - Audio Engine
 *
 * Realistic snare drum synthesis using Web Audio API.
 * Features:
 * - Position-aware sound (center vs edge vs rim)
 * - Velocity-sensitive dynamics
 * - Snare wire buzz simulation
 * - Multiple articulation types (hit, rimshot, rimclick)
 * - Subtle randomization for realism
 */

import type { DrumHit, DrumAudioConfig, DrumHitZone, DrumArticulation } from './types';
import { DRUM_FREQUENCIES, DRUM_DECAY_TIMES, DEFAULT_AUDIO_CONFIG } from './types';

// ============================================================================
// Audio Context Management
// ============================================================================

let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
let compressor: DynamicsCompressorNode | null = null;
let reverbConvolver: ConvolverNode | null = null;
let reverbGain: GainNode | null = null;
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

      // Create master chain: compressor -> master gain -> destination
      compressor = audioContext.createDynamicsCompressor();
      compressor.threshold.value = -12;
      compressor.knee.value = 10;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.1;

      masterGain = audioContext.createGain();
      masterGain.gain.value = DEFAULT_AUDIO_CONFIG.volume;

      compressor.connect(masterGain);
      masterGain.connect(audioContext.destination);

      // Create reverb
      createReverbImpulse();

      // Set up gesture listener to resume if needed
      setupGestureListener();
    } catch {
      console.warn('[DrumAudio] Web Audio API not supported');
      return null;
    }
  }

  return audioContext;
}

/** Create a simple reverb impulse response */
function createReverbImpulse(): void {
  const ctx = audioContext;
  if (!ctx || !compressor) return;

  // Create impulse response buffer (simple room reverb)
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * 0.8; // 800ms reverb tail
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let channel = 0; channel < 2; channel++) {
    const channelData = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      // Exponential decay with noise
      const decay = Math.exp(-3 * i / length);
      channelData[i] = (Math.random() * 2 - 1) * decay;
    }
  }

  reverbConvolver = ctx.createConvolver();
  reverbConvolver.buffer = impulse;

  reverbGain = ctx.createGain();
  reverbGain.gain.value = DEFAULT_AUDIO_CONFIG.reverbAmount;

  reverbConvolver.connect(reverbGain);
  reverbGain.connect(compressor);
}

// ============================================================================
// Volume Control
// ============================================================================

let config: DrumAudioConfig = { ...DEFAULT_AUDIO_CONFIG };
let enabled = true;

export function setConfig(newConfig: Partial<DrumAudioConfig>): void {
  config = { ...config, ...newConfig };
  if (masterGain) {
    masterGain.gain.value = config.volume;
  }
  if (reverbGain) {
    reverbGain.gain.value = config.reverbAmount;
  }
}

export function getConfig(): DrumAudioConfig {
  return { ...config };
}

export function setEnabled(e: boolean): void {
  enabled = e;
}

export function isEnabled(): boolean {
  return enabled;
}

// ============================================================================
// Helper Functions
// ============================================================================

/** Create noise buffer */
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

/** Create pink noise buffer (more natural sounding) */
function createPinkNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const bufferSize = Math.ceil(sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
  const data = buffer.getChannelData(0);

  // Pink noise using Paul Kellet's refined method
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }

  return buffer;
}

/** Add subtle pitch variation for realism */
function getRandomizedFreq(baseFreq: number, variance: number = 0.02): number {
  return baseFreq * (1 + (Math.random() - 0.5) * variance);
}

/** Get zone-based frequency modifier */
function getZoneFrequencyMod(zone: DrumHitZone, radialPos: number): number {
  switch (zone) {
    case 'center':
      return 1.0; // Full fundamental at center
    case 'mid':
      return 1.05 + radialPos * 0.1; // Higher pitch as we move out
    case 'edge':
      return 1.25 + radialPos * 0.2; // Significantly more overtones
    case 'rim':
      return 1.6; // High, clicky sound
    case 'shell':
      return 0.7; // Lower resonance
    default:
      return 1.0;
  }
}

/** Get zone-based decay modifier */
function getZoneDecayMod(zone: DrumHitZone): number {
  switch (zone) {
    case 'center':
      return 1.0; // Full sustain at center
    case 'mid':
      return 0.9;
    case 'edge':
      return 0.7; // Shorter at edge
    case 'rim':
      return 0.4; // Very short
    case 'shell':
      return 1.2; // Shell resonates longer
    default:
      return 1.0;
  }
}

/** Get snare amount based on hit zone */
function getZoneSnareMod(zone: DrumHitZone, radialPos: number): number {
  switch (zone) {
    case 'center':
      return 1.0; // Full snare at center
    case 'mid':
      return 0.95 - radialPos * 0.15;
    case 'edge':
      return 0.6; // Moderate snare at edge
    case 'rim':
      return 0.3; // Some snare on rimshots
    case 'shell':
      return 0.1; // Almost no snare on shell hits
    default:
      return 1.0;
  }
}

// ============================================================================
// Sound Generation
// ============================================================================

/**
 * Play the main snare drum hit sound.
 * This is the core sound synthesis function.
 */
export function playDrumHit(hit: DrumHit): void {
  const ctx = getAudioContext();
  if (!ctx || !compressor || !enabled) return;

  const now = ctx.currentTime;
  const velocity = hit.velocity;
  const zone = hit.zone;
  const radialPos = hit.radialPosition;

  // Base parameters modified by zone and velocity
  const freqMod = getZoneFrequencyMod(zone, radialPos);
  const decayMod = getZoneDecayMod(zone);
  const snareMod = getZoneSnareMod(zone, radialPos);

  // Pitch adjustment from config
  const pitchMod = Math.pow(2, config.pitchCents / 1200);

  // Volume scaling based on velocity (non-linear for better dynamics)
  // Boost low velocity hits so they are audible, and curve up to max
  const velocityVolume = 0.2 + Math.pow(velocity, 0.8) * 1.0;

  // Create sound based on articulation
  switch (hit.articulation) {
    case 'rimshot':
      playRimshot(ctx, now, velocity, freqMod, decayMod, pitchMod, velocityVolume);
      break;
    case 'rimclick':
      playRimclick(ctx, now, velocity, pitchMod, velocityVolume);
      break;
    case 'ghost':
      playGhostNote(ctx, now, velocity, freqMod, snareMod, pitchMod);
      break;
    default:
      playStandardHit(ctx, now, velocity, zone, radialPos, freqMod, decayMod, snareMod, pitchMod, velocityVolume);
  }
}

/** Standard drum hit synthesis */
function playStandardHit(
  ctx: AudioContext,
  now: number,
  velocity: number,
  zone: DrumHitZone,
  radialPos: number,
  freqMod: number,
  decayMod: number,
  snareMod: number,
  pitchMod: number,
  velocityVolume: number
): void {
  // ==== Attack Transient (stick impact) ====
  const attackNoise = ctx.createBufferSource();
  attackNoise.buffer = createNoiseBuffer(ctx, 0.02);

  const attackFilter = ctx.createBiquadFilter();
  attackFilter.type = 'bandpass';
  attackFilter.frequency.value = 3000 + velocity * 4000;
  attackFilter.Q.value = 1 + velocity * 2;

  const attackGain = ctx.createGain();
  const attackVolume = 0.4 * velocityVolume * config.attackSharpness;
  attackGain.gain.setValueAtTime(attackVolume, now);
  attackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.008);

  attackNoise.connect(attackFilter);
  attackFilter.connect(attackGain);
  attackGain.connect(compressor!);
  attackNoise.start(now);

  // ==== Fundamental Tone ====
  const fundamental = ctx.createOscillator();
  fundamental.type = 'sine';
  const fundFreq = getRandomizedFreq(DRUM_FREQUENCIES.fundamental * freqMod * pitchMod);
  fundamental.frequency.setValueAtTime(fundFreq * 1.5, now); // Start high
  fundamental.frequency.exponentialRampToValueAtTime(fundFreq, now + 0.005); // Quick pitch drop

  const fundamentalGain = ctx.createGain();
  const fundVolume = 0.5 * velocityVolume * (zone === 'center' ? 1.0 : 0.7);
  fundamentalGain.gain.setValueAtTime(fundVolume, now);
  fundamentalGain.gain.exponentialRampToValueAtTime(0.001, now + DRUM_DECAY_TIMES.fundamental * decayMod);

  fundamental.connect(fundamentalGain);
  fundamentalGain.connect(compressor!);
  if (reverbConvolver) fundamentalGain.connect(reverbConvolver);
  fundamental.start(now);
  fundamental.stop(now + DRUM_DECAY_TIMES.fundamental * decayMod + 0.1);

  // ==== Overtones ====
  const overtoneFreqs = [
    DRUM_FREQUENCIES.overtone1,
    DRUM_FREQUENCIES.overtone2,
    DRUM_FREQUENCIES.overtone3,
  ];

  overtoneFreqs.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const oscFreq = getRandomizedFreq(freq * freqMod * pitchMod);
    osc.frequency.setValueAtTime(oscFreq * 1.3, now);
    osc.frequency.exponentialRampToValueAtTime(oscFreq, now + 0.003);

    const gain = ctx.createGain();
    // Overtones quieter, and more prominent at edge
    const overtoneVol = 0.15 * velocityVolume * (1 - i * 0.25) * (zone === 'edge' ? 1.3 : 1.0);
    gain.gain.setValueAtTime(overtoneVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + DRUM_DECAY_TIMES.overtones * decayMod);

    osc.connect(gain);
    gain.connect(compressor!);
    osc.start(now);
    osc.stop(now + DRUM_DECAY_TIMES.overtones * decayMod + 0.1);
  });

  // ==== Snare Wire Buzz ====
  if (config.snareAmount > 0 && snareMod > 0) {
    playSnareWires(ctx, now, velocity * snareMod * config.snareAmount, decayMod, pitchMod);
  }

  // ==== Body Resonance ====
  playBodyResonance(ctx, now, velocity, freqMod, decayMod, pitchMod, velocityVolume);
}

/** Snare wire buzz synthesis */
function playSnareWires(
  ctx: AudioContext,
  now: number,
  intensity: number,
  decayMod: number,
  pitchMod: number
): void {
  // Pink noise through bandpass filter
  const noise = ctx.createBufferSource();
  noise.buffer = createPinkNoiseBuffer(ctx, DRUM_DECAY_TIMES.snare * decayMod + 0.1);

  // Multiple bandpass filters for snare character
  const filter1 = ctx.createBiquadFilter();
  filter1.type = 'bandpass';
  filter1.frequency.value = DRUM_FREQUENCIES.snareBuzz * pitchMod;
  filter1.Q.value = 3;

  const filter2 = ctx.createBiquadFilter();
  filter2.type = 'highpass';
  filter2.frequency.value = 2000;

  const snareGain = ctx.createGain();
  const snareVolume = 0.25 * intensity;
  // Snare comes in slightly after attack
  snareGain.gain.setValueAtTime(0, now);
  snareGain.gain.linearRampToValueAtTime(snareVolume, now + 0.005);
  snareGain.gain.exponentialRampToValueAtTime(0.001, now + DRUM_DECAY_TIMES.snare * decayMod);

  noise.connect(filter1);
  filter1.connect(filter2);
  filter2.connect(snareGain);
  snareGain.connect(compressor!);
  noise.start(now);
}

/** Drum body resonance */
function playBodyResonance(
  ctx: AudioContext,
  now: number,
  velocity: number,
  freqMod: number,
  decayMod: number,
  pitchMod: number,
  velocityVolume: number
): void {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = getRandomizedFreq(DRUM_FREQUENCIES.shellResonance * freqMod * pitchMod * 0.8);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 400;
  filter.Q.value = 2;

  const gain = ctx.createGain();
  const bodyVolume = 0.1 * velocityVolume;
  gain.gain.setValueAtTime(bodyVolume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3 * decayMod);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(compressor!);
  osc.start(now);
  osc.stop(now + 0.4);
}

/** Rimshot - stick hitting rim and head simultaneously */
function playRimshot(
  ctx: AudioContext,
  now: number,
  velocity: number,
  freqMod: number,
  decayMod: number,
  pitchMod: number,
  velocityVolume: number
): void {
  // Sharp attack
  const attackNoise = ctx.createBufferSource();
  attackNoise.buffer = createNoiseBuffer(ctx, 0.015);

  const attackFilter = ctx.createBiquadFilter();
  attackFilter.type = 'highpass';
  attackFilter.frequency.value = 4000;

  const attackGain = ctx.createGain();
  attackGain.gain.setValueAtTime(0.6 * velocityVolume, now);
  attackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.01);

  attackNoise.connect(attackFilter);
  attackFilter.connect(attackGain);
  attackGain.connect(compressor!);
  attackNoise.start(now);

  // High-pitched ring from rim
  const ringOsc = ctx.createOscillator();
  ringOsc.type = 'sine';
  ringOsc.frequency.value = getRandomizedFreq(1200 * pitchMod);

  const ringGain = ctx.createGain();
  ringGain.gain.setValueAtTime(0.4 * velocityVolume, now);
  ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

  ringOsc.connect(ringGain);
  ringGain.connect(compressor!);
  ringOsc.start(now);
  ringOsc.stop(now + 0.2);

  // Drum body (quieter than standard hit)
  playStandardHit(ctx, now, velocity * 0.7, 'rim', 0.95, freqMod, decayMod * 0.6, 0.3, pitchMod, velocityVolume * 0.7);
}

/** Rim hit - stick hitting metal rim directly (Metallic Ping) */
function playRimclick(
  ctx: AudioContext,
  now: number,
  velocity: number,
  pitchMod: number,
  velocityVolume: number
): void {
  // Metallic Ping (High pitched sine with FM modulation for metal character)

  // 1. Main metallic tone
  const metalOsc = ctx.createOscillator();
  metalOsc.type = 'sine';
  metalOsc.frequency.setValueAtTime(2200 * pitchMod, now);
  // Subtle pitch envelope for "ping"
  metalOsc.frequency.exponentialRampToValueAtTime(2150 * pitchMod, now + 0.1);

  const metalGain = ctx.createGain();
  // Very sharp attack, short decay
  metalGain.gain.setValueAtTime(0, now);
  metalGain.gain.linearRampToValueAtTime(0.6 * velocityVolume, now + 0.002);
  metalGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

  // 2. High Overtone (inharmonic for metal)
  const overtoneOsc = ctx.createOscillator();
  overtoneOsc.type = 'square';
  overtoneOsc.frequency.value = 5400 * pitchMod;

  const overtoneGain = ctx.createGain();
  overtoneGain.gain.setValueAtTime(0.15 * velocityVolume, now);
  overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

  // 3. Clank/Impact noise
  const impactNoise = ctx.createBufferSource();
  impactNoise.buffer = createNoiseBuffer(ctx, 0.02);

  const impactFilter = ctx.createBiquadFilter();
  impactFilter.type = 'highpass';
  impactFilter.frequency.value = 3000;

  const impactGain = ctx.createGain();
  impactGain.gain.setValueAtTime(0.4 * velocityVolume, now);
  impactGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);

  // Connect graph
  metalOsc.connect(metalGain);
  metalGain.connect(compressor!);

  overtoneOsc.connect(overtoneGain);
  overtoneGain.connect(compressor!);

  impactNoise.connect(impactFilter);
  impactFilter.connect(impactGain);
  impactGain.connect(compressor!);

  metalOsc.start(now);
  metalOsc.stop(now + 0.2);
  overtoneOsc.start(now);
  overtoneOsc.stop(now + 0.2);
  impactNoise.start(now);
}

/** Ghost note - very soft, quick hit */
function playGhostNote(
  ctx: AudioContext,
  now: number,
  velocity: number,
  freqMod: number,
  snareMod: number,
  pitchMod: number
): void {
  // Soft attack
  const attackNoise = ctx.createBufferSource();
  attackNoise.buffer = createNoiseBuffer(ctx, 0.01);

  const attackFilter = ctx.createBiquadFilter();
  attackFilter.type = 'bandpass';
  attackFilter.frequency.value = 2000;
  attackFilter.Q.value = 1;

  const attackGain = ctx.createGain();
  attackGain.gain.setValueAtTime(0.08 * velocity, now);
  attackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.015);

  attackNoise.connect(attackFilter);
  attackFilter.connect(attackGain);
  attackGain.connect(compressor!);
  attackNoise.start(now);

  // Soft fundamental
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = getRandomizedFreq(DRUM_FREQUENCIES.fundamental * freqMod * pitchMod);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.08 * velocity, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

  osc.connect(gain);
  gain.connect(compressor!);
  osc.start(now);
  osc.stop(now + 0.15);

  // Light snare
  if (config.snareAmount > 0 && snareMod > 0) {
    playSnareWires(ctx, now, velocity * snareMod * config.snareAmount * 0.4, 0.5, pitchMod);
  }
}

/** Shell hit - hitting the side of the drum */
export function playShellHit(velocity: number): void {
  const ctx = getAudioContext();
  if (!ctx || !compressor || !enabled) return;

  const now = ctx.currentTime;
  const pitchMod = Math.pow(2, config.pitchCents / 1200);

  // Woody click
  const click = ctx.createOscillator();
  click.type = 'triangle';
  click.frequency.setValueAtTime(1800 * pitchMod, now);
  click.frequency.exponentialRampToValueAtTime(600 * pitchMod, now + 0.03);

  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(0.25 * velocity, now);
  clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

  click.connect(clickGain);
  clickGain.connect(compressor);
  click.start(now);
  click.stop(now + 0.15);

  // Shell resonance
  const shell = ctx.createOscillator();
  shell.type = 'sine';
  shell.frequency.value = getRandomizedFreq(DRUM_FREQUENCIES.shellResonance * pitchMod);

  const shellGain = ctx.createGain();
  shellGain.gain.setValueAtTime(0.15 * velocity, now);
  shellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

  shell.connect(shellGain);
  shellGain.connect(compressor);
  if (reverbConvolver) shellGain.connect(reverbConvolver);
  shell.start(now);
  shell.stop(now + 0.25);
}

// ============================================================================
// Stick Sounds
// ============================================================================

/** Sound when grabbing a stick */
export function playStickGrab(): void {
  const ctx = getAudioContext();
  if (!ctx || !compressor || !enabled) return;

  const now = ctx.currentTime;

  // Soft wooden tap
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(800, now);
  osc.frequency.exponentialRampToValueAtTime(400, now + 0.05);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.1, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

  osc.connect(gain);
  gain.connect(compressor);
  osc.start(now);
  osc.stop(now + 0.1);
}

/** Sound when releasing a stick */
export function playStickRelease(): void {
  const ctx = getAudioContext();
  if (!ctx || !compressor || !enabled) return;

  const now = ctx.currentTime;

  // Soft thud
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = 200;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

  osc.connect(gain);
  gain.connect(compressor);
  osc.start(now);
  osc.stop(now + 0.12);
}

/** Sticks clicking together */
export function playStickClick(velocity: number): void {
  const ctx = getAudioContext();
  if (!ctx || !compressor || !enabled) return;

  const now = ctx.currentTime;

  // Sharp wooden click
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.setValueAtTime(3000, now);
  osc.frequency.exponentialRampToValueAtTime(1500, now + 0.01);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 4000;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.2 * velocity, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(compressor);
  osc.start(now);
  osc.stop(now + 0.06);
}

// ============================================================================
// Initialization
// ============================================================================

export function initDrumAudio(): void {
  // Set up gesture listener for resuming AudioContext when user interacts
  // AudioContext will be lazily created on first sound play
  setupGestureListener();
}

// ============================================================================
// Exports
// ============================================================================

export const DrumSounds = {
  playHit: playDrumHit,
  playShellHit,
  playStickGrab,
  playStickRelease,
  playStickClick,
  setConfig,
  getConfig,
  setEnabled,
  isEnabled,
  init: initDrumAudio,
};

export default DrumSounds;
