import type { InstrumentType, ReverbPreset, SampleId } from '../types/daw';

export interface SampleMetadata {
  id: SampleId;
  name: string;
  category: 'Drums' | 'Guitar' | 'Keys' | 'Bass' | 'Synth' | 'Strings' | 'Vocal & FX';
  bpm?: number;
  key?: string;
  color: string;
  description: string;
}

export const SAMPLE_CATALOG: SampleMetadata[] = [
  { id: 'kick', name: 'BPA Punch Kick', category: 'Drums', color: '#E06C4D', description: 'Tight studio 22" maple kick drum with clear beater click' },
  { id: 'snare', name: 'Studio Crisp Snare', category: 'Drums', color: '#E59A34', description: 'Layered maple shell & crisp snare wire transient' },
  { id: 'hihat_c', name: 'Closed Hi-Hat', category: 'Drums', color: '#D4B76A', description: 'Crisp 14" bronze closed hi-hat' },
  { id: 'hihat_o', name: 'Open Hi-Hat', category: 'Drums', color: '#C8A96A', description: 'Sizzling studio open cymbal hat' },
  { id: 'tom', name: 'Floor Tom', category: 'Drums', color: '#CF7A5A', description: 'Warm pitched resonant 16" maple floor tom' },
  { id: 'crash', name: 'Bright Crash Cymbal', category: 'Drums', color: '#DFC58A', description: 'Wide stereo 18" bronze shimmer crash' },
  { id: 'ride', name: 'Studio Ride Cymbal', category: 'Drums', color: '#EAB308', description: 'Articulate 20" bronze ride ping and wash' },
  { id: 'clap', name: 'Studio Acoustic Clap', category: 'Drums', color: '#F97316', description: 'Layered stereo studio handclap snap' },
  { id: 'guitar_clean', name: 'Electric Strat Clean (Cmaj)', category: 'Guitar', key: 'C', color: '#38BDF8', description: 'Sparkling single-coil clean electric guitar chord' },
  { id: 'guitar_acoustic', name: 'Acoustic Dreadnought Strum', category: 'Guitar', key: 'G', color: '#D97706', description: 'Warm spruce steel-string acoustic guitar strum' },
  { id: 'guitar_lead', name: 'Tube Overdrive Lead Guitar', category: 'Guitar', key: 'E', color: '#EF4444', description: 'Expressive British vacuum-tube electric lead guitar' },
  { id: 'guitar_power', name: 'Rock Power Chord (E5)', category: 'Guitar', key: 'E', color: '#F59E0B', description: 'Tight humbucker palm-muted 4x12 stack power chord' },
  { id: 'bass_slap', name: 'Funk Slap Electric Bass', category: 'Bass', key: 'E', color: '#10B981', description: 'Punchy percussive 4-string studio electric bass' },
  { id: 'piano_c3', name: 'Grand Piano C3', category: 'Keys', key: 'C', color: '#4A9EFF', description: 'Rich harmonic studio acoustic grand piano' },
  { id: 'epiano_c4', name: 'Electric Piano Tine', category: 'Keys', key: 'C', color: '#388BFF', description: 'Warm classic Rhodes-style electric piano chord' },
  { id: 'organ_c4', name: 'Drawbar Organ', category: 'Keys', key: 'C', color: '#6AA7FF', description: 'Additive gospel & rock harmonic tonewheel organ' },
  { id: 'bass_c2', name: 'Sub Analog Bass', category: 'Bass', key: 'C', color: '#36B37E', description: 'Deep mono-centered studio analog bass' },
  { id: 'synth_c4', name: 'Signature Lead Synth', category: 'Synth', key: 'C', color: '#5A8DEE', description: 'Detuned dual-oscillator analog synth lead' },
  { id: 'strings_c4', name: 'Ensemble Strings', category: 'Strings', key: 'C', color: '#9D7CE8', description: 'Lush wide stereo orchestra strings pad' },
  { id: 'pad_c3', name: 'Obsidian Ambient Pad', category: 'Synth', key: 'C', color: '#7D8BE0', description: 'Atmospheric slow-attack dark studio pad' },
  { id: 'vocal_ah', name: 'Vocal Formant Ah', category: 'Vocal & FX', key: 'C', color: '#D66B9C', description: 'Warm formant-filtered choral vocal tone' },
  { id: 'riser_fx', name: 'Studio Sweep Riser', category: 'Vocal & FX', color: '#8A99B5', description: 'Filtered white-noise transition riser' },
];

export const EQ31_FREQUENCIES = [
  20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160,
  200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
  2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000,
];

function createEmptyBuffer(ctx: BaseAudioContext, durationSec: number, channels = 2): AudioBuffer {
  return ctx.createBuffer(channels, Math.max(1, Math.floor(ctx.sampleRate * durationSec)), ctx.sampleRate);
}

