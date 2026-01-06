/**
 * Disc Golf Sound Effects
 *
 * Procedural audio generation for disc golf game sounds:
 * - Disc whoosh during flight
 * - Chain rattle on basket hit
 * - Disc landing/skip sounds
 * - UI feedback sounds
 */

// ============================================================================
// Audio Context Management
// ============================================================================

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (!audioContext && typeof window !== 'undefined') {
    try {
      audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch (e) {
      console.warn('Web Audio API not available');
      return null;
    }
  }
  return audioContext;
}

/**
 * Initialize audio context (call on user interaction)
 */
export function initDiscGolfAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume();
  }
}

// ============================================================================
// Sound Generators
// ============================================================================

/**
 * Generate a "whoosh" sound for disc flight
 */
function createWhooshSound(ctx: AudioContext, duration: number = 0.3): OscillatorNode {
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  // Noise-like texture with filtered oscillator
  oscillator.type = 'sawtooth';
  oscillator.frequency.setValueAtTime(150, ctx.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + duration);

  // Low-pass filter for softer sound
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(800, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + duration);
  filter.Q.value = 1;

  // Envelope
  gainNode.gain.setValueAtTime(0, ctx.currentTime);
  gainNode.gain.linearRampToValueAtTime(0.15, ctx.currentTime + 0.02);
  gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

  oscillator.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(ctx.destination);

  return oscillator;
}

/**
 * Generate chain rattle sound
 */
function createChainSound(ctx: AudioContext, intensity: number = 1): OscillatorNode[] {
  const oscillators: OscillatorNode[] = [];
  const duration = 0.4 + intensity * 0.3;

  // Multiple oscillators for metallic texture
  const frequencies = [2000, 3500, 5000, 7000];

  frequencies.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'square';
    osc.frequency.setValueAtTime(freq + Math.random() * 500, ctx.currentTime);

    // High-pass for metallic sound
    filter.type = 'highpass';
    filter.frequency.value = 1500;
    filter.Q.value = 5;

    // Rapid decay envelope
    const startGain = 0.08 * intensity * (1 - i * 0.2);
    gain.gain.setValueAtTime(startGain, ctx.currentTime);

    // Multiple decay segments for rattle effect
    const rattleCount = 3 + Math.floor(intensity * 4);
    let time = ctx.currentTime;

    for (let r = 0; r < rattleCount; r++) {
      const rattleGain = startGain * Math.pow(0.6, r);
      gain.gain.setValueAtTime(rattleGain, time);
      gain.gain.exponentialRampToValueAtTime(rattleGain * 0.3, time + 0.03);
      time += 0.05 + Math.random() * 0.03;
    }

    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    oscillators.push(osc);
  });

  return oscillators;
}

/**
 * Generate disc landing/impact sound
 */
function createImpactSound(ctx: AudioContext, hardness: number = 0.5): OscillatorNode {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  // Thump sound
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150 + hardness * 100, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.1);

  filter.type = 'lowpass';
  filter.frequency.value = 500 + hardness * 500;

  gain.gain.setValueAtTime(0.3 * hardness, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  return osc;
}

/**
 * Generate success/score sound
 */
function createSuccessSound(ctx: AudioContext): OscillatorNode[] {
  const oscillators: OscillatorNode[] = [];
  const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 (major chord)

  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.value = freq;

    const startTime = ctx.currentTime + i * 0.08;
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(0.15, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.4);

    osc.connect(gain);
    gain.connect(ctx.destination);

    oscillators.push(osc);
  });

  return oscillators;
}

/**
 * Generate throw/release sound
 */
function createThrowSound(ctx: AudioContext, power: number = 1): OscillatorNode {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  // Quick sweep for throw feel
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(200 + power * 100, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.15);

  gain.gain.setValueAtTime(0.2 * power, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);

  osc.connect(gain);
  gain.connect(ctx.destination);

  return osc;
}

/**
 * Generate tree/obstacle hit sound
 */
function createTreeHitSound(ctx: AudioContext): OscillatorNode {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  // Dull thud
  osc.type = 'sine';
  osc.frequency.setValueAtTime(100, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.2);

  filter.type = 'lowpass';
  filter.frequency.value = 300;

  gain.gain.setValueAtTime(0.4, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  return osc;
}

/**
 * Generate UI click sound
 */
function createClickSound(ctx: AudioContext): OscillatorNode {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.value = 800;

  gain.gain.setValueAtTime(0.1, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.05);

  osc.connect(gain);
  gain.connect(ctx.destination);

  return osc;
}

// ============================================================================
// Public Sound API
// ============================================================================

function playOscillators(oscillators: OscillatorNode | OscillatorNode[], duration: number): void {
  const oscArray = Array.isArray(oscillators) ? oscillators : [oscillators];
  const ctx = getAudioContext();
  if (!ctx) return;

  oscArray.forEach((osc) => {
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  });
}

export const DiscGolfSounds = {
  /**
   * Play disc whoosh sound (during flight)
   */
  whoosh(duration: number = 0.3): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    playOscillators(createWhooshSound(ctx, duration), duration);
  },

  /**
   * Play chain rattle sound (basket hit)
   * @param intensity 0-1, how hard the hit was
   */
  chains(intensity: number = 1): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    const duration = 0.5 + intensity * 0.3;
    playOscillators(createChainSound(ctx, intensity), duration);
  },

  /**
   * Play disc landing sound
   * @param hardness 0-1, how hard the surface is
   */
  land(hardness: number = 0.5): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    playOscillators(createImpactSound(ctx, hardness), 0.2);
  },

  /**
   * Play success/score sound
   */
  score(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    playOscillators(createSuccessSound(ctx), 0.5);
  },

  /**
   * Play throw/release sound
   * @param power 0-1, throw power
   */
  throw(power: number = 1): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    playOscillators(createThrowSound(ctx, power), 0.2);
  },

  /**
   * Play tree/obstacle hit sound
   */
  treeHit(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    playOscillators(createTreeHitSound(ctx), 0.25);
  },

  /**
   * Play UI click sound
   */
  click(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    playOscillators(createClickSound(ctx), 0.06);
  },

  /**
   * Play ace celebration (hole in one)
   */
  ace(): void {
    const ctx = getAudioContext();
    if (!ctx) return;

    // Play success sound with delay
    playOscillators(createSuccessSound(ctx), 0.5);

    // Additional celebration sounds
    setTimeout(() => {
      const ctx2 = getAudioContext();
      if (ctx2) playOscillators(createChainSound(ctx2, 1), 0.8);
    }, 200);

    setTimeout(() => {
      const ctx3 = getAudioContext();
      if (ctx3) playOscillators(createSuccessSound(ctx3), 0.5);
    }, 400);
  },
};

export default DiscGolfSounds;
