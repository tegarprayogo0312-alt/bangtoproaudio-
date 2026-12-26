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
  compEnabled: false,
  compThreshold: -18,
  compRatio: 2.5,
  compAttack: 0.015,
  compRelease: 0.16,
  compMakeupDb: 0,
  satDrive: 0,
  sendReverb: 0.12,
  sendDelay: 0.06,
  sendChorus: 0,
  pan: 0,
  volumeDb: -3,
  mute: false,
  solo: false,
  recordArm: false,
  eqBypass: false,
  vcaGroup: 0,
  vocalFxEnabled: false,
  vocalGateThreshold: -60,
  vocalDeEsser: 0.25,
  vocalExciter: 0.2,
  vocalDoubler: 0,
  vocalWarmth: 0.15,
  vocalPitchCents: 0,
  vocalEchoMix: 0,
  vocalReverbMix: 0.15,
};

export const DEFAULT_MASTER_DSP: MasterDSP = {
  lowGainDb: 0.4,
  midGainDb: -0.2,
  highGainDb: 0.6,
  eq31Enabled: false,
  eq31Gains: Array(31).fill(0),
  eq31GainsB: Array(31).fill(0),
  eq31Linked: false,
  eq31LevelA: 0,
  eq31LevelB: 0,
  compEnabled: true,
  compThresholdDb: -16,
  compRatio: 2.0,
  compAttack: 0.025,
  compRelease: 0.22,
  saturationDrive: 0,
  stereoWidth: 1.06,
  limiterEnabled: true,
  limiterCeilingDb: -1.0,
  masterGainDb: 0,
  reverbPreset: 'grand_hall',
  reverbMix: 0.18,
  delayTimeMs: 375,
  delayFeedback: 0.28,
  delayMix: 0.12,
  chorusRateHz: 1.1,
  chorusDepth: 0.25,
  chorusMix: 0.08,
  bypassMastering: false,
};

export const DEFAULT_LIVE_SOUND_DSP: LiveSoundDSP = {
  crossoverMode: '4-way',
  subFreq: 85,
  lowMidFreq: 250,
  midHighFreq: 2600,
  subGainDb: 1.5,
  lowGainDb: 0,
  midGainDb: 0,
  highGainDb: 0.5,
  subMute: false,
  lowMute: false,
  midMute: false,
  highMute: false,
  subDelayMs: 1.2,
  lowDelayMs: 0.4,
  midDelayMs: 0.1,
  highDelayMs: 0,
  subPolarityInvert: false,
  limiterThresholdDb: -1.5,
  fohPreset: 'Sound System Lapangan',
  outputEqLow: 0.6,
  outputEqMid: -0.3,
  outputEqHigh: 0.8,
  ampPowerOn: true,
  ampLimiterOn: true,
  ampSubGainDb: 0,
  ampLowGainDb: 0,
  ampMidGainDb: 0,
  ampHighGainDb: 0,
  ampSubMute: false,
  ampLowMute: false,
  ampMidMute: false,
  ampHighMute: false,
  ampSubBridge: true,
  dlmsUnitPower: true,
  dlmsPanelLocked: false,
  dlmsFilterSlope: 'LR-24',
  dlmsPeqEnabled: true,
  dlmsPeqBands: [
    { freq: 63, gain: 0.8, q: 1.4 },
    { freq: 160, gain: -0.6, q: 1.6 },
    { freq: 400, gain: -0.5, q: 1.5 },
    { freq: 1200, gain: 0.4, q: 1.2 },
    { freq: 3800, gain: 0.8, q: 1.4 },
    { freq: 10500, gain: 1.0, q: 1.0 },
  ],
  dlmsOut5GainDb: 0,
  dlmsOut6GainDb: -1.5,
  dlmsOut5Mute: false,
  dlmsOut6Mute: false,
  dlmsOut5DelayMs: 0.8,
  dlmsOut6DelayMs: 0,
  dlmsMatrix: [
    [true, true, true, true, true, false],   // IN A (Main L)
    [true, true, true, true, true, false],   // IN B (Main R)
    [true, false, false, false, false, false], // IN C (Sub Aux)
    [false, false, false, false, false, true], // IN D (Stage Mon)
  ],
  dlmsLimiterAttackMs: 4,
  dlmsLimiterReleaseMs: 140,
  dlmsLimiterRatio: 16,
  dlmsPhaseDeg: 0,
  preampPowerOn: true,
  preampGainDb: 0,
  preampTubeDrive: 0,
  preampPhantom48v: true,
  preampPad20db: false,
  preampHpf80: false,
  preampPhaseInvert: false,
  speakerCabModel: 'line_array_18',
  speakerCabLevelDb: 0,
  speakerSubActive: true,
  speakerTopActive: true,
  speakerMonitorActive: true,
};