/** Simple deterministic pseudo-random generator for reproducible noise textures */
function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff) * 2 - 1;
  };
}

export function synthesizeSampleBuffer(ctx: BaseAudioContext, id: SampleId): AudioBuffer {
  const sr = ctx.sampleRate;
  const rng = makeRng(id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 1337));

  switch (id) {
    case 'kick': {
      const buf = createEmptyBuffer(ctx, 0.52, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let phase = 0;
      let lpNoise = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const attack = Math.min(1, t / 0.0025);
        const freq = 46 + 112 * Math.exp(-t * 34);
        phase += (2 * Math.PI * freq) / sr;
        const body = Math.sin(phase) * Math.exp(-t * 7.2);
        const n = rng();
        lpNoise = lpNoise * 0.65 + n * 0.35;
        const beater = lpNoise * Math.exp(-t * 165) * 0.24;
        const sample = (body * 0.72 + beater) * attack * 0.74;
        l[i] = sample;
        r[i] = sample;
      }
      return buf;
    }

    case 'snare': {
      const buf = createEmptyBuffer(ctx, 0.42, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let phase = 0;
      let prevL = 0;
      let prevR = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const attack = Math.min(1, t / 0.002);
        const freq = 185 + 95 * Math.exp(-t * 48);
        phase += (2 * Math.PI * freq) / sr;
        const shell = (Math.sin(phase) * 0.48 + Math.sin(phase * 1.56) * 0.16) * Math.exp(-t * 15.5);
        const nL = rng();
        const nR = rng();
        const hpL = nL - prevL * 0.72;
        const hpR = nR - prevR * 0.72;
        prevL = nL;
        prevR = nR;
        const wireL = hpL * Math.exp(-t * 12.5) * 0.34;
        const wireR = hpR * Math.exp(-t * 12.5) * 0.34;
        l[i] = (shell + wireL) * attack * 0.68;
        r[i] = (shell + wireR) * attack * 0.68;
      }
      return buf;
    }

    case 'hihat_c': {
      const buf = createEmptyBuffer(ctx, 0.11, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let prevL = 0;
      let prevR = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const nL = rng();
        const nR = rng();
        const hpL = nL - prevL * 0.88;
        const hpR = nR - prevR * 0.88;
        prevL = nL;
        prevR = nR;
        const metal = (Math.sin(2 * Math.PI * 6200 * t) + Math.sin(2 * Math.PI * 8940 * t)) * 0.07;
        const env = Math.exp(-t * 46) * Math.min(1, t / 0.0015);
        l[i] = (hpL * 0.48 + metal) * env * 0.42;
        r[i] = (hpR * 0.48 + metal * 0.92) * env * 0.42;
      }
      return buf;
    }

    case 'hihat_o': {
      const buf = createEmptyBuffer(ctx, 0.5, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let prevL = 0;
      let prevR = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const nL = rng();
        const nR = rng();
        const hpL = nL - prevL * 0.86;
        const hpR = nR - prevR * 0.86;
        prevL = nL;
        prevR = nR;
        const metal = (Math.sin(2 * Math.PI * 5620 * t) + Math.sin(2 * Math.PI * 8120 * t) + Math.sin(2 * Math.PI * 10450 * t)) * 0.055;
        const env = Math.exp(-t * 6.5) * Math.min(1, t / 0.002);
        l[i] = (hpL * 0.44 + metal) * env * 0.4;
        r[i] = (hpR * 0.44 + metal) * env * 0.4;
      }
      return buf;
    }

    case 'tom': {
      const buf = createEmptyBuffer(ctx, 0.56, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let phase = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const attack = Math.min(1, t / 0.003);
        const freq = 94 + 66 * Math.exp(-t * 17);
        phase += (2 * Math.PI * freq) / sr;
        const s = (Math.sin(phase) * 0.78 + Math.sin(phase * 1.54) * 0.16) * Math.exp(-t * 6.2) * attack;
        l[i] = s * 0.66;
        r[i] = s * 0.64;
      }
      return buf;
    }

    case 'crash': {
      const buf = createEmptyBuffer(ctx, 2.0, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let prevL = 0;
      let prevR = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const nL = rng();
        const nR = rng();
        const hpL = nL - prevL * 0.82;
        const hpR = nR - prevR * 0.82;
        prevL = nL;
        prevR = nR;
        const shimmer = (Math.sin(2 * Math.PI * 4920 * t) + Math.sin(2 * Math.PI * 7340 * t)) * 0.04;
        const env = Math.exp(-t * 1.75) * (1 - Math.exp(-t * 120));
        l[i] = (hpL * 0.42 + shimmer) * env * 0.38;
        r[i] = (hpR * 0.42 - shimmer) * env * 0.38;
      }
      return buf;
    }

    case 'ride': {
      const buf = createEmptyBuffer(ctx, 1.45, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let prevL = 0;
      let prevR = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const nL = rng();
        const nR = rng();
        const hpL = nL - prevL * 0.88;
        const hpR = nR - prevR * 0.88;
        prevL = nL;
        prevR = nR;
        const ping = (Math.sin(2 * Math.PI * 3180 * t) * 0.22 + Math.sin(2 * Math.PI * 5240 * t) * 0.14) * Math.exp(-t * 9.5);
        const wash = Math.exp(-t * 2.2) * (1 - Math.exp(-t * 200));
        l[i] = (ping + hpL * 0.28 * wash) * 0.44;
        r[i] = (ping * 0.94 + hpR * 0.28 * wash) * 0.44;
      }
      return buf;
    }

    case 'clap': {
      const buf = createEmptyBuffer(ctx, 0.34, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let prev = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const burst =
          Math.exp(-Math.pow((t - 0.002) / 0.004, 2)) +
          Math.exp(-Math.pow((t - 0.013) / 0.004, 2)) * 0.85 +
          Math.exp(-Math.pow((t - 0.025) / 0.005, 2)) * 0.78 +
          Math.exp(-Math.max(0, t - 0.028) * 16) * 0.6;
        const raw = rng();
        const bp = raw - prev * 0.75;
        prev = raw;
        l[i] = bp * burst * 0.48;
        r[i] = (bp * 0.92 + rng() * 0.08) * burst * 0.48;
      }
      return buf;
    }

    case 'guitar_clean': {
      // Karplus-Strong physical plucked Stratocaster Cmaj9 chord
      const buf = createEmptyBuffer(ctx, 1.9, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const freqs = [130.81, 196.0, 246.94, 329.63, 392.0];
      freqs.forEach((f, idx) => {
        const delayLen = Math.max(16, Math.round(sr / f));
        const ring = new Float32Array(delayLen);
        for (let k = 0; k < delayLen; k++) ring[k] = rng() * 0.6;
        const startOffset = Math.floor(idx * 0.016 * sr);
        let ptr = 0;
        const pan = 0.25 + (idx / freqs.length) * 0.5;
        for (let i = startOffset; i < l.length; i++) {
          const next = (ptr + 1) % delayLen;
          const filtered = (ring[ptr] + ring[next]) * 0.4982;
          ring[ptr] = filtered;
          ptr = next;
          const t = (i - startOffset) / sr;
          const env = Math.min(1, t / 0.004) * Math.exp(-t * 1.15);
          l[i] += filtered * env * (1 - pan * 0.45) * 0.34;
          r[i] += filtered * env * (0.55 + pan * 0.45) * 0.34;
        }
      });
      return buf;
    }

    case 'guitar_acoustic': {
      // Warm Dreadnought steel-string acoustic G-major strum with wooden body resonance
      const buf = createEmptyBuffer(ctx, 2.0, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const freqs = [98.0, 123.47, 146.83, 196.0, 246.94, 392.0];
      freqs.forEach((f, idx) => {
        const delayLen = Math.max(16, Math.round(sr / f));
        const ring = new Float32Array(delayLen);
        for (let k = 0; k < delayLen; k++) {
          ring[k] = rng() * 0.55 + Math.sin((2 * Math.PI * k) / delayLen) * 0.22;
        }
        const startOffset = Math.floor(idx * 0.019 * sr);
        let ptr = 0;
        const pan = 0.2 + (idx / freqs.length) * 0.6;
        for (let i = startOffset; i < l.length; i++) {
          const next = (ptr + 1) % delayLen;
          const val = (ring[ptr] * 0.52 + ring[next] * 0.48) * 0.9968;
          ring[ptr] = val;
          ptr = next;
          const t = (i - startOffset) / sr;
          const env = Math.min(1, t / 0.003) * Math.exp(-t * 1.2);
          l[i] += val * env * (1 - pan * 0.4) * 0.28;
          r[i] += val * env * (0.6 + pan * 0.4) * 0.28;
        }
      });
      return buf;
    }

    case 'guitar_lead': {
      // Singing tube-overdrive electric guitar lead note with subtle vibrato & cab warmth
      const buf = createEmptyBuffer(ctx, 1.5, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const f = 329.63; // E4
      let lp = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const vib = 1 + 0.008 * Math.sin(2 * Math.PI * 5.6 * t) * Math.min(1, t / 0.35);
        const attack = Math.min(1, t / 0.006);
        const env = Math.exp(-t * 1.55) * attack;
        const raw =
          Math.sin(2 * Math.PI * f * vib * t) * 0.6 +
          Math.sin(4 * Math.PI * f * vib * t) * 0.32 +
          Math.sin(6 * Math.PI * f * vib * t) * 0.16;
        const driven = Math.tanh(raw * 2.8) / Math.tanh(2.8);
        lp = lp * 0.58 + driven * 0.42; // 4x12 speaker smoothing
        l[i] = lp * env * 0.46;
        r[i] = lp * env * 0.44;
      }
      return buf;
    }

    case 'guitar_power': {
      // Tight E5 Rock Power Chord (E2 + B2 + E3) through 4x12 British Cab
      const buf = createEmptyBuffer(ctx, 1.15, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const freqs = [82.41, 123.47, 164.81];
      let lpL = 0;
      let lpR = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const env = Math.min(1, t / 0.004) * Math.exp(-t * 2.6);
        let sumL = 0;
        let sumR = 0;
        for (let k = 0; k < freqs.length; k++) {
          const f = freqs[k];
          sumL += Math.sin(2 * Math.PI * f * t) * 0.52 + Math.sin(4 * Math.PI * f * t) * 0.25;
          sumR += Math.sin(2 * Math.PI * f * 1.002 * t) * 0.52 + Math.sin(4 * Math.PI * f * 1.002 * t) * 0.25;
        }
        const pick = rng() * Math.exp(-t * 95) * 0.25;
        const dL = Math.tanh((sumL + pick) * 2.4) / Math.tanh(2.4);
        const dR = Math.tanh((sumR + pick) * 2.4) / Math.tanh(2.4);
        lpL = lpL * 0.62 + dL * 0.38;
        lpR = lpR * 0.62 + dR * 0.38;
        l[i] = lpL * env * 0.46;
        r[i] = lpR * env * 0.46;
      }
      return buf;
    }

    case 'bass_slap': {
      // Percussive 4-string studio slap electric bass (E1)
      const buf = createEmptyBuffer(ctx, 0.72, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const f = 82.41;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const attack = Math.min(1, t / 0.002);
        const env = Math.exp(-t * 3.8) * attack;
        const fundamental = Math.sin(2 * Math.PI * f * t) * 0.72;
        const twang = (Math.sin(4 * Math.PI * f * t) * 0.34 + Math.sin(6 * Math.PI * f * t) * 0.18 + Math.sin(10 * Math.PI * f * t) * 0.1) * Math.exp(-t * 9.5);
        const thumb = rng() * Math.exp(-t * 140) * 0.2;
        const val = (fundamental + twang + thumb) * env * 0.62;
        l[i] = val;
        r[i] = val;
      }
      return buf;
    }

    case 'piano_c3': {
      const buf = createEmptyBuffer(ctx, 1.8, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const freqs = [130.81, 164.81, 196.0, 246.94];
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        let vL = 0;
        let vR = 0;
        for (let k = 0; k < freqs.length; k++) {
          const f = freqs[k];
          const env = Math.exp(-t * (1.8 + k * 0.25)) * (1 - Math.exp(-t * 280));
          const tone = Math.sin(2 * Math.PI * f * t) * 0.55 + Math.sin(4 * Math.PI * f * t) * 0.24 * Math.exp(-t * 2.5) + Math.sin(6 * Math.PI * f * t) * 0.1 * Math.exp(-t * 4.5);
          const pan = 0.3 + (k / freqs.length) * 0.4;
          vL += tone * env * (1 - pan * 0.45);
          vR += tone * env * (0.55 + pan * 0.45);
        }
        l[i] = vL * 0.32;
        r[i] = vR * 0.32;
      }
      return buf;
    }

    case 'epiano_c4': {
      const buf = createEmptyBuffer(ctx, 1.6, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const freqs = [261.63, 329.63, 392.0, 493.88];
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const trem = 0.85 + 0.15 * Math.sin(2 * Math.PI * 4.2 * t);
        let vL = 0;
        let vR = 0;
        for (let k = 0; k < freqs.length; k++) {
          const f = freqs[k];
          const mod = Math.sin(2 * Math.PI * f * 3.0 * t) * Math.exp(-t * 6.5) * 1.4;
          const tine = Math.sin(2 * Math.PI * f * t + mod) * Math.exp(-t * 1.75) * (1 - Math.exp(-t * 320));
          vL += tine * (k % 2 === 0 ? 1 : 0.72);
          vR += tine * (k % 2 === 0 ? 0.72 : 1);
        }
        l[i] = vL * 0.24 * trem;
        r[i] = vR * 0.24 * (1.7 - trem);
      }
      return buf;
    }

    case 'organ_c4': {
      const buf = createEmptyBuffer(ctx, 1.4, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const f = 261.63;
      const drawbars = [1, 2, 3, 4, 6, 8];
      const amps = [0.45, 0.32, 0.25, 0.18, 0.12, 0.08];
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const env = (1 - Math.exp(-t * 90)) * (t > 1.2 ? Math.max(0, 1 - (t - 1.2) / 0.2) : 1);
        const leslie = Math.sin(2 * Math.PI * 5.8 * t);
        let s = 0;
        for (let d = 0; d < drawbars.length; d++) {
          s += Math.sin(2 * Math.PI * f * drawbars[d] * t) * amps[d];
        }
        l[i] = s * env * 0.42 * (0.85 + 0.15 * leslie);
        r[i] = s * env * 0.42 * (0.85 - 0.15 * leslie);
      }
      return buf;
    }

    case 'bass_c2': {
      const buf = createEmptyBuffer(ctx, 0.75, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const f = 65.41;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 2.8) * (1 - Math.exp(-t * 180));
        const sub = Math.sin(2 * Math.PI * f * t) * 0.78;
        const harm2 = Math.sin(4 * Math.PI * f * t) * 0.22 * Math.exp(-t * 5.2);
        const harm3 = Math.sin(6 * Math.PI * f * t) * 0.08 * Math.exp(-t * 9.5);
        const val = (sub + harm2 + harm3) * env * 0.62;
        l[i] = val;
        r[i] = val;
      }
      return buf;
    }

    case 'synth_c4': {
      const buf = createEmptyBuffer(ctx, 0.85, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const base = 261.63;
      const detune = [-0.005, 0, 0.005];
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 2.4) * (1 - Math.exp(-t * 140));
        let vL = 0;
        let vR = 0;
        for (let k = 0; k < detune.length; k++) {
          const f = base * (1 + detune[k]);
          const val =
            Math.sin(2 * Math.PI * f * t) * 0.55 +
            Math.sin(4 * Math.PI * f * t) * 0.24 * Math.exp(-t * 3.5) +
            Math.sin(6 * Math.PI * f * t) * 0.1 * Math.exp(-t * 6.5);
          if (k === 0) vL += val;
          else if (k === 2) vR += val;
          else {
            vL += val * 0.6;
            vR += val * 0.6;
          }
        }
        l[i] = vL * env * 0.28;
        r[i] = vR * env * 0.28;
      }
      return buf;
    }

    case 'strings_c4': {
      const buf = createEmptyBuffer(ctx, 2.2, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const chord = [196.0, 261.63, 329.63, 392.0];
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const attack = Math.min(1, t / 0.32);
        const release = t > 1.7 ? Math.max(0, 1 - (t - 1.7) / 0.5) : 1;
        const env = attack * release;
        let vL = 0;
        let vR = 0;
        for (let k = 0; k < chord.length; k++) {
          const vib = 1 + 0.004 * Math.sin(2 * Math.PI * (4.8 + k * 0.3) * t);
          const fL = chord[k] * vib * 0.997;
          const fR = chord[k] * vib * 1.003;
          vL += (Math.sin(2 * Math.PI * fL * t) * 0.55 + Math.sin(4 * Math.PI * fL * t) * 0.2 + Math.sin(6 * Math.PI * fL * t) * 0.08);
          vR += (Math.sin(2 * Math.PI * fR * t) * 0.55 + Math.sin(4 * Math.PI * fR * t) * 0.2 + Math.sin(6 * Math.PI * fR * t) * 0.08);
        }
        l[i] = vL * env * 0.16;
        r[i] = vR * env * 0.16;
      }
      return buf;
    }

    case 'pad_c3': {
      const buf = createEmptyBuffer(ctx, 2.6, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const freqs = [130.81, 196.0, 246.94, 293.66];
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const attack = Math.min(1, t / 0.55);
        const rel = t > 1.9 ? Math.max(0, 1 - (t - 1.9) / 0.7) : 1;
        const env = attack * rel;
        let vL = 0;
        let vR = 0;
        for (let k = 0; k < freqs.length; k++) {
          const drift = 1 + 0.003 * Math.sin(2 * Math.PI * (0.35 + k * 0.14) * t);
          vL += Math.sin(2 * Math.PI * freqs[k] * drift * t);
          vR += Math.sin(2 * Math.PI * freqs[k] * (2 - drift) * t + 0.6);
        }
        l[i] = vL * env * 0.18;
        r[i] = vR * env * 0.18;
      }
      return buf;
    }

    case 'vocal_ah': {
      const buf = createEmptyBuffer(ctx, 1.1, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      const f = 261.63;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const vib = 1 + 0.012 * Math.sin(2 * Math.PI * 5.2 * t);
        const env = Math.min(1, t / 0.09) * Math.exp(-Math.max(0, t - 0.5) * 3.5);
        const carrier =
          Math.sin(2 * Math.PI * f * vib * t) * 0.5 +
          Math.sin(2 * Math.PI * f * 3 * vib * t) * 0.3 +
          Math.sin(2 * Math.PI * f * 4 * vib * t) * 0.18 +
          Math.sin(2 * Math.PI * f * 9 * vib * t) * 0.06;
        l[i] = carrier * env * 0.42;
        r[i] = carrier * env * 0.4 * (0.94 + 0.06 * Math.sin(2 * Math.PI * 2.1 * t));
      }
      return buf;
    }

    case 'riser_fx': {
      const buf = createEmptyBuffer(ctx, 2.2, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let phase = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const norm = t / 2.2;
        const freq = 180 + norm * norm * 2400;
        phase += (2 * Math.PI * freq) / sr;
        const env = norm * norm * (norm > 0.96 ? (1 - norm) / 0.04 : 1);
        const tone = Math.sin(phase) * 0.25;
        l[i] = (rng() * 0.32 + tone) * env * 0.55;
        r[i] = (rng() * 0.32 + tone) * env * 0.55;
      }
      return buf;
    }

    default: {
      // Safe fallback for any legacy saved projects with retired sample IDs
      return synthesizeSampleBuffer(ctx, 'guitar_clean');
    }
  }
}

