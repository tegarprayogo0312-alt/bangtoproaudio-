import React, { useEffect, useState } from 'react';
import { Play, Pause, Trash2, Piano, Drum, Music2, Guitar, Power, Speaker } from 'lucide-react';
import type { DawProject, InstrumentType, MidiNote, SampleId } from '../../types/daw';
import { audioEngine } from '../../audio/engine';
import { RotaryKnob } from '../StudioControls';
import GUITAR_STUDIO_PHOTO from '../../assets/images/electric_acoustic_guitar_1798257103319.jpg';
import GUITAR_AMP_PHOTO from '../../assets/images/guitar_amp_stack_1798257104848.jpg';
import DRUM_KIT_PHOTO from '../../assets/images/acoustic_drum_kit_1798255633491.jpg';
import GRAND_PIANO_PHOTO from '../../assets/images/grand_piano_keys_1798255634088.jpg';

interface MidiStudioViewProps {
  project: DawProject;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
}

const INSTRUMENTS: { id: InstrumentType; label: string }[] = [
  { id: 'electric_guitar', label: 'Electric Strat Clean' },
  { id: 'acoustic_guitar', label: 'Acoustic Dreadnought' },
  { id: 'overdrive_guitar', label: 'Tube Overdrive Lead' },
  { id: 'slap_bass', label: 'Funk Slap Bass' },
  { id: 'acoustic_piano', label: 'Concert Grand Piano' },
  { id: 'electric_piano', label: 'Rhodes Electric Piano' },
  { id: 'organ', label: 'Drawbar Organ' },
  { id: 'strings', label: 'Ensemble Strings' },
  { id: 'sub_bass', label: 'Sub Analog Bass' },
  { id: 'synth_lead', label: 'Signature Synth' },
  { id: 'pad', label: 'Ambient Studio Pad' },
];

type GuitarMode = 'electric_guitar' | 'acoustic_guitar' | 'overdrive_guitar' | 'slap_bass';

const GUITAR_STRINGS = [
  { name: 'E2 (6)', midi: 40 },
  { name: 'A2 (5)', midi: 45 },
  { name: 'D3 (4)', midi: 50 },
  { name: 'G3 (3)', midi: 55 },
  { name: 'B3 (2)', midi: 59 },
  { name: 'E4 (1)', midi: 64 },
];

const GUITAR_CHORDS: { name: string; label: string; notes: number[] }[] = [
  { name: 'Em', label: 'E Minor', notes: [40, 47, 52, 55, 59, 64] },
  { name: 'G', label: 'G Major', notes: [43, 47, 50, 55, 59, 67] },
  { name: 'C', label: 'C Major', notes: [48, 52, 55, 60, 64] },
  { name: 'D', label: 'D Major', notes: [50, 57, 62, 66] },
  { name: 'Am', label: 'A Minor', notes: [45, 52, 57, 60, 64] },
  { name: 'F', label: 'F Major', notes: [41, 48, 53, 57, 60, 65] },
  { name: 'Bm', label: 'B Minor', notes: [47, 54, 59, 62, 66] },
  { name: 'E5', label: 'Rock E5', notes: [40, 47, 52] },
  { name: 'A5', label: 'Rock A5', notes: [45, 52, 57] },
  { name: 'D5', label: 'Rock D5', notes: [50, 57, 62] },
];

interface DrumPadItem {
  id: SampleId;
  label: string;
  sub: string;
  keyHint: string;
  color: string;
  xPct: number;
  yPct: number;
}

const STUDIO_DRUM_PADS: DrumPadItem[] = [
  { id: 'kick', label: 'Kick Drum', sub: '22" Maple Bass', keyHint: '1', color: '#E06C4D', xPct: 55, yPct: 68 },
  { id: 'snare', label: 'Studio Snare', sub: '14" Maple Snare', keyHint: '2', color: '#E59A34', xPct: 44, yPct: 48 },
  { id: 'hihat_c', label: 'Hi-Hat Closed', sub: '14" Bronze Hat', keyHint: '3', color: '#D4B76A', xPct: 35, yPct: 32 },
  { id: 'hihat_o', label: 'Hi-Hat Open', sub: 'Open Sizzle', keyHint: '4', color: '#C8A96A', xPct: 41, yPct: 20 },
  { id: 'tom', label: 'Floor Tom', sub: '16" Maple Tom', keyHint: '5', color: '#CF7A5A', xPct: 70, yPct: 55 },
  { id: 'crash', label: 'Bronze Crash', sub: '18" Crash Cymbal', keyHint: '6', color: '#F59E0B', xPct: 66, yPct: 16 },
  { id: 'ride', label: 'Studio Ride', sub: '20" Ride Cymbal', keyHint: '7', color: '#EAB308', xPct: 81, yPct: 28 },
  { id: 'clap', label: 'Studio Clap', sub: 'Stereo Handclap', keyHint: '8', color: '#F97316', xPct: 24, yPct: 54 },
];

