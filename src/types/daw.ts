export type ViewId =
  | 'dashboard'
  | 'arranger'
  | 'mixer'
  | 'plugins'
  | 'patchbay'
  | 'recording'
  | 'mastering'
  | 'live'
  | 'dj'
  | 'midi'
  | 'library'
  | 'media'
  | 'ai'
  | 'settings';

export type TrackType = 'audio' | 'instrument' | 'midi' | 'bus' | 'group' | 'vocal';

export type SampleId =
  | 'kick'
  | 'snare'
  | 'hihat_c'
  | 'hihat_o'
  | 'tom'
  | 'crash'
  | 'kendang_slap'
  | 'kendang_bass'
  | 'ketipung_tak'
  | 'ketipung_dut'
  | 'rebana'
  | 'piano_c3'
  | 'epiano_c4'
  | 'organ_c4'
  | 'bass_c2'
  | 'synth_c4'
  | 'strings_c4'
  | 'pad_c3'
  | 'vocal_ah'
  | 'riser_fx';

export type InstrumentType =
  | 'acoustic_piano'
  | 'electric_piano'
  | 'organ'
  | 'synth_lead'
  | 'sub_bass'
  | 'strings'
  | 'pad'
  | 'percussion';

export type ReverbPreset = 'grand_hall' | 'studio_room' | 'vintage_plate' | 'concert_hall' | 'spring';

export type GenreId =
  | 'Dangdut'
  | 'Campursari'
  | 'Electone'
  | 'Orkes'
  | 'Hadroh'
  | 'Kuda Lumping'
  | 'Ndolalak'
  | 'Pop'
  | 'Rock'
  | 'Jazz'
  | 'DJ'
  | 'Podcast'
  | 'Vocal'
  | 'Live Sound';

export interface ChannelDSP {
  inputGainDb: number; // -24 to +24
  phaseInvert: boolean;
  hpfFreq: number; // 20 to 400 Hz
  lpfFreq: number; // 1000 to 20000 Hz
  eqLowGain: number; // -12 to +12 dB (100Hz shelf)
  eqMid1Freq: number; // 200 to 2000 Hz
  eqMid1Gain: number; // -12 to +12 dB
  eqMid1Q: number; // 0.5 to 6
  eqMid2Freq: number; // 1200 to 8000 Hz
  eqMid2Gain: number; // -12 to +12 dB
  eqMid2Q: number; // 0.5 to 6
  eqHighGain: number; // -12 to +12 dB (8kHz shelf)
  compEnabled: boolean;
  compThreshold: number; // -40 to 0 dB
  compRatio: number; // 1 to 20
  compAttack: number; // 0.001 to 0.2 s
  compRelease: number; // 0.02 to 1.0 s
  satDrive: number; // 0 to 1
  sendReverb: number; // 0 to 1
  sendDelay: number; // 0 to 1
  sendChorus: number; // 0 to 1
  pan: number; // -1 to 1
  volumeDb: number; // -60 to +6
  mute: boolean;
  solo: boolean;
  recordArm: boolean;
  eqBypass: boolean;
  vcaGroup: number; // 0 = none, 1-4
}

export interface AudioClip {
  id: string;
  name: string;
  sampleId?: SampleId;
  customAudioKey?: string; // in-memory registered custom buffer id
  startBar: number; // 0-indexed fractional bar
  lengthBars: number;
  gainDb: number;
  fadeInSec: number;
  fadeOutSec: number;
  pitchSemitones: number;
  color?: string;
  pattern?: number[]; // optional 16-step trigger hits inside the clip
  notes?: { step: number; midi: number; velocity: number }[];
}

export interface AutomationPoint {
  id: string;
  bar: number;
  value: number; // 0..1 linear gain multiplier (1 = 0dB, 0 = mute, up to 1.25)
}

export interface Track {
  id: string;
  name: string;
  type: TrackType;
  color: string;
  instrument?: InstrumentType;
  dsp: ChannelDSP;
  clips: AudioClip[];
  routing: string; // 'master' or bus id
  automationEnabled?: boolean;
  automationPoints?: AutomationPoint[];
}

export interface MasterDSP {
  lowGainDb: number;
  midGainDb: number;
  highGainDb: number;
  eq31Enabled: boolean;
  eq31Gains: number[]; // 31 bands, -12 to +12 dB
  compEnabled: boolean;
  compThresholdDb: number;
  compRatio: number;
  compAttack: number;
  compRelease: number;
  saturationDrive: number; // 0 to 1
  stereoWidth: number; // 0 to 2 (1 neutral)
  limiterEnabled: boolean;
  limiterCeilingDb: number; // -6 to 0
  masterGainDb: number; // -60 to +6
  reverbPreset: ReverbPreset;
  reverbMix: number;
  delayTimeMs: number;
  delayFeedback: number;
  delayMix: number;
  chorusRateHz: number;
  chorusDepth: number;
  chorusMix: number;
  bypassMastering: boolean;
}

