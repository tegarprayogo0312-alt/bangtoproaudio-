import React, { useEffect, useRef, useState } from 'react';
import { Disc3, Play, Pause, Upload, RotateCcw } from 'lucide-react';
import type { DJDeckState, SampleId } from '../../types/daw';
import { audioEngine } from '../../audio/engine';
import { RotaryKnob } from '../StudioControls';
import { SAMPLE_CATALOG } from '../../audio/sampleSynth';
import DJ_IMG from '../../assets/images/bpa_dj_booth_1798238997748.jpg';

const INITIAL_DECK_A: DJDeckState = {
  label: 'Deck A',
  trackName: 'Dangdut Groove Loop (128 BPM)',
  bpm: 128,
  baseBpm: 128,
  playing: false,
  pitchPercent: 0,
  eqLow: 0,
  eqMid: 0,
  eqHigh: 0,
  filter: 0,
  volume: 0.85,
  loopActive: true,
  loopBars: 2,
  cuePoint: 0,
  hotCues: [0, 1.87, null, null],
  positionSec: 0,
  durationSec: 3.75,
  cueMonitor: false,
  bufferKey: null,
};

const INITIAL_DECK_B: DJDeckState = {
  label: 'Deck B',
  trackName: 'Club Electric Guitar Groove (132 BPM)',
  bpm: 132,
  baseBpm: 132,
  playing: false,
  pitchPercent: 0,
  eqLow: 0,
  eqMid: 0,
  eqHigh: 0,
  filter: 0,
  volume: 0.85,
  loopActive: true,
  loopBars: 2,
  cuePoint: 0,
  hotCues: [0, 1.82, null, null],
  positionSec: 0,
  durationSec: 3.63,
  cueMonitor: false,
  bufferKey: null,
};