// Full 2-octave Grand Piano keys (C3 to E5)
const WHITE_KEYS = [
  { note: 48, name: 'C3', key: 'z' },
  { note: 50, name: 'D3', key: 'x' },
  { note: 52, name: 'E3', key: 'c' },
  { note: 53, name: 'F3', key: 'v' },
  { note: 55, name: 'G3', key: 'b' },
  { note: 57, name: 'A3', key: 'n' },
  { note: 59, name: 'B3', key: 'm' },
  { note: 60, name: 'C4', key: 'a' },
  { note: 62, name: 'D4', key: 's' },
  { note: 64, name: 'E4', key: 'd' },
  { note: 65, name: 'F4', key: 'f' },
  { note: 67, name: 'G4', key: 'g' },
  { note: 69, name: 'A4', key: 'h' },
  { note: 71, name: 'B4', key: 'j' },
  { note: 72, name: 'C5', key: 'k' },
  { note: 74, name: 'D5', key: 'l' },
  { note: 76, name: 'E5', key: ';' },
];

const BLACK_KEYS = [
  { note: 49, name: 'C#3', afterWhiteIdx: 0 },
  { note: 51, name: 'D#3', afterWhiteIdx: 1 },
  { note: 54, name: 'F#3', afterWhiteIdx: 3 },
  { note: 56, name: 'G#3', afterWhiteIdx: 4 },
  { note: 58, name: 'A#3', afterWhiteIdx: 5 },
  { note: 61, name: 'C#4', afterWhiteIdx: 7 },
  { note: 63, name: 'D#4', afterWhiteIdx: 8 },
  { note: 66, name: 'F#4', afterWhiteIdx: 10 },
  { note: 68, name: 'G#4', afterWhiteIdx: 11 },
  { note: 70, name: 'A#4', afterWhiteIdx: 12 },
  { note: 73, name: 'C#5', afterWhiteIdx: 14 },
  { note: 75, name: 'D#5', afterWhiteIdx: 15 },
];

