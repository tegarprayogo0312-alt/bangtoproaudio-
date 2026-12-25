import type { InstrumentType, ReverbPreset, SampleId } from '../types/daw';

export interface SampleMetadata {
  id: SampleId;
  name: string;
  category: 'Drums' | 'Nusantara' | 'Keys' | 'Bass' | 'Synth' | 'Strings' | 'Vocal & FX';
  bpm?: number;
  key?: string;
  color: string;
  description: string;
}

export const SAMPLE_CATALOG: SampleMetadata[] = [
  { id: 'kick', name: 'BPA Punch Kick', category: 'Drums', color: '#E06C4D', description: 'Tight analog sub kick drum with transient click' },
  { id: 'snare', name: 'Studio Crisp Snare', category: 'Drums', color: '#E59A34', description: 'Layered body & snappy wire studio snare' },
  { id: 'hihat_c', name: 'Closed Hi-Hat', category: 'Drums', color: '#D4B76A', description: 'Metallic high-frequency closed hat' },
  { id: 'hihat_o', name: 'Open Hi-Hat', category: 'Drums', color: '#C8A96A', description: 'Sizzling open cymbal hat' },
  { id: 'tom', name: 'Floor Tom', category: 'Drums', color: '#CF7A5A', description: 'Warm pitched resonant floor tom' },
  { id: 'crash', name: 'Bright Crash Cymbal', category: 'Drums', color: '#DFC58A', description: 'Wide shimmer accent crash' },
  { id: 'ketipung_dut', name: 'Ketipung Dut (Dangdut)', category: 'Nusantara', key: 'G', color: '#C8A96A', description: 'Classic warm bent-pitch Dangdut dut membrane' },
  { id: 'ketipung_tak', name: 'Ketipung Tak (Dangdut)', category: 'Nusantara', key: 'C', color: '#E59A34', description: 'Crisp high-ring rim slap tak' },
  { id: 'kendang_slap', name: 'Kendang Slap', category: 'Nusantara', color: '#D68A4A', description: 'Articulate Javanese kendang transient slap' },
  { id: 'kendang_bass', name: 'Kendang Bem', category: 'Nusantara', color: '#B56E3E', description: 'Deep resonant traditional kendang bem drum' },
  { id: 'rebana', name: 'Rebana Hadroh', category: 'Nusantara', color: '#E2B45A', description: 'Frame drum hit with subtle brass jingle shimmer' },
  { id: 'piano_c3', name: 'Grand Piano C3', category: 'Keys', key: 'C', color: '#4A9EFF', description: 'Rich harmonic studio acoustic grand piano' },
  { id: 'epiano_c4', name: 'Electric Piano Tine', category: 'Keys', key: 'C', color: '#388BFF', description: 'Warm classic Rhodes-style electric piano chord' },
  { id: 'organ_c4', name: 'Drawbar Organ', category: 'Keys', key: 'C', color: '#6AA7FF', description: 'Additive gospel/electone harmonic organ' },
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
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const freq = 48 + 135 * Math.exp(-t * 30);
        phase += (2 * Math.PI * freq) / sr;
        const body = Math.sin(phase) * Math.exp(-t * 7.8);
        const click = rng() * Math.exp(-t * 210) * 0.32;
        const sub = Math.sin(phase * 0.5) * Math.exp(-t * 5.2) * 0.18;
        const sample = Math.tanh((body + click + sub) * 1.45) * 0.92;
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
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const freq = 175 + 110 * Math.exp(-t * 42);
        phase += (2 * Math.PI * freq) / sr;
        const tone = Math.sin(phase) * Math.exp(-t * 16) * 0.52;
        const wireL = rng() * Math.exp(-t * 11.5) * 0.55;
        const wireR = rng() * Math.exp(-t * 11.5) * 0.55;
        l[i] = Math.tanh((tone + wireL) * 1.2) * 0.84;
        r[i] = Math.tanh((tone + wireR) * 1.2) * 0.84;
      }
      return buf;
    }

    case 'hihat_c': {
      const buf = createEmptyBuffer(ctx, 0.11, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let prev = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const n = rng();
        const hp = n - prev * 0.88;
        prev = n;
        const metal = (Math.sin(2 * Math.PI * 5800 * t) + Math.sin(2 * Math.PI * 8430 * t)) * 0.12;
        const env = Math.exp(-t * 48);
        l[i] = (hp * 0.65 + metal) * env * 0.55;
        r[i] = (rng() * 0.45 + metal * 0.9) * env * 0.52;
      }
      return buf;
    }

    case 'hihat_o': {
      const buf = createEmptyBuffer(ctx, 0.48, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let prev = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const n = rng();
        const hp = n - prev * 0.85;
        prev = n;
        const metal = (Math.sin(2 * Math.PI * 5420 * t) + Math.sin(2 * Math.PI * 7890 * t) + Math.sin(2 * Math.PI * 10200 * t)) * 0.08;
        const env = Math.exp(-t * 6.8);
        l[i] = (hp * 0.52 + metal) * env * 0.5;
        r[i] = ((rng() - prev * 0.3) * 0.48 + metal) * env * 0.48;
      }
      return buf;
    }

    case 'tom': {
      const buf = createEmptyBuffer(ctx, 0.55, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let phase = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const freq = 96 + 74 * Math.exp(-t * 16);
        phase += (2 * Math.PI * freq) / sr;
        const s = (Math.sin(phase) * 0.8 + Math.sin(phase * 1.52) * 0.2) * Math.exp(-t * 6.5);
        l[i] = s * 0.82;
        r[i] = s * 0.82;
      }
      return buf;
    }

    case 'crash': {
      const buf = createEmptyBuffer(ctx, 1.9, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let prevL = 0;
      let prevR = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const nL = rng();
        const nR = rng();
        const hpL = nL - prevL * 0.78;
        const hpR = nR - prevR * 0.78;
        prevL = nL;
        prevR = nR;
        const env = Math.exp(-t * 1.85) * (1 - Math.exp(-t * 140));
        l[i] = hpL * env * 0.46;
        r[i] = hpR * env * 0.46;
      }
      return buf;
    }

    case 'ketipung_dut': {
      const buf = createEmptyBuffer(ctx, 0.62, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let phase = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        // Classic upward bend then slight settle for Dangdut "dut"
        const pitchBend = t < 0.09 ? 88 + 62 * (t / 0.09) : 150 - 28 * Math.min(1, (t - 0.09) * 3.5);
        phase += (2 * Math.PI * pitchBend) / sr;
        const body = Math.sin(phase) * 0.85 + Math.sin(phase * 2.01) * 0.25;
        const palm = rng() * Math.exp(-t * 85) * 0.22;
        const env = Math.exp(-t * 5.2) * (1 - Math.exp(-t * 260));
        const val = Math.tanh((body + palm) * 1.25) * env * 0.88;
        l[i] = val * 0.96;
        r[i] = val * 0.86;
      }
      return buf;
    }

    case 'ketipung_tak': {
      const buf = createEmptyBuffer(ctx, 0.26, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let phase = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const freq = 340 + 210 * Math.exp(-t * 48);
        phase += (2 * Math.PI * freq) / sr;
        const membrane = Math.sin(phase) * 0.62 + Math.sin(phase * 2.45) * 0.28;
        const slap = rng() * Math.exp(-t * 110) * 0.45;
        const env = Math.exp(-t * 16.5);
        const val = Math.tanh((membrane + slap) * 1.35) * env * 0.82;
        l[i] = val * 0.86;
        r[i] = val * 0.98;
      }
      return buf;
    }

    case 'kendang_slap': {
      const buf = createEmptyBuffer(ctx, 0.34, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let phase = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const freq = 235 + 160 * Math.exp(-t * 36);
        phase += (2 * Math.PI * freq) / sr;
        const body = Math.sin(phase) * 0.72 + Math.sin(phase * 1.85) * 0.22;
        const slap = rng() * Math.exp(-t * 95) * 0.38;
        const env = Math.exp(-t * 12);
        const val = Math.tanh((body + slap) * 1.3) * env * 0.86;
        l[i] = val * 0.92;
        r[i] = val * 0.95;
      }
      return buf;
    }

    case 'kendang_bass': {
      const buf = createEmptyBuffer(ctx, 0.78, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let phase = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const freq = 76 + 52 * Math.exp(-t * 18);
        phase += (2 * Math.PI * freq) / sr;
        const body = Math.sin(phase) * 0.88 + Math.sin(phase * 1.5) * 0.16;
        const env = Math.exp(-t * 4.1) * (1 - Math.exp(-t * 220));
        const val = Math.tanh(body * 1.25) * env * 0.9;
        l[i] = val;
        r[i] = val * 0.94;
      }
      return buf;
    }

    case 'rebana': {
      const buf = createEmptyBuffer(ctx, 0.45, 2);
      const l = buf.getChannelData(0);
      const r = buf.getChannelData(1);
      let phase = 0;
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const freq = 195 + 145 * Math.exp(-t * 28);
        phase += (2 * Math.PI * freq) / sr;
        const skin = Math.sin(phase) * Math.exp(-t * 10) * 0.65;
        const jingle = (Math.sin(2 * Math.PI * 6100 * t) * Math.sin(2 * Math.PI * 98 * t) + rng() * 0.35) * Math.exp(-t * 13) * 0.25;
        l[i] = Math.tanh((skin + jingle) * 1.1) * 0.8;
        r[i] = Math.tanh((skin + jingle * 1.15) * 1.1) * 0.8;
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
        const env = Math.exp(-t * 2.9) * (1 - Math.exp(-t * 240));
        const sub = Math.sin(2 * Math.PI * f * t) * 0.75;
        const grit = Math.sin(4 * Math.PI * f * t) * 0.28 * Math.exp(-t * 5);
        const val = Math.tanh((sub + grit) * 1.4) * env * 0.78;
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
      const detune = [-0.008, 0, 0.008];
      for (let i = 0; i < l.length; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 2.5) * (1 - Math.exp(-t * 160));
        let vL = 0;
        let vR = 0;
        for (let k = 0; k < detune.length; k++) {
          const f = base * (1 + detune[k]);
          const saw = (2 * ((f * t) % 1) - 1) * 0.55;
          const sq = (Math.sin(2 * Math.PI * f * t) > 0 ? 1 : -1) * 0.15;
          const val = (saw + sq) * (0.4 + 0.6 * Math.exp(-t * 5));
          if (k === 0) vL += val;
          else if (k === 2) vR += val;
          else { vL += val * 0.6; vR += val * 0.6; }
        }
        l[i] = vL * env * 0.36;
        r[i] = vR * env * 0.36;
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
  ctx: AudioContext,
  destination: AudioNode,
  instrument: InstrumentType,
  midiNote: number,
  velocity = 0.8,
  durationSec = 0.65,
  startTime?: number,
) {
  const now = startTime ?? ctx.currentTime;
  const freq = 440 * Math.pow(2, (midiNote - 69) / 12);
  const env = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g2 = ctx.createGain();
  g2.gain.value = 0.35;

  switch (instrument) {
    case 'acoustic_piano':
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, now);
      filter.frequency.setValueAtTime(Math.min(12000, freq * 8), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 2.2), now + durationSec);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.35 * velocity, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.45);
      break;
    case 'electric_piano':
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 3, now);
      g2.gain.value = 0.14;
      filter.frequency.setValueAtTime(Math.min(9000, freq * 6), now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.32 * velocity, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.55);
      break;
    case 'organ':
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc2.frequency.setValueAtTime(freq * 2, now);
      g2.gain.value = 0.18;
      filter.frequency.setValueAtTime(2800, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.22 * velocity, now + 0.015);
      env.gain.setValueAtTime(0.2 * velocity, now + Math.max(0.06, durationSec - 0.05));
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.12);
      break;
    case 'sub_bass':
      osc1.type = 'sawtooth';
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 0.5, now);
      g2.gain.value = 0.7;
      filter.frequency.setValueAtTime(Math.min(1800, freq * 5), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 1.5), now + durationSec);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.4 * velocity, now + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.2);
      break;
    case 'strings':
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq * 1.005, now);
      filter.frequency.setValueAtTime(2200, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.22 * velocity, now + 0.18);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.65);
      break;
    case 'pad':
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq * 1.007, now);
      g2.gain.value = 0.25;
      filter.frequency.setValueAtTime(1400, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.24 * velocity, now + 0.28);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.9);
      break;
    case 'percussion':
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(Math.max(90, freq * 0.9), now);
      osc1.frequency.exponentialRampToValueAtTime(Math.max(55, freq * 0.35), now + 0.14);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 1.7, now);
      filter.frequency.setValueAtTime(4200, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.42 * velocity, now + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0008, now + 0.32);
      break;
    case 'synth_lead':
    default:
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc2.frequency.setValueAtTime(freq * 1.004, now);
      g2.gain.value = 0.28;
      filter.frequency.setValueAtTime(Math.min(9500, freq * 6.5), now);
      filter.Q.value = 2.5;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.28 * velocity, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0008, now + durationSec + 0.22);
      break;
  }

  osc1.frequency.setValueAtTime(freq, now);
  if (instrument === 'electric_piano' || instrument === 'acoustic_piano' || instrument === 'synth_lead' || instrument === 'strings' || instrument === 'pad' || instrument === 'sub_bass' || instrument === 'organ') {
    // already set above for osc2
  }
  osc1.connect(filter);
  osc2.connect(g2);
  g2.connect(filter);
  filter.connect(env);
  env.connect(destination);

  const stopTime = now + durationSec + 1.0;
  osc1.start(now);
  osc2.start(now);
  osc1.stop(stopTime);
  osc2.stop(stopTime);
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
  const amount = 1 + drive * 18;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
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