export function generateImpulseResponse(ctx: BaseAudioContext, preset: ReverbPreset): AudioBuffer {
  const sr = ctx.sampleRate;
  const specs: Record<ReverbPreset, { duration: number; decay: number; damp: number; preDelayMs: number }> = {
    grand_hall: { duration: 3.1, decay: 2.3, damp: 0.25, preDelayMs: 28 },
    studio_room: { duration: 0.78, decay: 3.4, damp: 0.45, preDelayMs: 8 },
    vintage_plate: { duration: 1.9, decay: 2.5, damp: 0.12, preDelayMs: 12 },
    concert_hall: { duration: 3.8, decay: 1.9, damp: 0.32, preDelayMs: 36 },
    spring: { duration: 1.25, decay: 2.8, damp: 0.2, preDelayMs: 6 },
  };
  const cfg = specs[preset];
  const length = Math.floor(sr * cfg.duration);
  const preDelaySamples = Math.floor((cfg.preDelayMs / 1000) * sr);
  const buf = ctx.createBuffer(2, length, sr);
  const l = buf.getChannelData(0);
  const r = buf.getChannelData(1);
  const rngL = makeRng(4201 + preset.length * 17);
  const rngR = makeRng(8842 + preset.length * 31);
  let lastL = 0;
  let lastR = 0;

  for (let i = preDelaySamples; i < length; i++) {
    const progress = (i - preDelaySamples) / (length - preDelaySamples);
    const env = Math.pow(1 - progress, cfg.decay);
    const rawL = rngL() * env;
    const rawR = rngR() * env;
    lastL = lastL * cfg.damp + rawL * (1 - cfg.damp);
    lastR = lastR * cfg.damp + rawR * (1 - cfg.damp);
    l[i] = lastL * 0.65;
    r[i] = lastR * 0.65;
  }
  return buf;
}

