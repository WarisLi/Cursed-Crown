const STORAGE_KEY = 'cursed_crown_muted';
const BGM_STEP_MS = 320; // Slow, heavy gothic cathedral tempo

// Haunted C Phrygian / Harmonic Minor lead (sparse, eerie minor-2nd & tritone tension)
const BGM_MELODY = [
  261.63, 0, 0, 277.18, 261.63, 0, 246.94, 0,
  207.65, 0, 261.63, 0, 196.00, 0, 0, 0,
  233.08, 0, 246.94, 0, 277.18, 0, 261.63, 0,
  185.00, 0, 196.00, 0, 130.81, 0, 0, 0,
];

// Deep sub-octave pipe organ bass progression (C2 -> Ab1 -> F1 -> G1/Db2)
const BGM_BASS = [
  65.41, 0, 0, 0, 65.41, 0, 69.30, 0,
  51.91, 0, 0, 0, 65.41, 0, 61.74, 0,
  58.27, 0, 0, 0, 69.30, 0, 65.41, 0,
  46.25, 0, 49.00, 0, 65.41, 0, 0, 0,
];

// Distant dark cathedral bell strikes on key phrases
const BGM_BELL = [
  130.81, 0, 0, 0, 0, 0, 0, 0,
  103.83, 0, 0, 0, 0, 0, 0, 0,
  116.54, 0, 0, 0, 0, 0, 0, 0,
  98.00, 0, 0, 0, 0, 0, 0, 0,
];

let muted = readStoredMuteState();
let sharedCtx = null;
let bgmWanted = false;
let bgmTimerId = null;
let bgmStep = 0;

