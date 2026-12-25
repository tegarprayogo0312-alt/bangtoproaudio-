import type {
  ChannelDSP,
  DawProject,
  GenreId,
  LiveSoundDSP,
  MasterDSP,
  MidiNote,
  StepTrackRow,
  Track,
} from '../types/daw';

export const DEFAULT_CHANNEL_DSP: ChannelDSP = {
  inputGainDb: 0,
  phaseInvert: false,
  hpfFreq: 30,
  lpfFreq: 19500,
  eqLowGain: 0,
  eqMid1Freq: 450,
  eqMid1Gain: 0,
  eqMid1Q: 1.2,
  eqMid2Freq: 2800,
  eqMid2Gain: 0,
  eqMid2Q: 1.4,
  eqHighGain: 0,
  compEnabled: true,
  compThreshold: -18,
  compRatio: 3,
  compAttack: 0.012,
  compRelease: 0.14,
  satDrive: 0.08,
  sendReverb: 0.16,
  sendDelay: 0.08,
  sendChorus: 0.04,
  pan: 0,
  volumeDb: -2,
  mute: false,
  solo: false,
  recordArm: false,
  eqBypass: false,
  vcaGroup: 0,
};

export const DEFAULT_MASTER_DSP: MasterDSP = {
  lowGainDb: 0.8,
  midGainDb: -0.3,
  highGainDb: 1.1,
  eq31Enabled: false,
  eq31Gains: Array(31).fill(0),
  compEnabled: true,
  compThresholdDb: -14,
  compRatio: 2.5,
  compAttack: 0.025,
  compRelease: 0.2,
  saturationDrive: 0.12,
  stereoWidth: 1.12,
  limiterEnabled: true,
  limiterCeilingDb: -0.8,
  masterGainDb: 0,
  reverbPreset: 'grand_hall',
  reverbMix: 0.24,
  delayTimeMs: 375,
  delayFeedback: 0.34,
  delayMix: 0.16,
  chorusRateHz: 1.15,
  chorusDepth: 0.3,
  chorusMix: 0.12,
  bypassMastering: false,
};

export const DEFAULT_LIVE_SOUND_DSP: LiveSoundDSP = {
  crossoverMode: '3-way',
  subFreq: 90,
  lowMidFreq: 260,
  midHighFreq: 2600,
  subGainDb: 2.5,
  lowGainDb: 0.5,
  midGainDb: 0,
  highGainDb: 1.0,
  subMute: false,
  lowMute: false,
  midMute: false,
  highMute: false,
  subDelayMs: 1.8,
  lowDelayMs: 0.6,
  midDelayMs: 0.2,
  highDelayMs: 0,
  subPolarityInvert: false,
  limiterThresholdDb: -2.0,
  fohPreset: 'Sound System Lapangan',
  outputEqLow: 1.5,
  outputEqMid: -0.5,
  outputEqHigh: 1.2,
};

export interface LiveSoundPreset {
  name: string;
  description: string;
  config: Partial<LiveSoundDSP>;
}