export interface LiveSoundPreset {
  name: string;
  description: string;
  config: Partial<LiveSoundDSP>;
}

export const LIVE_SOUND_PRESETS: LiveSoundPreset[] = [
  {
    name: 'Sound System Lapangan',
    description: 'High-throw outdoor sub array, punchy guitar/mid-low, crisp vocal clarity.',
    config: { crossoverMode: '4-way', subFreq: 85, lowMidFreq: 240, midHighFreq: 2800, subGainDb: 3.5, lowGainDb: 1.2, midGainDb: 0.8, highGainDb: 2.0, subDelayMs: 2.4, outputEqLow: 1.8, outputEqMid: -0.6, outputEqHigh: 2.0 },
  },
  {
    name: 'Live Band & Guitar FOH',
    description: 'Tight kick & slap bass low end, warm electric guitar bite (2.5kHz) & vocal air.',
    config: { crossoverMode: '4-way', subFreq: 90, lowMidFreq: 260, midHighFreq: 2600, subGainDb: 2.5, lowGainDb: 1.5, midGainDb: 1.2, highGainDb: 1.8, subDelayMs: 1.4, outputEqLow: 1.6, outputEqMid: 0.4, outputEqHigh: 1.6 },
  },
  {
    name: 'Acoustic Unplugged',
    description: 'Natural spruce acoustic guitar resonance, grand piano warmth & intimate vocal.',
    config: { crossoverMode: '3-way', subFreq: 80, lowMidFreq: 250, midHighFreq: 3100, subGainDb: 0.8, lowGainDb: 0.5, midGainDb: 0.4, highGainDb: 1.5, subDelayMs: 0.8, outputEqLow: 0.6, outputEqMid: 0.2, outputEqHigh: 1.2 },
  },
  {
    name: 'Rock Concert Arena',
    description: 'Punchy 4x12 guitar stack presence, tight snare snap & deep dual-18 sub punch.',
    config: { crossoverMode: '4-way', subFreq: 85, lowMidFreq: 280, midHighFreq: 2900, subGainDb: 3.0, lowGainDb: 1.8, midGainDb: 1.4, highGainDb: 1.6, subDelayMs: 1.8, outputEqLow: 2.0, outputEqMid: 0.8, outputEqHigh: 1.4 },
  },
  {
    name: 'Jazz & Studio Reference',
    description: 'Flat uncolored studio monitor response with wide dynamic headroom.',
    config: { crossoverMode: '3-way', subFreq: 75, lowMidFreq: 240, midHighFreq: 3200, subGainDb: 0.0, lowGainDb: 0.0, midGainDb: 0.0, highGainDb: 0.4, subDelayMs: 0.4, outputEqLow: 0.0, outputEqMid: 0.0, outputEqHigh: 0.4 },
  },
  {
    name: 'Pop Modern Stage',
    description: 'Balanced studio-clean mix with shimmering top-end and controlled sub extension.',
    config: { crossoverMode: '4-way', subFreq: 82, lowMidFreq: 250, midHighFreq: 2700, subGainDb: 2.8, lowGainDb: 1.0, midGainDb: 0.2, highGainDb: 2.0, subDelayMs: 1.6, outputEqLow: 1.5, outputEqMid: -0.4, outputEqHigh: 1.8 },
  },
  {
    name: 'Vocal & Worship Hall',
    description: 'Vocal-forward clarity with feedback control and warm acoustic guitar body.',
    config: { crossoverMode: '3-way', subFreq: 90, lowMidFreq: 310, midHighFreq: 2500, subGainDb: 1.2, lowGainDb: 0.6, midGainDb: 1.2, highGainDb: 1.0, subDelayMs: 1.0, outputEqLow: 0.6, outputEqMid: 0.8, outputEqHigh: 1.0 },
  },
  {
    name: 'DJ & Club Festival',
    description: 'Deep club sub-extension, crisp hi-hat brilliance, tight speaker protection.',
    config: { crossoverMode: '4-way', subFreq: 75, lowMidFreq: 220, midHighFreq: 3400, subGainDb: 3.8, lowGainDb: 1.0, midGainDb: -0.8, highGainDb: 2.2, subDelayMs: 1.5, outputEqLow: 2.4, outputEqMid: -1.0, outputEqHigh: 2.0 },
  },
  {
    name: 'Indoor Ballroom',
    description: 'Tight room reflection control and gentle sub attenuation.',
    config: { crossoverMode: '2-way', subFreq: 85, lowMidFreq: 250, midHighFreq: 2400, subGainDb: 0.0, lowGainDb: -0.5, midGainDb: 0.2, highGainDb: 0.8, subDelayMs: 0.4, outputEqLow: -0.5, outputEqMid: -0.6, outputEqHigh: 0.8 },
  },
  {
    name: 'Outdoor Line Array',
    description: 'Compensated air absorption above 8kHz and deep horn sub throw.',
    config: { crossoverMode: '4-way', subFreq: 88, lowMidFreq: 230, midHighFreq: 2900, subGainDb: 3.5, lowGainDb: 1.2, midGainDb: 0.5, highGainDb: 2.4, subDelayMs: 3.2, outputEqLow: 2.0, outputEqMid: 0.0, outputEqHigh: 2.4 },
  },
];

