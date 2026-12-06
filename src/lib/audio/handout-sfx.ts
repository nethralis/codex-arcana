"use client";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

/**
 * Dark Cathedral Bell / Gothic Chime synthesized via Web Audio API.
 * Always active (no mute toggle) and played ONLY when DM broadcasts a new Handout
 * to players. Layered low gothic fundamental + eerie minor harmonics + resonant
 * bell overtones + decaying cathedral echo tail so it sounds deep, atmospheric,
 * and unmistakably clear on mobile phone speakers.
 */
export function playHandoutChime(): boolean {
  if (typeof window === "undefined") return false;

  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }

    const now = ctx.currentTime;

    // Master bus with gentle dark cathedral low-pass filter & soft compressor
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.85, now);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(680, now + 2.4);
    filter.Q.setValueAtTime(1.8, now);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Subtle cathedral echo feedback loop (2-tap delay for eerie hall tail)
    const delay1 = ctx.createDelay(1.0);
    delay1.delayTime.setValueAtTime(0.24, now);
    const delayGain1 = ctx.createGain();
    delayGain1.gain.setValueAtTime(0.32, now);

    const delay2 = ctx.createDelay(1.0);
    delay2.delayTime.setValueAtTime(0.52, now);
    const delayGain2 = ctx.createGain();
    delayGain2.gain.setValueAtTime(0.18, now);

    filter.connect(delay1);
    delay1.connect(delayGain1);
    delayGain1.connect(masterGain);

    filter.connect(delay2);
    delay2.connect(delayGain2);
    delayGain2.connect(masterGain);

    // Dark Cathedral Bell Strike (D minor gothic harmonic series + metallic overtone)
    const partials: Array<{
      freq: number;
      detune?: number;
      type: OscillatorType;
      start: number;
      duration: number;
      peak: number;
    }> = [
      // Deep bell hum (D3)
      { freq: 146.83, type: "sine", start: 0, duration: 2.3, peak: 0.28 },
      // Sub-octave resonance for mobile warmth (D4 fundamental bell strike)
      { freq: 293.66, type: "triangle", start: 0, duration: 1.9, peak: 0.24 },
      // Eerie minor third partial (F4 — classic dark gothic bell character)
      { freq: 349.23, detune: -6, type: "sine", start: 0.01, duration: 1.7, peak: 0.16 },
      // Hollow fifth partial (A4)
      { freq: 440.0, detune: 4, type: "triangle", start: 0.015, duration: 1.45, peak: 0.13 },
      // Inharmonic metallic bell clapper shimmer (Bb5 / C#6 bell strike bite)
      { freq: 932.33, detune: 9, type: "sine", start: 0, duration: 0.55, peak: 0.11 },
      { freq: 1174.66, detune: -11, type: "sine", start: 0, duration: 0.38, peak: 0.085 },
      // Secondary dark toll answer (A3 -> F4 ghostly chime swell)
      { freq: 220.0, type: "triangle", start: 0.36, duration: 1.85, peak: 0.18 },
      { freq: 523.25, detune: -8, type: "sine", start: 0.38, duration: 1.4, peak: 0.11 },
    ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.freq, now + p.start);
      if (p.detune) {
        osc.detune.setValueAtTime(p.detune, now + p.start);
      }

      gain.gain.setValueAtTime(0.0001, now + p.start);
      gain.gain.linearRampToValueAtTime(p.peak, now + p.start + 0.018);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + p.start + p.duration,
      );

      osc.connect(gain);
      gain.connect(filter);
      osc.start(now + p.start);
      osc.stop(now + p.start + p.duration + 0.05);
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Crisp tabletop polyhedral dice rattle & tumble sound synthesized via Web Audio API.
 * Plays whenever a player/DM rolls dice (Skill Check, Initiative, Attack, Spell, Death Save).
 */
export function playDiceRollSound(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.45, now);
    master.connect(ctx.destination);

    // 5 rapid crisp polyhedral clatter taps slowing down as the die settles
    const tapTimes = [0.0, 0.07, 0.15, 0.25, 0.37];
    const tapFreqs = [1350, 1680, 1180, 1520, 960];

    for (let i = 0; i < tapTimes.length; i += 1) {
      const t = now + tapTimes[i]!;
      const decay = i === tapTimes.length - 1 ? 0.065 : 0.04;
      const vol = 0.34 - i * 0.035;

      // Short filtered noise burst for woody/resin die clack
      const bufSize = Math.max(1, Math.floor(ctx.sampleRate * decay));
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let s = 0; s < bufSize; s += 1) {
        data[s] = (Math.random() * 2 - 1) * Math.exp((-s / bufSize) * 6);
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(tapFreqs[i]!, t);
      bp.Q.setValueAtTime(2.6, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.08, vol), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + decay);

      noise.connect(bp);
      bp.connect(g);
      g.connect(master);
      noise.start(t);

      // Subtle resonant wooden-table knock harmonic
      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(tapFreqs[i]! * 0.28, t);
      osc.frequency.exponentialRampToValueAtTime(140, t + decay);
      og.gain.setValueAtTime(Math.max(0.05, vol * 0.45), t);
      og.gain.exponentialRampToValueAtTime(0.001, t + decay);
      osc.connect(og);
      og.connect(master);
      osc.start(t);
      osc.stop(t + decay + 0.01);
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Crisp two-note tabletop notification ping + soft die tap when DM requests a Skill Check / Initiative roll.
 */
export function playRollRequestSound(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }

    const now = ctx.currentTime;
    const notes = [
      { freq: 587.33, start: 0, dur: 0.22, peak: 0.16 }, // D5
      { freq: 880.0, start: 0.11, dur: 0.32, peak: 0.18 }, // A5
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.0001, now + n.start);
      gain.gain.linearRampToValueAtTime(n.peak, now + n.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
    return true;
  } catch {
    return false;
  }
}
