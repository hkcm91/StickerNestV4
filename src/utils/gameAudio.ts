/**
 * Game Audio System
 *
 * Procedural sound generation using Web Audio API.
 * No external audio files needed - all sounds are synthesized.
 */

let audioContext: AudioContext | null = null;

/** Get or create the AudioContext (lazy initialization) */
function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  if (!audioContext) {
    try {
      audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch {
      console.warn('[GameAudio] Web Audio API not supported');
      return null;
    }
  }

  // Note: We do not auto-resume here to avoid "AudioContext was not allowed to start" warnings.
  // The context needs to be resumed on a user gesture via initGameAudio().

  return audioContext;
}

/** Volume control (0-1) */
let masterVolume = 0.5;
let soundEnabled = true;

export function setMasterVolume(volume: number): void {
  masterVolume = Math.max(0, Math.min(1, volume));
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

// =============================================================================
// Sound Effect Generators
// =============================================================================

/**
 * Play a shooting/laser sound
 * Short, snappy electronic zap
 */
export function playShootSound(): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;
  const gainNode = ctx.createGain();
  gainNode.connect(ctx.destination);

  // Main oscillator - quick frequency sweep down
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(1200, now);
  osc.frequency.exponentialRampToValueAtTime(200, now + 0.08);

  // Gain envelope
  gainNode.gain.setValueAtTime(masterVolume * 0.3, now);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

  osc.connect(gainNode);
  osc.start(now);
  osc.stop(now + 0.1);
}

/**
 * Play a target hit sound
 * Satisfying impact thud
 */
export function playHitSound(intensity: number = 1): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;
  const gainNode = ctx.createGain();
  gainNode.connect(ctx.destination);

  // Impact - filtered noise burst
  const noiseBuffer = createNoiseBuffer(ctx, 0.1);
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(800 * intensity, now);
  filter.frequency.exponentialRampToValueAtTime(100, now + 0.1);

  gainNode.gain.setValueAtTime(masterVolume * 0.4 * intensity, now);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

  noise.connect(filter);
  filter.connect(gainNode);
  noise.start(now);

  // Tonal thud
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150 * intensity, now);
  osc.frequency.exponentialRampToValueAtTime(50, now + 0.1);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(masterVolume * 0.3 * intensity, now);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

  osc.connect(oscGain);
  oscGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.15);
}

/**
 * Play target destruction/explosion sound
 * Satisfying pop with debris
 */
export function playDestroySound(): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;

  // Main explosion
  const noiseBuffer = createNoiseBuffer(ctx, 0.4);
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1000, now);
  filter.frequency.exponentialRampToValueAtTime(100, now + 0.3);
  filter.Q.value = 1;

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(masterVolume * 0.5, now);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

  noise.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(ctx.destination);
  noise.start(now);

  // Pop accent
  const pop = ctx.createOscillator();
  pop.type = 'sine';
  pop.frequency.setValueAtTime(600, now);
  pop.frequency.exponentialRampToValueAtTime(100, now + 0.15);

  const popGain = ctx.createGain();
  popGain.gain.setValueAtTime(masterVolume * 0.4, now);
  popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

  pop.connect(popGain);
  popGain.connect(ctx.destination);
  pop.start(now);
  pop.stop(now + 0.2);
}

/**
 * Play miss/whoosh sound
 * Subtle air whoosh
 */
export function playMissSound(): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;

  const noiseBuffer = createNoiseBuffer(ctx, 0.15);
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(2000, now);
  filter.frequency.exponentialRampToValueAtTime(500, now + 0.15);

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(0, now);
  gainNode.gain.linearRampToValueAtTime(masterVolume * 0.15, now + 0.03);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

  noise.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(ctx.destination);
  noise.start(now);
}

/**
 * Play game start fanfare
 * Ascending tones with excitement
 */
export function playGameStartSound(): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;
  const notes = [262, 330, 392, 523]; // C4, E4, G4, C5

  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = freq;

    const gainNode = ctx.createGain();
    const startTime = now + i * 0.12;
    gainNode.gain.setValueAtTime(0, startTime);
    gainNode.gain.linearRampToValueAtTime(masterVolume * 0.25, startTime + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + 0.2);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.2);
  });
}

/**
 * Play game over sound
 * Descending tones
 */
export function playGameOverSound(): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;
  const notes = [392, 330, 262, 196]; // G4, E4, C4, G3

  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;

    const gainNode = ctx.createGain();
    const startTime = now + i * 0.2;
    gainNode.gain.setValueAtTime(masterVolume * 0.3, startTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + 0.4);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.4);
  });
}

/**
 * Play timer warning beep
 * Urgent beep for low time
 */
export function playTimerWarningSound(): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.value = 880;

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(masterVolume * 0.2, now);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.1);
}

/**
 * Play combo sound
 * Rising pitch based on combo count
 */
export function playComboSound(comboCount: number): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;
  const baseFreq = 440;
  const freq = baseFreq * (1 + comboCount * 0.15); // Higher pitch for higher combos

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.1);

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(masterVolume * 0.25, now);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.15);
}

/**
 * Play bonus target appear sound
 * Sparkly ascending arpeggio
 */
export function playBonusAppearSound(): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;
  const notes = [523, 659, 784, 1047]; // C5, E5, G5, C6

  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;

    const gainNode = ctx.createGain();
    const startTime = now + i * 0.05;
    gainNode.gain.setValueAtTime(masterVolume * 0.2, startTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + 0.15);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.15);
  });
}