export interface LiveSoundDSP {
  crossoverMode: '2-way' | '3-way' | '4-way';
  subFreq: number; // Hz
  lowMidFreq: number; // Hz
  midHighFreq: number; // Hz
  subGainDb: number;
  lowGainDb: number;
  midGainDb: number;
  highGainDb: number;
  subMute: boolean;
  lowMute: boolean;
  midMute: boolean;
  highMute: boolean;
  subDelayMs: number;
  lowDelayMs: number;
  midDelayMs: number;
  highDelayMs: number;
  subPolarityInvert: boolean;
  limiterThresholdDb: number;
  fohPreset: string;
  outputEqLow: number;
  outputEqMid: number;
  outputEqHigh: number;
}

export interface StepTrackRow {
  id: string;
  name: string;
  sampleId: SampleId;
  color: string;
  steps: number[]; // 0..1 velocity
  muted: boolean;
}

export interface MidiNote {
  id: string;
  pitch: number; // MIDI note 36..84
  startStep: number; // 0..15
  lengthSteps: number;
  velocity: number; // 0..1
}

export interface MixerSnapshot {
  id: string;
  name: string;
  savedAt: string;
  trackVolumes: Record<string, { volumeDb: number; pan: number; mute: boolean; solo: boolean }>;
  masterGainDb: number;
}

export interface ProjectMarker {
  id: string;
  label: string;
  bar: number;
  color: string;
}

export interface DawProject {
  id: string;
  name: string;
  genre: GenreId;
  bpm: number;
  timeSignature: [number, number];
  sampleRatePref: number;
  totalBars: number;
  loopEnabled: boolean;
  loopStartBar: number;
  loopEndBar: number;
  updatedAt: string;
  tracks: Track[];
  master: MasterDSP;
  liveSound: LiveSoundDSP;
  stepSequencer: StepTrackRow[];
  midiNotes: MidiNote[];
  markers: ProjectMarker[];
  snapshots: MixerSnapshot[];
  vcaGains: number[]; // 4 VCA groups (-24 to +6 dB)
  version: string;
}

export interface MeterLevels {
  peakL: number; // 0..1.5 linear
  peakR: number;
  rmsL: number;
  rmsR: number;
  lufsApprox: number; // dB
  truePeakDb: number;
  correlation: number; // -1 to +1
  clipCount: number;
  spectrumBands: number[]; // 8-band energy dB for AI & RTA
  compReductionDb: number;
}

export interface TrackMeterLevel {
  peak: number;
  rms: number;
  hold: number;
  clipped: boolean;
}

export interface AiAnalysisResult {
  summary: string;
  targetLoudness: string;
  detectedIssues: {
    category: string;
    severity: 'info' | 'caution' | 'critical' | string;
    finding: string;
    advice: string;
  }[];
  suggestedMasterDsp: {
    lowGainDb: number;
    midGainDb: number;
    highGainDb: number;
    compThresholdDb: number;
    compRatio: number;
    saturationDrive: number;
    stereoWidth: number;
    limiterCeilingDb: number;
    rationale: string;
  };
  quickActions: string[];
}

export interface RecordingTake {
  id: string;
  name: string;
  durationSec: number;
  createdAt: string;
  sampleRate: number;
  bitDepth: '16-bit' | '24-bit' | '32-bit float';
  customBufferKey: string;
  peaks: number[];
  selectedForComp: boolean;
}

export interface DJDeckState {
  label: string;
  trackName: string;
  bpm: number;
  baseBpm: number;
  playing: boolean;
  pitchPercent: number; // -16 to +16
  eqLow: number; // -24 to +6
  eqMid: number;
  eqHigh: number;
  filter: number; // -1 (LPF) to +1 (HPF)
  volume: number; // 0..1
  loopActive: boolean;
  loopBars: number;
  cuePoint: number;
  hotCues: (number | null)[];
  positionSec: number;
  durationSec: number;
  cueMonitor: boolean;
  bufferKey: string | null;
}

export interface StudioSettings {
  accentHex: string;
  accentName: string;
  latencyMode: 'low-latency' | 'balanced' | 'high-performance' | 'large-session';
  bufferSizeHint: number;
  uiScale: number;
  autosaveEnabled: boolean;
  metronomeEnabled: boolean;
  metronomeVolume: number;
  countInBars: number;
  defaultBitDepth: '16-bit' | '24-bit' | '32-bit float';
  operatorName: string;
  showTooltips: boolean;
}