export const DjWorkstationView: React.FC = () => {
  const [deckA, setDeckA] = useState<DJDeckState>(INITIAL_DECK_A);
  const [deckB, setDeckB] = useState<DJDeckState>(INITIAL_DECK_B);
  const [crossfader, setCrossfader] = useState(0);
  const [peaksA, setPeaksA] = useState<number[]>(() => Array(90).fill(0.28));
  const [peaksB, setPeaksB] = useState<number[]>(() => Array(90).fill(0.28));
  const loadedRef = useRef(false);
  const fileARef = useRef<HTMLInputElement>(null);
  const fileBRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loadedRef.current) {
      loadedRef.current = true;
      const dA = audioEngine.loadDJDeckSample('A', 'guitar_clean');
      const dB = audioEngine.loadDJDeckSample('B', 'synth_c4');
      setPeaksA(audioEngine.getDJDeckPeaks('A'));
      setPeaksB(audioEngine.getDJDeckPeaks('B'));
      if (dA > 0) setDeckA((p) => ({ ...p, durationSec: dA }));
      if (dB > 0) setDeckB((p) => ({ ...p, durationSec: dB }));
    }

    const timer = window.setInterval(() => {
      setDeckA((p) => (p.playing ? { ...p, positionSec: audioEngine.getDJDeckPosition('A') } : p));
      setDeckB((p) => (p.playing ? { ...p, positionSec: audioEngine.getDJDeckPosition('B') } : p));
    }, 60);

    return () => {
      window.clearInterval(timer);
      audioEngine.stopDJDeck('A');
      audioEngine.stopDJDeck('B');
    };
  }, []);

  const updateDeck = (which: 'A' | 'B', patch: Partial<DJDeckState>) => {
    if (which === 'A') {
      setDeckA((prev) => {
        const next = { ...prev, ...patch, bpm: Number((prev.baseBpm * (1 + (patch.pitchPercent ?? prev.pitchPercent) / 100)).toFixed(1)) };
        audioEngine.updateDJDeckDsp('A', next);
        return next;
      });
    } else {
      setDeckB((prev) => {
        const next = { ...prev, ...patch, bpm: Number((prev.baseBpm * (1 + (patch.pitchPercent ?? prev.pitchPercent) / 100)).toFixed(1)) };
        audioEngine.updateDJDeckDsp('B', next);
        return next;
      });
    }
  };

  const togglePlay = (which: 'A' | 'B') => {
    const state = which === 'A' ? deckA : deckB;
    if (state.playing) {
      audioEngine.stopDJDeck(which);
      updateDeck(which, { playing: false });
    } else {
      audioEngine.playDJDeck(which, state);
      updateDeck(which, { playing: true });
    }
  };

  const handleFileLoad = async (which: 'A' | 'B', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await audioEngine.loadDJDeckFile(which, file);
    if (which === 'A') {
      setPeaksA(res.peaks);
      setDeckA((p) => ({ ...p, trackName: res.name, durationSec: res.durationSec, positionSec: 0, playing: false }));
    } else {
      setPeaksB(res.peaks);
      setDeckB((p) => ({ ...p, trackName: res.name, durationSec: res.durationSec, positionSec: 0, playing: false }));
    }
    e.target.value = '';
  };

  const syncDeck = (target: 'A' | 'B') => {
    const src = target === 'A' ? deckB : deckA;
    const dst = target === 'A' ? deckA : deckB;
    const requiredPitch = ((src.bpm / dst.baseBpm) - 1) * 100;
    updateDeck(target, { pitchPercent: Math.max(-16, Math.min(16, Number(requiredPitch.toFixed(1)))) });
  };

  const renderDeck = (which: 'A' | 'B', state: DJDeckState, peaks: number[], fileRef: React.RefObject<HTMLInputElement | null>, accent: string) => {
    const progressPct = state.durationSec > 0 ? Math.min(100, (state.positionSec / state.durationSec) * 100) : 0;

    return (
      <div className="studio-panel rounded-xl p-5 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold" style={{ color: accent }}>{state.label}</div>
            <h3 className="text-sm font-semibold text-white truncate mt-0.5">{state.trackName}</h3>
          </div>
          <div className="text-right shrink-0">
            <div className="text-lg font-mono tabular-nums font-bold text-white">{state.bpm.toFixed(1)}</div>
            <div className="text-[10px] text-zinc-400">BPM</div>
          </div>
        </div>

        {/* Waveform progress view */}
        <div className="relative h-16 rounded-md bg-[#08080B] border border-white/[0.06] flex items-center gap-[2px] px-1 overflow-hidden">
          {peaks.map((pk, idx) => {
            const pct = (idx / peaks.length) * 100;
            const passed = pct <= progressPct;
            return (
              <div
                key={idx}
                className="flex-1 rounded-[1px]"
                style={{
                  height: `${Math.max(12, pk * 88)}%`,
                  backgroundColor: passed ? accent : 'rgba(255,255,255,0.2)',
                }}
              />
            );
          })}
          <div className="absolute top-0 bottom-0 w-[2px] bg-white" style={{ left: `${progressPct}%` }} />
        </div>

        {/* Platter + Pitch Control */}
        <div className="flex items-center justify-between gap-4 py-1">
          <div className="relative w-28 h-28 rounded-full border-2 flex items-center justify-center bg-[#0C0C11] shrink-0" style={{ borderColor: state.playing ? accent : 'rgba(255,255,255,0.14)' }}>
            <Disc3
              className="w-20 h-20 text-zinc-600"
              style={{
                color: state.playing ? accent : undefined,
                transform: `rotate(${state.positionSec * 120}deg)`,
              }}
            />
          </div>

          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => togglePlay(which)}
                className="h-9 px-4 text-xs font-semibold rounded-md text-black flex items-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: accent }}
              >
                {state.playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {state.playing ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.stopDJDeck(which);
                  updateDeck(which, { playing: false, positionSec: state.cuePoint });
                }}
                className="h-9 px-3 text-xs font-medium rounded-md bg-[#1A1A22] border border-white/10 text-zinc-200 hover:text-white cursor-pointer"
              >
                Cue
              </button>
              <button
                type="button"
                onClick={() => syncDeck(which)}
                className="h-9 px-3 text-xs font-medium rounded-md bg-[#1A1A22] border border-white/10 text-zinc-200 hover:border-[#C8A96A] cursor-pointer"
              >
                Sync
              </button>
              <input ref={fileRef} type="file" accept="audio/*" onChange={(e) => handleFileLoad(which, e)} className="hidden" />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-9 px-3 text-xs rounded-md bg-[#1A1A22] border border-white/10 text-zinc-200 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Load
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-zinc-400">
                <span>Tempo / Pitch</span>
                <span className="font-mono tabular-nums text-white">{state.pitchPercent > 0 ? '+' : ''}{state.pitchPercent.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={-16}
                max={16}
                step={0.1}
                value={state.pitchPercent}
                onChange={(e) => updateDeck(which, { pitchPercent: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>

            {/* Hot cues */}
            <div className="flex items-center gap-1.5">
              {[0, 1, 2, 3].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    const cue = state.hotCues[idx];
                    if (cue === null) {
                      const next = [...state.hotCues];
                      next[idx] = state.positionSec;
                      updateDeck(which, { hotCues: next });
                    } else {
                      const updated = { ...state, positionSec: cue };
                      audioEngine.playDJDeck(which, updated);
                      updateDeck(which, { positionSec: cue, playing: true });
                    }
                  }}
                  className={`flex-1 h-7 text-[10px] font-mono rounded border cursor-pointer ${
                    state.hotCues[idx] !== null ? 'bg-white/10 border-white/25 text-white' : 'bg-[#14141A] border-white/5 text-zinc-500'
                  }`}
                >
                  C{idx + 1}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Deck 3-Band EQ + Filter */}
        <div className="pt-3 border-t border-white/[0.07] grid grid-cols-5 gap-2">
          <RotaryKnob label="Low" value={state.eqLow} min={-24} max={6} defaultValue={0} bipolar size={40} accent={accent} onChange={(v) => updateDeck(which, { eqLow: v })} />
          <RotaryKnob label="Mid" value={state.eqMid} min={-24} max={6} defaultValue={0} bipolar size={40} accent={accent} onChange={(v) => updateDeck(which, { eqMid: v })} />
          <RotaryKnob label="High" value={state.eqHigh} min={-24} max={6} defaultValue={0} bipolar size={40} accent={accent} onChange={(v) => updateDeck(which, { eqHigh: v })} />
          <RotaryKnob label="Filter" value={state.filter} min={-1} max={1} step={0.04} defaultValue={0} bipolar size={40} accent="#E59A34" formatValue={(v) => (Math.abs(v) < 0.05 ? 'OFF' : v < 0 ? 'LPF' : 'HPF')} onChange={(v) => updateDeck(which, { filter: v })} />
          <RotaryKnob label="Vol" value={state.volume} min={0} max={1} step={0.02} defaultValue={0.85} size={40} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateDeck(which, { volume: v })} />
        </div>

        {/* Quick built-in loop selector */}
        <div className="flex items-center gap-2 pt-2 border-t border-white/[0.06]">
          <span className="text-[10px] text-zinc-400 shrink-0">Loop Kit:</span>
          <select
            defaultValue={which === 'A' ? 'guitar_clean' : 'synth_c4'}
            onChange={(e) => {
              const sid = e.target.value as SampleId;
              const dur = audioEngine.loadDJDeckSample(which, sid);
              const meta = SAMPLE_CATALOG.find((s) => s.id === sid);
              if (which === 'A') {
                setPeaksA(audioEngine.getDJDeckPeaks('A'));
                setDeckA((p) => ({ ...p, trackName: `${meta?.name || sid} Loop`, durationSec: dur, playing: false, positionSec: 0 }));
              } else {
                setPeaksB(audioEngine.getDJDeckPeaks('B'));
                setDeckB((p) => ({ ...p, trackName: `${meta?.name || sid} Loop`, durationSec: dur, playing: false, positionSec: 0 }));
              }
            }}
            className="flex-1 h-7 px-2 text-xs bg-[#14141A] border border-white/10 rounded text-zinc-200 focus:outline-none"
          >
            {SAMPLE_CATALOG.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.category})</option>
            ))}
          </select>
        </div>
      </div>
    );
  };

  return (
    <div className="h-full overflow-y-auto p-6 space-y-5 bg-[#0A0A0D] studio-view-enter">
      {/* DJ Header Banner */}
      <div className="relative rounded-xl overflow-hidden border border-white/[0.08] h-32 flex items-end">
        <img src={DJ_IMG} alt="BPA DJ Booth" referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/70 to-[#09090B]/30" />
        <div className="relative z-10 p-5 w-full flex items-end justify-between">
          <div>
            <div className="text-xs text-[#388BFF] font-medium">Dual-Deck Performance System</div>
            <h2 className="font-[Plus_Jakarta_Sans] text-2xl font-bold text-white mt-0.5">Signature DJ Workstation</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setCrossfader(0);
              audioEngine.setDJCrossfader(0);
            }}
            className="h-8 px-3 text-xs rounded-md bg-[#16161C]/90 border border-white/15 text-zinc-200 hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Center Crossfader
          </button>
        </div>
      </div>

      {/* Dual Decks */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {renderDeck('A', deckA, peaksA, fileARef, '#388BFF')}
        {renderDeck('B', deckB, peaksB, fileBRef, '#C8A96A')}
      </div>

      {/* Central Crossfader */}
      <div className="studio-panel rounded-lg px-6 py-4 flex flex-col items-center gap-2 max-w-2xl mx-auto">
        <div className="w-full flex items-center justify-between text-xs font-mono text-zinc-400">
          <span className="text-[#388BFF] font-semibold">DECK A</span>
          <span>Crossfader · {crossfader === 0 ? 'CENTER' : crossfader < 0 ? `${Math.round(-crossfader * 100)}% A` : `${Math.round(crossfader * 100)}% B`}</span>
          <span className="text-[#C8A96A] font-semibold">DECK B</span>
        </div>
        <input
          type="range"
          min={-1}
          max={1}
          step={0.02}
          value={crossfader}
          onChange={(e) => {
            const v = Number(e.target.value);
            setCrossfader(v);
            audioEngine.setDJCrossfader(v);
          }}
          className="studio-slider w-full"
        />
      </div>
    </div>
  );
};
