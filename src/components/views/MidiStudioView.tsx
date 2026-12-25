import React, { useEffect, useState } from 'react';
import { Play, Pause, Trash2, Piano } from 'lucide-react';
import type { DawProject, InstrumentType, MidiNote } from '../../types/daw';
import { audioEngine } from '../../audio/engine';

interface MidiStudioViewProps {
  project: DawProject;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
}

const INSTRUMENTS: { id: InstrumentType; label: string }[] = [
  { id: 'acoustic_piano', label: 'Acoustic Piano' },
  { id: 'electric_piano', label: 'Electric Piano' },
  { id: 'organ', label: 'Drawbar Organ' },
  { id: 'synth_lead', label: 'Signature Synth' },
  { id: 'sub_bass', label: 'Sub Bass' },
  { id: 'strings', label: 'Ensemble Strings' },
  { id: 'pad', label: 'Ambient Pad' },
  { id: 'percussion', label: 'Tuned Percussion' },
];

const WHITE_KEYS = [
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
  { note: 61, name: 'C#4', leftPct: 7.5 },
  { note: 63, name: 'D#4', leftPct: 17.5 },
  { note: 66, name: 'F#4', leftPct: 37.5 },
  { note: 68, name: 'G#4', leftPct: 47.5 },
  { note: 70, name: 'A#4', leftPct: 57.5 },
  { note: 73, name: 'C#5', leftPct: 77.5 },
  { note: 75, name: 'D#5', leftPct: 87.5 },
];

const PIANO_ROLL_NOTES = [72, 71, 69, 67, 65, 64, 62, 60];
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const MidiStudioView: React.FC<MidiStudioViewProps> = ({ project, onUpdateProject }) => {
  const [instrument, setInstrument] = useState<InstrumentType>('electric_piano');
  const [activeNote, setActiveNote] = useState<number | null>(null);
  const [seqPlaying, setSeqPlaying] = useState(false);
  const [activeStep, setActiveStep] = useState(-1);
  const [midiDeviceCount, setMidiDeviceCount] = useState<number | null>(null);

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
              audioEngine.playInstrumentNote(instrument, note, velocity / 127, 0.55);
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
          audioEngine.playSample(row.sampleId, row.steps[step] * 0.85);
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

  // QWERTY Keyboard trigger
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)) return;
      const found = WHITE_KEYS.find((k) => k.key === e.key.toLowerCase());
      if (found) {
        setActiveNote(found.note);
        audioEngine.playInstrumentNote(instrument, found.note, 0.85, 0.6);
      }
    };
    const onKeyUp = () => setActiveNote(null);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [instrument]);

  const toggleSeqStep = (rowId: string, stepIdx: number) => {
    onUpdateProject(
      (p) => ({
        ...p,
        stepSequencer: p.stepSequencer.map((row) =>
          row.id === rowId
            ? { ...row, steps: row.steps.map((v, i) => (i === stepIdx ? (v > 0 ? 0 : 0.88) : v)) }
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
      audioEngine.playInstrumentNote(instrument, pitch, 0.8, 0.3);
      return { ...p, midiNotes: [...p.midiNotes, next] };
    }, false);
  };

  const triggerKey = (note: number) => {
    setActiveNote(note);
    audioEngine.playInstrumentNote(instrument, note, 0.88, 0.65);
    window.setTimeout(() => setActiveNote((n) => (n === note ? null : n)), 180);
  };

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 bg-[#0A0A0D] studio-view-enter">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#C8A96A]">
            <Piano className="w-3.5 h-3.5" /> Virtual Instruments, Piano Roll & Step Sequencer
          </div>
          <h2 className="font-[Plus_Jakarta_Sans] text-2xl font-bold text-white mt-0.5">MIDI Production Suite</h2>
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
            className="h-9 px-3 text-xs rounded-md bg-[#181820] border border-white/10 text-white focus:outline-none focus:border-[#C8A96A]"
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
            {seqPlaying ? 'Stop Pattern' : 'Play Pattern'}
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

      {/* 16-Step Drum & Nusantara Percussion Sequencer */}
      <section className="studio-panel rounded-lg p-5 overflow-x-auto">
        <h3 className="text-sm font-semibold text-white mb-3">16-Step Percussion & Ketipung Sequencer ({project.bpm} BPM)</h3>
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
                      className={`h-8 rounded-[3px] border transition-colors cursor-pointer ${
                        isActiveCol ? 'ring-1 ring-white/80' : ''
                      }`}
                      style={{
                        backgroundColor: vel > 0 ? row.color : isBeat ? '#1C1C25' : '#13131A',
                        opacity: vel > 0 ? (row.muted ? 0.3 : 0.92) : 1,
                        borderColor: vel > 0 ? row.color : 'rgba(255,255,255,0.06)',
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
                        className={`h-6 rounded-[2px] border cursor-pointer ${
                          activeStep === step ? 'ring-1 ring-[#C8A96A]' : ''
                        }`}
                        style={{
                          backgroundColor: hit ? '#388BFF' : step % 4 === 0 ? '#1A1A23' : '#121218',
                          borderColor: hit ? '#6CA8FF' : 'rgba(255,255,255,0.05)',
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

      {/* Playable Keyboard */}
      <section className="studio-panel rounded-lg p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-white">Interactive Keyboard Controller</h3>
          <span className="text-xs text-zinc-400">Play with mouse or QWERTY keys (A–L)</span>
        </div>
        <div className="relative h-32 select-none flex gap-1 max-w-3xl">
          {WHITE_KEYS.map((wk) => (
            <button
              key={wk.note}
              type="button"
              onMouseDown={() => triggerKey(wk.note)}
              className={`flex-1 h-full rounded-b-md border border-black/40 flex flex-col justify-end items-center pb-2 transition-colors cursor-pointer ${
                activeNote === wk.note ? 'bg-[#C8A96A] text-black' : 'bg-[#EAEAEF] hover:bg-white text-zinc-700'
              }`}
            >
              <span className="text-[10px] font-mono font-semibold">{wk.name}</span>
              <span className="text-[9px] text-zinc-500 uppercase">{wk.key}</span>
            </button>
          ))}
          {BLACK_KEYS.map((bk) => (
            <button
              key={bk.note}
              type="button"
              onMouseDown={() => triggerKey(bk.note)}
              style={{ left: `${bk.leftPct}%` }}
              className={`absolute top-0 w-[5.5%] h-[60%] rounded-b-md border border-black z-10 cursor-pointer ${
                activeNote === bk.note ? 'bg-[#388BFF]' : 'bg-[#121216] hover:bg-[#1E1E26]'
              }`}
              title={bk.name}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