export interface GenreMasteringPreset {
  genre: GenreId;
  targetLufs: string;
  description: string;
  master: Partial<MasterDSP>;
}

export const GENRE_PRESETS: GenreMasteringPreset[] = [
  { genre: 'Rock', targetLufs: '-9.8 LUFS', description: 'Punchy electric guitars, live drums, warm tube analog glue.', master: { lowGainDb: 1.2, midGainDb: 0.8, highGainDb: 1.1, compThresholdDb: -14, compRatio: 3.0, saturationDrive: 0.06, stereoWidth: 1.14, limiterCeilingDb: -0.8 } },
  { genre: 'Pop', targetLufs: '-11.0 LUFS', description: 'Modern streaming sparkle, crisp guitars & wide stereo polish.', master: { lowGainDb: 1.1, midGainDb: -0.3, highGainDb: 1.4, compThresholdDb: -15, compRatio: 2.5, saturationDrive: 0.03, stereoWidth: 1.18, limiterCeilingDb: -1.0 } },
  { genre: 'Jazz', targetLufs: '-15.5 LUFS', description: 'Transparent acoustic guitar, grand piano & silky natural air.', master: { lowGainDb: 0.3, midGainDb: 0.0, highGainDb: 0.7, compThresholdDb: -22, compRatio: 1.6, saturationDrive: 0, stereoWidth: 1.15, limiterCeilingDb: -1.5 } },
  { genre: 'Live Sound', targetLufs: '-11.5 LUFS', description: 'Outdoor PA stability with clean true-peak headroom.', master: { lowGainDb: 1.5, midGainDb: 0.0, highGainDb: 1.4, compThresholdDb: -15, compRatio: 2.6, saturationDrive: 0.02, stereoWidth: 1.06, limiterCeilingDb: -1.2 } },
  { genre: 'DJ', targetLufs: '-8.8 LUFS', description: 'Deep club sub density and bright crisp transients.', master: { lowGainDb: 2.0, midGainDb: -0.6, highGainDb: 1.6, compThresholdDb: -13, compRatio: 3.2, saturationDrive: 0.05, stereoWidth: 1.2, limiterCeilingDb: -0.8 } },
  { genre: 'Vocal', targetLufs: '-14.0 LUFS', description: 'Intimate studio vocal presence with gentle air lift.', master: { lowGainDb: -0.6, midGainDb: 0.8, highGainDb: 1.6, compThresholdDb: -18, compRatio: 2.8, saturationDrive: 0, stereoWidth: 1.0, limiterCeilingDb: -1.0 } },
  { genre: 'Podcast', targetLufs: '-16.0 LUFS', description: 'Broadcast speech loudness, warm proximity, de-harsh.', master: { lowGainDb: -0.5, midGainDb: 1.2, highGainDb: 1.0, compThresholdDb: -20, compRatio: 3.2, saturationDrive: 0, stereoWidth: 0.85, limiterCeilingDb: -1.0 } },
  { genre: 'Electone', targetLufs: '-11.5 LUFS', description: 'Crisp keyboard & clean guitar separation for stage output.', master: { lowGainDb: 1.0, midGainDb: -0.2, highGainDb: 1.2, compThresholdDb: -16, compRatio: 2.2, saturationDrive: 0, stereoWidth: 1.16, limiterCeilingDb: -1.0 } },
  { genre: 'Orkes', targetLufs: '-12.0 LUFS', description: 'Lush hall cohesion with articulated studio band balance.', master: { lowGainDb: 1.2, midGainDb: 0.2, highGainDb: 0.9, compThresholdDb: -17, compRatio: 2.2, saturationDrive: 0.02, stereoWidth: 1.2, limiterCeilingDb: -1.0 } },
];

