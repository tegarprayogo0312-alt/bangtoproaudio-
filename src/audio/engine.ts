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
  saturator: WaveShaperNode;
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
  private masterEqLow: BiquadFilterNode | null = null;
  private masterEqMid: BiquadFilterNode | null = null;
  private masterEqHigh: BiquadFilterNode | null = null;
  private eq31Filters: BiquadFilterNode[] = [];
  private masterComp: DynamicsCompressorNode | null = null;
  private masterSaturator: WaveShaperNode | null = null;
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

  // Test tone generator
  private testOsc: OscillatorNode | null = null;
  private testGain: GainNode | null = null;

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

  // Live Sound Crossover Simulation Filter Node
  private liveEqLow: BiquadFilterNode | null = null;
  private liveEqMid: BiquadFilterNode | null = null;
  private liveEqHigh: BiquadFilterNode | null = null;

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
    this.masterInput = ctx.createGain();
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

    // 31-band Graphic EQ bank
    this.eq31Filters = EQ31_FREQUENCIES.map((freq) => {
      const f = ctx.createBiquadFilter();
      f.type = 'peaking';
      f.frequency.value = freq;
      f.Q.value = 4.2;
      f.gain.value = 0;
      return f;
    });

    // Live Sound Output Tone EQ
    this.liveEqLow = ctx.createBiquadFilter();
    this.liveEqLow.type = 'lowshelf';
    this.liveEqLow.frequency.value = 85;
    this.liveEqMid = ctx.createBiquadFilter();
    this.liveEqMid.type = 'peaking';
    this.liveEqMid.frequency.value = 950;
    this.liveEqMid.Q.value = 1.0;
    this.liveEqHigh = ctx.createBiquadFilter();
    this.liveEqHigh.type = 'highshelf';
    this.liveEqHigh.frequency.value = 6500;

    this.masterComp = ctx.createDynamicsCompressor();
    this.masterComp.threshold.value = -14;
    this.masterComp.ratio.value = 2.5;
    this.masterComp.knee.value = 12;
    this.masterComp.attack.value = 0.025;
    this.masterComp.release.value = 0.2;

    this.masterSaturator = ctx.createWaveShaper();
    this.masterSaturator.curve = createSaturationCurve(0.12);
    this.masterSaturator.oversample = '2x';

    // Mid/Side Stereo Width Matrix (simplified L/R crossfeed matrix)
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
    this.masterLimiter.threshold.value = -0.8;
    this.masterLimiter.knee.value = 0;
    this.masterLimiter.ratio.value = 20;
    this.masterLimiter.attack.value = 0.002;
    this.masterLimiter.release.value = 0.06;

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

    // Connect chain
    let tail: AudioNode = this.masterInput;
    tail.connect(this.masterEqLow);
    this.masterEqLow.connect(this.masterEqMid);
    this.masterEqMid.connect(this.masterEqHigh);
    tail = this.masterEqHigh;

    for (const band of this.eq31Filters) {
      tail.connect(band);
      tail = band;
    }

    tail.connect(this.liveEqLow);
    this.liveEqLow.connect(this.liveEqMid);
    this.liveEqMid.connect(this.liveEqHigh);
    this.liveEqHigh.connect(this.masterComp);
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

    // Convolver Reverb
    this.reverbInput = ctx.createGain();
    this.reverbConvolver = ctx.createConvolver();
    this.reverbConvolver.buffer = generateImpulseResponse(ctx, 'grand_hall');
    this.reverbReturn = ctx.createGain();
    this.reverbReturn.gain.value = 0.24;
    this.reverbInput.connect(this.reverbConvolver);
    this.reverbConvolver.connect(this.reverbReturn);
    this.reverbReturn.connect(this.masterInput);

    // Stereo Ping-Pong Delay
    this.delayInput = ctx.createGain();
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

    this.delayInput.connect(this.delayNodeL);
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
    const saturator = ctx.createWaveShaper();
    saturator.curve = createSaturationCurve(0.08);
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
    comp.connect(saturator);
    saturator.connect(panner);
    panner.connect(fader);
    fader.connect(analyser);
    fader.connect(this.masterInput);

    // Aux sends post-compressor/saturator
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
      saturator,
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
    } else {
      nodes.comp.threshold.setTargetAtTime(0, now, 0.02);
      nodes.comp.ratio.setTargetAtTime(1, now, 0.02);
    }

    nodes.saturator.curve = createSaturationCurve(dsp.satDrive);
    nodes.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, dsp.pan)), now, 0.015);
    nodes.sendReverb.gain.setTargetAtTime(dsp.sendReverb, now, 0.02);
    nodes.sendDelay.gain.setTargetAtTime(dsp.sendDelay, now, 0.02);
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

    this.eq31Filters.forEach((f, idx) => {
      const g = !bypass && master.eq31Enabled ? master.eq31Gains[idx] ?? 0 : 0;
      f.gain.setTargetAtTime(g, now, 0.025);
    });

    if (!bypass && master.compEnabled) {
      this.masterComp.threshold.setTargetAtTime(master.compThresholdDb, now, 0.02);
      this.masterComp.ratio.setTargetAtTime(Math.max(1, master.compRatio), now, 0.02);
      this.masterComp.attack.setTargetAtTime(Math.max(0.001, master.compAttack), now, 0.02);
      this.masterComp.release.setTargetAtTime(Math.max(0.02, master.compRelease), now, 0.02);
    } else {
      this.masterComp.threshold.setTargetAtTime(0, now, 0.02);
      this.masterComp.ratio.setTargetAtTime(1, now, 0.02);
    }

    this.masterSaturator.curve = createSaturationCurve(bypass ? 0 : master.saturationDrive);

    // Stereo width M/S crossfeed matrix:
    // w = 0 => mono (0.5 L + 0.5 R), w = 1 => normal (1 L + 0 R), w > 1 => widened (subtract opposite)
    const w = bypass ? 1 : master.stereoWidth;
    const same = 0.5 + 0.5 * w;
    const cross = 0.5 - 0.5 * w;
    this.widthMidL?.gain.setTargetAtTime(same, now, 0.02);
    this.widthMidR?.gain.setTargetAtTime(same, now, 0.02);
    this.widthSideL?.gain.setTargetAtTime(cross, now, 0.02);
    this.widthSideR?.gain.setTargetAtTime(cross, now, 0.02);

    if (!bypass && master.limiterEnabled) {
      this.masterLimiter.threshold.setTargetAtTime(master.limiterCeilingDb, now, 0.01);
      this.masterLimiter.ratio.setTargetAtTime(20, now, 0.01);
    } else {
      this.masterLimiter.threshold.setTargetAtTime(0, now, 0.01);
      this.masterLimiter.ratio.setTargetAtTime(1, now, 0.01);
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
    if (!this.ctx || !this.liveEqLow || !this.liveEqMid || !this.liveEqHigh) return;
    const now = this.ctx.currentTime;
    this.liveEqLow.gain.setTargetAtTime(live.subMute ? -12 : live.outputEqLow, now, 0.03);
    this.liveEqMid.gain.setTargetAtTime(live.midMute ? -12 : live.outputEqMid, now, 0.03);
    this.liveEqHigh.gain.setTargetAtTime(live.highMute ? -12 : live.outputEqHigh, now, 0.03);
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
      if (b % 2 === 0 || sampleId.includes('ketipung') || sampleId.includes('kendang') || sampleId.includes('rebana')) {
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

  // Real Microphone Capture & Monitoring
  public async startMicInput(monitor = false, gainDb = 0): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone capture is not supported in this browser.');
    }
    this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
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

    // Build master offline bus
    const masterIn = offline.createGain();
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

    const mComp = offline.createDynamicsCompressor();
    mComp.threshold.value = project.master.compEnabled && !project.master.bypassMastering ? project.master.compThresholdDb : 0;
    mComp.ratio.value = project.master.compEnabled && !project.master.bypassMastering ? project.master.compRatio : 1;

    const mLim = offline.createDynamicsCompressor();
    mLim.threshold.value = project.master.limiterEnabled && !project.master.bypassMastering ? project.master.limiterCeilingDb : 0;
    mLim.ratio.value = 20;
    mLim.attack.value = 0.002;

    const mGain = offline.createGain();
    mGain.gain.value = dbToGain(project.master.masterGainDb);

    masterIn.connect(mLow);
    mLow.connect(mMid);
    mMid.connect(mHigh);
    mHigh.connect(mComp);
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

      const chGain = offline.createGain();
      const vcaDb = track.dsp.vcaGroup > 0 ? project.vcaGains[track.dsp.vcaGroup - 1] ?? 0 : 0;
      chGain.gain.value = dbToGain(track.dsp.volumeDb + vcaDb);

      const chPan = offline.createStereoPanner();
      chPan.pan.value = Math.max(-1, Math.min(1, track.dsp.pan));

      const chLow = offline.createBiquadFilter();
      chLow.type = 'lowshelf';
      chLow.frequency.value = 100;
      chLow.gain.value = track.dsp.eqBypass ? 0 : track.dsp.eqLowGain;

      const chHigh = offline.createBiquadFilter();
      chHigh.type = 'highshelf';
      chHigh.frequency.value = 8000;
      chHigh.gain.value = track.dsp.eqBypass ? 0 : track.dsp.eqHighGain;

      chLow.connect(chHigh);
      chHigh.connect(chPan);
      chPan.connect(chGain);
      chGain.connect(masterIn);

      for (const clip of track.clips) {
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
              hitGain.connect(chLow);
              src.start(timeSec);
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