export const LIVE_SOUND_PRESETS: LiveSoundPreset[] = [
  {
    name: 'Sound System Lapangan',
    description: 'High-throw outdoor sub array, punchy mid-low, crisp vocal clarity.',
    config: { crossoverMode: '4-way', subFreq: 85, lowMidFreq: 240, midHighFreq: 2800, subGainDb: 4.0, lowGainDb: 1.5, midGainDb: 0.8, highGainDb: 2.2, subDelayMs: 2.4, outputEqLow: 2.0, outputEqMid: -0.8, outputEqHigh: 2.5 },
  },
  {
    name: 'Dangdut',
    description: 'Focused ketipung dut body (110Hz) & snappy tak presence (3.5kHz).',
    config: { crossoverMode: '3-way', subFreq: 95, lowMidFreq: 280, midHighFreq: 2600, subGainDb: 3.5, lowGainDb: 2.0, midGainDb: 1.2, highGainDb: 1.6, subDelayMs: 1.4, outputEqLow: 2.4, outputEqMid: 0.5, outputEqHigh: 1.8 },
  },
  {
    name: 'Electone',
    description: 'Balanced keyboard dynamic range with wide air shimmer.',
    config: { crossoverMode: '3-way', subFreq: 80, lowMidFreq: 250, midHighFreq: 3100, subGainDb: 1.5, lowGainDb: 0.5, midGainDb: 0.0, highGainDb: 1.8, subDelayMs: 0.8, outputEqLow: 1.0, outputEqMid: -0.4, outputEqHigh: 1.5 },
  },
  {
    name: 'Campursari',
    description: 'Natural acoustic warmth preserving kendang, saron & vocal intimacy.',
    config: { crossoverMode: '3-way', subFreq: 85, lowMidFreq: 300, midHighFreq: 2900, subGainDb: 1.2, lowGainDb: 0.8, midGainDb: 1.0, highGainDb: 1.2, subDelayMs: 1.1, outputEqLow: 0.8, outputEqMid: 0.8, outputEqHigh: 1.0 },
  },
  {
    name: 'Hadroh',
    description: 'Fast rebana transient handling with resonant low-mid clarity.',
    config: { crossoverMode: '3-way', subFreq: 100, lowMidFreq: 340, midHighFreq: 3200, subGainDb: 2.0, lowGainDb: 1.4, midGainDb: 1.8, highGainDb: 1.4, subDelayMs: 0.6, outputEqLow: 1.4, outputEqMid: 1.2, outputEqHigh: 1.5 },
  },
  {
    name: 'Kuda Lumping',
    description: 'Aggressive percussion headroom and extended low-end impact.',
    config: { crossoverMode: '4-way', subFreq: 92, lowMidFreq: 270, midHighFreq: 2700, subGainDb: 4.5, lowGainDb: 2.0, midGainDb: 1.5, highGainDb: 1.2, subDelayMs: 2.1, outputEqLow: 2.8, outputEqMid: 0.6, outputEqHigh: 1.2 },
  },
  {
    name: 'Ndolalak',
    description: 'Vocal-forward traditional stage tuning with controlled feedback notch.',
    config: { crossoverMode: '3-way', subFreq: 90, lowMidFreq: 310, midHighFreq: 2500, subGainDb: 1.8, lowGainDb: 0.8, midGainDb: 1.6, highGainDb: 0.8, subDelayMs: 1.0, outputEqLow: 1.0, outputEqMid: 1.0, outputEqHigh: 0.8 },
  },
  {
    name: 'DJ',
    description: 'Deep club sub-extension, scooped harsh mids, tight limiting.',
    config: { crossoverMode: '4-way', subFreq: 75, lowMidFreq: 220, midHighFreq: 3400, subGainDb: 4.2, lowGainDb: 1.0, midGainDb: -1.0, highGainDb: 2.4, subDelayMs: 1.5, outputEqLow: 3.0, outputEqMid: -1.2, outputEqHigh: 2.2 },
  },
  {
    name: 'Indoor',
    description: 'Tight room reflection control and gentle sub attenuation.',
    config: { crossoverMode: '2-way', subFreq: 85, lowMidFreq: 250, midHighFreq: 2400, subGainDb: 0.0, lowGainDb: -0.5, midGainDb: 0.2, highGainDb: 0.8, subDelayMs: 0.4, outputEqLow: -0.5, outputEqMid: -0.8, outputEqHigh: 0.8 },
  },
  {
    name: 'Outdoor',
    description: 'Compensated air absorption above 8kHz and deep horn sub throw.',
    config: { crossoverMode: '4-way', subFreq: 88, lowMidFreq: 230, midHighFreq: 2900, subGainDb: 3.8, lowGainDb: 1.2, midGainDb: 0.5, highGainDb: 2.8, subDelayMs: 3.2, outputEqLow: 2.2, outputEqMid: 0.0, outputEqHigh: 2.8 },
  },
];