export function triggerSynthNote(
  ctx: BaseAudioContext,
  destination: AudioNode,
  instrument: InstrumentType,
  midiNote: number,
  velocity = 0.8,
  durationSec = 0.65,
  startTime?: number,
) {
  const now = startTime ?? ctx.currentTime;
  const vel = Math.max(0.05, Math.min(1, velocity));
  const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
  const env = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 0.7;

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const osc3 = ctx.createOscillator();
  const g1 = ctx.createGain();
  const g2 = ctx.createGain();
  const g3 = ctx.createGain();
  g1.gain.value = 0.65;
  g2.gain.value = 0.25;
  g3.gain.value = 0.0;

  osc1.frequency.setValueAtTime(freq, now);
  osc2.frequency.setValueAtTime(freq * 2, now);
  osc3.frequency.setValueAtTime(freq * 3, now);

  switch (instrument) {
    case 'acoustic_piano': {
      // Concert Grand Piano physical-harmonic modeling (warm soundboard + decaying overtones + soft felt hammer)
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc3.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2.001, now); // subtle string inharmonicity
      osc3.frequency.setValueAtTime(freq * 3.004, now);
      g1.gain.value = 0.62;
      g2.gain.setValueAtTime(0.28 * vel, now);
      g2.gain.exponentialRampToValueAtTime(0.03, now + Math.max(0.35, durationSec * 0.9));
      g3.gain.setValueAtTime(0.14 * vel, now);
      g3.gain.exponentialRampToValueAtTime(0.005, now + 0.28);

      const brightCutoff = Math.min(7600, Math.max(1200, freq * (4.5 + vel * 3.8)));
      filter.frequency.setValueAtTime(brightCutoff, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 2.1), now + durationSec + 0.75);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.26 * vel, now + 0.007);
      env.gain.exponentialRampToValueAtTime(0.12 * vel, now + 0.22);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.95);
      break;
    }
    case 'electric_piano': {
      // Classic Rhodes tine warmth
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc3.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, now);
      osc3.frequency.setValueAtTime(freq * 4, now);
      g1.gain.value = 0.72;
      g2.gain.setValueAtTime(0.18, now);
      g3.gain.setValueAtTime(0.11 * vel, now);
      g3.gain.exponentialRampToValueAtTime(0.004, now + 0.16);
      filter.frequency.setValueAtTime(Math.min(5400, freq * 5.2), now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.25 * vel, now + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.75);
      break;
    }
    case 'electric_guitar': {
      // Sparkling single-coil clean Stratocaster pluck
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc3.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, now);
      osc3.frequency.setValueAtTime(freq * 3, now);
      g1.gain.value = 0.58;
      g2.gain.setValueAtTime(0.28 * vel, now);
      g2.gain.exponentialRampToValueAtTime(0.04, now + 0.32);
      g3.gain.setValueAtTime(0.16 * vel, now);
      g3.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
      filter.frequency.setValueAtTime(Math.min(6400, freq * 7.2), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(700, freq * 2.4), now + durationSec + 0.5);
      filter.Q.value = 1.2;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.27 * vel, now + 0.004);
      env.gain.exponentialRampToValueAtTime(0.12 * vel, now + 0.2);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.85);
      break;
    }
    case 'acoustic_guitar': {
      // Warm spruce dreadnought steel-string acoustic guitar pluck
      osc1.type = 'triangle';
      osc2.type = 'triangle';
      osc3.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2.001, now);
      osc3.frequency.setValueAtTime(freq * 3.003, now);
      g1.gain.value = 0.64;
      g2.gain.setValueAtTime(0.32 * vel, now);
      g2.gain.exponentialRampToValueAtTime(0.05, now + 0.35);
      g3.gain.setValueAtTime(0.18 * vel, now);
      g3.gain.exponentialRampToValueAtTime(0.008, now + 0.22);
      filter.frequency.setValueAtTime(Math.min(7200, freq * 8.5), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(600, freq * 2.2), now + durationSec + 0.6);
      filter.Q.value = 0.9;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.28 * vel, now + 0.003);
      env.gain.exponentialRampToValueAtTime(0.11 * vel, now + 0.18);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.95);
      break;
    }
    case 'overdrive_guitar': {
      // British Vacuum-Tube Overdrive Lead Guitar through 4x12 Cab smoothing
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc3.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 1.003, now);
      osc3.frequency.setValueAtTime(freq * 2.0, now);
      g1.gain.value = 0.45;
      g2.gain.value = 0.18;
      g3.gain.value = 0.22;
      filter.frequency.setValueAtTime(Math.min(3400, freq * 5.2), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(1200, freq * 3.0), now + durationSec + 0.4);
      filter.Q.value = 1.6;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.22 * vel, now + 0.006);
      env.gain.setValueAtTime(0.17 * vel, now + Math.max(0.12, durationSec * 0.7));
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.75);
      break;
    }
    case 'slap_bass': {
      // Punchy 4-string studio electric bass guitar
      osc1.type = 'sine';
      osc2.type = 'sawtooth';
      osc3.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, now);
      osc3.frequency.setValueAtTime(freq * 0.5, now);
      g1.gain.value = 0.65;
      g2.gain.setValueAtTime(0.28 * vel, now);
      g2.gain.exponentialRampToValueAtTime(0.03, now + 0.18);
      g3.gain.value = 0.25;
      filter.frequency.setValueAtTime(Math.min(2600, freq * 8.0), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 2.0), now + 0.25);
      filter.Q.value = 1.8;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.3 * vel, now + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.32);
      break;
    }
    case 'organ': {
      // Smooth Hammond-style additive drawbars (zero harsh square clipping)
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc3.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, now);
      osc3.frequency.setValueAtTime(freq * 3, now);
      g1.gain.value = 0.52;
      g2.gain.value = 0.28;
      g3.gain.value = 0.14;
      filter.frequency.setValueAtTime(3200, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.22 * vel, now + 0.015);
      env.gain.setValueAtTime(0.2 * vel, now + Math.max(0.08, durationSec - 0.04));
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.14);
      break;
    }
    case 'sub_bass': {
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc3.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 0.5, now);
      osc3.frequency.setValueAtTime(freq * 2, now);
      g1.gain.value = 0.6;
      g2.gain.value = 0.45;
      g3.gain.value = 0.1;
      filter.frequency.setValueAtTime(Math.min(1100, freq * 4.2), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(110, freq * 1.6), now + durationSec);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.28 * vel, now + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.24);
      break;
    }
    case 'strings': {
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc3.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 1.004, now);
      osc3.frequency.setValueAtTime(freq * 0.996, now);
      g1.gain.value = 0.45;
      g2.gain.value = 0.22;
      g3.gain.value = 0.35;
      filter.frequency.setValueAtTime(1950, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.2 * vel, now + 0.18);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.7);
      break;
    }
    case 'pad': {
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc3.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 1.005, now);
      osc3.frequency.setValueAtTime(freq * 2, now);
      g1.gain.value = 0.55;
      g2.gain.value = 0.3;
      g3.gain.value = 0.1;
      filter.frequency.setValueAtTime(1500, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.2 * vel, now + 0.25);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.95);
      break;
    }
    case 'percussion': {
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(Math.max(90, freq * 0.9), now);
      osc1.frequency.exponentialRampToValueAtTime(Math.max(55, freq * 0.38), now + 0.14);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 1.65, now);
      g1.gain.value = 0.72;
      g2.gain.value = 0.2;
      filter.frequency.setValueAtTime(3400, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.28 * vel, now + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
      break;
    }
    case 'synth_lead':
    default: {
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc3.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 1.003, now);
      osc3.frequency.setValueAtTime(freq * 0.5, now);
      g1.gain.value = 0.52;
      g2.gain.value = 0.24;
      g3.gain.value = 0.16;
      filter.frequency.setValueAtTime(Math.min(4800, freq * 5.2), now);
      filter.Q.value = 1.1;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.22 * vel, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.25);
      break;
    }
  }

  osc1.connect(g1);
  osc2.connect(g2);
  osc3.connect(g3);
  g1.connect(filter);
  g2.connect(filter);
  g3.connect(filter);
  filter.connect(env);
  env.connect(destination);

  const stopTime = now + durationSec + 1.05;
  osc1.start(now);
  osc2.start(now);
  osc3.start(now);
  osc1.stop(stopTime);
  osc2.stop(stopTime);
  osc3.stop(stopTime);
}