const PIANO_ROLL_NOTES = [72, 71, 69, 67, 65, 64, 62, 60];
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const MidiStudioView: React.FC<MidiStudioViewProps> = ({ project, onUpdateProject }) => {
  const [instrument, setInstrument] = useState<InstrumentType>('electric_guitar');
  const [guitarMode, setGuitarMode] = useState<GuitarMode>('electric_guitar');
  const [activeNote, setActiveNote] = useState<number | null>(null);
  const [activeDrumPad, setActiveDrumPad] = useState<SampleId | null>(null);
  const [activeChord, setActiveChord] = useState<string | null>(null);
  const [activeStringIdx, setActiveStringIdx] = useState<number | null>(null);
  const [seqPlaying, setSeqPlaying] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [midiDeviceCount, setMidiDeviceCount] = useState<number | null>(null);

  // Boutique Tube Guitar Amplifier Head + 4x12 Cabinet State
  const [ampPowerOn, setAmpPowerOn] = useState(true);
  const [ampGain, setAmpGain] = useState(0.28);
  const [ampBassDb, setAmpBassDb] = useState(1.5);
  const [ampMidDb, setAmpMidDb] = useState(0.5);
  const [ampTrebleDb, setAmpTrebleDb] = useState(2.0);
  const [ampPresenceDb, setAmpPresenceDb] = useState(1.2);
  const [ampReverb, setAmpReverb] = useState(0.22);
  const [ampMasterVol, setAmpMasterVol] = useState(0.85);
  const [ampCabType, setAmpCabType] = useState<'4x12' | '2x12' | 'acoustic_direct'>('4x12');

  const currentAmpConfig = {
    powerOn: ampPowerOn,
    gain: ampGain,
    bassDb: ampBassDb,
    midDb: ampMidDb,
    trebleDb: ampTrebleDb,
    presenceDb: ampPresenceDb,
    masterVol: ampMasterVol,
    cabType: ampCabType,
    reverbSend: ampReverb,
  };

  // Detect real Web MIDI API hardware controllers if available
  useEffect(() => {
    const nav = navigator as Navigator & {
      requestMIDIAccess?: () => Promise<{ inputs: Map<string, { onmidimessage: ((e: { data: Uint8Array }) => void) | null }> }>;
    };
    if (!nav.requestMIDIAccess) return;
    nav
      .requestMIDIAccess()
      .then((access) => {
        setMidiDeviceCount(access.inputs.size);
        access.inputs.forEach((input) => {
          input.onmidimessage = (e) => {
            if (!e.data || e.data.length < 3) return;
            const [cmd, note, velocity] = e.data;
            if (cmd === 144 && velocity > 0) {
              audioEngine.playInstrumentNote(instrument, note, velocity / 127, 0.75);
            }
          };
        });
      })
      .catch(() => setMidiDeviceCount(0));
  }, [instrument]);

  // Step Sequencer + Piano Roll standalone loop
  useEffect(() => {
    if (!seqPlaying) {
      setActiveStep(-1);
      return;
    }
    const stepMs = (60 / Math.max(40, project.bpm) / 4) * 1000;
    let step = 0;
    const id = window.setInterval(() => {
      setActiveStep(step);
      for (const row of project.stepSequencer) {
        if (!row.muted && row.steps[step] > 0) {
          audioEngine.playSample(row.sampleId, row.steps[step] * 0.8);
        }
      }
      for (const mn of project.midiNotes) {
        if (mn.startStep === step) {
          audioEngine.playInstrumentNote(instrument, mn.pitch, mn.velocity, (stepMs / 1000) * Math.max(1, mn.lengthSteps));
        }
      }
      step = (step + 1) % 16;
    }, stepMs);
    return () => window.clearInterval(id);
  }, [seqPlaying, project.bpm, project.stepSequencer, project.midiNotes, instrument]);

  const pluckGuitarString = (idx: number, midi: number) => {
    setActiveStringIdx(idx);
    audioEngine.playGuitarAmpNote(guitarMode, midi, 0.88, currentAmpConfig);
    window.setTimeout(() => setActiveStringIdx((curr) => (curr === idx ? null : curr)), 160);
  };

  const strumGuitarChord = (chordName: string, notes: number[]) => {
    setActiveChord(chordName);
    notes.forEach((midi, i) => {
      window.setTimeout(() => {
        audioEngine.playGuitarAmpNote(guitarMode, midi, 0.76, currentAmpConfig);
      }, i * 24);
    });
    window.setTimeout(() => setActiveChord((curr) => (curr === chordName ? null : curr)), 220);
  };

  const triggerDrum = (sampleId: SampleId) => {
    setActiveDrumPad(sampleId);
    audioEngine.playSample(sampleId, 0.9);
    window.setTimeout(() => setActiveDrumPad((curr) => (curr === sampleId ? null : curr)), 150);
  };

  const triggerKey = (note: number) => {
    setActiveNote(note);
    if (
      instrument === 'electric_guitar' ||
      instrument === 'acoustic_guitar' ||
      instrument === 'overdrive_guitar' ||
      instrument === 'slap_bass'
    ) {
      audioEngine.playGuitarAmpNote(instrument, note, 0.85, currentAmpConfig);
    } else {
      audioEngine.playInstrumentNote(instrument, note, 0.85, 0.85);
    }
    window.setTimeout(() => setActiveNote((n) => (n === note ? null : n)), 180);
  };

  // QWERTY Keyboard trigger for Grand Piano / Guitar & Drum Kit
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      const lower = e.key.toLowerCase();
      const foundKey = WHITE_KEYS.find((k) => k.key === lower);
      if (foundKey) {
        triggerKey(foundKey.note);
        return;
      }
      const foundDrum = STUDIO_DRUM_PADS.find((d) => d.keyHint === lower);
      if (foundDrum) {
        triggerDrum(foundDrum.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [instrument, ampPowerOn, ampGain, ampBassDb, ampMidDb, ampTrebleDb, ampPresenceDb, ampReverb, ampMasterVol, ampCabType]);

  const toggleSeqStep = (rowId: string, stepIdx: number) => {
    onUpdateProject(
      (p) => ({
        ...p,
        stepSequencer: p.stepSequencer.map((row) =>
          row.id === rowId
            ? { ...row, steps: row.steps.map((v, i) => (i === stepIdx ? (v > 0 ? 0 : 0.85) : v)) }
            : row,
        ),
      }),
      false,
    );
  };

  const toggleSeqMute = (rowId: string) => {
    onUpdateProject(
      (p) => ({
        ...p,
        stepSequencer: p.stepSequencer.map((row) => (row.id === rowId ? { ...row, muted: !row.muted } : row)),
      }),
      false,
    );
  };

  const togglePianoNote = (pitch: number, startStep: number) => {
    onUpdateProject((p) => {
      const exists = p.midiNotes.find((n) => n.pitch === pitch && n.startStep === startStep);
      if (exists) {
        return { ...p, midiNotes: p.midiNotes.filter((n) => n.id !== exists.id) };
      }
      const next: MidiNote = {
        id: `mn-${Date.now()}`,
        pitch,
        startStep,
        lengthSteps: 2,
        velocity: 0.82,
      };
      audioEngine.playInstrumentNote(instrument, pitch, 0.8, 0.45);
      return { ...p, midiNotes: [...p.midiNotes, next] };
    }, false);
  };

  const applyGuitarPreset = (mode: GuitarMode) => {
    setGuitarMode(mode);
    setInstrument(mode);
    if (mode === 'electric_guitar') {
      setAmpGain(0.18);
      setAmpBassDb(1.0);
      setAmpMidDb(0.5);
      setAmpTrebleDb(2.5);
      setAmpPresenceDb(1.8);
      setAmpCabType('2x12');
    } else if (mode === 'acoustic_guitar') {
      setAmpGain(0);
      setAmpBassDb(0.5);
      setAmpMidDb(-0.5);
      setAmpTrebleDb(2.2);
      setAmpPresenceDb(1.5);
      setAmpCabType('acoustic_direct');
    } else if (mode === 'overdrive_guitar') {
      setAmpGain(0.75);
      setAmpBassDb(2.0);
      setAmpMidDb(2.5);
      setAmpTrebleDb(1.5);
      setAmpPresenceDb(2.0);
      setAmpCabType('4x12');
    } else {
      setAmpGain(0.12);
      setAmpBassDb(4.0);
      setAmpMidDb(-1.0);
      setAmpTrebleDb(2.0);
      setAmpPresenceDb(1.0);
      setAmpCabType('2x12');
    }
  };

  return (
    <div className="h-full overflow-y-auto p-5 sm:p-6 space-y-6 bg-[#0A0A0D] studio-view-enter">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#C8A96A]">
            <Guitar className="w-3.5 h-3.5" /> Electric &amp; Acoustic Guitar, Tube Guitar Amp, Acoustic Drum Kit &amp; Concert Grand Piano
          </div>
          <h2 className="font-[Plus_Jakarta_Sans] text-2xl font-bold text-white mt-0.5">
            Full Studio Instruments &amp; Tube Amp Suite
          </h2>
          {midiDeviceCount !== null && (
            <p className="text-xs text-zinc-400 mt-0.5">
              Hardware MIDI inputs detected: <span className="font-mono text-zinc-200">{midiDeviceCount}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={instrument}
            onChange={(e) => setInstrument(e.target.value as InstrumentType)}
            className="h-9 px-3 text-xs rounded-md bg-[#181820] border border-white/10 text-white"
          >
            {INSTRUMENTS.map((ins) => (
              <option key={ins.id} value={ins.id}>{ins.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setSeqPlaying((p) => !p)}
            className={`h-9 px-4 text-xs font-semibold rounded-md flex items-center gap-1.5 cursor-pointer ${
              seqPlaying ? 'bg-[#388BFF] text-white' : 'accent-btn'
            }`}
          >
            {seqPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {seqPlaying ? 'Stop Band Pattern' : 'Play Band Pattern'}
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateProject((p) => ({
                ...p,
                stepSequencer: p.stepSequencer.map((r) => ({ ...r, steps: Array(16).fill(0) })),
                midiNotes: [],
              }), true)
            }
            className="h-9 px-3 text-xs rounded-md bg-[#1A1A22] border border-white/10 text-zinc-300 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      </div>

      {/* SECTION 1: PHOTOREALISTIC GUITAR STUDIO + TUBE GUITAR AMPLIFIER & 4x12 CABINET */}
      <section className="rounded-xl border border-white/12 bg-[#0E0F15] overflow-hidden shadow-2xl">
        <div className="px-5 py-3 bg-[#12131B] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Guitar className="w-4 h-4 text-[#C8A96A]" />
            <span className="text-sm font-bold text-white">
              Electric Stratocaster, Acoustic Dreadnought, Bass &amp; Velocity-50 Tube Guitar Stack
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'electric_guitar', label: 'Strat Clean' },
                { id: 'acoustic_guitar', label: 'Acoustic Steel' },
                { id: 'overdrive_guitar', label: 'Tube Overdrive' },
                { id: 'slap_bass', label: 'Slap Bass' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => applyGuitarPreset(m.id)}
                className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                  guitarMode === m.id
                    ? 'bg-[#C8A96A] text-black border-[#E6CFA0]'
                    : 'bg-[#181A24] text-zinc-300 border-white/10 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 border-b border-white/10">
          {/* Left: Photorealistic Electric & Acoustic Guitars + Transparent Interactive String/Chord Zones */}
          <div className="flex flex-col border-b xl:border-b-0 xl:border-r border-white/10">
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-black select-none">
              <img
                src={GUITAR_STUDIO_PHOTO}
                alt="Electric Stratocaster and Acoustic Dreadnought Guitars"
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full h-full object-cover"
              />
              {/* 100% Transparent clickable zones directly on Electric (left) & Acoustic (right) guitars */}
              <button
                type="button"
                title="Klik Gitar Elektrik (Stratocaster) untuk memetik & pilih mode Elektrik"
                onMouseDown={() => {
                  applyGuitarPreset('electric_guitar');
                  strumGuitarChord('Em', [40, 47, 52, 55, 59, 64]);
                }}
                style={{ left: '25%', top: '12%', width: '24%', height: '80%' }}
                className="absolute bg-transparent cursor-pointer"
              />
              <button
                type="button"
                title="Klik Gitar Akustik untuk memetik & pilih mode Akustik"
                onMouseDown={() => {
                  applyGuitarPreset('acoustic_guitar');
                  strumGuitarChord('G', [43, 47, 50, 55, 59, 67]);
                }}
                style={{ left: '51%', top: '12%', width: '26%', height: '80%' }}
                className="absolute bg-transparent cursor-pointer"
              />
            </div>

            {/* Playable 6-String Plucking Bar + 10 Studio Guitar Chords */}
            <div className="p-4 bg-[#101118] space-y-3 flex-1">
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span>6-STRING GUITAR PLUCK (E · A · D · G · B · E)</span>
                <span className="text-[#C8A96A]">Klik gitar di foto atau senar/chord</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {GUITAR_STRINGS.map((st, idx) => (
                  <button
                    key={st.name}
                    type="button"
                    onMouseDown={() => pluckGuitarString(idx, st.midi)}
                    className={`h-9 rounded border text-xs font-mono font-bold cursor-pointer ${
                      activeStringIdx === idx
                        ? 'bg-[#C8A96A] text-black border-[#E6CFA0]'
                        : 'bg-[#171923] text-zinc-200 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {st.name}
                  </button>
                ))}
              </div>

              <div className="pt-1">
                <div className="text-[11px] font-mono text-zinc-400 mb-2">INSTANT CHORD STRUMMER</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {GUITAR_CHORDS.map((ch) => (
                    <button
                      key={ch.name}
                      type="button"
                      onMouseDown={() => strumGuitarChord(ch.name, ch.notes)}
                      className={`py-2 px-1 rounded border text-center cursor-pointer ${
                        activeChord === ch.name
                          ? 'bg-[#C8A96A] text-black border-[#E6CFA0]'
                          : 'bg-[#171923] text-white border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="text-xs font-bold">{ch.name}</div>
                      <div className={`text-[9px] ${activeChord === ch.name ? 'text-black/75' : 'text-zinc-400'}`}>
                        {ch.label}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Photorealistic Vacuum Tube Guitar Amplifier Head + 4x12 Speaker Cabinet */}
          <div className="flex flex-col">
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-black select-none">
              <img
                src={GUITAR_AMP_PHOTO}
                alt="Boutique Vacuum Tube Guitar Amplifier Head and 4x12 Speaker Cabinet"
                referrerPolicy="no-referrer"
                draggable={false}
                className={`w-full h-full object-cover transition-all duration-300 ${
                  ampPowerOn ? 'brightness-100' : 'brightness-[0.38] grayscale'
                }`}
              />
              {/* 100% Transparent clickable power switch right over the Amp Head's physical Power Toggle */}
              <button
                type="button"
                title={ampPowerOn ? 'Tube Amp Power ON (Klik untuk Standby)' : 'Tube Amp Standby (Klik untuk Nyalakan)'}
                onClick={() => setAmpPowerOn((p) => !p)}
                style={{ left: '31.5%', top: '30%', width: '6.5%', height: '6%' }}
                className="absolute bg-transparent cursor-pointer"
              />
            </div>

            {/* Live Tube Guitar Amp Tone Stack + Speaker Cabinet Sim */}
            <div className="p-4 bg-[#101118] space-y-3.5 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Speaker className="w-4 h-4 text-[#C8A96A]" />
                  <span className="text-xs font-bold text-white">VELOCITY 50 TUBE AMP &amp; CABINET SIM</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: '4x12', label: '4×12 Cab' },
                      { id: '2x12', label: '2×12 Open' },
                      { id: 'acoustic_direct', label: 'Direct DI' },
                    ] as const
                  ).map((cab) => (
                    <button
                      key={cab.id}
                      type="button"
                      onClick={() => setAmpCabType(cab.id)}
                      className={`px-2 py-1 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                        ampCabType === cab.id
                          ? 'bg-[#C8A96A] text-black border-[#E6CFA0]'
                          : 'bg-[#181A24] text-zinc-300 border-white/10'
                      }`}
                    >
                      {cab.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setAmpPowerOn((p) => !p)}
                    className={`h-7 px-2.5 rounded text-[10px] font-mono font-bold border flex items-center gap-1 cursor-pointer ${
                      ampPowerOn
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45'
                        : 'bg-zinc-800 text-zinc-400 border-white/15'
                    }`}
                  >
                    <Power className="w-3 h-3" /> {ampPowerOn ? 'ON' : 'STBY'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 items-center pt-1">
                <RotaryKnob label="Gain" value={ampGain} min={0} max={1} step={0.02} defaultValue={0.28} formatValue={(v) => `${Math.round(v * 100)}%`} accent="#F59E0B" size={44} onChange={setAmpGain} />
                <RotaryKnob label="Bass" value={ampBassDb} min={-12} max={12} step={0.5} defaultValue={1.5} bipolar unit="dB" accent="#E06C4D" size={44} onChange={setAmpBassDb} />
                <RotaryKnob label="Middle" value={ampMidDb} min={-12} max={12} step={0.5} defaultValue={0.5} bipolar unit="dB" accent="#C8A96A" size={44} onChange={setAmpMidDb} />
                <RotaryKnob label="Treble" value={ampTrebleDb} min={-12} max={12} step={0.5} defaultValue={2.0} bipolar unit="dB" accent="#38BDF8" size={44} onChange={setAmpTrebleDb} />
                <RotaryKnob label="Presence" value={ampPresenceDb} min={-8} max={8} step={0.5} defaultValue={1.2} bipolar unit="dB" accent="#A855F7" size={44} onChange={setAmpPresenceDb} />
                <RotaryKnob label="Reverb" value={ampReverb} min={0} max={0.8} step={0.02} defaultValue={0.22} formatValue={(v) => `${Math.round(v * 100)}%`} accent="#36B37E" size={44} onChange={setAmpReverb} />
                <RotaryKnob label="Master" value={ampMasterVol} min={0.1} max={1.1} step={0.02} defaultValue={0.85} formatValue={(v) => `${Math.round(v * 100)}%`} accent="#C8A96A" size={44} onChange={setAmpMasterVol} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: PHOTOREALISTIC ACOUSTIC MAPLE DRUM KIT (100% PURE STUDIO DRUMS) */}
      <section className="rounded-xl border border-white/12 bg-[#0E0F15] overflow-hidden shadow-2xl">
        <div className="px-5 py-3 bg-[#12131B] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Drum className="w-4 h-4 text-[#C8A96A]" />
            <span className="text-sm font-bold text-white">
              Acoustic Maple Studio Drum Kit (Klik Langsung pada Drum / Tombol 1–8)
            </span>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">24-bit Clean Acoustic Headroom</span>
        </div>

        <div className="relative h-64 sm:h-80 w-full overflow-hidden bg-black select-none">
          <img
            src={DRUM_KIT_PHOTO}
            alt="Real Maple Acoustic Studio Drum Kit"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-cover object-center"
          />
          {/* 100% Transparent Hit Zones Directly on the Real Drum Photo — Zero Touch Flash */}
          {STUDIO_DRUM_PADS.map((pad) => (
            <button
              key={pad.id}
              type="button"
              title={`${pad.label} [Key ${pad.keyHint}]`}
              onMouseDown={() => triggerDrum(pad.id)}
              style={{ left: `${pad.xPct}%`, top: `${pad.yPct}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-transparent cursor-pointer"
            />
          ))}
        </div>

        {/* Fast Tactile Drum Pad Bar Below Photo */}
        <div className="p-3.5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 bg-[#101118] border-t border-white/10">
          {STUDIO_DRUM_PADS.map((pad) => {
            const hit = activeDrumPad === pad.id;
            return (
              <button
                key={`pad-${pad.id}`}
                type="button"
                onMouseDown={() => triggerDrum(pad.id)}
                style={{ borderColor: hit ? '#ffffff' : `${pad.color}66` }}
                className={`p-2 rounded-md border text-left cursor-pointer ${
                  hit ? 'bg-[#C8A96A] text-black' : 'bg-[#171822] text-white'
                }`}
              >
                <div className="text-[10px] font-bold truncate">{pad.label}</div>
                <div className={`text-[9px] font-mono ${hit ? 'text-black/75' : 'text-zinc-400'}`}>
                  Key {pad.keyHint}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: PHOTOREALISTIC CONCERT GRAND PIANO & KEYS STAGE */}
      <section className="rounded-xl border border-white/12 bg-[#0E0F15] overflow-hidden shadow-2xl">
        <div className="relative h-44 sm:h-52 w-full overflow-hidden bg-black">
          <img
            src={GRAND_PIANO_PHOTO}
            alt="Concert Grand Piano Keys"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090D]/85 via-[#09090D]/35 to-[#09090D]/75" />
          <div className="absolute inset-0 p-5 flex flex-col justify-between">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono font-bold text-[#E6CFA0] flex items-center gap-1.5">
                <Music2 className="w-3.5 h-3.5" /> CONCERT GRAND PIANO, GUITAR &amp; STUDIO KEYS ENGINE
              </span>
              <span className="text-xs font-mono text-zinc-200">
                Keyboard: Z–M &amp; A–L
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {INSTRUMENTS.map((ins) => (
                <button
                  key={ins.id}
                  type="button"
                  onClick={() => setInstrument(ins.id)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold border cursor-pointer ${
                    instrument === ins.id
                      ? 'bg-[#C8A96A] text-black border-[#E6CFA0]'
                      : 'bg-black/70 text-zinc-200 border-white/15'
                  }`}
                >
                  {ins.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Full 2-Octave Playable Realistic Piano Keyboard */}
        <div className="p-4 bg-[#101118] border-t border-white/10 overflow-x-auto">
          <div className="relative h-36 select-none flex gap-[3px] min-w-[740px]">
            {WHITE_KEYS.map((wk) => (
              <button
                key={wk.note}
                type="button"
                onMouseDown={() => triggerKey(wk.note)}
                className={`flex-1 h-full rounded-b-md border border-black/50 flex flex-col justify-end items-center pb-2 cursor-pointer ${
                  activeNote === wk.note
                    ? 'bg-[#C8A96A] text-black'
                    : 'bg-gradient-to-b from-[#F5F5F7] to-[#E2E2E8] text-zinc-700'
                }`}
              >
                <span className="text-[10px] font-mono font-bold">{wk.name}</span>
                <span className="text-[9px] text-zinc-500 uppercase">{wk.key}</span>
              </button>
            ))}
            {BLACK_KEYS.map((bk) => {
              const leftPct = ((bk.afterWhiteIdx + 0.68) / WHITE_KEYS.length) * 100;
              return (
                <button
                  key={bk.note}
                  type="button"
                  onMouseDown={() => triggerKey(bk.note)}
                  style={{ left: `${leftPct}%`, width: `${(0.64 / WHITE_KEYS.length) * 100}%` }}
                  className={`absolute top-0 h-[62%] rounded-b-md border border-black z-10 cursor-pointer ${
                    activeNote === bk.note
                      ? 'bg-[#388BFF]'
                      : 'bg-gradient-to-b from-[#25252D] to-[#0E0E12]'
                  }`}
                  title={bk.name}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* 16-Step Full Band Drum, Guitar & Bass Sequencer */}
      <section className="studio-panel rounded-lg p-5 overflow-x-auto">
        <h3 className="text-sm font-semibold text-white mb-3">16-Step Studio Band, Guitar &amp; Drum Sequencer ({project.bpm} BPM)</h3>
        <div className="min-w-[740px] space-y-2">
          {project.stepSequencer.map((row) => (
            <div key={row.id} className="flex items-center gap-2">
              <div className="w-32 shrink-0 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => audioEngine.playSample(row.sampleId, 0.85)}
                  className="text-xs font-medium text-zinc-200 hover:text-white truncate cursor-pointer text-left"
                >
                  {row.name}
                </button>
                <button
                  type="button"
                  onClick={() => toggleSeqMute(row.id)}
                  className={`w-5 h-5 text-[9px] font-bold rounded cursor-pointer shrink-0 ${
                    row.muted ? 'bg-amber-500 text-black' : 'bg-[#202029] text-zinc-400'
                  }`}
                >
                  M
                </button>
              </div>
              <div className="flex-1 grid grid-cols-16 gap-1">
                {row.steps.map((vel, sIdx) => {
                  const isBeat = sIdx % 4 === 0;
                  const isActiveCol = activeStep === sIdx;
                  return (
                    <button
                      key={sIdx}
                      type="button"
                      onClick={() => toggleSeqStep(row.id, sIdx)}
                      className={`h-8 rounded-[3px] border cursor-pointer ${
                        isActiveCol ? 'border-white' : ''
                      }`}
                      style={{
                        backgroundColor: vel > 0 ? row.color : isBeat ? '#1C1C25' : '#13131A',
                        opacity: vel > 0 ? (row.muted ? 0.3 : 0.92) : 1,
                        borderColor: isActiveCol ? '#ffffff' : vel > 0 ? row.color : 'rgba(255,255,255,0.06)',
                      }}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Piano Roll Editor */}
      <section className="studio-panel rounded-lg p-5 overflow-x-auto">
        <h3 className="text-sm font-semibold text-white mb-3">MIDI Piano Roll ({INSTRUMENTS.find((i) => i.id === instrument)?.label})</h3>
        <div className="min-w-[740px] space-y-1">
          {PIANO_ROLL_NOTES.map((pitch) => {
            const label = `${NOTE_NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;
            return (
              <div key={pitch} className="flex items-center gap-2">
                <span className="w-10 text-[10px] font-mono text-zinc-400 shrink-0">{label}</span>
                <div className="flex-1 grid grid-cols-16 gap-1">
                  {Array.from({ length: 16 }).map((_, step) => {
                    const hit = project.midiNotes.find((n) => n.pitch === pitch && n.startStep === step);
                    return (
                      <button
                        key={step}
                        type="button"
                        onClick={() => togglePianoNote(pitch, step)}
                        className="h-6 rounded-[2px] border cursor-pointer"
                        style={{
                          backgroundColor: hit ? '#388BFF' : step % 4 === 0 ? '#1A1A23' : '#121218',
                          borderColor: activeStep === step ? '#C8A96A' : hit ? '#6CA8FF' : 'rgba(255,255,255,0.05)',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