export interface GenreMasteringPreset {
  genre: GenreId;
  targetLufs: string;
  description: string;
  master: Partial<MasterDSP>;
}

export const GENRE_PRESETS: GenreMasteringPreset[] = [
  { genre: 'Dangdut', targetLufs: '-10.5 LUFS', description: 'Punchy ketipung low-end, vocal clarity, warm analog glue.', master: { lowGainDb: 2.0, midGainDb: 0.4, highGainDb: 1.4, compThresholdDb: -15, compRatio: 3.0, saturationDrive: 0.16, stereoWidth: 1.15, limiterCeilingDb: -0.6 } },
  { genre: 'Campursari', targetLufs: '-13.0 LUFS', description: 'Wide acoustic balance, natural dynamic headroom.', master: { lowGainDb: 0.8, midGainDb: 0.6, highGainDb: 1.0, compThresholdDb: -18, compRatio: 2.2, saturationDrive: 0.09, stereoWidth: 1.22, limiterCeilingDb: -1.0 } },
  { genre: 'Electone', targetLufs: '-11.5 LUFS', description: 'Crisp keyboard separation and clean stage peak ceiling.', master: { lowGainDb: 1.2, midGainDb: -0.2, highGainDb: 1.6, compThresholdDb: -16, compRatio: 2.5, saturationDrive: 0.1, stereoWidth: 1.2, limiterCeilingDb: -0.8 } },
  { genre: 'Orkes', targetLufs: '-12.0 LUFS', description: 'Lush hall cohesion with articulated percussion punch.', master: { lowGainDb: 1.5, midGainDb: 0.3, highGainDb: 1.1, compThresholdDb: -17, compRatio: 2.4, saturationDrive: 0.12, stereoWidth: 1.25, limiterCeilingDb: -0.9 } },
  { genre: 'Hadroh', targetLufs: '-13.5 LUFS', description: 'Vocal chorus clarity and fast rebana transient control.', master: { lowGainDb: 1.0, midGainDb: 0.9, highGainDb: 1.2, compThresholdDb: -17, compRatio: 2.6, saturationDrive: 0.08, stereoWidth: 1.1, limiterCeilingDb: -1.0 } },
  { genre: 'Kuda Lumping', targetLufs: '-10.0 LUFS', description: 'High energy percussion impact and tight limiter.', master: { lowGainDb: 2.6, midGainDb: 0.6, highGainDb: 1.0, compThresholdDb: -13, compRatio: 3.5, saturationDrive: 0.22, stereoWidth: 1.08, limiterCeilingDb: -0.5 } },
  { genre: 'Ndolalak', targetLufs: '-12.5 LUFS', description: 'Warm midrange focus tailored for traditional ensemble.', master: { lowGainDb: 1.1, midGainDb: 1.0, highGainDb: 0.8, compThresholdDb: -18, compRatio: 2.3, saturationDrive: 0.11, stereoWidth: 1.14, limiterCeilingDb: -1.0 } },
  { genre: 'Pop', targetLufs: '-11.0 LUFS', description: 'Modern streaming sparkle, wide stereo polish.', master: { lowGainDb: 1.4, midGainDb: -0.4, highGainDb: 1.8, compThresholdDb: -14, compRatio: 3.0, saturationDrive: 0.14, stereoWidth: 1.24, limiterCeilingDb: -0.7 } },
  { genre: 'Rock', targetLufs: '-9.8 LUFS', description: 'Aggressive tape harmonic weight and forward mid bite.', master: { lowGainDb: 1.6, midGainDb: 1.2, highGainDb: 1.4, compThresholdDb: -13, compRatio: 3.8, saturationDrive: 0.28, stereoWidth: 1.16, limiterCeilingDb: -0.4 } },
  { genre: 'Jazz', targetLufs: '-15.5 LUFS', description: 'Transparent acoustic dynamics and silky air.', master: { lowGainDb: 0.4, midGainDb: 0.0, highGainDb: 0.9, compThresholdDb: -22, compRatio: 1.8, saturationDrive: 0.06, stereoWidth: 1.18, limiterCeilingDb: -1.5 } },
  { genre: 'DJ', targetLufs: '-8.8 LUFS', description: 'Maximum club sub density and bright crisp transients.', master: { lowGainDb: 2.8, midGainDb: -0.9, highGainDb: 2.2, compThresholdDb: -11, compRatio: 4.0, saturationDrive: 0.24, stereoWidth: 1.26, limiterCeilingDb: -0.3 } },
  { genre: 'Podcast', targetLufs: '-16.0 LUFS', description: 'Broadcast speech loudness, warm proximity, de-harsh.', master: { lowGainDb: -0.5, midGainDb: 1.4, highGainDb: 1.2, compThresholdDb: -20, compRatio: 4.0, saturationDrive: 0.07, stereoWidth: 0.85, limiterCeilingDb: -1.0 } },
  { genre: 'Vocal', targetLufs: '-14.0 LUFS', description: 'Intimate studio vocal presence with gentle air lift.', master: { lowGainDb: -0.8, midGainDb: 0.9, highGainDb: 2.0, compThresholdDb: -18, compRatio: 3.2, saturationDrive: 0.1, stereoWidth: 1.0, limiterCeilingDb: -1.0 } },
  { genre: 'Live Sound', targetLufs: '-11.5 LUFS', description: 'Outdoor PA stability with safe true-peak headroom.', master: { lowGainDb: 2.0, midGainDb: 0.0, highGainDb: 1.8, compThresholdDb: -14, compRatio: 3.2, saturationDrive: 0.15, stereoWidth: 1.06, limiterCeilingDb: -1.2 } },
];