/**
 * Play penalty sound
 * Negative buzzer
 */
export function playPenaltySound(): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;

  // Low buzzing tone
  const osc1 = ctx.createOscillator();
  osc1.type = 'sawtooth';
  osc1.frequency.value = 100;

  const osc2 = ctx.createOscillator();
  osc2.type = 'sawtooth';
  osc2.frequency.value = 103; // Slight detuning for dissonance

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 400;

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(masterVolume * 0.35, now);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(ctx.destination);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + 0.3);
  osc2.stop(now + 0.3);
}

/**
 * Play difficulty increase sound
 * Tension-building sound
 */
export function playDifficultyUpSound(): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(200, now);
  osc.frequency.exponentialRampToValueAtTime(600, now + 0.3);

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(masterVolume * 0.25, now);
  gainNode.gain.linearRampToValueAtTime(masterVolume * 0.3, now + 0.15);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.4);
}

// =============================================================================
// UI Interaction Sounds (for 3D spatial interfaces)
// =============================================================================

/**
 * Play hover sound - subtle tick when hovering over interactive elements
 * Industry standard: soft, non-intrusive feedback
 */
export function playHoverSound(): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;

  // Soft tick - high frequency click
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(2400, now);
  osc.frequency.exponentialRampToValueAtTime(1800, now + 0.02);

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(masterVolume * 0.08, now);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.03);
}

/**
 * Play select/grab sound - satisfying click when selecting an item
 * Industry standard: confirms user action with audio feedback
 */
export function playSelectSound(): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;

  // Two-tone click (like Quest menu selection)
  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(800, now);

  const osc2 = ctx.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(1200, now + 0.03);

  const gainNode1 = ctx.createGain();
  gainNode1.gain.setValueAtTime(masterVolume * 0.15, now);
  gainNode1.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

  const gainNode2 = ctx.createGain();
  gainNode2.gain.setValueAtTime(0, now);
  gainNode2.gain.setValueAtTime(masterVolume * 0.12, now + 0.03);
  gainNode2.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

  osc1.connect(gainNode1);
  osc2.connect(gainNode2);
  gainNode1.connect(ctx.destination);
  gainNode2.connect(ctx.destination);

  osc1.start(now);
  osc1.stop(now + 0.05);
  osc2.start(now + 0.03);
  osc2.stop(now + 0.08);
}

/**
 * Play place/drop sound - confirmation when placing an object
 * Industry standard: satisfying "thunk" that confirms placement
 */
export function playPlaceSound(): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;

  // Soft thump with resonance (like placing object on surface)
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(180, now);
  osc.frequency.exponentialRampToValueAtTime(80, now + 0.12);

  // Add subtle "pop" overtone
  const osc2 = ctx.createOscillator();
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(600, now);
  osc2.frequency.exponentialRampToValueAtTime(200, now + 0.06);

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(masterVolume * 0.25, now);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

  const gainNode2 = ctx.createGain();
  gainNode2.gain.setValueAtTime(masterVolume * 0.1, now);
  gainNode2.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

  osc.connect(gainNode);
  osc2.connect(gainNode2);
  gainNode.connect(ctx.destination);
  gainNode2.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.15);
  osc2.start(now);
  osc2.stop(now + 0.08);
}

/**
 * Play cancel sound - feedback when canceling an action
 */
export function playCancelSound(): void {
  const ctx = getAudioContext();
  if (!ctx || !soundEnabled) return;

  const now = ctx.currentTime;

  // Descending tone (opposite of select)
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(600, now);
  osc.frequency.exponentialRampToValueAtTime(300, now + 0.08);

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(masterVolume * 0.12, now);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.1);
}

// =============================================================================
// Helper Functions
// =============================================================================

/** Create a buffer of white noise */
function createNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const bufferSize = sampleRate * duration;
  const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  return buffer;
}

// =============================================================================
// Initialization
// =============================================================================

/** Initialize audio context on user interaction */
export function initGameAudio(): void {
  // Pre-warm the audio context
  const ctx = getAudioContext();

  // Only resume if context exists, is suspended, and we have user activation (gesture)
  // This prevents "AudioContext was not allowed to start" warnings in console
  if (ctx && ctx.state === 'suspended') {
    // Check for user activation if supported (Chrome 72+)
    if (typeof navigator !== 'undefined' && 'userActivation' in navigator) {
      const activation = (navigator as any).userActivation;
      if (!activation.isActive) {
        // Not currently handling a user gesture - skip resume to avoid warning
        return;
      }
    }

    ctx.resume().catch(() => { /* Ignore errors */ });
  }
}

// Export all sounds as a convenient object
export const GameSounds = {
  // Game sounds
  shoot: playShootSound,
  hit: playHitSound,
  destroy: playDestroySound,
  miss: playMissSound,
  gameStart: playGameStartSound,
  gameOver: playGameOverSound,
  timerWarning: playTimerWarningSound,
  combo: playComboSound,
  bonusAppear: playBonusAppearSound,
  penalty: playPenaltySound,
  difficultyUp: playDifficultyUpSound,
  // UI interaction sounds
  hover: playHoverSound,
  select: playSelectSound,
  place: playPlaceSound,
  cancel: playCancelSound,
  // Controls
  setVolume: setMasterVolume,
  setEnabled: setSoundEnabled,
  isEnabled: isSoundEnabled,
  init: initGameAudio,
};

export default GameSounds;