/** Generate waveform peaks array from AudioBuffer for crisp canvas rendering */
export function extractWaveformPeaks(buffer: AudioBuffer, buckets = 128): number[] {
  const ch0 = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(ch0.length / buckets));
  const peaks: number[] = [];
  for (let i = 0; i < buckets; i++) {
    let max = 0;
    const start = i * blockSize;
    const end = Math.min(ch0.length, start + blockSize);
    for (let j = start; j < end; j++) {
      const v = Math.abs(ch0[j]);
      if (v > max) max = v;
    }
    peaks.push(Math.min(1, max));
  }
  return peaks;
}

/** Encode AudioBuffer into a real downloadable WAV Blob (16-bit, 24-bit, or 32-bit float) */
export function encodeAudioBufferToWav(
  buffer: AudioBuffer,
  bitDepth: '16-bit' | '24-bit' | '32-bit float' = '24-bit',
): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const isFloat = bitDepth === '32-bit float';
  const bytesPerSample = bitDepth === '16-bit' ? 2 : bitDepth === '24-bit' ? 3 : 4;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, isFloat ? 3 : 1, true); // IEEE float or PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bytesPerSample * 8, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      if (isFloat) {
        view.setFloat32(offset, s, true);
      } else if (bytesPerSample === 2) {
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      } else {
        const val = Math.max(-8388608, Math.min(8388607, Math.round(s * 8388607)));
        view.setUint8(offset, val & 0xff);
        view.setUint8(offset + 1, (val >> 8) & 0xff);
        view.setUint8(offset + 2, (val >> 16) & 0xff);
      }
      offset += bytesPerSample;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export function createSaturationCurve(drive: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const buffer = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buffer);
  const cleanDrive = Math.max(0, Math.min(1, drive));
  // Pure 100% linear transparent pass-through when drive is off (zero distortion / anti-sember!)
  if (cleanDrive <= 0.005) {
    for (let i = 0; i < n; i++) {
      curve[i] = (i * 2) / (n - 1) - 1;
    }
    return curve;
  }
  // Musical gentle soft-tube saturation (never harsh digital clipping)
  const amount = 1 + cleanDrive * 5.2;
  const norm = Math.tanh(amount);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh(x * amount) / norm;
  }
  return curve;
}

export function dbToGain(db: number): number {
  if (db <= -59.5) return 0;
  return Math.pow(10, db / 20);
}

export function gainToDb(gain: number): number {
  if (gain <= 0.0001) return -60;
  return Math.max(-60, 20 * Math.log10(gain));
}