export const DEFAULT_STEP_SEQUENCER: StepTrackRow[] = [
  { id: 'seq-kick', name: 'Kick', sampleId: 'kick', color: '#E06C4D', steps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], muted: false },
  { id: 'seq-dut', name: 'Ketipung Dut', sampleId: 'ketipung_dut', color: '#C8A96A', steps: [0, 0, 0.85, 0, 0, 0.65, 0.9, 0, 0, 0, 0.85, 0, 0, 0.65, 0.92, 0.45], muted: false },
  { id: 'seq-tak', name: 'Ketipung Tak', sampleId: 'ketipung_tak', color: '#E59A34', steps: [0, 0, 0, 0.78, 0.9, 0, 0, 0.75, 0, 0, 0, 0.78, 0.92, 0, 0, 0.85], muted: false },
  { id: 'seq-snare', name: 'Snare', sampleId: 'snare', color: '#D67C42', steps: [0, 0, 0, 0, 0.85, 0, 0, 0, 0, 0, 0, 0, 0.88, 0, 0, 0], muted: false },
  { id: 'seq-hh', name: 'Hi-Hat C', sampleId: 'hihat_c', color: '#D4B76A', steps: [0.65, 0.35, 0.7, 0.35, 0.65, 0.35, 0.7, 0.35, 0.65, 0.35, 0.7, 0.35, 0.65, 0.35, 0.7, 0.5], muted: false },
  { id: 'seq-reb', name: 'Rebana', sampleId: 'rebana', color: '#E2B45A', steps: [0.72, 0, 0, 0.62, 0, 0, 0.75, 0, 0.72, 0, 0, 0.62, 0, 0.5, 0, 0.7], muted: true },
  { id: 'seq-slap', name: 'Kendang Slap', sampleId: 'kendang_slap', color: '#B57B4C', steps: [0, 0, 0, 0, 0, 0, 0, 0.8, 0, 0.55, 0, 0, 0, 0, 0.85, 0], muted: false },
  { id: 'seq-bass', name: 'Sub Bass', sampleId: 'bass_c2', color: '#36B37E', steps: [0.9, 0, 0, 0.65, 0, 0, 0.8, 0, 0.9, 0, 0, 0.65, 0, 0, 0.72, 0], muted: false },
];