export const DEFAULT_STEP_SEQUENCER: StepTrackRow[] = [
  { id: 'seq-kick', name: 'Kick Drum', sampleId: 'kick', color: '#E06C4D', steps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], muted: false },
  { id: 'seq-snare', name: 'Studio Snare', sampleId: 'snare', color: '#E59A34', steps: [0, 0, 0, 0, 0.9, 0, 0, 0, 0, 0, 0, 0, 0.92, 0, 0, 0], muted: false },
  { id: 'seq-hh', name: 'Hi-Hat Closed', sampleId: 'hihat_c', color: '#D4B76A', steps: [0.7, 0.35, 0.72, 0.35, 0.7, 0.35, 0.72, 0.35, 0.7, 0.35, 0.72, 0.35, 0.7, 0.35, 0.72, 0.5], muted: false },
  { id: 'seq-ride', name: 'Ride Cymbal', sampleId: 'ride', color: '#EAB308', steps: [0.65, 0, 0, 0, 0.55, 0, 0, 0, 0.65, 0, 0, 0, 0.55, 0, 0, 0], muted: true },
  { id: 'seq-clap', name: 'Studio Clap', sampleId: 'clap', color: '#F97316', steps: [0, 0, 0, 0, 0.75, 0, 0, 0, 0, 0, 0, 0, 0.78, 0, 0, 0], muted: false },
  { id: 'seq-gtr-clean', name: 'Electric Guitar', sampleId: 'guitar_clean', color: '#38BDF8', steps: [0.85, 0, 0, 0, 0, 0, 0.72, 0, 0.85, 0, 0, 0, 0, 0, 0.78, 0], muted: false },
  { id: 'seq-gtr-ac', name: 'Acoustic Guitar', sampleId: 'guitar_acoustic', color: '#D97706', steps: [0.8, 0, 0, 0.55, 0, 0, 0.75, 0, 0.8, 0, 0, 0.55, 0, 0, 0.75, 0], muted: false },
  { id: 'seq-bass', name: 'Slap Bass', sampleId: 'bass_slap', color: '#10B981', steps: [0.9, 0, 0, 0.65, 0, 0, 0.8, 0, 0.9, 0, 0, 0.65, 0, 0, 0.72, 0], muted: false },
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
      id: 'trk-guitar-clean',
      name: 'Electric Guitar (Strat)',
      type: 'instrument',
      instrument: 'electric_guitar',
      color: '#38BDF8',
      dsp: { volumeDb: -2.2, pan: -0.22, sendReverb: 0.18, sendDelay: 0.1, hpfFreq: 85, eqMid2Freq: 2600, eqMid2Gain: 1.4, compThreshold: -16, compRatio: 3.0, vcaGroup: 2 },
      clips: [
        { id: 'cl-gc1', name: 'Strat Clean Groove', sampleId: 'guitar_clean', startBar: 0, lengthBars: 4, gainDb: 0, fadeInSec: 0, fadeOutSec: 0.06, pitchSemitones: 0, pattern: [0.9, 0, 0, 0, 0, 0, 0.75, 0, 0.88, 0, 0, 0, 0, 0, 0.78, 0] },
        { id: 'cl-gc2', name: 'Strat Chorus Riff', sampleId: 'guitar_clean', startBar: 4, lengthBars: 4, gainDb: 0.5, fadeInSec: 0, fadeOutSec: 0.06, pitchSemitones: 5, pattern: [0.92, 0, 0, 0.6, 0, 0, 0.8, 0, 0.9, 0, 0, 0.65, 0, 0, 0.85, 0] },
      ],
    }),
    makeTrack({
      id: 'trk-guitar-acoustic',
      name: 'Acoustic Guitar',
      type: 'instrument',
      instrument: 'acoustic_guitar',
      color: '#D97706',
      dsp: { volumeDb: -3.0, pan: 0.24, sendReverb: 0.22, hpfFreq: 95, eqHighGain: 1.8, compThreshold: -18, compRatio: 2.5, vcaGroup: 2 },
      clips: [
        { id: 'cl-ga1', name: 'Spruce Strum A', sampleId: 'guitar_acoustic', startBar: 0, lengthBars: 4, gainDb: 0, fadeInSec: 0, fadeOutSec: 0.05, pitchSemitones: 0, pattern: [0.85, 0, 0, 0.55, 0, 0, 0.78, 0, 0.85, 0, 0, 0.55, 0, 0, 0.78, 0] },
        { id: 'cl-ga2', name: 'Spruce Chorus', sampleId: 'guitar_acoustic', startBar: 4, lengthBars: 4, gainDb: 0.3, fadeInSec: 0, fadeOutSec: 0.05, pitchSemitones: 2, pattern: [0.88, 0, 0.5, 0.6, 0, 0, 0.82, 0, 0.88, 0, 0.5, 0.65, 0, 0, 0.82, 0] },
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
    dangdut: { name: 'Studio Band & Guitar Signature', genre: 'Rock', bpm: 120 },
    campursari: { name: 'Acoustic Guitar & Grand Piano', genre: 'Jazz', bpm: 96 },
    pop: { name: 'Modern Pop Vocal & Guitar Mix', genre: 'Pop', bpm: 118 },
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
  { id: 'dangdut', title: 'Full Band & Guitar Studio', subtitle: 'Electric Strat, Acoustic Guitar, Slap Bass, Drums & Piano', bpm: 120, tracks: 8 },
  { id: 'campursari', title: 'Acoustic & Jazz Session', subtitle: 'Warm steel-string guitar, Concert Grand & clean room', bpm: 96, tracks: 8 },
  { id: 'pop', title: 'Pop & Vocal Studio', subtitle: 'Modern stereo bus glue with bright vocal air & guitars', bpm: 118, tracks: 8 },
  { id: 'edm', title: 'DJ & Club Master', subtitle: 'Punchy low-end extension & loud club ceiling', bpm: 132, tracks: 8 },
  { id: 'podcast', title: 'Podcast Broadcast', subtitle: 'Dual microphone vocal chain at -16 LUFS', bpm: 100, tracks: 3 },
  { id: 'blank', title: 'Empty Session', subtitle: 'Clean 3-track starting canvas', bpm: 120, tracks: 3 },
];