function readStoredMuteState() {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

const SFX_PRESETS = {
  click: [
    { delay: 0, duration: 0.035, type: 'square', freq: 520, endFreq: 660, peak: 0.05 },
  ],
  diceTick: [
    { delay: 0, duration: 0.028, type: 'triangle', freq: 300, endFreq: 240, peak: 0.08 },
    { delay: 0, duration: 0.022, type: 'triangle', freq: 780, endFreq: 620, peak: 0.045 },
  ],
  diceLock: [
    { delay: 0, duration: 0.05, type: 'square', freq: 440, endFreq: 440, peak: 0.065 },
    { delay: 0.05, duration: 0.06, type: 'square', freq: 660, endFreq: 660, peak: 0.07 },
  ],
  step: [
    { delay: 0, duration: 0.055, type: 'triangle', freq: 150, endFreq: 70, peak: 0.09 },
  ],
  combatStart: [
    { delay: 0, duration: 0.14, type: 'sawtooth', freq: 146.8, endFreq: 110, peak: 0.075 },
    { delay: 0.1, duration: 0.16, type: 'sawtooth', freq: 220, endFreq: 164.8, peak: 0.065 },
  ],
  combatWin: [
    { delay: 0, duration: 0.08, type: 'square', freq: 330, endFreq: 330, peak: 0.065 },
    { delay: 0.08, duration: 0.08, type: 'square', freq: 440, endFreq: 440, peak: 0.07 },
    { delay: 0.16, duration: 0.12, type: 'square', freq: 659.25, endFreq: 659.25, peak: 0.08 },
  ],
  combatLose: [
    { delay: 0, duration: 0.1, type: 'sawtooth', freq: 196, endFreq: 164.8, peak: 0.075 },
    { delay: 0.1, duration: 0.1, type: 'sawtooth', freq: 130.8, endFreq: 110, peak: 0.075 },
    { delay: 0.2, duration: 0.11, type: 'sawtooth', freq: 87.3, endFreq: 65.4, peak: 0.08 },
  ],
  combatTie: [
    { delay: 0, duration: 0.06, type: 'square', freq: 587, endFreq: 523, peak: 0.07 },
    { delay: 0.07, duration: 0.07, type: 'square', freq: 880, endFreq: 784, peak: 0.065 },
  ],
  slash: [
    { delay: 0, duration: 0.06, type: 'sawtooth', freq: 920, endFreq: 180, peak: 0.085 },
    { delay: 0.055, duration: 0.08, type: 'triangle', freq: 140, endFreq: 55, peak: 0.11 },
  ],
  clash: [
    { delay: 0, duration: 0.05, type: 'square', freq: 1240, endFreq: 860, peak: 0.075 },
    { delay: 0.04, duration: 0.08, type: 'square', freq: 1560, endFreq: 980, peak: 0.07 },
    { delay: 0.08, duration: 0.07, type: 'triangle', freq: 210, endFreq: 95, peak: 0.09 },
  ],
  buy: [
    { delay: 0, duration: 0.065, type: 'triangle', freq: 587.3, endFreq: 587.3, peak: 0.085 },
    { delay: 0.065, duration: 0.065, type: 'triangle', freq: 880, endFreq: 880, peak: 0.085 },
    { delay: 0.13, duration: 0.09, type: 'triangle', freq: 1174.6, endFreq: 1174.6, peak: 0.09 },
  ],
  upgrade: [
    { delay: 0, duration: 0.065, type: 'square', freq: 261.6, endFreq: 261.6, peak: 0.06 },
    { delay: 0.065, duration: 0.065, type: 'square', freq: 329.6, endFreq: 329.6, peak: 0.065 },
    { delay: 0.13, duration: 0.065, type: 'square', freq: 392, endFreq: 392, peak: 0.07 },
    { delay: 0.195, duration: 0.09, type: 'square', freq: 523.25, endFreq: 523.25, peak: 0.075 },
  ],
  toll: [
    { delay: 0, duration: 0.07, type: 'triangle', freq: 493.8, endFreq: 440, peak: 0.08 },
    { delay: 0.07, duration: 0.07, type: 'triangle', freq: 369.9, endFreq: 329.6, peak: 0.08 },
    { delay: 0.14, duration: 0.085, type: 'triangle', freq: 246.9, endFreq: 196, peak: 0.085 },
  ],
  heal: [
    { delay: 0, duration: 0.06, type: 'sine', freq: 392, endFreq: 440, peak: 0.085 },
    { delay: 0.06, duration: 0.06, type: 'triangle', freq: 493.8, endFreq: 523.25, peak: 0.075 },
    { delay: 0.12, duration: 0.065, type: 'sine', freq: 587.3, endFreq: 659.25, peak: 0.08 },
    { delay: 0.185, duration: 0.08, type: 'triangle', freq: 784, endFreq: 880, peak: 0.075 },
  ],
  omen: [
    { delay: 0, duration: 0.09, type: 'sawtooth', freq: 311.1, endFreq: 293.7, peak: 0.055 },
    { delay: 0.09, duration: 0.09, type: 'triangle', freq: 277.2, endFreq: 261.6, peak: 0.07 },
    { delay: 0.18, duration: 0.11, type: 'sawtooth', freq: 233.1, endFreq: 196, peak: 0.06 },
  ],
  eliminate: [
    { delay: 0, duration: 0.15, type: 'sawtooth', freq: 110, endFreq: 92.5, peak: 0.085 },
    { delay: 0.14, duration: 0.15, type: 'sawtooth', freq: 73.4, endFreq: 65.4, peak: 0.085 },
    { delay: 0.28, duration: 0.18, type: 'sawtooth', freq: 55, endFreq: 41.2, peak: 0.09 },
  ],
  victory: [
    { delay: 0, duration: 0.09, type: 'square', freq: 261.6, endFreq: 261.6, peak: 0.065 },
    { delay: 0.09, duration: 0.09, type: 'square', freq: 329.6, endFreq: 329.6, peak: 0.065 },
    { delay: 0.18, duration: 0.09, type: 'square', freq: 392, endFreq: 392, peak: 0.07 },
    { delay: 0.27, duration: 0.11, type: 'square', freq: 523.25, endFreq: 523.25, peak: 0.075 },
    { delay: 0.38, duration: 0.18, type: 'square', freq: 659.25, endFreq: 659.25, peak: 0.085 },
  ],
};

function scheduleTone(ctx, baseTime, note) {
  const startAt = baseTime + note.delay;
  const endAt = startAt + note.duration;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = note.type;
  osc.frequency.setValueAtTime(note.freq, startAt);
  if (note.endFreq && note.endFreq !== note.freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, note.endFreq), endAt);
  }

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(note.peak, startAt + Math.min(0.01, note.duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, endAt);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startAt);
  osc.stop(endAt + 0.01);
}

let autoplayUnlockBound = false;

function bindAutoplayUnlock() {
  if (
    autoplayUnlockBound ||
    typeof window === 'undefined' ||
    typeof window.addEventListener !== 'function'
  ) {
    return;
  }
  autoplayUnlockBound = true;

  const handleUnlock = () => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const finishUnlock = () => {
        if (ctx.state === 'running') {
          if (typeof window.removeEventListener === 'function') {
            window.removeEventListener('pointerdown', handleUnlock);
            window.removeEventListener('click', handleUnlock);
            window.removeEventListener('keydown', handleUnlock);
          }
          autoplayUnlockBound = false;
          if (bgmWanted && !muted && bgmTimerId !== null) {
            playBgmStep();
          }
        }
      };
      if (ctx.state === 'suspended') {
        Promise.resolve(ctx.resume()).then(finishUnlock).catch(() => {});
      } else {
        finishUnlock();
      }
    } catch {
      // Ignore Web Audio unlock errors cleanly
    }
  };

  window.addEventListener('pointerdown', handleUnlock);
  window.addEventListener('click', handleUnlock);
  window.addEventListener('keydown', handleUnlock);
}