export const DEFAULT_MIDI_NOTES: MidiNote[] = [
  { id: 'mn-1', pitch: 60, startStep: 0, lengthSteps: 2, velocity: 0.85 },
  { id: 'mn-2', pitch: 64, startStep: 2, lengthSteps: 2, velocity: 0.78 },
  { id: 'mn-3', pitch: 67, startStep: 4, lengthSteps: 2, velocity: 0.88 },
  { id: 'mn-4', pitch: 71, startStep: 6, lengthSteps: 2, velocity: 0.8 },
  { id: 'mn-5', pitch: 69, startStep: 8, lengthSteps: 2, velocity: 0.86 },
  { id: 'mn-6', pitch: 64, startStep: 10, lengthSteps: 2, velocity: 0.75 },
  { id: 'mn-7', pitch: 67, startStep: 12, lengthSteps: 2, velocity: 0.9 },
  { id: 'mn-8', pitch: 72, startStep: 14, lengthSteps: 2, velocity: 0.84 },
];

function makeTrack(partial: Omit<Track, 'dsp' | 'routing'> & { dsp?: Partial<ChannelDSP>; routing?: string }): Track {
  return {
    ...partial,
    routing: partial.routing ?? 'master',
    dsp: {
      ...DEFAULT_CHANNEL_DSP,
      ...partial.dsp,
    },
  };
}

