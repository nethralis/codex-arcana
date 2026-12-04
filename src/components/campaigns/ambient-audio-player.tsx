"use client";

import { useEffect, useRef, useState } from "react";
import {
  CloudRain,
  Flame,
  Mountain,
  Pause,
  Play,
  Trees,
  Volume2,
  VolumeX,
  Waves,
} from "lucide-react";
import type { AmbientMood } from "@/game/adventures/story-parser";
import type { Locale } from "@/lib/i18n/translations";
import { ActionTooltip } from "@/components/ui/help-tooltip";
import { cn } from "@/lib/utils";

const MOOD_META: Record<
  AmbientMood,
  { id: string; en: string; icon: typeof Flame }
> = {
  tavern: { id: "Perapian Kedai", en: "Tavern Hearth", icon: Flame },
  village_rain: { id: "Hujan Desa", en: "Village Rain", icon: CloudRain },
  wilderness_night: { id: "Hutan Malam", en: "Night Woods", icon: Trees },
  crypt_cavern: { id: "Gua & Makam", en: "Crypt Echoes", icon: Mountain },
  coastal_waves: { id: "Ombak Pesisir", en: "Coastal Surf", icon: Waves },
  volcano_boss: { id: "Bara & Boss", en: "Volcanic Tension", icon: Flame },
};

interface ActiveSynthGraph {
  stop: () => void;
  setVolume: (vol: number) => void;
}

/**
 * Lightweight procedural Web Audio API soundscape generator.
 * Zero external MP3 files required — works offline & smoothly cross-switches mood per chapter.
 */
function buildAmbientGraph(
  ctx: AudioContext,
  mood: AmbientMood,
  initialVolume: number,
): ActiveSynthGraph {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(
    Math.max(0.0001, initialVolume * 0.42),
    ctx.currentTime + 0.6,
  );
  master.connect(ctx.destination);

  // Create reusable 3-second pink/brown noise buffer
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * 3;
  const noiseBuffer = ctx.createBuffer(1, length, sampleRate);
  const data = noiseBuffer.getChannelData(0);
  let b0 = 0,
    b1 = 0,
    b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.06) * 1.4));
  }

  const nodesToStop: AudioScheduledSourceNode[] = [];
  const intervals: number[] = [];

  const makeNoise = () => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    src.start();
    nodesToStop.push(src);
    return src;
  };

  if (mood === "tavern") {
    // Cozy hearth rumble + soft wooden crackles
    const fire = makeNoise();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 340;
    const fireGain = ctx.createGain();
    fireGain.gain.value = 0.65;
    fire.connect(lp).connect(fireGain).connect(master);

    // Subtle warm drone
    const drone = ctx.createOscillator();
    drone.type = "triangle";
    drone.frequency.value = 110;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.045;
    drone.connect(droneGain).connect(master);
    drone.start();
    nodesToStop.push(drone);

    // Gentle fire crackle pops
    const id = window.setInterval(() => {
      if (ctx.state !== "running") return;
      if (Math.random() > 0.55) return;
      const t = ctx.currentTime;
      const pop = ctx.createBufferSource();
      pop.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1800 + Math.random() * 2400;
      bp.Q.value = 6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.18 + Math.random() * 0.14, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      pop.connect(bp).connect(g).connect(master);
      pop.start(t, Math.random() * 2, 0.05);
    }, 240);
    intervals.push(id);
  } else if (mood === "village_rain") {
    // Steady autumn rain + soft distant low rumble
    const rain = makeNoise();
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1150;
    bp.Q.value = 0.6;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.42;
    rain.connect(bp).connect(rainGain).connect(master);

    const low = makeNoise();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 190;
    const lowGain = ctx.createGain();
    lowGain.gain.value = 0.35;
    low.connect(lp).connect(lowGain).connect(master);
  } else if (mood === "wilderness_night") {
    // Sweeping night mountain wind + occasional cricket shimmer
    const wind = makeNoise();
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 460;
    bp.Q.value = 2.6;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 210;
    lfo.connect(lfoGain).connect(bp.frequency);
    lfo.start();
    nodesToStop.push(lfo);

    const wGain = ctx.createGain();
    wGain.gain.value = 0.45;
    wind.connect(bp).connect(wGain).connect(master);

    const id = window.setInterval(() => {
      if (ctx.state !== "running" || Math.random() > 0.4) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = 3900 + Math.random() * 400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.014, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.18);
    }, 950);
    intervals.push(id);
  } else if (mood === "crypt_cavern") {
    // Hollow stone cavern resonance + echoing water drops
    const air = makeNoise();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 150;
    const aGain = ctx.createGain();
    aGain.gain.value = 0.55;
    air.connect(lp).connect(aGain).connect(master);

    const drone = ctx.createOscillator();
    drone.type = "sine";
    drone.frequency.value = 65.4; // Low C2 ominous stone hum
    const dGain = ctx.createGain();
    dGain.gain.value = 0.11;
    drone.connect(dGain).connect(master);
    drone.start();
    nodesToStop.push(drone);

    const id = window.setInterval(() => {
      if (ctx.state !== "running" || Math.random() > 0.35) return;
      const t = ctx.currentTime;
      const drop = ctx.createOscillator();
      drop.type = "sine";
      const startFreq = 720 + Math.random() * 420;
      drop.frequency.setValueAtTime(startFreq, t);
      drop.frequency.exponentialRampToValueAtTime(startFreq * 1.45, t + 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.06, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      drop.connect(g).connect(master);
      drop.start(t);
      drop.stop(t + 0.3);
    }, 1700);
    intervals.push(id);
  } else if (mood === "coastal_waves") {
    // Rolling sea surf modulated by slow wave LFO
    const surf = makeNoise();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 620;
    const surfGain = ctx.createGain();
    surfGain.gain.value = 0.34;

    const waveLfo = ctx.createOscillator();
    waveLfo.frequency.value = 0.15;
    const waveDepth = ctx.createGain();
    waveDepth.gain.value = 0.24;
    waveLfo.connect(waveDepth).connect(surfGain.gain);
    waveLfo.start();
    nodesToStop.push(waveLfo);

    surf.connect(lp).connect(surfGain).connect(master);
  } else {
    // volcano_boss: Deep seismic magma rumble + tense dark bass pulse + ember crackle
    const rumble = makeNoise();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 175;
    const rGain = ctx.createGain();
    rGain.gain.value = 0.85;
    rumble.connect(lp).connect(rGain).connect(master);

    const sub = ctx.createOscillator();
    sub.type = "sawtooth";
    sub.frequency.value = 55; // Low A1 tension
    const subFilter = ctx.createBiquadFilter();
    subFilter.type = "lowpass";
    subFilter.frequency.value = 135;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.14;

    const pulseLfo = ctx.createOscillator();
    pulseLfo.frequency.value = 0.5;
    const pulseDepth = ctx.createGain();
    pulseDepth.gain.value = 0.05;
    pulseLfo.connect(pulseDepth).connect(subGain.gain);
    pulseLfo.start();
    nodesToStop.push(pulseLfo);

    sub.connect(subFilter).connect(subGain).connect(master);
    sub.start();
    nodesToStop.push(sub);
  }

  return {
    setVolume(vol: number) {
      master.gain.setTargetAtTime(
        Math.max(0.0001, vol * 0.42),
        ctx.currentTime,
        0.08,
      );
    },
    stop() {
      for (const id of intervals) window.clearInterval(id);
      try {
        master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      } catch {
        // ignore if context closed
      }
      window.setTimeout(() => {
        for (const node of nodesToStop) {
          try {
            node.stop();
          } catch {
            // already stopped
          }
        }
        try {
          master.disconnect();
        } catch {
          // ignore
        }
      }, 220);
    },
  };
}