function scheduleFilteredTone(ctx, baseTime, note) {
  const startAt = baseTime + (note.delay || 0);
  const endAt = startAt + note.duration;

  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = note.type;
  osc.frequency.setValueAtTime(note.freq, startAt);
  if (note.detune) {
    osc.detune.setValueAtTime(note.detune, startAt);
  }
  if (note.endFreq && note.endFreq !== note.freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, note.endFreq), endAt);
  }

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(note.cutoff || 700, startAt);
  filter.Q.setValueAtTime(note.q || 1.2, startAt);

  const attack = Math.min(note.attack || 0.03, note.duration * 0.3);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(note.peak, startAt + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, endAt);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startAt);
  osc.stop(endAt + 0.02);
}

function playBgmStep() {
  if (muted || !bgmWanted) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      Promise.resolve(ctx.resume()).catch(() => {});
      return;
    }

    const idx = bgmStep % BGM_MELODY.length;
    bgmStep = (bgmStep + 1) % BGM_MELODY.length;

    const melFreq = BGM_MELODY[idx];
    const bassFreq = BGM_BASS[idx];
    const bellFreq = BGM_BELL[idx];
    const baseTime = ctx.currentTime + 0.01;

    // 1. Haunted detuned gothic lead (muffled through warm lowpass filter)
    if (melFreq > 0) {
      scheduleFilteredTone(ctx, baseTime, {
        duration: 0.62,
        type: 'sawtooth',
        freq: melFreq,
        detune: -5,
        cutoff: 720,
        q: 1.8,
        attack: 0.02,
        peak: 0.017,
      });
      scheduleFilteredTone(ctx, baseTime, {
        duration: 0.68,
        type: 'triangle',
        freq: melFreq,
        detune: 5,
        cutoff: 880,
        attack: 0.03,
        peak: 0.018,
      });
    }

    // 2. Deep cavernous pipe organ sub-drone
    if (bassFreq > 0) {
      scheduleFilteredTone(ctx, baseTime, {
        duration: 1.15,
        type: 'sawtooth',
        freq: bassFreq,
        cutoff: 210,
        q: 1.5,
        attack: 0.06,
        peak: 0.038,
      });
      scheduleFilteredTone(ctx, baseTime, {
        duration: 1.2,
        type: 'triangle',
        freq: bassFreq * 2,
        detune: -3,
        cutoff: 320,
        attack: 0.08,
        peak: 0.022,
      });
    }

    // 3. Distant dark cathedral toll bell + muffled deep timpani pulse
    if (bellFreq > 0) {
      scheduleFilteredTone(ctx, baseTime, {
        duration: 1.65,
        type: 'sine',
        freq: bellFreq,
        cutoff: 550,
        attack: 0.015,
        peak: 0.024,
      });
      scheduleFilteredTone(ctx, baseTime, {
        duration: 1.1,
        type: 'triangle',
        freq: bellFreq * 2.756, // metallic bell overtone
        cutoff: 680,
        attack: 0.01,
        peak: 0.008,
      });
      // Soft muffled war-drum thump
      scheduleFilteredTone(ctx, baseTime, {
        duration: 0.28,
        type: 'sine',
        freq: 68,
        endFreq: 34,
        cutoff: 140,
        attack: 0.01,
        peak: 0.042,
      });
    }
  } catch {
    // Ignore Web Audio errors cleanly
  }
}

export function isAudioMuted() {
  return muted;
}

export function isBgmPlaying() {
  return Boolean(bgmTimerId !== null && !muted);
}

export function startBgm() {
  bgmWanted = true;
  if (muted || typeof window === 'undefined') return false;
  bindAutoplayUnlock();
  if (bgmTimerId !== null) return true;

  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    playBgmStep();
    bgmTimerId = setInterval(playBgmStep, BGM_STEP_MS);
    return true;
  } catch {
    return false;
  }
}

export function stopBgm(clearWanted = false) {
  if (clearWanted) {
    bgmWanted = false;
  }
  if (bgmTimerId !== null) {
    clearInterval(bgmTimerId);
    bgmTimerId = null;
  }
}

export function setAudioMuted(flag) {
  muted = Boolean(flag);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    }
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
  if (muted) {
    stopBgm(false);
  } else {
    playSfx('click');
    if (bgmWanted) {
      startBgm();
    }
  }
  return muted;
}

export function toggleAudioMuted() {
  return setAudioMuted(!muted);
}

export function playSfx(kind) {
  if (muted) return false;
  const sequence = SFX_PRESETS[kind];
  if (!sequence) return false;

  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    const baseTime = ctx.currentTime + 0.005;
    for (let i = 0; i < sequence.length; i++) {
      scheduleTone(ctx, baseTime, sequence[i]);
    }
    return true;
  } catch {
    return false;
  }
}
