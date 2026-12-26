import type {
  ChannelDSP,
  DJDeckState,
  DawProject,
  InstrumentType,
  LiveSoundDSP,
  MasterDSP,
  MeterLevels,
  ReverbPreset,
  SampleId,
  Track,
  TrackMeterLevel,
} from '../types/daw';
import {
  EQ31_FREQUENCIES,
  SAMPLE_CATALOG,
  createSaturationCurve,
  dbToGain,
  encodeAudioBufferToWav,
  extractWaveformPeaks,
  gainToDb,
  generateImpulseResponse,
  synthesizeSampleBuffer,
  triggerSynthNote,
} from './sampleSynth';

interface ChannelNodes {
  input: GainNode;
  phase: GainNode;
  hpf: BiquadFilterNode;
  lpf: BiquadFilterNode;
  eqLow: BiquadFilterNode;
  eqMid1: BiquadFilterNode;
  eqMid2: BiquadFilterNode;
  eqHigh: BiquadFilterNode;
  comp: DynamicsCompressorNode;
  compMakeup: GainNode;
  vocalWarmth: BiquadFilterNode;
  vocalDeEsser: BiquadFilterNode;
  vocalExciter: BiquadFilterNode;
  vocalDoublerDelay: DelayNode;
  vocalDoublerWet: GainNode;
  saturator: WaveShaperNode;
  lastSatDrive: number;
  sendReverb: GainNode;
  sendDelay: GainNode;
  sendChorus: GainNode;
  panner: StereoPannerNode;
  fader: GainNode;
  analyser: AnalyserNode;
  timeData: Float32Array<ArrayBuffer>;
  hold: number;
  holdDecay: number;
  clipped: boolean;
}

interface DJDeckNodes {
  source: AudioBufferSourceNode | null;
  eqLow: BiquadFilterNode;
  eqMid: BiquadFilterNode;
  eqHigh: BiquadFilterNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  xfadeGain: GainNode;
  startedAtCtx: number;
  startOffset: number;
  playing: boolean;
  buffer: AudioBuffer | null;
}

function makeFloatBuffer(length: number): Float32Array<ArrayBuffer> {
  return new Float32Array(new ArrayBuffer(length * 4));
}

function makeByteBuffer(length: number): Uint8Array<ArrayBuffer> {
  return new Uint8Array(new ArrayBuffer(length));
}

export class BpaAudioEngine {
  private ctx: AudioContext | null = null;
  private sampleBuffers = new Map<SampleId, AudioBuffer>();
  private customBuffers = new Map<string, AudioBuffer>();
  private channelNodes = new Map<string, ChannelNodes>();

  // Master chain
  private masterInput: GainNode | null = null;
  private masterHpf: BiquadFilterNode | null = null;
  private masterDeMud: BiquadFilterNode | null = null;
  private masterAir: BiquadFilterNode | null = null;
  private clarityMode: 'studio' | 'flat' | 'vocal' | 'live' = 'studio';
  private masterEqLow: BiquadFilterNode | null = null;
  private masterEqMid: BiquadFilterNode | null = null;
  private masterEqHigh: BiquadFilterNode | null = null;
  private eq31Splitter: ChannelSplitterNode | null = null;
  private eq31Merger: ChannelMergerNode | null = null;
  private eq31FiltersL: BiquadFilterNode[] = [];
  private eq31FiltersR: BiquadFilterNode[] = [];
  private eq31TrimL: GainNode | null = null;
  private eq31TrimR: GainNode | null = null;
  private masterComp: DynamicsCompressorNode | null = null;
  private masterSaturator: WaveShaperNode | null = null;
  private lastMasterSatDrive = -1;
  private widthSplitter: ChannelSplitterNode | null = null;
  private widthMerger: ChannelMergerNode | null = null;
  private widthMidL: GainNode | null = null;
  private widthMidR: GainNode | null = null;
  private widthSideL: GainNode | null = null;
  private widthSideR: GainNode | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;
  private masterSplitter: ChannelSplitterNode | null = null;
  private analyserL: AnalyserNode | null = null;
  private analyserR: AnalyserNode | null = null;
  private masterTimeL: Float32Array<ArrayBuffer> = makeFloatBuffer(1024);
  private masterTimeR: Float32Array<ArrayBuffer> = makeFloatBuffer(1024);
  private masterFreqData: Uint8Array<ArrayBuffer> = makeByteBuffer(512);
  private clipCount = 0;

  // Aux FX Busses
  private reverbInput: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbReturn: GainNode | null = null;
  private currentReverbPreset: ReverbPreset = 'grand_hall';

  private delayInput: GainNode | null = null;
  private delayNodeL: DelayNode | null = null;
  private delayNodeR: DelayNode | null = null;
  private delayFeedbackL: GainNode | null = null;
  private delayFeedbackR: GainNode | null = null;
  private delayMerger: ChannelMergerNode | null = null;
  private delayReturn: GainNode | null = null;

  private chorusInput: GainNode | null = null;
  private chorusDelay: DelayNode | null = null;
  private chorusLfo: OscillatorNode | null = null;
  private chorusDepth: GainNode | null = null;
  private chorusReturn: GainNode | null = null;

  // Reference Track A/B
  private refSource: AudioBufferSourceNode | null = null;
  private refBuffer: AudioBuffer | null = null;
  private refGain: GainNode | null = null;
  private refActive = false;

  // DJ Decks
  private deckA: DJDeckNodes | null = null;
  private deckB: DJDeckNodes | null = null;
  private djCrossfader = 0; // -1 A, +1 B