export function AmbientAudioPlayer({
  mood,
  locale,
}: {
  mood: AmbientMood;
  locale: Locale;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.55);
  const ctxRef = useRef<AudioContext | null>(null);
  const graphRef = useRef<ActiveSynthGraph | null>(null);

  const meta = MOOD_META[mood] ?? MOOD_META.tavern;
  const MoodIcon = meta.icon;

  // Rebuild ambient soundscape cleanly whenever mood changes while playing
  useEffect(() => {
    if (!isPlaying) return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!ctxRef.current) {
      ctxRef.current = new AudioCtx();
    }
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    graphRef.current?.stop();
    graphRef.current = buildAmbientGraph(ctx, mood, volume);

    return () => {
      graphRef.current?.stop();
      graphRef.current = null;
    };
    // Intentionally exclude `volume` here — volume updates smoothly in the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, mood]);

  useEffect(() => {
    graphRef.current?.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    return () => {
      graphRef.current?.stop();
      graphRef.current = null;
      if (ctxRef.current) {
        void ctxRef.current.close();
        ctxRef.current = null;
      }
    };
  }, []);

  return (
    <div className="inline-flex items-center gap-2 rounded-md border border-gold/30 bg-abyss/90 px-2.5 py-1 text-xs">
      <ActionTooltip
        title={locale === "en" ? "Scene Ambient Audio" : "Suara Suasana Adegan"}
        content={
          locale === "en"
            ? "Play/pause lightweight background ambience that adapts automatically to each chapter's atmosphere."
            : "Putar/jeda suara suasana latar (perapian, hujan, hutan malam, gua, ombak, bara boss) yang otomatis menyesuaikan tiap babak."
        }
      >
        <button
          type="button"
          onClick={() => setIsPlaying((prev) => !prev)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 font-medium transition-colors",
            isPlaying
              ? "bg-gold text-abyss font-semibold"
              : "text-gold-bright hover:bg-gold/15",
          )}
          aria-label={isPlaying ? "Pause ambient audio" : "Play ambient audio"}
        >
          {isPlaying ? <Pause className="size-3" /> : <Play className="size-3" />}
          <MoodIcon className="size-3" />
          <span className="hidden sm:inline whitespace-nowrap">
            {locale === "en" ? meta.en : meta.id}
          </span>
        </button>
      </ActionTooltip>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setVolume((v) => (v > 0 ? 0 : 0.55))}
          className="text-ink-muted hover:text-parchment"
          aria-label="Toggle mute"
        >
          {volume === 0 ? (
            <VolumeX className="size-3.5" />
          ) : (
            <Volume2 className="size-3.5" />
          )}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          aria-label="Ambient volume"
          className="h-1 w-14 sm:w-16 cursor-pointer accent-gold"
        />
      </div>
    </div>
  );
}