export function createFactoryProject(template: 'dangdut' | 'pop' | 'edm' | 'podcast' | 'campursari' | 'blank' = 'dangdut'): DawProject {
  const baseTracks: Track[] = [
    makeTrack({
      id: 'trk-kick',
      name: 'Kick Drum',
      type: 'audio',
      color: '#E06C4D',
      dsp: { volumeDb: -1.5, pan: 0, sendReverb: 0.04, hpfFreq: 28, eqLowGain: 2.2, eqMid2Gain: 1.5, compThreshold: -16, compRatio: 4, vcaGroup: 1 },
      clips: [
        { id: 'cl-k1', name: 'Kick Main Groove', sampleId: 'kick', startBar: 0, lengthBars: 4, gainDb: 0, fadeInSec: 0, fadeOutSec: 0.05, pitchSemitones: 0, pattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0] },
        { id: 'cl-k2', name: 'Kick Chorus Drive', sampleId: 'kick', startBar: 4, lengthBars: 4, gainDb: 0.5, fadeInSec: 0, fadeOutSec: 0.05, pitchSemitones: 0, pattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0.7, 0] },
      ],
    }),
    makeTrack({
      id: 'trk-ketipung-dut',
      name: 'Ketipung Dut',
      type: 'audio',
      color: '#C8A96A',
      dsp: { volumeDb: -2.0, pan: -0.18, sendReverb: 0.14, hpfFreq: 48, eqLowGain: 2.5, eqMid1Freq: 190, eqMid1Gain: 1.8, compThreshold: -15, compRatio: 3.5, vcaGroup: 1 },
      clips: [
        { id: 'cl-kd1', name: 'Dut Pattern A', sampleId: 'ketipung_dut', startBar: 0, lengthBars: 4, gainDb: 0, fadeInSec: 0, fadeOutSec: 0.04, pitchSemitones: 0, pattern: [0, 0, 0.85, 0, 0, 0.65, 0.9, 0, 0, 0, 0.85, 0, 0, 0.65, 0.95, 0.4] },
        { id: 'cl-kd2', name: 'Dut Koplo Fill', sampleId: 'ketipung_dut', startBar: 4, lengthBars: 4, gainDb: 0.6, fadeInSec: 0, fadeOutSec: 0.04, pitchSemitones: 0, pattern: [0.6, 0, 0.9, 0, 0.7, 0.65, 0.95, 0, 0, 0, 0.9, 0, 0, 0.72, 0.95, 0.65] },
      ],
    }),
    makeTrack({
      id: 'trk-ketipung-tak',
      name: 'Ketipung Tak',
      type: 'audio',
      color: '#E59A34',
      dsp: { volumeDb: -3.2, pan: 0.22, sendReverb: 0.2, hpfFreq: 180, eqHighGain: 2.0, compThreshold: -18, compRatio: 3.0, vcaGroup: 1 },
      clips: [
        { id: 'cl-kt1', name: 'Tak Syncopation', sampleId: 'ketipung_tak', startBar: 0, lengthBars: 4, gainDb: 0, fadeInSec: 0, fadeOutSec: 0.02, pitchSemitones: 0, pattern: [0, 0, 0, 0.8, 0.92, 0, 0, 0.78, 0, 0, 0, 0.8, 0.92, 0, 0, 0.88] },
        { id: 'cl-kt2', name: 'Tak Break', sampleId: 'ketipung_tak', startBar: 4, lengthBars: 4, gainDb: 0.3, fadeInSec: 0, fadeOutSec: 0.02, pitchSemitones: 0, pattern: [0, 0.5, 0, 0.85, 0.95, 0, 0.55, 0.8, 0, 0, 0, 0.85, 0.95, 0, 0.6, 0.92] },
      ],
    }),
    makeTrack({
      id: 'trk-hihat',
      name: 'Hi-Hat / Shaker',
      type: 'audio',
      color: '#D4B76A',
      dsp: { volumeDb: -6.5, pan: 0.28, sendReverb: 0.18, hpfFreq: 380, eqHighGain: 1.5, vcaGroup: 1 },
      clips: [
        { id: 'cl-hh1', name: 'Hat 16th Groove', sampleId: 'hihat_c', startBar: 0, lengthBars: 8, gainDb: 0, fadeInSec: 0, fadeOutSec: 0.02, pitchSemitones: 0, pattern: [0.7, 0.35, 0.72, 0.35, 0.7, 0.35, 0.72, 0.35, 0.7, 0.35, 0.72, 0.35, 0.7, 0.35, 0.72, 0.5] },
      ],
    }),
    makeTrack({
      id: 'trk-bass',
      name: 'Sub Analog Bass',
      type: 'instrument',
      instrument: 'sub_bass',
      color: '#36B37E',
      dsp: { volumeDb: -2.8, pan: 0, sendReverb: 0.03, hpfFreq: 32, lpfFreq: 4200, eqLowGain: 2.0, compThreshold: -14, compRatio: 4.5, satDrive: 0.2, vcaGroup: 2 },
      clips: [
        { id: 'cl-b1', name: 'Bassline Root C', sampleId: 'bass_c2', startBar: 0, lengthBars: 4, gainDb: 0, fadeInSec: 0.01, fadeOutSec: 0.05, pitchSemitones: 0, pattern: [0.95, 0, 0, 0.72, 0, 0, 0.8, 0, 0.9, 0, 0, 0.7, 0, 0, 0.75, 0] },
        { id: 'cl-b2', name: 'Bassline Lift', sampleId: 'bass_c2', startBar: 4, lengthBars: 4, gainDb: 0.4, fadeInSec: 0.01, fadeOutSec: 0.05, pitchSemitones: 2, pattern: [0.95, 0, 0.55, 0.75, 0, 0, 0.85, 0, 0.9, 0, 0.5, 0.72, 0, 0, 0.8, 0] },
      ],
    }),
    makeTrack({
      id: 'trk-epiano',
      name: 'Electric Piano',
      type: 'instrument',
      instrument: 'electric_piano',
      color: '#388BFF',
      dsp: { volumeDb: -5.5, pan: -0.25, sendReverb: 0.34, sendDelay: 0.22, hpfFreq: 120, eqHighGain: 1.4, sendChorus: 0.25, vcaGroup: 2 },
      clips: [
        { id: 'cl-ep1', name: 'Cmaj9 Voicings', sampleId: 'epiano_c4', startBar: 0, lengthBars: 4, gainDb: 0, fadeInSec: 0.02, fadeOutSec: 0.2, pitchSemitones: 0, pattern: [0.85, 0, 0, 0, 0, 0, 0, 0, 0.78, 0, 0, 0, 0, 0, 0, 0] },
        { id: 'cl-ep2', name: 'Fmaj7 Progression', sampleId: 'epiano_c4', startBar: 4, lengthBars: 4, gainDb: 0, fadeInSec: 0.02, fadeOutSec: 0.2, pitchSemitones: 5, pattern: [0.82, 0, 0, 0, 0, 0, 0, 0, 0.8, 0, 0, 0, 0, 0, 0, 0] },
      ],
    }),
    makeTrack({
      id: 'trk-strings',
      name: 'Ensemble Strings',
      type: 'instrument',
      instrument: 'strings',
      color: '#9D7CE8',
      dsp: { volumeDb: -8.0, pan: 0.12, sendReverb: 0.48, sendDelay: 0.15, hpfFreq: 180, eqHighGain: 2.0, sendChorus: 0.3, vcaGroup: 3 },
      clips: [
        { id: 'cl-st1', name: 'Strings Swell', sampleId: 'strings_c4', startBar: 2, lengthBars: 6, gainDb: 0, fadeInSec: 0.3, fadeOutSec: 0.4, pitchSemitones: 0, pattern: [0.75, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      ],
    }),
    makeTrack({
      id: 'trk-synth',
      name: 'Signature Lead',
      type: 'midi',
      instrument: 'synth_lead',
      color: '#5A8DEE',
      dsp: { volumeDb: -6.8, pan: 0.08, sendReverb: 0.28, sendDelay: 0.32, hpfFreq: 160, eqMid2Freq: 3100, eqMid2Gain: 1.6, vcaGroup: 3 },
      clips: [
        {
          id: 'cl-sy1',
          name: 'Lead Hook MIDI',
          sampleId: 'synth_c4',
          startBar: 4,
          lengthBars: 4,
          gainDb: 0,
          fadeInSec: 0.01,
          fadeOutSec: 0.1,
          pitchSemitones: 0,
          notes: [
            { step: 0, midi: 67, velocity: 0.8 },
            { step: 3, midi: 72, velocity: 0.85 },
            { step: 6, midi: 71, velocity: 0.78 },
            { step: 8, midi: 69, velocity: 0.82 },
            { step: 11, midi: 67, velocity: 0.8 },
            { step: 14, midi: 74, velocity: 0.88 },
          ],
        },
      ],
    }),
  ];

  const meta: Record<typeof template, { name: string; genre: GenreId; bpm: number }> = {
    dangdut: { name: 'Nusantara Dangdut Signature', genre: 'Dangdut', bpm: 128 },
    campursari: { name: 'Campursari Studio Session', genre: 'Campursari', bpm: 96 },
    pop: { name: 'Modern Pop Vocal Mix', genre: 'Pop', bpm: 118 },
    edm: { name: 'Club Night DJ Master', genre: 'DJ', bpm: 132 },
    podcast: { name: 'Broadcast Podcast Suite', genre: 'Podcast', bpm: 100 },
    blank: { name: 'Untitled Studio Project', genre: 'Pop', bpm: 120 },
  };

  const chosen = meta[template];
  const genrePreset = GENRE_PRESETS.find((g) => g.genre === chosen.genre);

  const tracks =
    template === 'blank'
      ? [
          makeTrack({ id: 'trk-1', name: 'Audio 1', type: 'audio', color: '#388BFF', clips: [] }),
          makeTrack({ id: 'trk-2', name: 'Vocal Lead', type: 'vocal', color: '#D66B9C', clips: [] }),
          makeTrack({ id: 'trk-3', name: 'Instrument 1', type: 'instrument', instrument: 'electric_piano', color: '#C8A96A', clips: [] }),
        ]
      : template === 'podcast'
      ? [
          makeTrack({ id: 'trk-host', name: 'Host Microphone', type: 'vocal', color: '#388BFF', dsp: { hpfFreq: 95, compThreshold: -22, compRatio: 4, eqHighGain: 2.0 }, clips: [] }),
          makeTrack({ id: 'trk-guest', name: 'Guest Microphone', type: 'vocal', color: '#C8A96A', dsp: { hpfFreq: 95, compThreshold: -22, compRatio: 4, eqHighGain: 1.6 }, clips: [] }),
          makeTrack({ id: 'trk-bed', name: 'Intro Music Bed', type: 'audio', color: '#36B37E', dsp: { volumeDb: -10 }, clips: [{ id: 'cl-pb', name: 'Ambient Intro', sampleId: 'pad_c3', startBar: 0, lengthBars: 4, gainDb: 0, fadeInSec: 0.2, fadeOutSec: 0.6, pitchSemitones: 0, pattern: [0.8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }] }),
        ]
      : baseTracks;

  return {
    id: `proj-${Date.now()}`,
    name: chosen.name,
    genre: chosen.genre,
    bpm: chosen.bpm,
    timeSignature: [4, 4],
    sampleRatePref: 48000,
    totalBars: 16,
    loopEnabled: true,
    loopStartBar: 0,
    loopEndBar: 8,
    updatedAt: new Date().toISOString(),
    tracks,
    master: { ...DEFAULT_MASTER_DSP, ...(genrePreset?.master ?? {}) },
    liveSound: { ...DEFAULT_LIVE_SOUND_DSP },
    stepSequencer: DEFAULT_STEP_SEQUENCER.map((r) => ({ ...r, steps: [...r.steps] })),
    midiNotes: DEFAULT_MIDI_NOTES.map((n) => ({ ...n })),
    markers: [
      { id: 'mk-1', label: 'Intro', bar: 0, color: '#C8A96A' },
      { id: 'mk-2', label: 'Verse', bar: 2, color: '#388BFF' },
      { id: 'mk-3', label: 'Chorus / Drop', bar: 4, color: '#E06C4D' },
      { id: 'mk-4', label: 'Outro', bar: 8, color: '#36B37E' },
    ],
    snapshots: [
      {
        id: 'snap-a',
        name: 'Balanced Studio Mix',
        savedAt: new Date().toISOString(),
        trackVolumes: Object.fromEntries(tracks.map((t) => [t.id, { volumeDb: t.dsp.volumeDb, pan: t.dsp.pan, mute: t.dsp.mute, solo: t.dsp.solo }])),
        masterGainDb: 0,
      },
    ],
    vcaGains: [0, 0, 0, 0],
    version: '2.4.0-sig',
  };
}

export const SESSION_TEMPLATES: {
  id: 'dangdut' | 'campursari' | 'pop' | 'edm' | 'podcast' | 'blank';
  title: string;
  subtitle: string;
  bpm: number;
  tracks: number;
}[] = [
  { id: 'dangdut', title: 'Nusantara Dangdut', subtitle: 'Ketipung dut/tak, sub bass, electric piano & strings', bpm: 128, tracks: 8 },
  { id: 'campursari', title: 'Campursari Ensemble', subtitle: 'Warm kendang & melodic acoustic staging', bpm: 96, tracks: 8 },
  { id: 'pop', title: 'Pop & Vocal Studio', subtitle: 'Modern stereo bus glue with bright vocal air', bpm: 118, tracks: 8 },
  { id: 'edm', title: 'DJ & Club Master', subtitle: 'Punchy low-end extension & loud club ceiling', bpm: 132, tracks: 8 },
  { id: 'podcast', title: 'Podcast Broadcast', subtitle: 'Dual microphone vocal chain at -16 LUFS', bpm: 100, tracks: 3 },
  { id: 'blank', title: 'Empty Session', subtitle: 'Clean 3-track starting canvas', bpm: 120, tracks: 3 },
];