  // Microphone recording
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micGain: GainNode | null = null;
  private micMonitorGain: GainNode | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private micTimeData: Float32Array<ArrayBuffer> = makeFloatBuffer(512);
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];

  // Test tone & Pink Noise RTA calibration generator
  private testOsc: OscillatorNode | null = null;
  private testGain: GainNode | null = null;
  private pinkNoiseSource: AudioBufferSourceNode | null = null;
  private pinkNoiseGain: GainNode | null = null;

  // Live External / YouTube / Soundcard / Streaming Broadcast Bus
  private extStream: MediaStream | null = null;
  private extSource: MediaStreamAudioSourceNode | null = null;
  private extGain: GainNode | null = null;
  private extEqLow: BiquadFilterNode | null = null;
  private extEqMid: BiquadFilterNode | null = null;
  private extEqHigh: BiquadFilterNode | null = null;
  private extComp: DynamicsCompressorNode | null = null;
  private extDuckGain: GainNode | null = null;
  private extSendReverb: GainNode | null = null;
  private extMonitorGain: GainNode | null = null;
  private extAnalyser: AnalyserNode | null = null;
  private extTimeData: Float32Array<ArrayBuffer> = makeFloatBuffer(512);

  // Live Master Broadcast Stream Recorder
  private masterStreamDest: MediaStreamAudioDestinationNode | null = null;
  private liveMasterRecorder: MediaRecorder | null = null;
  private liveMasterChunks: Blob[] = [];

  // Transport state
  private isPlaying = false;
  private schedulerTimer: number | null = null;
  private currentStep = 0; // 16th-note index
  private totalSteps = 128; // 8 bars * 16 steps default
  private nextStepTime = 0;
  private projectRef: DawProject | null = null;
  private stepCallback: ((step: number, barPos: number) => void) | null = null;
  private metronomeEnabled = false;
  private metronomeVolume = 0.25;
  private dropoutCount = 0;
  private lastTickTime = 0;
  private currentContextLatencyMs = 0;

  // Live Sound DLMS 4-Way & Power Amplifier Rack DSP Nodes
  private liveSubFilter: BiquadFilterNode | null = null;
  private liveEqLow: BiquadFilterNode | null = null;
  private liveEqMid: BiquadFilterNode | null = null;
  private liveEqHigh: BiquadFilterNode | null = null;
  private dlmsPeqFilters: BiquadFilterNode[] = [];
  private liveSubPolGain: GainNode | null = null;
  private liveAmpMasterGain: GainNode | null = null;
  private liveAmpLimiter: DynamicsCompressorNode | null = null;

  public ensureContext(latencyHint: AudioContextLatencyCategory = 'interactive'): AudioContext {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx({ latencyHint });
    this.currentContextLatencyMs = ((this.ctx.baseLatency || 0.01) + (this.ctx.outputLatency || 0.015)) * 1000;

    this.buildMasterChain(this.ctx);
    this.buildAuxFx(this.ctx);
    this.buildDJDecks(this.ctx);
    this.preloadSamples(this.ctx);

    if (this.projectRef) {
      this.syncProjectGraph(this.projectRef);
    }

    return this.ctx;
  }

  public getContextState(): string {
    return this.ctx ? this.ctx.state : 'idle';
  }

  public getSampleRate(): number {
    return this.ctx ? this.ctx.sampleRate : 48000;
  }

  public getLatencyMs(): number {
    if (!this.ctx) return 0;
    const base = (this.ctx.baseLatency || 0) * 1000;
    const out = (this.ctx.outputLatency || 0) * 1000;
    return base + out > 0 ? base + out : this.currentContextLatencyMs || 10.6;
  }

  public getDropoutCount(): number {
    return this.dropoutCount;
  }

  public resetClipCounter(): void {
    this.clipCount = 0;
    this.channelNodes.forEach((ch) => {
      ch.clipped = false;
      ch.hold = 0;
    });
  }

  private preloadSamples(ctx: AudioContext) {
    if (this.sampleBuffers.size > 0) return;
    for (const meta of SAMPLE_CATALOG) {
      this.sampleBuffers.set(meta.id, synthesizeSampleBuffer(ctx, meta.id));
    }
  }

  private buildMasterChain(ctx: AudioContext) {
    // -4.8 dB studio analog summing bus headroom so full mixes NEVER clip or sound "sember"
    this.masterInput = ctx.createGain();
    this.masterInput.gain.value = 0.58;

    this.masterHpf = ctx.createBiquadFilter();
    this.masterHpf.type = 'highpass';
    this.masterHpf.frequency.value = 28;
    this.masterHpf.Q.value = 0.707;

    this.masterDeMud = ctx.createBiquadFilter();
    this.masterDeMud.type = 'peaking';
    this.masterDeMud.frequency.value = 290;
    this.masterDeMud.Q.value = 1.3;
    this.masterDeMud.gain.value = -0.8;

    this.masterAir = ctx.createBiquadFilter();
    this.masterAir.type = 'highshelf';
    this.masterAir.frequency.value = 11000;
    this.masterAir.gain.value = 0.7;

    this.masterEqLow = ctx.createBiquadFilter();
    this.masterEqLow.type = 'lowshelf';
    this.masterEqLow.frequency.value = 100;

    this.masterEqMid = ctx.createBiquadFilter();
    this.masterEqMid.type = 'peaking';
    this.masterEqMid.frequency.value = 1200;
    this.masterEqMid.Q.value = 1.0;

    this.masterEqHigh = ctx.createBiquadFilter();
    this.masterEqHigh.type = 'highshelf';
    this.masterEqHigh.frequency.value = 7500;

    // Independent Dual-Channel (Left A & Right B) 31-Band Graphic EQ
    this.eq31Splitter = ctx.createChannelSplitter(2);
    this.eq31Merger = ctx.createChannelMerger(2);
    this.eq31TrimL = ctx.createGain();
    this.eq31TrimR = ctx.createGain();
    this.eq31FiltersL = EQ31_FREQUENCIES.map((freq) => {
      const f = ctx.createBiquadFilter();
      f.type = 'peaking';
      f.frequency.value = freq;
      f.Q.value = 4.2;
      f.gain.value = 0;
      return f;
    });
    this.eq31FiltersR = EQ31_FREQUENCIES.map((freq) => {
      const f = ctx.createBiquadFilter();
      f.type = 'peaking';
      f.frequency.value = freq;
      f.Q.value = 4.2;
      f.gain.value = 0;
      return f;
    });

    // Live Sound DLMS 4-Way + Power Amplifier Stage
    this.liveSubFilter = ctx.createBiquadFilter();
    this.liveSubFilter.type = 'lowshelf';
    this.liveSubFilter.frequency.value = 85;
    this.liveEqLow = ctx.createBiquadFilter();
    this.liveEqLow.type = 'peaking';
    this.liveEqLow.frequency.value = 250;
    this.liveEqLow.Q.value = 0.85;
    this.liveEqMid = ctx.createBiquadFilter();
    this.liveEqMid.type = 'peaking';
    this.liveEqMid.frequency.value = 1400;
    this.liveEqMid.Q.value = 0.85;
    this.liveEqHigh = ctx.createBiquadFilter();
    this.liveEqHigh.type = 'highshelf';
    this.liveEqHigh.frequency.value = 4800;

    // 6-Band DLMS Parametric Output EQ
    const defaultPeqFreqs = [63, 160, 400, 1200, 3800, 10500];
    this.dlmsPeqFilters = defaultPeqFreqs.map((freq) => {
      const f = ctx.createBiquadFilter();
      f.type = 'peaking';
      f.frequency.value = freq;
      f.Q.value = 1.4;
      f.gain.value = 0;
      return f;
    });

    this.liveSubPolGain = ctx.createGain();
    this.liveSubPolGain.gain.value = 1;
    this.liveAmpMasterGain = ctx.createGain();
    this.liveAmpMasterGain.gain.value = 1;
    this.liveAmpLimiter = ctx.createDynamicsCompressor();
    this.liveAmpLimiter.threshold.value = -1.5;
    this.liveAmpLimiter.knee.value = 3;
    this.liveAmpLimiter.ratio.value = 16;
    this.liveAmpLimiter.attack.value = 0.002;
    this.liveAmpLimiter.release.value = 0.14;

    this.masterComp = ctx.createDynamicsCompressor();
    this.masterComp.threshold.value = -16;
    this.masterComp.ratio.value = 2.0;
    this.masterComp.knee.value = 14;
    this.masterComp.attack.value = 0.025;
    this.masterComp.release.value = 0.22;

    this.masterSaturator = ctx.createWaveShaper();
    this.masterSaturator.curve = createSaturationCurve(0);
    this.lastMasterSatDrive = 0;
    this.masterSaturator.oversample = '4x';

    // Mid/Side Stereo Width Matrix
    this.widthSplitter = ctx.createChannelSplitter(2);
    this.widthMerger = ctx.createChannelMerger(2);
    this.widthMidL = ctx.createGain();
    this.widthMidR = ctx.createGain();
    this.widthSideL = ctx.createGain();
    this.widthSideR = ctx.createGain();
    this.widthMidL.gain.value = 1;
    this.widthMidR.gain.value = 1;
    this.widthSideL.gain.value = 0;
    this.widthSideR.gain.value = 0;

    this.masterLimiter = ctx.createDynamicsCompressor();
    this.masterLimiter.threshold.value = -1.0;
    this.masterLimiter.knee.value = 3.0;
    this.masterLimiter.ratio.value = 18;
    this.masterLimiter.attack.value = 0.001;
    this.masterLimiter.release.value = 0.12;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 1;

    this.masterAnalyser = ctx.createAnalyser();
    this.masterAnalyser.fftSize = 1024;
    this.masterAnalyser.smoothingTimeConstant = 0.78;
    this.masterFreqData = makeByteBuffer(this.masterAnalyser.frequencyBinCount);

    this.masterSplitter = ctx.createChannelSplitter(2);
    this.analyserL = ctx.createAnalyser();
    this.analyserR = ctx.createAnalyser();
    this.analyserL.fftSize = 1024;
    this.analyserR.fftSize = 1024;
    this.masterTimeL = makeFloatBuffer(this.analyserL.fftSize);
    this.masterTimeR = makeFloatBuffer(this.analyserR.fftSize);

    // Connect chain with sub-rumble HPF & studio clarity stage
    this.masterInput.connect(this.masterHpf);
    this.masterHpf.connect(this.masterDeMud);
    this.masterDeMud.connect(this.masterAir);
    this.masterAir.connect(this.masterEqLow);
    this.masterEqLow.connect(this.masterEqMid);
    this.masterEqMid.connect(this.masterEqHigh);
    this.applyClarityMode(this.clarityMode);

    // Dual-Channel Split 31-Band Graphic EQ (Left = Channel A, Right = Channel B)
    this.masterEqHigh.connect(this.eq31Splitter);
    let tailL: AudioNode = this.eq31FiltersL[0];
    this.eq31Splitter.connect(tailL, 0);
    for (let i = 1; i < this.eq31FiltersL.length; i++) {
      tailL.connect(this.eq31FiltersL[i]);
      tailL = this.eq31FiltersL[i];
    }
    tailL.connect(this.eq31TrimL);
    this.eq31TrimL.connect(this.eq31Merger, 0, 0);

    let tailR: AudioNode = this.eq31FiltersR[0];
    this.eq31Splitter.connect(tailR, 1);
    for (let i = 1; i < this.eq31FiltersR.length; i++) {
      tailR.connect(this.eq31FiltersR[i]);
      tailR = this.eq31FiltersR[i];
    }
    tailR.connect(this.eq31TrimR);
    this.eq31TrimR.connect(this.eq31Merger, 0, 1);

    // DLMS + 6-Band PEQ + Power Amp Stage
    this.eq31Merger.connect(this.liveSubFilter);
    this.liveSubFilter.connect(this.liveEqLow);
    this.liveEqLow.connect(this.liveEqMid);
    this.liveEqMid.connect(this.liveEqHigh);
    let dlmsTail: AudioNode = this.liveEqHigh;
    for (const peq of this.dlmsPeqFilters) {
      dlmsTail.connect(peq);
      dlmsTail = peq;
    }
    dlmsTail.connect(this.liveSubPolGain);
    this.liveSubPolGain.connect(this.liveAmpMasterGain);
    this.liveAmpMasterGain.connect(this.liveAmpLimiter);

    this.liveAmpLimiter.connect(this.masterComp);
    this.masterComp.connect(this.masterSaturator);
    this.masterSaturator.connect(this.widthSplitter);

    // Crossfeed stereo width routing
    this.widthSplitter.connect(this.widthMidL, 0);
    this.widthSplitter.connect(this.widthSideR, 0);
    this.widthSplitter.connect(this.widthMidR, 1);
    this.widthSplitter.connect(this.widthSideL, 1);

    this.widthMidL.connect(this.widthMerger, 0, 0);
    this.widthSideL.connect(this.widthMerger, 0, 0);
    this.widthMidR.connect(this.widthMerger, 0, 1);
    this.widthSideR.connect(this.widthMerger, 0, 1);

    this.widthMerger.connect(this.masterLimiter);
    this.masterLimiter.connect(this.masterGain);
    this.masterGain.connect(this.masterAnalyser);
    this.masterGain.connect(this.masterSplitter);
    this.masterSplitter.connect(this.analyserL, 0);
    this.masterSplitter.connect(this.analyserR, 1);
    this.masterGain.connect(ctx.destination);

    // Reference track bypasses master DSP directly to destination
    this.refGain = ctx.createGain();
    this.refGain.gain.value = 0;
    this.refGain.connect(ctx.destination);
  }

  private buildAuxFx(ctx: AudioContext) {
    if (!this.masterInput) return;

    // Convolver Reverb with 220 Hz Abbey-Road style HPF so reverb stays sparkling without mud
    this.reverbInput = ctx.createGain();
    const reverbHpf = ctx.createBiquadFilter();
    reverbHpf.type = 'highpass';
    reverbHpf.frequency.value = 220;
    reverbHpf.Q.value = 0.7;
    this.reverbConvolver = ctx.createConvolver();
    this.reverbConvolver.buffer = generateImpulseResponse(ctx, 'grand_hall');
    this.reverbReturn = ctx.createGain();
    this.reverbReturn.gain.value = 0.24;
    this.reverbInput.connect(reverbHpf);
    reverbHpf.connect(this.reverbConvolver);
    this.reverbConvolver.connect(this.reverbReturn);
    this.reverbReturn.connect(this.masterInput);

    // Stereo Ping-Pong Delay with analog band-limit filters (180 Hz - 4.8 kHz)
    this.delayInput = ctx.createGain();
    const delayHpf = ctx.createBiquadFilter();
    delayHpf.type = 'highpass';
    delayHpf.frequency.value = 180;
    const delayLpf = ctx.createBiquadFilter();
    delayLpf.type = 'lowpass';
    delayLpf.frequency.value = 4800;
    this.delayNodeL = ctx.createDelay(2.0);
    this.delayNodeR = ctx.createDelay(2.0);
    this.delayNodeL.delayTime.value = 0.375;
    this.delayNodeR.delayTime.value = 0.25;
    this.delayFeedbackL = ctx.createGain();
    this.delayFeedbackR = ctx.createGain();
    this.delayFeedbackL.gain.value = 0.34;
    this.delayFeedbackR.gain.value = 0.34;
    this.delayMerger = ctx.createChannelMerger(2);
    this.delayReturn = ctx.createGain();
    this.delayReturn.gain.value = 0.16;

    this.delayInput.connect(delayHpf);
    delayHpf.connect(delayLpf);
    delayLpf.connect(this.delayNodeL);
    this.delayNodeL.connect(this.delayFeedbackL);
    this.delayFeedbackL.connect(this.delayNodeR);
    this.delayNodeR.connect(this.delayFeedbackR);
    this.delayFeedbackR.connect(this.delayNodeL);
    this.delayNodeL.connect(this.delayMerger, 0, 0);
    this.delayNodeR.connect(this.delayMerger, 0, 1);
    this.delayMerger.connect(this.delayReturn);
    this.delayReturn.connect(this.masterInput);

    // Stereo Chorus
    this.chorusInput = ctx.createGain();
    this.chorusDelay = ctx.createDelay(0.1);
    this.chorusDelay.delayTime.value = 0.022;
    this.chorusLfo = ctx.createOscillator();
    this.chorusLfo.type = 'sine';
    this.chorusLfo.frequency.value = 1.15;
    this.chorusDepth = ctx.createGain();
    this.chorusDepth.gain.value = 0.004;
    this.chorusReturn = ctx.createGain();
    this.chorusReturn.gain.value = 0.12;

    this.chorusLfo.connect(this.chorusDepth);
    this.chorusDepth.connect(this.chorusDelay.delayTime);
    this.chorusInput.connect(this.chorusDelay);
    this.chorusDelay.connect(this.chorusReturn);
    this.chorusReturn.connect(this.masterInput);
    this.chorusLfo.start();
  }

  private buildDJDecks(ctx: AudioContext) {
    const makeDeck = (): DJDeckNodes => {
      const eqLow = ctx.createBiquadFilter();
      eqLow.type = 'lowshelf';
      eqLow.frequency.value = 220;
      const eqMid = ctx.createBiquadFilter();
      eqMid.type = 'peaking';
      eqMid.frequency.value = 1000;
      eqMid.Q.value = 0.85;
      const eqHigh = ctx.createBiquadFilter();
      eqHigh.type = 'highshelf';
      eqHigh.frequency.value = 3500;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 20000;
      const gain = ctx.createGain();
      gain.gain.value = 0.85;
      const xfadeGain = ctx.createGain();
      xfadeGain.gain.value = 0.7;

      eqLow.connect(eqMid);
      eqMid.connect(eqHigh);
      eqHigh.connect(filter);
      filter.connect(gain);
      gain.connect(xfadeGain);
      xfadeGain.connect(this.masterInput || ctx.destination);

      return {
        source: null,
        eqLow,
        eqMid,
        eqHigh,
        filter,
        gain,
        xfadeGain,
        startedAtCtx: 0,
        startOffset: 0,
        playing: false,
        buffer: null,
      };
    };

    this.deckA = makeDeck();
    this.deckB = makeDeck();
    this.setDJCrossfader(0);
  }

  private ensureChannelNode(trackId: string): ChannelNodes | null {
    if (!this.ctx || !this.masterInput || !this.reverbInput || !this.delayInput || !this.chorusInput) {
      return null;
    }
    const existing = this.channelNodes.get(trackId);
    if (existing) return existing;

    const ctx = this.ctx;
    const input = ctx.createGain();
    const phase = ctx.createGain();
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 30;
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 19500;
    const eqLow = ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 100;
    const eqMid1 = ctx.createBiquadFilter();
    eqMid1.type = 'peaking';
    eqMid1.frequency.value = 450;
    eqMid1.Q.value = 1.2;
    const eqMid2 = ctx.createBiquadFilter();
    eqMid2.type = 'peaking';
    eqMid2.frequency.value = 2800;
    eqMid2.Q.value = 1.4;
    const eqHigh = ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 8000;
    const comp = ctx.createDynamicsCompressor();
    const compMakeup = ctx.createGain();
    compMakeup.gain.value = 1;

    // Dedicated Vocal FX Stage (Warmth, De-Esser, Exciter Air, ADT Stereo Doubler)
    const vocalWarmth = ctx.createBiquadFilter();
    vocalWarmth.type = 'peaking';
    vocalWarmth.frequency.value = 210;
    vocalWarmth.Q.value = 1.1;
    vocalWarmth.gain.value = 0;

    const vocalDeEsser = ctx.createBiquadFilter();
    vocalDeEsser.type = 'peaking';
    vocalDeEsser.frequency.value = 6500;
    vocalDeEsser.Q.value = 3.2;
    vocalDeEsser.gain.value = 0;

    const vocalExciter = ctx.createBiquadFilter();
    vocalExciter.type = 'highshelf';
    vocalExciter.frequency.value = 10500;
    vocalExciter.gain.value = 0;

    const vocalDoublerDelay = ctx.createDelay(0.1);
    vocalDoublerDelay.delayTime.value = 0.019;
    const vocalDoublerWet = ctx.createGain();
    vocalDoublerWet.gain.value = 0;

    const saturator = ctx.createWaveShaper();
    saturator.curve = createSaturationCurve(0);
    const sendReverb = ctx.createGain();
    const sendDelay = ctx.createGain();
    const sendChorus = ctx.createGain();
    const panner = ctx.createStereoPanner();
    const fader = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;

    input.connect(phase);
    phase.connect(hpf);
    hpf.connect(lpf);
    lpf.connect(eqLow);
    eqLow.connect(eqMid1);
    eqMid1.connect(eqMid2);
    eqMid2.connect(eqHigh);
    eqHigh.connect(comp);
    comp.connect(compMakeup);
    compMakeup.connect(vocalWarmth);
    vocalWarmth.connect(vocalDeEsser);
    vocalDeEsser.connect(vocalExciter);
    vocalExciter.connect(saturator);
    // Parallel ADT vocal doubler branch
    vocalExciter.connect(vocalDoublerDelay);
    vocalDoublerDelay.connect(vocalDoublerWet);
    vocalDoublerWet.connect(saturator);

    saturator.connect(panner);
    panner.connect(fader);
    fader.connect(analyser);
    fader.connect(this.masterInput);

    // Aux sends post-fader
    fader.connect(sendReverb);
    sendReverb.connect(this.reverbInput);
    fader.connect(sendDelay);
    sendDelay.connect(this.delayInput);
    fader.connect(sendChorus);
    sendChorus.connect(this.chorusInput);

    const nodes: ChannelNodes = {
      input,
      phase,
      hpf,
      lpf,
      eqLow,
      eqMid1,
      eqMid2,
      eqHigh,
      comp,
      compMakeup,
      vocalWarmth,
      vocalDeEsser,
      vocalExciter,
      vocalDoublerDelay,
      vocalDoublerWet,
      saturator,
      lastSatDrive: 0,
      sendReverb,
      sendDelay,
      sendChorus,
      panner,
      fader,
      analyser,
      timeData: makeFloatBuffer(analyser.fftSize),
      hold: 0,
      holdDecay: 0,
      clipped: false,
    };
    this.channelNodes.set(trackId, nodes);
    return nodes;
  }

  public syncProjectGraph(project: DawProject) {
    this.projectRef = project;
    if (!this.ctx) return;

    const anySolo = project.tracks.some((t) => t.dsp.solo);
    for (const track of project.tracks) {
      const nodes = this.ensureChannelNode(track.id);
      if (!nodes) continue;
      this.applyChannelDsp(nodes, track.dsp, anySolo, project.vcaGains);
    }

    this.applyMasterDsp(project.master);
    this.applyLiveSoundDsp(project.liveSound);
    this.totalSteps = Math.max(16, project.totalBars * 16);
  }

  private applyChannelDsp(nodes: ChannelNodes, dsp: ChannelDSP, anySolo: boolean, vcaGains: number[]) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    nodes.input.gain.setTargetAtTime(dbToGain(dsp.inputGainDb), now, 0.015);
    nodes.phase.gain.setTargetAtTime(dsp.phaseInvert ? -1 : 1, now, 0.01);
    nodes.hpf.frequency.setTargetAtTime(Math.max(20, Math.min(2000, dsp.hpfFreq)), now, 0.02);
    nodes.lpf.frequency.setTargetAtTime(Math.max(800, Math.min(20000, dsp.lpfFreq)), now, 0.02);

    if (dsp.eqBypass) {
      nodes.eqLow.gain.setTargetAtTime(0, now, 0.02);
      nodes.eqMid1.gain.setTargetAtTime(0, now, 0.02);
      nodes.eqMid2.gain.setTargetAtTime(0, now, 0.02);
      nodes.eqHigh.gain.setTargetAtTime(0, now, 0.02);
    } else {
      nodes.eqLow.gain.setTargetAtTime(dsp.eqLowGain, now, 0.02);
      nodes.eqMid1.frequency.setTargetAtTime(dsp.eqMid1Freq, now, 0.02);
      nodes.eqMid1.gain.setTargetAtTime(dsp.eqMid1Gain, now, 0.02);
      nodes.eqMid1.Q.setTargetAtTime(dsp.eqMid1Q, now, 0.02);
      nodes.eqMid2.frequency.setTargetAtTime(dsp.eqMid2Freq, now, 0.02);
      nodes.eqMid2.gain.setTargetAtTime(dsp.eqMid2Gain, now, 0.02);
      nodes.eqMid2.Q.setTargetAtTime(dsp.eqMid2Q, now, 0.02);
      nodes.eqHigh.gain.setTargetAtTime(dsp.eqHighGain, now, 0.02);
    }

    if (dsp.compEnabled) {
      nodes.comp.threshold.setTargetAtTime(dsp.compThreshold, now, 0.02);
      nodes.comp.ratio.setTargetAtTime(Math.max(1, dsp.compRatio), now, 0.02);
      nodes.comp.attack.setTargetAtTime(Math.max(0.001, dsp.compAttack), now, 0.02);
      nodes.comp.release.setTargetAtTime(Math.max(0.01, dsp.compRelease), now, 0.02);
      nodes.compMakeup.gain.setTargetAtTime(dbToGain(dsp.compMakeupDb ?? 0), now, 0.02);
    } else {
      nodes.comp.threshold.setTargetAtTime(0, now, 0.02);
      nodes.comp.ratio.setTargetAtTime(1, now, 0.02);
      nodes.compMakeup.gain.setTargetAtTime(1, now, 0.02);
    }

    // Dedicated Vocal FX Chain (independent from track EQ & Mixer sends)
    if (dsp.vocalFxEnabled) {
      const warmthDb = (dsp.vocalWarmth ?? 0) * 4.5;
      const deEssDb = -(dsp.vocalDeEsser ?? 0) * 9.5;
      const exciterDb = (dsp.vocalExciter ?? 0) * 6.0;
      const doublerWet = (dsp.vocalDoubler ?? 0) * 0.42;
      const pitchDelayOffset = ((dsp.vocalPitchCents ?? 0) / 100) * 0.008;
      nodes.vocalWarmth.gain.setTargetAtTime(warmthDb, now, 0.02);
      nodes.vocalDeEsser.gain.setTargetAtTime(deEssDb, now, 0.02);
      nodes.vocalExciter.gain.setTargetAtTime(exciterDb, now, 0.02);
      nodes.vocalDoublerDelay.delayTime.setTargetAtTime(Math.max(0.008, 0.019 + pitchDelayOffset), now, 0.025);
      nodes.vocalDoublerWet.gain.setTargetAtTime(doublerWet, now, 0.02);
    } else {
      nodes.vocalWarmth.gain.setTargetAtTime(0, now, 0.02);
      nodes.vocalDeEsser.gain.setTargetAtTime(0, now, 0.02);
      nodes.vocalExciter.gain.setTargetAtTime(0, now, 0.02);
      nodes.vocalDoublerWet.gain.setTargetAtTime(0, now, 0.02);
    }

    if (Math.abs(nodes.lastSatDrive - dsp.satDrive) > 0.004) {
      nodes.saturator.curve = createSaturationCurve(dsp.satDrive);
      nodes.lastSatDrive = dsp.satDrive;
    }
    nodes.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, dsp.pan)), now, 0.015);
    const vocalRevBoost = dsp.vocalFxEnabled ? (dsp.vocalReverbMix ?? 0) * 0.55 : 0;
    const vocalEchoBoost = dsp.vocalFxEnabled ? (dsp.vocalEchoMix ?? 0) * 0.55 : 0;
    nodes.sendReverb.gain.setTargetAtTime(Math.min(1, dsp.sendReverb + vocalRevBoost), now, 0.02);
    nodes.sendDelay.gain.setTargetAtTime(Math.min(1, dsp.sendDelay + vocalEchoBoost), now, 0.02);
    nodes.sendChorus.gain.setTargetAtTime(dsp.sendChorus, now, 0.02);

    const mutedBySolo = anySolo && !dsp.solo;
    const isAudible = !dsp.mute && !mutedBySolo;
    const vcaDb = dsp.vcaGroup > 0 ? vcaGains[dsp.vcaGroup - 1] ?? 0 : 0;
    const finalGain = isAudible ? dbToGain(dsp.volumeDb + vcaDb) : 0;
    nodes.fader.gain.setTargetAtTime(finalGain, now, 0.015);
  }

  public applyMasterDsp(master: MasterDSP) {
    if (!this.ctx || !this.masterEqLow || !this.masterEqMid || !this.masterEqHigh || !this.masterComp || !this.masterSaturator || !this.masterLimiter || !this.masterGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const bypass = master.bypassMastering;

    this.masterEqLow.gain.setTargetAtTime(bypass ? 0 : master.lowGainDb, now, 0.02);
    this.masterEqMid.gain.setTargetAtTime(bypass ? 0 : master.midGainDb, now, 0.02);
    this.masterEqHigh.gain.setTargetAtTime(bypass ? 0 : master.highGainDb, now, 0.02);

    // True Independent Channel A (Left) & Channel B (Right) 31-Band Graphic EQ
    const gainsA = master.eq31Gains;
    const gainsB = master.eq31Linked ? master.eq31Gains : (master.eq31GainsB ?? Array(31).fill(0));
    this.eq31FiltersL.forEach((f, idx) => {
      const g = !bypass && master.eq31Enabled ? gainsA[idx] ?? 0 : 0;
      f.gain.setTargetAtTime(g, now, 0.025);
    });
    this.eq31FiltersR.forEach((f, idx) => {
      const g = !bypass && master.eq31Enabled ? gainsB[idx] ?? 0 : 0;
      f.gain.setTargetAtTime(g, now, 0.025);
    });
    const trimA = !bypass && master.eq31Enabled ? dbToGain(master.eq31LevelA ?? 0) : 1;
    const trimB = !bypass && master.eq31Enabled ? dbToGain(master.eq31Linked ? (master.eq31LevelA ?? 0) : (master.eq31LevelB ?? 0)) : 1;
    this.eq31TrimL?.gain.setTargetAtTime(trimA, now, 0.025);
    this.eq31TrimR?.gain.setTargetAtTime(trimB, now, 0.025);

    if (!bypass && master.compEnabled) {
      this.masterComp.threshold.setTargetAtTime(master.compThresholdDb, now, 0.02);
      this.masterComp.ratio.setTargetAtTime(Math.max(1, master.compRatio), now, 0.02);
      this.masterComp.attack.setTargetAtTime(Math.max(0.001, master.compAttack), now, 0.02);
      this.masterComp.release.setTargetAtTime(Math.max(0.02, master.compRelease), now, 0.02);
    } else {
      this.masterComp.threshold.setTargetAtTime(0, now, 0.02);
      this.masterComp.ratio.setTargetAtTime(1, now, 0.02);
    }

    const nextMasterSat = bypass ? 0 : master.saturationDrive;
    if (Math.abs(this.lastMasterSatDrive - nextMasterSat) > 0.004) {
      this.masterSaturator.curve = createSaturationCurve(nextMasterSat);
      this.lastMasterSatDrive = nextMasterSat;
    }

    // Stereo width M/S crossfeed matrix clamped safely to [0, 1.8]
    const w = bypass ? 1 : Math.max(0, Math.min(1.8, master.stereoWidth));
    const same = 0.5 + 0.5 * w;
    const cross = 0.5 - 0.5 * w;
    this.widthMidL?.gain.setTargetAtTime(same, now, 0.02);
    this.widthMidR?.gain.setTargetAtTime(same, now, 0.02);
    this.widthSideL?.gain.setTargetAtTime(cross, now, 0.02);
    this.widthSideR?.gain.setTargetAtTime(cross, now, 0.02);

    if (!bypass && master.limiterEnabled) {
      this.masterLimiter.threshold.setTargetAtTime(master.limiterCeilingDb, now, 0.01);
      this.masterLimiter.ratio.setTargetAtTime(18, now, 0.01);
    } else {
      this.masterLimiter.threshold.setTargetAtTime(-0.5, now, 0.01);
      this.masterLimiter.ratio.setTargetAtTime(12, now, 0.01);
    }

    this.masterGain.gain.setTargetAtTime(dbToGain(master.masterGainDb), now, 0.015);

    // Reverb IR update if preset changed
    if (this.reverbConvolver && master.reverbPreset !== this.currentReverbPreset) {
      this.currentReverbPreset = master.reverbPreset;
      this.reverbConvolver.buffer = generateImpulseResponse(this.ctx, master.reverbPreset);
    }
    this.reverbReturn?.gain.setTargetAtTime(master.reverbMix, now, 0.02);
    this.delayNodeL?.delayTime.setTargetAtTime(Math.max(0.04, master.delayTimeMs / 1000), now, 0.03);
    this.delayNodeR?.delayTime.setTargetAtTime(Math.max(0.04, (master.delayTimeMs * 0.75) / 1000), now, 0.03);
    this.delayFeedbackL?.gain.setTargetAtTime(Math.min(0.85, master.delayFeedback), now, 0.02);
    this.delayFeedbackR?.gain.setTargetAtTime(Math.min(0.85, master.delayFeedback), now, 0.02);
    this.delayReturn?.gain.setTargetAtTime(master.delayMix, now, 0.02);
    this.chorusLfo?.frequency.setTargetAtTime(Math.max(0.1, master.chorusRateHz), now, 0.02);
    this.chorusDepth?.gain.setTargetAtTime(master.chorusDepth * 0.008, now, 0.02);
    this.chorusReturn?.gain.setTargetAtTime(master.chorusMix, now, 0.02);
  }

  public applyLiveSoundDsp(live: LiveSoundDSP) {
    if (!this.ctx || !this.liveSubFilter || !this.liveEqLow || !this.liveEqMid || !this.liveEqHigh || !this.liveAmpMasterGain || !this.liveSubPolGain || !this.liveAmpLimiter) return;
    const now = this.ctx.currentTime;

    const dlmsUnitPower = live.dlmsUnitPower ?? true;
    const ampPowerOn = live.ampPowerOn ?? true;
    const preampPowerOn = live.preampPowerOn ?? true;
    const ampLimiterOn = live.ampLimiterOn ?? true;
    const subMuted = live.subMute || Boolean(live.ampSubMute) || live.speakerSubActive === false;
    const lowMuted = live.lowMute || Boolean(live.ampLowMute) || live.speakerTopActive === false;
    const midMuted = live.midMute || Boolean(live.ampMidMute) || live.speakerTopActive === false;
    const highMuted = live.highMute || Boolean(live.ampHighMute) || live.speakerTopActive === false;
    const allMuted = subMuted && lowMuted && midMuted && highMuted;

    // Master Preamp + DLMS + Power Amplifier + Speaker Cabinet trim & power switches
    const preGainDb = (live.preampGainDb ?? 0) * 0.45 + (live.preampPad20db ? -12 : 0);
    const cabGainDb = (live.speakerCabLevelDb ?? 0) * 0.5;
    const totalTrimGain = dbToGain(Math.max(-24, Math.min(6, preGainDb + cabGainDb)));
    const poweredOn = dlmsUnitPower && ampPowerOn && preampPowerOn && !allMuted;
    this.liveAmpMasterGain.gain.setTargetAtTime(poweredOn ? totalTrimGain : 0, now, 0.025);
    const phaseSign = (live.subPolarityInvert ? -1 : 1) * (live.preampPhaseInvert ? -1 : 1);
    this.liveSubPolGain.gain.setTargetAtTime(phaseSign, now, 0.015);

    // Speaker Cabinet Acoustic Voicing offsets (Line Array / Studio Monitor / Stage Wedge / 4x12 Guitar Cab)
    const cab = live.speakerCabModel ?? 'line_array_18';
    const cabSubOff = cab === 'line_array_18' ? 1.4 : cab === 'guitar_4x12' ? -2.2 : cab === 'stage_wedge_15' ? -1.2 : 0;
    const cabMidOff = cab === 'guitar_4x12' ? 2.2 : cab === 'stage_wedge_15' ? 1.5 : 0;
    const cabHighOff = cab === 'guitar_4x12' ? -3.0 : cab === 'studio_monitor_8' ? 0.6 : cab === 'line_array_18' ? 1.0 : 0.4;
    const hpfSubCut = live.preampHpf80 ? -5.0 : 0;
    const tubeWarmthBoost = (live.preampTubeDrive ?? 0) * 1.8;

    // 4-Way DLMS Crossover Frequencies + Combined DLMS, Power Amp, Tube Preamp & Speaker Cabinet Gains
    const bridgeBoost = live.ampSubBridge ? 1.5 : 0;
    const slopeQ = live.dlmsFilterSlope === 'BW-24' ? 1.0 : live.dlmsFilterSlope === 'BES-18' ? 0.65 : live.dlmsFilterSlope === 'LR-12' ? 0.72 : 0.85;
    const subDb = subMuted ? -18 : Math.max(-18, Math.min(8, live.subGainDb * 0.55 + (live.ampSubGainDb ?? 0) * 0.5 + live.outputEqLow * 0.5 + bridgeBoost + cabSubOff + hpfSubCut + tubeWarmthBoost * 0.5));
    const lowDb = lowMuted ? -16 : Math.max(-16, Math.min(6, live.lowGainDb * 0.55 + (live.ampLowGainDb ?? 0) * 0.5 + tubeWarmthBoost * 0.4));
    const midDb = midMuted ? -16 : Math.max(-16, Math.min(6, live.midGainDb * 0.55 + (live.ampMidGainDb ?? 0) * 0.5 + live.outputEqMid * 0.6 + cabMidOff));
    const highDb = highMuted ? -18 : Math.max(-18, Math.min(8, live.highGainDb * 0.55 + (live.ampHighGainDb ?? 0) * 0.5 + live.outputEqHigh * 0.5 + cabHighOff));

    this.liveSubFilter.frequency.setTargetAtTime(Math.max(40, Math.min(180, live.subFreq)), now, 0.03);
    this.liveSubFilter.gain.setTargetAtTime(subDb, now, 0.03);

    this.liveEqLow.frequency.setTargetAtTime(Math.max(120, Math.min(600, live.lowMidFreq)), now, 0.03);
    this.liveEqLow.Q.setTargetAtTime(slopeQ, now, 0.03);
    this.liveEqLow.gain.setTargetAtTime(lowDb, now, 0.03);

    this.liveEqMid.frequency.setTargetAtTime(Math.max(600, Math.min(4000, live.midHighFreq * 0.55)), now, 0.03);
    this.liveEqMid.Q.setTargetAtTime(slopeQ, now, 0.03);
    this.liveEqMid.gain.setTargetAtTime(midDb, now, 0.03);

    this.liveEqHigh.frequency.setTargetAtTime(Math.max(2000, Math.min(12000, live.midHighFreq * 1.4)), now, 0.03);
    this.liveEqHigh.gain.setTargetAtTime(highDb, now, 0.03);

    // 6-Band DLMS Parametric Output EQ
    const peqOn = live.dlmsPeqEnabled ?? true;
    const bands = live.dlmsPeqBands ?? [];
    this.dlmsPeqFilters.forEach((filter, idx) => {
      const b = bands[idx];
      if (peqOn && b) {
        filter.frequency.setTargetAtTime(Math.max(20, Math.min(20000, b.freq)), now, 0.025);
        filter.Q.setTargetAtTime(Math.max(0.4, Math.min(10, b.q)), now, 0.025);
        filter.gain.setTargetAtTime(Math.max(-12, Math.min(12, b.gain)), now, 0.025);
      } else {
        filter.gain.setTargetAtTime(0, now, 0.025);
      }
    });

    // Power Amp / DLMS Speaker Protection Limiter
    if (ampLimiterOn) {
      this.liveAmpLimiter.threshold.setTargetAtTime(Math.max(-24, Math.min(-0.5, live.limiterThresholdDb)), now, 0.02);
      this.liveAmpLimiter.ratio.setTargetAtTime(Math.max(2, Math.min(20, live.dlmsLimiterRatio ?? 16)), now, 0.02);
      this.liveAmpLimiter.attack.setTargetAtTime(Math.max(0.001, Math.min(0.1, (live.dlmsLimiterAttackMs ?? 4) / 1000)), now, 0.02);
      this.liveAmpLimiter.release.setTargetAtTime(Math.max(0.02, Math.min(1.0, (live.dlmsLimiterReleaseMs ?? 140) / 1000)), now, 0.02);
    } else {
      this.liveAmpLimiter.threshold.setTargetAtTime(-0.5, now, 0.02);
      this.liveAmpLimiter.ratio.setTargetAtTime(4, now, 0.02);
    }
  }

  public playGuitarAmpNote(
    instrument: 'electric_guitar' | 'acoustic_guitar' | 'overdrive_guitar' | 'slap_bass',
    midiNote: number,
    velocity = 0.85,
    ampCfg?: {
      powerOn: boolean;
      gain: number; // 0..1
      bassDb: number;
      midDb: number;
      trebleDb: number;
      presenceDb: number;
      masterVol: number; // 0..1
      cabType: '4x12' | '2x12' | 'acoustic_direct';
      reverbSend: number; // 0..1
    },
  ) {
    const ctx = this.ensureContext();
    if (!this.masterInput) return;
    if (ampCfg && !ampCfg.powerOn) return;

    const now = ctx.currentTime;
    const pre = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    shaper.curve = createSaturationCurve(ampCfg ? ampCfg.gain * (instrument === 'overdrive_guitar' ? 0.95 : 0.45) : 0);
    shaper.oversample = '2x';

    const bass = ctx.createBiquadFilter();
    bass.type = 'lowshelf';
    bass.frequency.value = 120;
    bass.gain.value = ampCfg?.bassDb ?? 0;

    const mid = ctx.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = 850;
    mid.Q.value = 1.1;
    mid.gain.value = ampCfg?.midDb ?? 0;

    const treble = ctx.createBiquadFilter();
    treble.type = 'highshelf';
    treble.frequency.value = 3400;
    treble.gain.value = ampCfg?.trebleDb ?? 0;

    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 4800;
    presence.Q.value = 1.4;
    presence.gain.value = ampCfg?.presenceDb ?? 0;

    const cabLpf = ctx.createBiquadFilter();
    cabLpf.type = 'lowpass';
    cabLpf.frequency.value =
      ampCfg?.cabType === '4x12' ? 4600 : ampCfg?.cabType === '2x12' ? 6200 : 16000;
    cabLpf.Q.value = ampCfg?.cabType === 'acoustic_direct' ? 0.7 : 1.15;

    const outGain = ctx.createGain();
    outGain.gain.value = Math.max(0.05, Math.min(1.2, ampCfg?.masterVol ?? 0.85));

    pre.connect(shaper);
    shaper.connect(bass);
    bass.connect(mid);
    mid.connect(treble);
    treble.connect(presence);
    presence.connect(cabLpf);
    cabLpf.connect(outGain);
    outGain.connect(this.masterInput);

    if (this.reverbInput && (ampCfg?.reverbSend ?? 0.15) > 0.01) {
      const revSend = ctx.createGain();
      revSend.gain.value = ampCfg?.reverbSend ?? 0.15;
      outGain.connect(revSend);
      revSend.connect(this.reverbInput);
    }

    triggerSynthNote(ctx, pre, instrument, midiNote, velocity, 1.1, now);
  }

  public getLiveLimiterReduction(): number {
    return this.liveAmpLimiter ? Math.abs(this.liveAmpLimiter.reduction) : 0;
  }

  public togglePinkNoise(enable: boolean): boolean {
    const ctx = this.ensureContext();
    if (enable) {
      if (this.pinkNoiseSource) return true;
      const len = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.032;
          b6 = white * 0.115926;
        }
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0.45;
      src.connect(gain);
      gain.connect(this.masterInput || ctx.destination);
      src.start();
      this.pinkNoiseSource = src;
      this.pinkNoiseGain = gain;
      return true;
    } else {
      if (this.pinkNoiseSource) {
        try {
          this.pinkNoiseSource.stop();
          this.pinkNoiseSource.disconnect();
          this.pinkNoiseGain?.disconnect();
        } catch {
          // ignore
        }
        this.pinkNoiseSource = null;
        this.pinkNoiseGain = null;
      }
      return false;
    }
  }

  public setClarityMode(mode: 'studio' | 'flat' | 'vocal' | 'live') {
    this.clarityMode = mode;
    this.applyClarityMode(mode);
  }

  public getClarityMode(): 'studio' | 'flat' | 'vocal' | 'live' {
    return this.clarityMode;
  }

  private applyClarityMode(mode: 'studio' | 'flat' | 'vocal' | 'live') {
    if (!this.ctx || !this.masterHpf || !this.masterDeMud || !this.masterAir) return;
    const now = this.ctx.currentTime;
    if (mode === 'flat') {
      this.masterHpf.frequency.setTargetAtTime(20, now, 0.03);
      this.masterDeMud.gain.setTargetAtTime(0, now, 0.03);
      this.masterAir.gain.setTargetAtTime(0, now, 0.03);
    } else if (mode === 'vocal') {
      this.masterHpf.frequency.setTargetAtTime(42, now, 0.03);
      this.masterDeMud.frequency.setTargetAtTime(260, now, 0.03);
      this.masterDeMud.gain.setTargetAtTime(-1.8, now, 0.03);
      this.masterAir.frequency.setTargetAtTime(9500, now, 0.03);
      this.masterAir.gain.setTargetAtTime(1.8, now, 0.03);
    } else if (mode === 'live') {
      this.masterHpf.frequency.setTargetAtTime(34, now, 0.03);
      this.masterDeMud.frequency.setTargetAtTime(320, now, 0.03);
      this.masterDeMud.gain.setTargetAtTime(-1.5, now, 0.03);
      this.masterAir.frequency.setTargetAtTime(10500, now, 0.03);
      this.masterAir.gain.setTargetAtTime(1.4, now, 0.03);
    } else {
      // 'studio' — balanced crystal clarity
      this.masterHpf.frequency.setTargetAtTime(28, now, 0.03);
      this.masterDeMud.frequency.setTargetAtTime(290, now, 0.03);
      this.masterDeMud.gain.setTargetAtTime(-0.9, now, 0.03);
      this.masterAir.frequency.setTargetAtTime(11000, now, 0.03);
      this.masterAir.gain.setTargetAtTime(0.8, now, 0.03);
    }
  }

  public playSample(sampleId: SampleId, gain = 0.85, pitchSemitones = 0, targetTrackId?: string, startTime?: number) {
    const ctx = this.ensureContext();
    const buf = this.sampleBuffers.get(sampleId);
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.pow(2, pitchSemitones / 12);
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    const dest = (targetTrackId && this.ensureChannelNode(targetTrackId)?.input) || this.masterInput || ctx.destination;
    g.connect(dest);
    src.start(startTime ?? ctx.currentTime);
  }

  public playCustomBuffer(key: string, gain = 0.9, pitchSemitones = 0, targetTrackId?: string, startTime?: number) {
    const ctx = this.ensureContext();
    const buf = this.customBuffers.get(key);
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.pow(2, pitchSemitones / 12);
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    const dest = (targetTrackId && this.ensureChannelNode(targetTrackId)?.input) || this.masterInput || ctx.destination;
    g.connect(dest);
    src.start(startTime ?? ctx.currentTime);
  }

  public playInstrumentNote(instrument: InstrumentType, midiNote: number, velocity = 0.8, durationSec = 0.5, targetTrackId?: string, startTime?: number) {
    const ctx = this.ensureContext();
    const dest = (targetTrackId && this.ensureChannelNode(targetTrackId)?.input) || this.masterInput || ctx.destination;
    triggerSynthNote(ctx, dest, instrument, midiNote, velocity, durationSec, startTime);
  }

  public playMetronomeClick(accent: boolean, startTime?: number) {
    const ctx = this.ensureContext();
    const t = startTime ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(accent ? 1320 : 880, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(this.metronomeVolume * (accent ? 0.55 : 0.3), t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.055);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  public setMetronome(enabled: boolean, volume = 0.25) {
    this.metronomeEnabled = enabled;
    this.metronomeVolume = volume;
  }

  public toggleTestTone(enable: boolean, freq = 1000) {
    const ctx = this.ensureContext();
    if (enable) {
      if (this.testOsc) return;
      this.testOsc = ctx.createOscillator();
      this.testOsc.frequency.value = freq;
      this.testOsc.type = 'sine';
      this.testGain = ctx.createGain();
      this.testGain.gain.value = 0.14;
      this.testOsc.connect(this.testGain);
      this.testGain.connect(this.masterInput || ctx.destination);
      this.testOsc.start();
    } else if (this.testOsc) {
      try {
        this.testOsc.stop();
        this.testOsc.disconnect();
        this.testGain?.disconnect();
      } catch {
        // ignore stop errors
      }
      this.testOsc = null;
      this.testGain = null;
    }
  }

  private outputDeviceId = 'default';

  public getOutputDeviceId(): string {
    return this.outputDeviceId;
  }

  public supportsOutputSelection(): boolean {
    const ctx = this.ensureContext() as AudioContext & { setSinkId?: (id: string) => Promise<void> };
    return typeof ctx.setSinkId === 'function';
  }

  public async setOutputDevice(deviceId: string): Promise<{ ok: boolean; error?: string }> {
    const ctx = this.ensureContext() as AudioContext & { setSinkId?: (id: string) => Promise<void> };
    if (typeof ctx.setSinkId !== 'function') {
      return { ok: false, error: 'Browser ini belum mendukung pemilihan output soundcard langsung (gunakan Electron Windows / Chrome / Edge).' };
    }
    try {
      await ctx.setSinkId(deviceId === 'default' ? '' : deviceId);
      this.outputDeviceId = deviceId || 'default';
      return { ok: true };
    } catch (err: unknown) {
      return { ok: false, error: err instanceof Error ? err.message : 'Gagal mengalihkan output soundcard.' };
    }
  }

  public playPanTest(side: 'L' | 'R' | 'C') {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const pan = ctx.createStereoPanner();
    osc.type = 'sine';
    osc.frequency.value = side === 'L' ? 440 : side === 'R' ? 660 : 1000;
    pan.pan.value = side === 'L' ? -1 : side === 'R' ? 1 : 0;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.65);
    osc.connect(pan);
    pan.connect(g);
    g.connect(this.masterInput || ctx.destination);
    osc.start(now);
    osc.stop(now + 0.68);
  }

  public startTransport(project: DawProject, onStep: (step: number, barPos: number) => void, startBar = 0) {
    const ctx = this.ensureContext();
    this.syncProjectGraph(project);
    this.stepCallback = onStep;
    this.isPlaying = true;
    this.currentStep = Math.floor(startBar * 16);
    this.nextStepTime = ctx.currentTime + 0.04;
    this.lastTickTime = performance.now();

    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
    }

    this.schedulerTimer = window.setInterval(() => this.schedulerTick(), 24);
  }

  public stopTransport() {
    this.isPlaying = false;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  public seekBar(bar: number) {
    this.currentStep = Math.max(0, Math.floor(bar * 16));
  }

  public getCurrentBar(): number {
    return this.currentStep / 16;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  private schedulerTick() {
    if (!this.isPlaying || !this.ctx || !this.projectRef) return;

    const nowPerf = performance.now();
    if (nowPerf - this.lastTickTime > 120) {
      this.dropoutCount += 1;
    }
    this.lastTickTime = nowPerf;

    const proj = this.projectRef;
    const secPerBeat = 60 / Math.max(40, proj.bpm);
    const secPer16th = secPerBeat / 4;
    const lookaheadSec = 0.11;

    while (this.nextStepTime < this.ctx.currentTime + lookaheadSec) {
      const stepIdx = this.currentStep;
      const barPos = stepIdx / 16;
      const stepInBar = stepIdx % 16;
      const t = this.nextStepTime;

      if (this.metronomeEnabled && stepInBar % 4 === 0) {
        this.playMetronomeClick(stepInBar === 0, t);
      }

      // Apply real-time track volume automation envelope if enabled
      for (const track of proj.tracks) {
        if (track.automationEnabled && track.automationPoints && track.automationPoints.length >= 2) {
          const pts = [...track.automationPoints].sort((a, b) => a.bar - b.bar);
          let mult = 1;
          if (barPos <= pts[0].bar) mult = pts[0].value;
          else if (barPos >= pts[pts.length - 1].bar) mult = pts[pts.length - 1].value;
          else {
            for (let i = 0; i < pts.length - 1; i++) {
              if (barPos >= pts[i].bar && barPos <= pts[i + 1].bar) {
                const span = Math.max(0.001, pts[i + 1].bar - pts[i].bar);
                const frac = (barPos - pts[i].bar) / span;
                mult = pts[i].value + frac * (pts[i + 1].value - pts[i].value);
                break;
              }
            }
          }
          const chNode = this.channelNodes.get(track.id);
          const anySolo = proj.tracks.some((tr) => tr.dsp.solo);
          const audible = !track.dsp.mute && (!anySolo || track.dsp.solo);
          if (chNode && audible) {
            const vcaDb = track.dsp.vcaGroup > 0 ? proj.vcaGains[track.dsp.vcaGroup - 1] ?? 0 : 0;
            chNode.fader.gain.linearRampToValueAtTime(dbToGain(track.dsp.volumeDb + vcaDb) * mult, t + secPer16th);
          }
        }
      }

      // Schedule Arranger Track Clips
      for (const track of proj.tracks) {
        for (const clip of track.clips) {
          if (barPos >= clip.startBar && barPos < clip.startBar + clip.lengthBars) {
            // Custom recorded buffer triggers at exact start of clip
            if (clip.customAudioKey && Math.abs(barPos - clip.startBar) < 0.001) {
              this.playCustomBuffer(clip.customAudioKey, dbToGain(clip.gainDb), clip.pitchSemitones, track.id, t);
            } else if (clip.pattern && clip.pattern.length > 0) {
              const localStep = Math.floor((barPos - clip.startBar) * 16) % clip.pattern.length;
              const vel = clip.pattern[localStep];
              if (vel > 0 && clip.sampleId) {
                this.playSample(clip.sampleId, vel * dbToGain(clip.gainDb), clip.pitchSemitones, track.id, t);
              }
            } else if (clip.notes && clip.notes.length > 0) {
              const localStep = Math.floor((barPos - clip.startBar) * 16) % 16;
              for (const n of clip.notes) {
                if (n.step === localStep) {
                  this.playInstrumentNote(
                    track.instrument || 'synth_lead',
                    n.midi + clip.pitchSemitones,
                    n.velocity * dbToGain(clip.gainDb),
                    secPer16th * 2.2,
                    track.id,
                    t,
                  );
                }
              }
            }
          }
        }
      }

      // Also notify UI cursor
      const cbBar = barPos;
      const cbStep = stepInBar;
      const delayMs = Math.max(0, (t - this.ctx.currentTime) * 1000);
      window.setTimeout(() => {
        if (this.isPlaying && this.stepCallback) {
          this.stepCallback(cbStep, cbBar);
        }
      }, delayMs);

      this.nextStepTime += secPer16th;
      this.currentStep += 1;

      if (proj.loopEnabled && this.currentStep / 16 >= proj.loopEndBar) {
        this.currentStep = Math.floor(proj.loopStartBar * 16);
      } else if (this.currentStep >= this.totalSteps) {
        this.currentStep = 0;
      }
    }
  }

  public getMasterMeters(): MeterLevels {
    if (!this.analyserL || !this.analyserR || !this.masterAnalyser) {
      return {
        peakL: 0,
        peakR: 0,
        rmsL: 0,
        rmsR: 0,
        lufsApprox: -60,
        truePeakDb: -60,
        correlation: 1,
        clipCount: this.clipCount,
        spectrumBands: Array(8).fill(-60),
        compReductionDb: 0,
      };
    }

    this.analyserL.getFloatTimeDomainData(this.masterTimeL);
    this.analyserR.getFloatTimeDomainData(this.masterTimeR);
    this.masterAnalyser.getByteFrequencyData(this.masterFreqData);

    let peakL = 0;
    let peakR = 0;
    let sumL = 0;
    let sumR = 0;
    let corrNum = 0;
    let corrDenL = 0;
    let corrDenR = 0;

    const len = this.masterTimeL.length;
    for (let i = 0; i < len; i++) {
      const l = this.masterTimeL[i];
      const r = this.masterTimeR[i];
      const al = Math.abs(l);
      const ar = Math.abs(r);
      if (al > peakL) peakL = al;
      if (ar > peakR) peakR = ar;
      sumL += l * l;
      sumR += r * r;
      corrNum += l * r;
      corrDenL += l * l;
      corrDenR += r * r;
    }

    if (peakL > 0.995 || peakR > 0.995) {
      this.clipCount += 1;
    }

    const rmsL = Math.sqrt(sumL / len);
    const rmsR = Math.sqrt(sumR / len);
    const combinedRms = Math.max(0.0001, Math.sqrt((rmsL * rmsL + rmsR * rmsR) / 2));
    const lufsApprox = Math.max(-60, gainToDb(combinedRms) - 0.691);
    const truePeakDb = Math.max(-60, gainToDb(Math.max(peakL, peakR)));
    const denom = Math.sqrt(corrDenL * corrDenR);
    const correlation = denom > 0.000001 ? Math.max(-1, Math.min(1, corrNum / denom)) : 1;

    // 8 spectral bands (Sub, Bass, LowMid, Mid, UpperMid, Presence, Brilliance, Air)
    const bandRanges: [number, number][] = [
      [0, 3],
      [3, 7],
      [7, 15],
      [15, 32],
      [32, 68],
      [68, 130],
      [130, 260],
      [260, 480],
    ];
    const spectrumBands = bandRanges.map(([start, end]) => {
      let acc = 0;
      const hi = Math.min(this.masterFreqData.length, end);
      for (let i = start; i < hi; i++) acc += this.masterFreqData[i];
      const avg = acc / Math.max(1, hi - start);
      return Number((avg / 255 * 60 - 60).toFixed(1));
    });

    const compReductionDb = this.masterComp ? this.masterComp.reduction : 0;

    return {
      peakL,
      peakR,
      rmsL,
      rmsR,
      lufsApprox,
      truePeakDb,
      correlation,
      clipCount: this.clipCount,
      spectrumBands,
      compReductionDb,
    };
  }

  public getSpectrumData(): Uint8Array {
    if (!this.masterAnalyser) return new Uint8Array(256);
    this.masterAnalyser.getByteFrequencyData(this.masterFreqData);
    return this.masterFreqData;
  }

  public getStereoTimeData(): { l: Float32Array; r: Float32Array } {
    if (!this.analyserL || !this.analyserR) {
      return { l: new Float32Array(256), r: new Float32Array(256) };
    }
    this.analyserL.getFloatTimeDomainData(this.masterTimeL);
    this.analyserR.getFloatTimeDomainData(this.masterTimeR);
    return { l: this.masterTimeL, r: this.masterTimeR };
  }

  public getTrackMeters(): Record<string, TrackMeterLevel> {
    const out: Record<string, TrackMeterLevel> = {};
    this.channelNodes.forEach((ch, id) => {
      ch.analyser.getFloatTimeDomainData(ch.timeData);
      let peak = 0;
      let sum = 0;
      for (let i = 0; i < ch.timeData.length; i++) {
        const v = Math.abs(ch.timeData[i]);
        if (v > peak) peak = v;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / ch.timeData.length);
      if (peak >= ch.hold) {
        ch.hold = peak;
        ch.holdDecay = 40;
      } else if (ch.holdDecay > 0) {
        ch.holdDecay -= 1;
      } else {
        ch.hold *= 0.94;
      }
      if (peak > 0.99) ch.clipped = true;
      out[id] = { peak, rms, hold: ch.hold, clipped: ch.clipped };
    });
    return out;
  }

  public getTrackGainReduction(trackId: string): number {
    return this.channelNodes.get(trackId)?.comp.reduction ?? 0;
  }

  // Register custom audio file or recorded buffer
  public async decodeAndRegisterFile(file: File): Promise<{ key: string; durationSec: number; peaks: number[]; sampleRate: number }> {
    const ctx = this.ensureContext();
    const arrayBuf = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuf);
    const key = `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.customBuffers.set(key, decoded);
    return {
      key,
      durationSec: decoded.duration,
      peaks: extractWaveformPeaks(decoded, 160),
      sampleRate: decoded.sampleRate,
    };
  }

  public getSamplePeaks(sampleId: SampleId, buckets = 96): number[] {
    const ctx = this.ensureContext();
    const buf = this.sampleBuffers.get(sampleId);
    if (!buf) {
      const generated = synthesizeSampleBuffer(ctx, sampleId);
      this.sampleBuffers.set(sampleId, generated);
      return extractWaveformPeaks(generated, buckets);
    }
    return extractWaveformPeaks(buf, buckets);
  }

  public getCustomBufferPeaks(key: string, buckets = 128): number[] {
    const buf = this.customBuffers.get(key);
    if (!buf) return Array(buckets).fill(0.1);
    return extractWaveformPeaks(buf, buckets);
  }

  // Reference Track A/B
  public async loadReferenceTrack(file: File): Promise<{ name: string; durationSec: number }> {
    const ctx = this.ensureContext();
    const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
    this.refBuffer = decoded;
    return { name: file.name, durationSec: decoded.duration };
  }

  public setReferenceAB(useReference: boolean) {
    if (!this.ctx || !this.refGain || !this.masterGain) return;
    this.refActive = useReference;
    const now = this.ctx.currentTime;
    if (useReference && this.refBuffer) {
      this.stopReference();
      const src = this.ctx.createBufferSource();
      src.buffer = this.refBuffer;
      src.loop = true;
      src.connect(this.refGain);
      src.start();
      this.refSource = src;
      this.refGain.gain.setTargetAtTime(0.85, now, 0.03);
      this.masterGain.gain.setTargetAtTime(0, now, 0.03);
    } else {
      this.stopReference();
      this.refGain.gain.setTargetAtTime(0, now, 0.03);
      const targetMaster = this.projectRef ? dbToGain(this.projectRef.master.masterGainDb) : 1;
      this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.03);
    }
  }

  public isReferenceActive(): boolean {
    return this.refActive;
  }

  private stopReference() {
    if (this.refSource) {
      try {
        this.refSource.stop();
        this.refSource.disconnect();
      } catch {
        // ignore
      }
      this.refSource = null;
    }
  }

  // DJ Deck Controls
  public loadDJDeckSample(deck: 'A' | 'B', sampleId: SampleId) {
    const ctx = this.ensureContext();
    const target = deck === 'A' ? this.deckA : this.deckB;
    if (!target) return 0;
    this.stopDJDeck(deck);

    // Build a rhythmic 4-bar groove loop out of the chosen sample or synth groove for fun instant DJ mixing
    const sr = ctx.sampleRate;
    const bpm = deck === 'A' ? 128 : 132;
    const barSec = (60 / bpm) * 4;
    const totalLen = Math.floor(sr * barSec * 2);
    const loopBuf = ctx.createBuffer(2, totalLen, sr);
    const base = this.sampleBuffers.get(sampleId) || synthesizeSampleBuffer(ctx, sampleId);
    const kick = this.sampleBuffers.get('kick') || synthesizeSampleBuffer(ctx, 'kick');
    const hat = this.sampleBuffers.get('hihat_c') || synthesizeSampleBuffer(ctx, 'hihat_c');

    const outL = loopBuf.getChannelData(0);
    const outR = loopBuf.getChannelData(1);

    const mixInto = (src: AudioBuffer, offsetSec: number, gain: number) => {
      const start = Math.floor(offsetSec * sr);
      const sL = src.getChannelData(0);
      const sR = src.numberOfChannels > 1 ? src.getChannelData(1) : sL;
      for (let i = 0; i < src.length && start + i < totalLen; i++) {
        outL[start + i] += sL[i] * gain;
        outR[start + i] += sR[i] * gain;
      }
    };

    const beatSec = 60 / bpm;
    for (let b = 0; b < 8; b++) {
      mixInto(kick, b * beatSec, 0.78);
      mixInto(hat, b * beatSec + beatSec * 0.5, 0.45);
      if (b % 2 === 0 || sampleId.includes('guitar') || sampleId.includes('clap')) {
        mixInto(base, b * beatSec + (b % 2 === 1 ? beatSec * 0.25 : 0), 0.72);
      }
    }

    target.buffer = loopBuf;
    target.startOffset = 0;
    return loopBuf.duration;
  }

  public async loadDJDeckFile(deck: 'A' | 'B', file: File): Promise<{ name: string; durationSec: number; peaks: number[] }> {
    const ctx = this.ensureContext();
    const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
    const target = deck === 'A' ? this.deckA : this.deckB;
    this.stopDJDeck(deck);
    if (target) {
      target.buffer = decoded;
      target.startOffset = 0;
    }
    return { name: file.name, durationSec: decoded.duration, peaks: extractWaveformPeaks(decoded, 160) };
  }

  public getDJDeckPeaks(deck: 'A' | 'B'): number[] {
    const target = deck === 'A' ? this.deckA : this.deckB;
    if (!target || !target.buffer) return Array(120).fill(0.08);
    return extractWaveformPeaks(target.buffer, 120);
  }

  public playDJDeck(deck: 'A' | 'B', state: DJDeckState) {
    const ctx = this.ensureContext();
    const target = deck === 'A' ? this.deckA : this.deckB;
    if (!target || !target.buffer) return;
    this.stopDJDeck(deck);

    const src = ctx.createBufferSource();
    src.buffer = target.buffer;
    src.loop = true;
    src.playbackRate.value = Math.max(0.5, Math.min(2.0, 1 + state.pitchPercent / 100));
    src.connect(target.eqLow);
    const offset = state.positionSec % Math.max(0.1, target.buffer.duration);
    src.start(0, offset);
    target.source = src;
    target.startedAtCtx = ctx.currentTime - offset;
    target.playing = true;
    this.updateDJDeckDsp(deck, state);
  }

  public stopDJDeck(deck: 'A' | 'B') {
    const target = deck === 'A' ? this.deckA : this.deckB;
    if (!target) return;
    if (target.source) {
      try {
        target.source.stop();
        target.source.disconnect();
      } catch {
        // ignore
      }
      target.source = null;
    }
    target.playing = false;
  }

  public updateDJDeckDsp(deck: 'A' | 'B', state: DJDeckState) {
    if (!this.ctx) return;
    const target = deck === 'A' ? this.deckA : this.deckB;
    if (!target) return;
    const now = this.ctx.currentTime;
    target.eqLow.gain.setTargetAtTime(state.eqLow, now, 0.02);
    target.eqMid.gain.setTargetAtTime(state.eqMid, now, 0.02);
    target.eqHigh.gain.setTargetAtTime(state.eqHigh, now, 0.02);
    target.gain.gain.setTargetAtTime(state.volume, now, 0.02);

    if (Math.abs(state.filter) < 0.05) {
      target.filter.type = 'lowpass';
      target.filter.frequency.setTargetAtTime(20000, now, 0.03);
      target.filter.Q.setTargetAtTime(0.7, now, 0.03);
    } else if (state.filter < 0) {
      target.filter.type = 'lowpass';
      const freq = 180 + Math.pow(1 + state.filter, 2.6) * 16000;
      target.filter.frequency.setTargetAtTime(Math.max(120, freq), now, 0.03);
      target.filter.Q.setTargetAtTime(3.2, now, 0.03);
    } else {
      target.filter.type = 'highpass';
      const freq = 80 + Math.pow(state.filter, 2.4) * 5200;
      target.filter.frequency.setTargetAtTime(Math.min(7500, freq), now, 0.03);
      target.filter.Q.setTargetAtTime(3.2, now, 0.03);
    }

    if (target.source) {
      target.source.playbackRate.setTargetAtTime(Math.max(0.5, Math.min(2.0, 1 + state.pitchPercent / 100)), now, 0.02);
    }
  }

  public getDJDeckPosition(deck: 'A' | 'B'): number {
    const target = deck === 'A' ? this.deckA : this.deckB;
    if (!target || !target.buffer || !target.playing || !this.ctx) return 0;
    return (this.ctx.currentTime - target.startedAtCtx) % Math.max(0.1, target.buffer.duration);
  }

  public setDJCrossfader(val: number) {
    this.djCrossfader = Math.max(-1, Math.min(1, val));
    if (!this.ctx || !this.deckA || !this.deckB) return;
    const norm = (this.djCrossfader + 1) / 2; // 0 = A, 1 = B
    const gainA = Math.cos(norm * Math.PI * 0.5);
    const gainB = Math.sin(norm * Math.PI * 0.5);
    this.deckA.xfadeGain.gain.setTargetAtTime(gainA, this.ctx.currentTime, 0.015);
    this.deckB.xfadeGain.gain.setTargetAtTime(gainB, this.ctx.currentTime, 0.015);
  }

  // Real Microphone / Soundcard / Stereo Mix Capture & Monitoring
  public async startMicInput(
    monitor = false,
    gainDb = 0,
    deviceId?: string,
    rawStudioMode = true,
  ): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone capture is not supported in this browser.');
    }
    this.stopMicInput();
    const audioConstraints: MediaTrackConstraints = {
      ...(deviceId && deviceId !== 'default' ? { deviceId: { exact: deviceId } } : {}),
      echoCancellation: !rawStudioMode,
      noiseSuppression: !rawStudioMode,
      autoGainControl: !rawStudioMode,
    };
    this.micStream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
    this.micSource = ctx.createMediaStreamSource(this.micStream);
    this.micGain = ctx.createGain();
    this.micGain.gain.value = dbToGain(gainDb);
    this.micAnalyser = ctx.createAnalyser();
    this.micAnalyser.fftSize = 512;
    this.micTimeData = makeFloatBuffer(this.micAnalyser.fftSize);
    this.micMonitorGain = ctx.createGain();
    this.micMonitorGain.gain.value = monitor ? 0.85 : 0;

    this.micSource.connect(this.micGain);
    this.micGain.connect(this.micAnalyser);
    this.micGain.connect(this.micMonitorGain);
    this.micMonitorGain.connect(this.masterInput || ctx.destination);
    return true;
  }

  public updateMicControls(monitor: boolean, gainDb: number) {
    if (!this.ctx) return;
    this.micGain?.gain.setTargetAtTime(dbToGain(gainDb), this.ctx.currentTime, 0.02);
    this.micMonitorGain?.gain.setTargetAtTime(monitor ? 0.85 : 0, this.ctx.currentTime, 0.02);
  }

  public getMicLevel(): number {
    if (!this.micAnalyser) return 0;
    this.micAnalyser.getFloatTimeDomainData(this.micTimeData);
    let max = 0;
    for (let i = 0; i < this.micTimeData.length; i++) {
      const a = Math.abs(this.micTimeData[i]);
      if (a > max) max = a;
    }
    return max;
  }

  public beginRecording(): void {
    if (!this.micStream) {
      throw new Error('Enable Microphone Input before starting recording.');
    }
    this.recordedChunks = [];
    this.mediaRecorder = new MediaRecorder(this.micStream);
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.recordedChunks.push(e.data);
    };
    this.mediaRecorder.start();
  }

  public stopRecording(): Promise<{ key: string; durationSec: number; peaks: number[]; sampleRate: number }> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        reject(new Error('No active recording session.'));
        return;
      }
      const recorder = this.mediaRecorder;
      recorder.onstop = async () => {
        try {
          const blob = new Blob(this.recordedChunks, { type: recorder.mimeType || 'audio/webm' });
          const ctx = this.ensureContext();
          const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
          const key = `rec-${Date.now()}`;
          this.customBuffers.set(key, buf);
          resolve({
            key,
            durationSec: buf.duration,
            peaks: extractWaveformPeaks(buf, 128),
            sampleRate: buf.sampleRate,
          });
        } catch (err) {
          reject(err);
        }
      };
      recorder.stop();
      this.mediaRecorder = null;
    });
  }

  public stopMicInput() {
    this.micStream?.getTracks().forEach((t) => t.stop());
    this.micStream = null;
    this.micSource?.disconnect();
    this.micGain?.disconnect();
    this.micMonitorGain?.disconnect();
    this.micSource = null;
    this.micGain = null;
    this.micMonitorGain = null;
    this.micAnalyser = null;
  }

  private wireExternalStream(
    ctx: AudioContext,
    stream: MediaStream,
    opts: {
      gainDb?: number;
      lowDb?: number;
      midDb?: number;
      highDb?: number;
      compEnabled?: boolean;
      reverbSend?: number;
      ducking?: boolean;
      monitor?: boolean;
    },
  ) {
    this.extStream = stream;
    this.extSource = ctx.createMediaStreamSource(stream);
    this.extGain = ctx.createGain();
    this.extGain.gain.value = dbToGain(opts.gainDb ?? 0);

    this.extEqLow = ctx.createBiquadFilter();
    this.extEqLow.type = 'lowshelf';
    this.extEqLow.frequency.value = 110;
    this.extEqLow.gain.value = opts.lowDb ?? 0;

    this.extEqMid = ctx.createBiquadFilter();
    this.extEqMid.type = 'peaking';
    this.extEqMid.frequency.value = 1100;
    this.extEqMid.Q.value = 1.0;
    this.extEqMid.gain.value = opts.midDb ?? 0;

    this.extEqHigh = ctx.createBiquadFilter();
    this.extEqHigh.type = 'highshelf';
    this.extEqHigh.frequency.value = 8000;
    this.extEqHigh.gain.value = opts.highDb ?? 0;

    this.extComp = ctx.createDynamicsCompressor();
    this.extComp.threshold.value = opts.compEnabled === false ? 0 : -16;
    this.extComp.ratio.value = opts.compEnabled === false ? 1 : 3.5;
    this.extComp.attack.value = 0.008;
    this.extComp.release.value = 0.16;

    this.extDuckGain = ctx.createGain();
    this.extDuckGain.gain.value = opts.ducking ? dbToGain(-10) : 1;

    this.extSendReverb = ctx.createGain();
    this.extSendReverb.gain.value = opts.reverbSend ?? 0;

    this.extAnalyser = ctx.createAnalyser();
    this.extAnalyser.fftSize = 512;
    this.extTimeData = makeFloatBuffer(this.extAnalyser.fftSize);

    this.extMonitorGain = ctx.createGain();
    this.extMonitorGain.gain.value = opts.monitor === false ? 0 : 1;

    this.extSource.connect(this.extGain);
    this.extGain.connect(this.extEqLow);
    this.extEqLow.connect(this.extEqMid);
    this.extEqMid.connect(this.extEqHigh);
    this.extEqHigh.connect(this.extComp);
    this.extComp.connect(this.extDuckGain);
    this.extDuckGain.connect(this.extAnalyser);
    this.extDuckGain.connect(this.extMonitorGain);
    this.extMonitorGain.connect(this.masterInput || ctx.destination);

    if (this.reverbInput) {
      this.extDuckGain.connect(this.extSendReverb);
      this.extSendReverb.connect(this.reverbInput);
    }

    const audioTracks = stream.getAudioTracks();
    if (audioTracks[0]) {
      audioTracks[0].onended = () => {
        this.stopSystemAudioCapture();
      };
    }
  }

  // Mode A: Live YouTube / Browser Tab / System Loopback Audio Capture -> Master DSP Rack
  public async startSystemAudioCapture(opts: {
    gainDb?: number;
    lowDb?: number;
    midDb?: number;
    highDb?: number;
    compEnabled?: boolean;
    reverbSend?: number;
    ducking?: boolean;
    monitor?: boolean;
  } = {}): Promise<{ ok: boolean; label: string; error?: string; policyBlocked?: boolean }> {
    const ctx = this.ensureContext();
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      return {
        ok: false,
        label: '',
        policyBlocked: true,
        error: 'Mode Capture Tab memerlukan Chrome/Edge di tab penuh atau aplikasi Windows .exe. Anda juga bisa langsung memakai Mode Input Soundcard / Stereo Mix / VB-Cable di sebelah.',
      };
    }

    try {
      this.stopSystemAudioCapture();
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        stream.getTracks().forEach((t) => t.stop());
        return {
          ok: false,
          label: '',
          error: 'Audio tidak ikut dibagikan. Ulangi lalu centang kotak "Bagikan audio tab / sistem".',
        };
      }

      // Drop video track immediately to keep CPU/GPU usage near zero
      stream.getVideoTracks().forEach((vt) => vt.stop());

      this.wireExternalStream(ctx, stream, opts);
      return { ok: true, label: audioTracks[0].label || 'System / YouTube Audio' };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const lower = msg.toLowerCase();
      if (lower.includes('permissions policy') || lower.includes('display-capture') || lower.includes('disallowed')) {
        return {
          ok: false,
          label: '',
          policyBlocked: true,
          error: 'Jendela preview iframe membatasi fitur Capture Layar/Tab. Klik tombol "Buka di Tab Penuh" atau gunakan "Mode Input Soundcard / Stereo Mix / VB-Cable" agar langsung jalan sekarang juga.',
        };
      }
      return {
        ok: false,
        label: '',
        error: msg || 'Pengambilan audio dibatalkan oleh pengguna.',
      };
    }
  }

  // Mode B: Universal Live Streaming / Soundcard / USB Mixer / Stereo Mix / VB-Cable Input -> Master DSP Rack (works everywhere, even in iframe!)
  public async startExternalInputCapture(
    deviceId: string,
    opts: {
      gainDb?: number;
      lowDb?: number;
      midDb?: number;
      highDb?: number;
      compEnabled?: boolean;
      reverbSend?: number;
      ducking?: boolean;
      monitor?: boolean;
    } = {},
  ): Promise<{ ok: boolean; label: string; error?: string }> {
    const ctx = this.ensureContext();
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      return {
        ok: false,
        label: '',
        error: 'Akses input audio tidak tersedia di perangkat ini.',
      };
    }
    try {
      this.stopSystemAudioCapture();
      const constraints: MediaTrackConstraints = {
        ...(deviceId && deviceId !== 'default' ? { deviceId: { exact: deviceId } } : {}),
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      };
      const stream = await navigator.mediaDevices.getUserMedia({ audio: constraints });
      this.wireExternalStream(ctx, stream, opts);
      const trackLabel = stream.getAudioTracks()[0]?.label || 'Soundcard / Line Input';
      return { ok: true, label: trackLabel };
    } catch (err) {
      return {
        ok: false,
        label: '',
        error: err instanceof Error ? err.message : 'Gagal membuka input soundcard / Stereo Mix.',
      };
    }
  }

  public updateExternalAudioDsp(opts: {
    gainDb: number;
    lowDb: number;
    midDb: number;
    highDb: number;
    compEnabled?: boolean;
    reverbSend?: number;
    ducking?: boolean;
    monitor: boolean;
  }) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.extGain?.gain.setTargetAtTime(dbToGain(opts.gainDb), now, 0.02);
    this.extEqLow?.gain.setTargetAtTime(opts.lowDb, now, 0.02);
    this.extEqMid?.gain.setTargetAtTime(opts.midDb, now, 0.02);
    this.extEqHigh?.gain.setTargetAtTime(opts.highDb, now, 0.02);
    if (this.extComp) {
      const active = opts.compEnabled !== false;
      this.extComp.threshold.setTargetAtTime(active ? -16 : 0, now, 0.02);
      this.extComp.ratio.setTargetAtTime(active ? 3.5 : 1, now, 0.02);
    }
    this.extDuckGain?.gain.setTargetAtTime(opts.ducking ? dbToGain(-10) : 1, now, 0.04);
    this.extSendReverb?.gain.setTargetAtTime(opts.reverbSend ?? 0, now, 0.02);
    this.extMonitorGain?.gain.setTargetAtTime(opts.monitor ? 1 : 0, now, 0.02);
  }

  public getExternalAudioLevel(): number {
    if (!this.extAnalyser) return 0;
    this.extAnalyser.getFloatTimeDomainData(this.extTimeData);
    let max = 0;
    for (let i = 0; i < this.extTimeData.length; i++) {
      const a = Math.abs(this.extTimeData[i]);
      if (a > max) max = a;
    }
    return max;
  }

  public isSystemAudioActive(): boolean {
    return Boolean(this.extStream && this.extStream.getAudioTracks().some((t) => t.readyState === 'live'));
  }

  public stopSystemAudioCapture() {
    this.extStream?.getTracks().forEach((t) => t.stop());
    this.extStream = null;
    try {
      this.extSource?.disconnect();
      this.extGain?.disconnect();
      this.extEqLow?.disconnect();
      this.extEqMid?.disconnect();
      this.extEqHigh?.disconnect();
      this.extComp?.disconnect();
      this.extDuckGain?.disconnect();
      this.extSendReverb?.disconnect();
      this.extMonitorGain?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    this.extSource = null;
    this.extGain = null;
    this.extEqLow = null;
    this.extEqMid = null;
    this.extEqHigh = null;
    this.extComp = null;
    this.extDuckGain = null;
    this.extSendReverb = null;
    this.extMonitorGain = null;
    this.extAnalyser = null;
  }

  // Live Master Broadcast Recording (records the full live Master DSP Bus for Live Streaming / Podcast)
  public startLiveBroadcastRecording(): boolean {
    const ctx = this.ensureContext();
    if (!this.masterGain) return false;
    if (!this.masterStreamDest) {
      this.masterStreamDest = ctx.createMediaStreamDestination();
      this.masterGain.connect(this.masterStreamDest);
    }
    this.liveMasterChunks = [];
    this.liveMasterRecorder = new MediaRecorder(this.masterStreamDest.stream);
    this.liveMasterRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.liveMasterChunks.push(e.data);
    };
    this.liveMasterRecorder.start();
    return true;
  }

  public stopLiveBroadcastRecording(): Promise<Blob | null> {
    return new Promise((resolve) => {
      if (!this.liveMasterRecorder) {
        resolve(null);
        return;
      }
      const rec = this.liveMasterRecorder;
      rec.onstop = () => {
        const blob = new Blob(this.liveMasterChunks, { type: rec.mimeType || 'audio/webm' });
        resolve(blob);
      };
      rec.stop();
      this.liveMasterRecorder = null;
    });
  }

  // Real Offline Audio Bounce / Mixdown to WAV
  public async bounceProjectToWav(
    project: DawProject,
    bitDepth: '16-bit' | '24-bit' | '32-bit float' = '24-bit',
  ): Promise<Blob> {
    const sampleRate = Math.min(96000, Math.max(44100, project.sampleRatePref || 48000));
    const secPerBeat = 60 / Math.max(40, project.bpm);
    const secPerBar = secPerBeat * 4;
    const renderBars = project.loopEnabled ? Math.max(1, project.loopEndBar - project.loopStartBar) : Math.max(1, project.totalBars);
    const startBarOffset = project.loopEnabled ? project.loopStartBar : 0;
    const durationSec = renderBars * secPerBar + 1.5;

    const offline = new OfflineAudioContext(2, Math.floor(sampleRate * durationSec), sampleRate);

    // Build master offline bus with sub-rumble HPF, clarity filters, 31-band EQ, comp & limiter
    const masterIn = offline.createGain();
    const mHpf = offline.createBiquadFilter();
    mHpf.type = 'highpass';
    mHpf.frequency.value = this.clarityMode === 'vocal' ? 42 : this.clarityMode === 'live' ? 34 : this.clarityMode === 'flat' ? 20 : 28;
    mHpf.Q.value = 0.707;

    const mDeMud = offline.createBiquadFilter();
    mDeMud.type = 'peaking';
    mDeMud.frequency.value = this.clarityMode === 'vocal' ? 260 : this.clarityMode === 'live' ? 320 : 290;
    mDeMud.Q.value = 1.3;
    mDeMud.gain.value = this.clarityMode === 'flat' ? 0 : this.clarityMode === 'vocal' ? -1.8 : this.clarityMode === 'live' ? -1.5 : -0.9;

    const mAir = offline.createBiquadFilter();
    mAir.type = 'highshelf';
    mAir.frequency.value = this.clarityMode === 'vocal' ? 9500 : this.clarityMode === 'live' ? 10500 : 11000;
    mAir.gain.value = this.clarityMode === 'flat' ? 0 : this.clarityMode === 'vocal' ? 1.8 : this.clarityMode === 'live' ? 1.4 : 0.8;

    const mLow = offline.createBiquadFilter();
    mLow.type = 'lowshelf';
    mLow.frequency.value = 100;
    mLow.gain.value = project.master.bypassMastering ? 0 : project.master.lowGainDb;
    const mMid = offline.createBiquadFilter();
    mMid.type = 'peaking';
    mMid.frequency.value = 1200;
    mMid.gain.value = project.master.bypassMastering ? 0 : project.master.midGainDb;
    const mHigh = offline.createBiquadFilter();
    mHigh.type = 'highshelf';
    mHigh.frequency.value = 7500;
    mHigh.gain.value = project.master.bypassMastering ? 0 : project.master.highGainDb;

    const mEq31 = EQ31_FREQUENCIES.map((freq, idx) => {
      const f = offline.createBiquadFilter();
      f.type = 'peaking';
      f.frequency.value = freq;
      f.Q.value = 4.2;
      f.gain.value = !project.master.bypassMastering && project.master.eq31Enabled ? project.master.eq31Gains[idx] ?? 0 : 0;
      return f;
    });

    const mComp = offline.createDynamicsCompressor();
    mComp.threshold.value = project.master.compEnabled && !project.master.bypassMastering ? project.master.compThresholdDb : 0;
    mComp.ratio.value = project.master.compEnabled && !project.master.bypassMastering ? project.master.compRatio : 1;
    mComp.attack.value = Math.max(0.001, project.master.compAttack);
    mComp.release.value = Math.max(0.02, project.master.compRelease);

    const mLim = offline.createDynamicsCompressor();
    mLim.threshold.value = project.master.limiterEnabled && !project.master.bypassMastering ? project.master.limiterCeilingDb : 0;
    mLim.ratio.value = 20;
    mLim.attack.value = 0.001;
    mLim.release.value = 0.08;

    const mGain = offline.createGain();
    mGain.gain.value = dbToGain(project.master.masterGainDb);

    masterIn.connect(mHpf);
    mHpf.connect(mDeMud);
    mDeMud.connect(mAir);
    mAir.connect(mLow);
    mLow.connect(mMid);
    mMid.connect(mHigh);
    let mTail: AudioNode = mHigh;
    for (const band of mEq31) {
      mTail.connect(band);
      mTail = band;
    }
    mTail.connect(mComp);
    mComp.connect(mLim);
    mLim.connect(mGain);
    mGain.connect(offline.destination);

    // Cache synthesized buffers for offline context
    const offlineSamples = new Map<SampleId, AudioBuffer>();
    const getOfflineSample = (id: SampleId) => {
      let b = offlineSamples.get(id);
      if (!b) {
        b = synthesizeSampleBuffer(offline, id);
        offlineSamples.set(id, b);
      }
      return b;
    };

    const anySolo = project.tracks.some((t) => t.dsp.solo);
    for (const track of project.tracks) {
      const mutedBySolo = anySolo && !track.dsp.solo;
      if (track.dsp.mute || mutedBySolo) continue;

      const chIn = offline.createGain();
      chIn.gain.value = dbToGain(track.dsp.inputGainDb) * (track.dsp.phaseInvert ? -1 : 1);

      const chHpf = offline.createBiquadFilter();
      chHpf.type = 'highpass';
      chHpf.frequency.value = Math.max(20, Math.min(2000, track.dsp.hpfFreq));

      const chLpf = offline.createBiquadFilter();
      chLpf.type = 'lowpass';
      chLpf.frequency.value = Math.max(800, Math.min(20000, track.dsp.lpfFreq));

      const chLow = offline.createBiquadFilter();
      chLow.type = 'lowshelf';
      chLow.frequency.value = 100;
      chLow.gain.value = track.dsp.eqBypass ? 0 : track.dsp.eqLowGain;

      const chMid1 = offline.createBiquadFilter();
      chMid1.type = 'peaking';
      chMid1.frequency.value = track.dsp.eqMid1Freq;
      chMid1.Q.value = track.dsp.eqMid1Q;
      chMid1.gain.value = track.dsp.eqBypass ? 0 : track.dsp.eqMid1Gain;

      const chMid2 = offline.createBiquadFilter();
      chMid2.type = 'peaking';
      chMid2.frequency.value = track.dsp.eqMid2Freq;
      chMid2.Q.value = track.dsp.eqMid2Q;
      chMid2.gain.value = track.dsp.eqBypass ? 0 : track.dsp.eqMid2Gain;

      const chHigh = offline.createBiquadFilter();
      chHigh.type = 'highshelf';
      chHigh.frequency.value = 8000;
      chHigh.gain.value = track.dsp.eqBypass ? 0 : track.dsp.eqHighGain;

      const chComp = offline.createDynamicsCompressor();
      chComp.threshold.value = track.dsp.compEnabled ? track.dsp.compThreshold : 0;
      chComp.ratio.value = track.dsp.compEnabled ? Math.max(1, track.dsp.compRatio) : 1;
      chComp.attack.value = Math.max(0.001, track.dsp.compAttack);
      chComp.release.value = Math.max(0.01, track.dsp.compRelease);

      const chPan = offline.createStereoPanner();
      chPan.pan.value = Math.max(-1, Math.min(1, track.dsp.pan));

      const chGain = offline.createGain();
      const vcaDb = track.dsp.vcaGroup > 0 ? project.vcaGains[track.dsp.vcaGroup - 1] ?? 0 : 0;
      chGain.gain.value = dbToGain(track.dsp.volumeDb + vcaDb);

      chIn.connect(chHpf);
      chHpf.connect(chLpf);
      chLpf.connect(chLow);
      chLow.connect(chMid1);
      chMid1.connect(chMid2);
      chMid2.connect(chHigh);
      chHigh.connect(chComp);
      chComp.connect(chPan);
      chPan.connect(chGain);
      chGain.connect(masterIn);

      for (const clip of track.clips) {
        if (clip.customAudioKey) {
          const customBuf = this.customBuffers.get(clip.customAudioKey);
          if (customBuf && clip.startBar >= startBarOffset && clip.startBar < startBarOffset + renderBars) {
            const src = offline.createBufferSource();
            src.buffer = customBuf;
            src.playbackRate.value = Math.pow(2, clip.pitchSemitones / 12);
            const hitGain = offline.createGain();
            hitGain.gain.value = dbToGain(clip.gainDb);
            src.connect(hitGain);
            hitGain.connect(chIn);
            src.start((clip.startBar - startBarOffset) * secPerBar);
          }
          continue;
        }

        const totalStepsInClip = Math.floor(clip.lengthBars * 16);
        for (let s = 0; s < totalStepsInClip; s++) {
          const absBar = clip.startBar + s / 16;
          if (absBar < startBarOffset || absBar >= startBarOffset + renderBars) continue;
          const timeSec = (absBar - startBarOffset) * secPerBar;

          if (clip.pattern && clip.sampleId) {
            const vel = clip.pattern[s % clip.pattern.length];
            if (vel > 0) {
              const src = offline.createBufferSource();
              src.buffer = getOfflineSample(clip.sampleId);
              src.playbackRate.value = Math.pow(2, clip.pitchSemitones / 12);
              const hitGain = offline.createGain();
              hitGain.gain.value = vel * dbToGain(clip.gainDb);
              src.connect(hitGain);
              hitGain.connect(chIn);
              src.start(timeSec);
            }
          } else if (clip.notes && clip.notes.length > 0) {
            const localStep = s % 16;
            for (const n of clip.notes) {
              if (n.step === localStep) {
                triggerSynthNote(
                  offline,
                  chIn,
                  track.instrument || 'synth_lead',
                  n.midi + clip.pitchSemitones,
                  n.velocity * dbToGain(clip.gainDb),
                  (secPerBar / 16) * 2.2,
                  timeSec,
                );
              }
            }
          }
        }
      }
    }

    const rendered = await offline.startRendering();
    return encodeAudioBufferToWav(rendered, bitDepth);
  }
}

export const audioEngine = new BpaAudioEngine();
