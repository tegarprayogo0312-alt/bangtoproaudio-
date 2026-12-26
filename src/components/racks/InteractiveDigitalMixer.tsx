import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  Lock,
  Radio,
  RotateCcw,
  Sliders,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import type { ChannelDSP, DawProject, MeterLevels, Track, TrackMeterLevel } from '../../types/daw';
import { audioEngine } from '../../audio/engine';
import { RotaryKnob } from '../StudioControls';
import DIGITAL_MIXER_PHOTO from '../../assets/images/digital_mixer_console_1798255633118.jpg';

type MixerPage = 'OVERVIEW' | 'EQ' | 'DYN' | 'FX/BUS' | 'METERS' | 'SCENES' | 'SYS';

const MIXER_PAGES: { id: MixerPage; label: string }[] = [
  { id: 'OVERVIEW', label: 'OVERVIEW' },
  { id: 'EQ', label: '4-BAND EQ' },
  { id: 'DYN', label: 'DYNAMICS' },
  { id: 'FX/BUS', label: 'FX / SENDS' },
  { id: 'METERS', label: 'METERS' },
  { id: 'SCENES', label: 'SCENES' },
  { id: 'SYS', label: 'SYSTEM' },
];

interface InteractiveDigitalMixerProps {
  project: DawProject;
  selectedTrackId: string;
  onSelectTrack: (trackId: string) => void;
  trackMeters: Record<string, TrackMeterLevel>;
  masterMeters: MeterLevels;
  onUpdateTrackDsp: (trackId: string, patch: Partial<ChannelDSP>) => void;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
  onSaveSnapshot: (name?: string) => void;
  onRecallSnapshot: (snapId: string) => void;
  onOpenTrackPlugins: (trackId: string) => void;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

const freqToX = (freq: number, width: number) => {
  const minLog = Math.log10(20);
  const maxLog = Math.log10(20000);
  return ((Math.log10(clamp(freq, 20, 20000)) - minLog) / (maxLog - minLog)) * width;
};

const dbToY = (db: number, height: number, maxDb = 15) => {
  const norm = (maxDb - clamp(db, -maxDb, maxDb)) / (maxDb * 2);
  return norm * height;
};

const computeChannelEqResponseDb = (freq: number, d: ChannelDSP): number => {
  if (d.eqBypass) return 0;
  let total = 0;

  // HPF 12 dB/oct
  if (d.hpfFreq > 22) {
    const ratio = freq / d.hpfFreq;
    if (ratio < 2) {
      total -= 12 * Math.log2(Math.max(1, 1 / Math.max(0.05, ratio)));
    }
  }
  // LPF 12 dB/oct
  if (d.lpfFreq < 19500) {
    const ratio = freq / d.lpfFreq;
    if (ratio > 0.5) {
      total -= 12 * Math.log2(Math.max(1, ratio));
    }
  }
  // Low shelf 100 Hz
  const lowWeight = 1 / (1 + Math.pow(freq / 120, 2));
  total += d.eqLowGain * lowWeight;

  // High shelf 8 kHz
  const highWeight = 1 / (1 + Math.pow(7500 / Math.max(20, freq), 2));
  total += d.eqHighGain * highWeight;

  // Mid 1 bell
  const bw1 = 0.72 / Math.max(0.4, d.eqMid1Q);
  const dist1 = Math.log2(freq / Math.max(40, d.eqMid1Freq));
  total += d.eqMid1Gain * Math.exp(-0.5 * Math.pow(dist1 / bw1, 2));

  // Mid 2 bell
  const bw2 = 0.72 / Math.max(0.4, d.eqMid2Q);
  const dist2 = Math.log2(freq / Math.max(100, d.eqMid2Freq));
  total += d.eqMid2Gain * Math.exp(-0.5 * Math.pow(dist2 / bw2, 2));

  return clamp(total, -24, 15);
};

const buildChannelEqPath = (d: ChannelDSP, w: number, h: number): string => {
  const steps = 64;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const freq = 20 * Math.pow(1000, frac);
    const x = (frac * w).toFixed(1);
    const y = dbToY(computeChannelEqResponseDb(freq, d), h, 15).toFixed(1);
    pts.push(`${i === 0 ? 'M' : 'L'} ${x} ${y}`);
  }
  return pts.join(' ');
};

const dbToFaderPct = (db: number) => {
  // -60dB -> 0% (bottom), +6dB -> 100% (top)
  return clamp(((db + 60) / 66) * 100, 0, 100);
};

export const InteractiveDigitalMixer: React.FC<InteractiveDigitalMixerProps> = ({
  project,
  selectedTrackId,
  onSelectTrack,
  trackMeters,
  masterMeters,
  onUpdateTrackDsp,
  onUpdateProject,
  onSaveSnapshot,
  onRecallSnapshot,
  onOpenTrackPlugins,
}) => {
  const [activePage, setActivePage] = useState<MixerPage>('OVERVIEW');
  const [consolePower, setConsolePower] = useState(true);
  const [panelLocked, setPanelLocked] = useState(false);
  const [paramIdx, setParamIdx] = useState(0);
  const [faderBank, setFaderBank] = useState<0 | 1>(0);
  const [sceneInput, setSceneInput] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const dragRef = useRef<{
    kind: 'encoder' | 'fader' | 'master' | 'knob';
    startY: number;
    startVal: number;
    trackId?: string;
    knobKey?: 'gain' | 'comp' | 'eqLow' | 'eqMid1' | 'eqMid2' | 'eqHigh' | 'rev' | 'dly' | 'pan';
  } | null>(null);

  const selectedTrack: Track | undefined =
    project.tracks.find((t) => t.id === selectedTrackId) || project.tracks[0];
  const selectedTrackIndex = Math.max(
    0,
    project.tracks.findIndex((t) => t.id === selectedTrack?.id),
  );
  const d: ChannelDSP | undefined = selectedTrack?.dsp;

  const flashToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 1800);
  };

  // Visible bank of up to 16 strips on the photorealistic console surface
  const bankTracks = useMemo(() => {
    const start = faderBank * 16;
    return project.tracks.slice(start, start + 16);
  }, [project.tracks, faderBank]);

  const pageParamCount: Record<MixerPage, number> = {
    OVERVIEW: 5,
    EQ: 6,
    DYN: 5,
    'FX/BUS': 5,
    METERS: 2,
    SCENES: Math.max(1, project.snapshots.length),
    SYS: 3,
  };

  const adjustActiveParam = (delta: number) => {
    if (!consolePower) return;
    if (panelLocked) {
      flashToast('PANEL LOCKED');
      return;
    }
    if (!selectedTrack || !d) return;

    if (activePage === 'OVERVIEW') {
      const idx = paramIdx % 5;
      if (idx === 0) {
        const next = clamp(Math.round((d.volumeDb + delta * 0.5) * 10) / 10, -60, 6);
        onUpdateTrackDsp(selectedTrack.id, { volumeDb: next });
        flashToast(`${selectedTrack.name} FADER ${next.toFixed(1)} dB`);
      } else if (idx === 1) {
        const next = clamp(Math.round((d.inputGainDb + delta * 0.5) * 10) / 10, -24, 24);
        onUpdateTrackDsp(selectedTrack.id, { inputGainDb: next });
        flashToast(`PREAMP GAIN ${next > 0 ? '+' : ''}${next.toFixed(1)} dB`);
      } else if (idx === 2) {
        const next = clamp(Math.round((d.pan + delta * 0.05) * 100) / 100, -1, 1);
        onUpdateTrackDsp(selectedTrack.id, { pan: next });
        flashToast(`PAN ${Math.abs(next) < 0.04 ? 'CENTER' : next < 0 ? `L${Math.round(-next * 100)}` : `R${Math.round(next * 100)}`}`);
      } else if (idx === 3) {
        const next = clamp(Math.round(d.hpfFreq + delta * 5), 20, 400);
        onUpdateTrackDsp(selectedTrack.id, { hpfFreq: next });
        flashToast(`HPF ${next} Hz`);
      } else {
        const next = clamp(Math.round((project.master.masterGainDb + delta * 0.5) * 10) / 10, -60, 6);
        onUpdateProject((p) => ({ ...p, master: { ...p.master, masterGainDb: next } }), false);
        flashToast(`MAIN L/R ${next.toFixed(1)} dB`);
      }
      return;
    }

    if (activePage === 'EQ') {
      const idx = paramIdx % 6;
      if (idx === 0) {
        const next = clamp(Math.round((d.eqLowGain + delta * 0.5) * 10) / 10, -12, 12);
        onUpdateTrackDsp(selectedTrack.id, { eqLowGain: next, eqBypass: false });
        flashToast(`LOW SHELF ${next > 0 ? '+' : ''}${next.toFixed(1)} dB`);
      } else if (idx === 1) {
        const next = clamp(Math.round((d.eqMid1Gain + delta * 0.5) * 10) / 10, -12, 12);
        onUpdateTrackDsp(selectedTrack.id, { eqMid1Gain: next, eqBypass: false });
        flashToast(`LOW-MID ${d.eqMid1Freq}Hz ${next > 0 ? '+' : ''}${next.toFixed(1)} dB`);
      } else if (idx === 2) {
        const next = clamp(Math.round(d.eqMid1Freq + delta * 25), 200, 2000);
        onUpdateTrackDsp(selectedTrack.id, { eqMid1Freq: next, eqBypass: false });
        flashToast(`LOW-MID FREQ ${next} Hz`);
      } else if (idx === 3) {
        const next = clamp(Math.round((d.eqMid2Gain + delta * 0.5) * 10) / 10, -12, 12);
        onUpdateTrackDsp(selectedTrack.id, { eqMid2Gain: next, eqBypass: false });
        flashToast(`HIGH-MID ${d.eqMid2Freq}Hz ${next > 0 ? '+' : ''}${next.toFixed(1)} dB`);
      } else if (idx === 4) {
        const next = clamp(Math.round(d.eqMid2Freq + delta * 100), 1200, 8000);
        onUpdateTrackDsp(selectedTrack.id, { eqMid2Freq: next, eqBypass: false });
        flashToast(`HIGH-MID FREQ ${next} Hz`);
      } else {
        const next = clamp(Math.round((d.eqHighGain + delta * 0.5) * 10) / 10, -12, 12);
        onUpdateTrackDsp(selectedTrack.id, { eqHighGain: next, eqBypass: false });
        flashToast(`HIGH SHELF ${next > 0 ? '+' : ''}${next.toFixed(1)} dB`);
      }
      return;
    }

    if (activePage === 'DYN') {
      const idx = paramIdx % 5;
      if (idx === 0) {
        const next = clamp(Math.round((d.compThreshold + delta * 0.5) * 10) / 10, -40, 0);
        onUpdateTrackDsp(selectedTrack.id, { compThreshold: next, compEnabled: true });
        flashToast(`COMP THRESH ${next.toFixed(1)} dB`);
      } else if (idx === 1) {
        const next = clamp(Math.round((d.compRatio + delta * 0.5) * 10) / 10, 1, 20);
        onUpdateTrackDsp(selectedTrack.id, { compRatio: next, compEnabled: true });
        flashToast(`COMP RATIO ${next.toFixed(1)}:1`);
      } else if (idx === 2) {
        const next = clamp(Math.round((d.compAttack + delta * 0.004) * 1000) / 1000, 0.001, 0.2);
        onUpdateTrackDsp(selectedTrack.id, { compAttack: next, compEnabled: true });
        flashToast(`ATTACK ${Math.round(next * 1000)} ms`);
      } else if (idx === 3) {
        const next = clamp(Math.round((d.compRelease + delta * 0.02) * 100) / 100, 0.02, 1.0);
        onUpdateTrackDsp(selectedTrack.id, { compRelease: next, compEnabled: true });
        flashToast(`RELEASE ${Math.round(next * 1000)} ms`);
      } else {
        const next = clamp(Math.round(((d.compMakeupDb ?? 0) + delta * 0.5) * 10) / 10, -12, 12);
        onUpdateTrackDsp(selectedTrack.id, { compMakeupDb: next, compEnabled: true });
        flashToast(`MAKEUP ${next > 0 ? '+' : ''}${next.toFixed(1)} dB`);
      }
      return;
    }

    if (activePage === 'FX/BUS') {
      const idx = paramIdx % 5;
      if (idx === 0) {
        const next = clamp(Math.round((d.sendReverb + delta * 0.04) * 100) / 100, 0, 1);
        onUpdateTrackDsp(selectedTrack.id, { sendReverb: next });
        flashToast(`REVERB SEND ${Math.round(next * 100)}%`);
      } else if (idx === 1) {
        const next = clamp(Math.round((d.sendDelay + delta * 0.04) * 100) / 100, 0, 1);
        onUpdateTrackDsp(selectedTrack.id, { sendDelay: next });
        flashToast(`DELAY SEND ${Math.round(next * 100)}%`);
      } else if (idx === 2) {
        const next = clamp(Math.round((d.sendChorus + delta * 0.04) * 100) / 100, 0, 1);
        onUpdateTrackDsp(selectedTrack.id, { sendChorus: next });
        flashToast(`CHORUS SEND ${Math.round(next * 100)}%`);
      } else if (idx === 3) {
        const next = clamp(Math.round((d.satDrive + delta * 0.04) * 100) / 100, 0, 1);
        onUpdateTrackDsp(selectedTrack.id, { satDrive: next });
        flashToast(`CONSOLE DRIVE ${Math.round(next * 100)}%`);
      } else {
        const next = clamp((d.vcaGroup + (delta > 0 ? 1 : -1) + 5) % 5, 0, 4);
        onUpdateTrackDsp(selectedTrack.id, { vcaGroup: next });
        flashToast(next === 0 ? 'VCA UNASSIGNED' : `ASSIGNED VCA ${next}`);
      }
      return;
    }

    if (activePage === 'METERS') {
      const next = clamp(Math.round((project.master.masterGainDb + delta * 0.5) * 10) / 10, -60, 6);
      onUpdateProject((p) => ({ ...p, master: { ...p.master, masterGainDb: next } }), false);
      flashToast(`MAIN OUT ${next.toFixed(1)} dB`);
    }
  };

  const handleGlobalPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || !consolePower || panelLocked) return;
    const dy = drag.startY - e.clientY;

    if (drag.kind === 'encoder') {
      const steps = Math.trunc(dy / 10);
      if (steps !== 0) {
        drag.startY = e.clientY;
        adjustActiveParam(steps);
      }
      return;
    }

    if (drag.kind === 'fader' && drag.trackId) {
      const nextDb = clamp(Math.round((drag.startVal + dy * 0.45) * 10) / 10, -60, 6);
      onUpdateTrackDsp(drag.trackId, { volumeDb: nextDb });
      return;
    }

    if (drag.kind === 'master') {
      const nextDb = clamp(Math.round((drag.startVal + dy * 0.45) * 10) / 10, -60, 6);
      onUpdateProject((p) => ({ ...p, master: { ...p.master, masterGainDb: nextDb } }), false);
      return;
    }

    if (drag.kind === 'knob' && selectedTrack && d && drag.knobKey) {
      if (drag.knobKey === 'gain') {
        onUpdateTrackDsp(selectedTrack.id, { inputGainDb: clamp(Math.round((drag.startVal + dy * 0.25) * 10) / 10, -24, 24) });
      } else if (drag.knobKey === 'comp') {
        onUpdateTrackDsp(selectedTrack.id, { compEnabled: true, compThreshold: clamp(Math.round((drag.startVal + dy * 0.25) * 10) / 10, -40, 0) });
      } else if (drag.knobKey === 'eqLow') {
        onUpdateTrackDsp(selectedTrack.id, { eqBypass: false, eqLowGain: clamp(Math.round((drag.startVal + dy * 0.16) * 10) / 10, -12, 12) });
      } else if (drag.knobKey === 'eqMid1') {
        onUpdateTrackDsp(selectedTrack.id, { eqBypass: false, eqMid1Gain: clamp(Math.round((drag.startVal + dy * 0.16) * 10) / 10, -12, 12) });
      } else if (drag.knobKey === 'eqMid2') {
        onUpdateTrackDsp(selectedTrack.id, { eqBypass: false, eqMid2Gain: clamp(Math.round((drag.startVal + dy * 0.16) * 10) / 10, -12, 12) });
      } else if (drag.knobKey === 'eqHigh') {
        onUpdateTrackDsp(selectedTrack.id, { eqBypass: false, eqHighGain: clamp(Math.round((drag.startVal + dy * 0.16) * 10) / 10, -12, 12) });
      } else if (drag.knobKey === 'rev') {
        onUpdateTrackDsp(selectedTrack.id, { sendReverb: clamp(Math.round((drag.startVal + dy * 0.008) * 100) / 100, 0, 1) });
      } else if (drag.knobKey === 'dly') {
        onUpdateTrackDsp(selectedTrack.id, { sendDelay: clamp(Math.round((drag.startVal + dy * 0.008) * 100) / 100, 0, 1) });
      } else if (drag.knobKey === 'pan') {
        onUpdateTrackDsp(selectedTrack.id, { pan: clamp(Math.round((drag.startVal + dy * 0.014) * 100) / 100, -1, 1) });
      }
    }
  };

  const handleGlobalPointerUp = () => {
    dragRef.current = null;
  };

  const cyclePage = (dir: 1 | -1 = 1) => {
    if (!consolePower) return;
    const idx = MIXER_PAGES.findIndex((p) => p.id === activePage);
    const next = MIXER_PAGES[(idx + dir + MIXER_PAGES.length) % MIXER_PAGES.length];
    setActivePage(next.id);
    setParamIdx(0);
    flashToast(`SCREEN: ${next.label}`);
  };

  const clearAllSolos = () => {
    onUpdateProject(
      (p) => ({ ...p, tracks: p.tracks.map((t) => ({ ...t, dsp: { ...t.dsp, solo: false } })) }),
      false,
    );
    flashToast('ALL SOLOS CLEARED');
  };

  const unmuteAll = () => {
    onUpdateProject(
      (p) => ({ ...p, tracks: p.tracks.map((t) => ({ ...t, dsp: { ...t.dsp, mute: false } })) }),
      false,
    );
    flashToast('ALL CHANNELS UNMUTED');
  };

  const resetSelectedChannelEq = () => {
    if (!selectedTrack) return;
    onUpdateTrackDsp(selectedTrack.id, {
      hpfFreq: 20,
      lpfFreq: 20000,
      eqLowGain: 0,
      eqMid1Gain: 0,
      eqMid2Gain: 0,
      eqHighGain: 0,
      eqBypass: false,
    });
    flashToast(`${selectedTrack.name} EQ FLAT`);
  };

  const selectedGrDb = selectedTrack ? Math.abs(audioEngine.getTrackGainReduction(selectedTrack.id)) : 0;
  const selectedMeter = (selectedTrack && trackMeters[selectedTrack.id]) || { peak: 0, rms: 0, hold: 0, clipped: false };

  return (
    <div
      className="rounded-xl border border-white/10 bg-[#0B0C10] overflow-hidden shadow-2xl select-none"
      onPointerMove={handleGlobalPointerMove}
      onPointerUp={handleGlobalPointerUp}
      onPointerCancel={handleGlobalPointerUp}
    >
      {/* Top Hardware Header Strip */}
      <div className="px-4 py-2.5 border-b border-white/[0.08] bg-[#111319] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-2 h-2 rounded-full ${
              consolePower ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-zinc-600'
            }`}
          />
          <div>
            <div className="text-[11px] font-bold tracking-wider text-white uppercase flex items-center gap-2">
              BPA AURA-X 32D · INTERACTIVE DIGITAL MIXING CONSOLE
              <span className="text-[10px] font-mono text-[#E6CFA0] font-normal">
                {selectedTrack ? `CH ${String(selectedTrackIndex + 1).padStart(2, '0')} · ${selectedTrack.name}` : 'MAIN BUS'}
              </span>
            </div>
            <div className="text-[10px] text-zinc-400">
              Sentuh layar touchscreen asli, putar knob channel strip, geser fader motorized langsung di foto console, atau tekan Mute/Solo/Bank.
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPanelLocked((l) => !l)}
            className={`h-7 px-2.5 rounded text-[11px] font-medium border flex items-center gap-1 cursor-pointer ${
              panelLocked
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                : 'bg-[#181A22] border-white/10 text-zinc-300'
            }`}
          >
            {panelLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
            {panelLocked ? 'Locked' : 'Unlocked'}
          </button>
          <button
            type="button"
            onClick={() => {
              setConsolePower((p) => !p);
              flashToast(consolePower ? 'CONSOLE STANDBY' : 'CONSOLE ONLINE');
            }}
            className={`h-7 px-2.5 rounded text-[11px] font-semibold border cursor-pointer ${
              consolePower
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
            }`}
          >
            {consolePower ? 'POWER ON' : 'STANDBY'}
          </button>
        </div>
      </div>

      {/* PHOTOREALISTIC INTERACTIVE DIGITAL MIXER SURFACE */}
      <div className="relative w-full aspect-video bg-black overflow-hidden">
        <img
          src={DIGITAL_MIXER_PHOTO}
          alt="BPA AURA-X 32D Digital Mixing Console"
          draggable={false}
          className={`w-full h-full object-cover object-center transition-all duration-300 ${
            consolePower ? 'brightness-100' : 'brightness-[0.4] contrast-95'
          }`}
        />

        {/* ============================================================
            1. LIVE INTERACTIVE COLOR TOUCHSCREEN LCD (Exact Glass Bezel)
            Coordinates measured on 16:9 console photo:
            left: 50.8%, top: 29.5%, width: 19.3%, height: 15.3%
           ============================================================ */}
        <div
          style={{
            left: '50.85%',
            top: '29.55%',
            width: '19.25%',
            height: '15.25%',
          }}
          className={`absolute rounded-[3px] overflow-hidden flex flex-col font-mono transition-all duration-300 ${
            consolePower
              ? 'bg-gradient-to-b from-[#081523] via-[#0B1E33] to-[#06101B] text-[#E6F4FF] shadow-[inset_0_0_16px_rgba(56,189,248,0.22)]'
              : 'bg-[#05070A] text-transparent'
          }`}
        >
          {!consolePower ? (
            <div className="w-full h-full flex items-center justify-center text-[8px] text-zinc-700">
              STANDBY
            </div>
          ) : (
            <>
              {/* Touchscreen Top Status Bar */}
              <div className="shrink-0 px-1.5 py-[2px] bg-[#0D2842] border-b border-sky-400/25 flex items-center justify-between text-[7px] sm:text-[8px] leading-none">
                <span className="truncate font-bold text-[#7DD3FC]">
                  CH{String(selectedTrackIndex + 1).padStart(2, '0')} {selectedTrack?.name.slice(0, 10).toUpperCase()}
                </span>
                <span className="text-amber-300 shrink-0 ml-1">
                  {toastMsg ? toastMsg.slice(0, 14) : activePage}
                </span>
              </div>

              {/* Touchscreen Main Live Body */}
              <div className="flex-1 min-h-0 relative px-1 py-0.5 flex flex-col justify-between overflow-hidden">
                {(activePage === 'OVERVIEW' || activePage === 'EQ') && d && (
                  <div className="flex-1 min-h-0 flex gap-1">
                    {/* Left Mini Input/Output Level Meter inside LCD */}
                    <div className="w-[8%] h-full bg-black/50 rounded-[1px] flex flex-col justify-end overflow-hidden p-[1px]">
                      <div
                        className="w-full bg-gradient-to-t from-emerald-500 via-amber-400 to-rose-500 transition-[height] duration-75"
                        style={{ height: `${clamp(selectedMeter.peak * 100, 2, 100)}%` }}
                      />
                    </div>
                    {/* Real-time 4-Band EQ + RTA Spectrum SVG */}
                    <div
                      className="flex-1 h-full relative bg-[#040D17]/90 rounded-[2px] border border-sky-400/20 cursor-pointer"
                      onClick={() => setParamIdx((p) => (p + 1) % pageParamCount[activePage])}
                      onWheel={(e) => {
                        e.preventDefault();
                        adjustActiveParam(e.deltaY < 0 ? 1 : -1);
                      }}
                      title="Klik untuk ganti parameter · Scroll untuk atur EQ/Gain"
                    >
                      <svg viewBox="0 0 180 68" preserveAspectRatio="none" className="w-full h-full">
                        {/* Grid */}
                        <line x1="0" y1="34" x2="180" y2="34" stroke="rgba(125,211,252,0.22)" strokeWidth="0.6" />
                        <line x1="45" y1="0" x2="45" y2="68" stroke="rgba(125,211,252,0.12)" strokeWidth="0.5" />
                        <line x1="90" y1="0" x2="90" y2="68" stroke="rgba(125,211,252,0.12)" strokeWidth="0.5" />
                        <line x1="135" y1="0" x2="135" y2="68" stroke="rgba(125,211,252,0.12)" strokeWidth="0.5" />
                        {/* Live RTA Bars */}
                        {(masterMeters.spectrumBands || []).slice(0, 20).map((b, i) => {
                          const bh = clamp(b * 62, 1, 64);
                          return (
                            <rect
                              key={i}
                              x={i * 9 + 1}
                              y={68 - bh}
                              width="6"
                              height={bh}
                              fill="rgba(56,189,248,0.22)"
                            />
                          );
                        })}
                        {/* Channel EQ Curve */}
                        <path
                          d={buildChannelEqPath(d, 180, 68)}
                          fill="none"
                          stroke={d.eqBypass ? '#64748B' : '#38BDF8'}
                          strokeWidth="1.8"
                        />
                        {/* Band dots */}
                        <circle cx={freqToX(100, 180)} cy={dbToY(d.eqLowGain, 68, 15)} r="2.5" fill="#F59E0B" />
                        <circle cx={freqToX(d.eqMid1Freq, 180)} cy={dbToY(d.eqMid1Gain, 68, 15)} r="2.5" fill="#34D399" />
                        <circle cx={freqToX(d.eqMid2Freq, 180)} cy={dbToY(d.eqMid2Gain, 68, 15)} r="2.5" fill="#38BDF8" />
                        <circle cx={freqToX(8000, 180)} cy={dbToY(d.eqHighGain, 68, 15)} r="2.5" fill="#C084FC" />
                      </svg>
                      <div className="absolute top-0.5 right-1 text-[6px] sm:text-[7px] text-sky-300 font-bold">
                        {d.eqBypass ? 'BYP' : `L${d.eqLowGain > 0 ? '+' : ''}${d.eqLowGain.toFixed(0)} H${d.eqHighGain > 0 ? '+' : ''}${d.eqHighGain.toFixed(0)}`}
                      </div>
                      <div className="absolute bottom-0.5 left-1 text-[6px] sm:text-[7px] text-emerald-300">
                        FAD {d.volumeDb.toFixed(1)}dB · GR -{selectedGrDb.toFixed(1)}dB
                      </div>
                    </div>
                  </div>
                )}

                {activePage === 'DYN' && d && (
                  <div
                    className="flex-1 min-h-0 flex items-center gap-1.5 cursor-pointer"
                    onClick={() => setParamIdx((p) => (p + 1) % 5)}
                    onWheel={(e) => {
                      e.preventDefault();
                      adjustActiveParam(e.deltaY < 0 ? 1 : -1);
                    }}
                  >
                    <svg viewBox="0 0 64 56" className="w-[46%] h-full bg-[#040D17] rounded-[2px] border border-sky-400/20">
                      <line x1="4" y1="52" x2="60" y2="4" stroke="rgba(148,163,184,0.3)" strokeDasharray="2 2" strokeWidth="0.8" />
                      {(() => {
                        const tx = 4 + ((d.compThreshold + 40) / 40) * 56;
                        const ty = 52 - ((d.compThreshold + 40) / 40) * 48;
                        const endY = ty - ((60 - tx) / Math.max(1, d.compRatio)) * (48 / 56);
                        return (
                          <>
                            <polyline
                              points={`4,52 ${tx.toFixed(1)},${ty.toFixed(1)} 60,${clamp(endY, 4, 52).toFixed(1)}`}
                              fill="none"
                              stroke={d.compEnabled ? '#FBBF24' : '#64748B'}
                              strokeWidth="1.8"
                            />
                            <circle cx={tx} cy={ty} r="2.2" fill="#38BDF8" />
                          </>
                        );
                      })()}
                    </svg>
                    <div className="flex-1 text-[6.5px] sm:text-[7.5px] leading-tight space-y-0.5">
                      <div className={paramIdx % 5 === 0 ? 'text-amber-300 font-bold' : 'text-sky-200'}>
                        THR: {d.compThreshold.toFixed(1)} dB
                      </div>
                      <div className={paramIdx % 5 === 1 ? 'text-amber-300 font-bold' : 'text-sky-200'}>
                        RAT: {d.compRatio.toFixed(1)}:1
                      </div>
                      <div className={paramIdx % 5 === 2 ? 'text-amber-300 font-bold' : 'text-sky-200'}>
                        ATK: {Math.round(d.compAttack * 1000)}ms
                      </div>
                      <div className="text-emerald-300">GR: -{selectedGrDb.toFixed(1)} dB</div>
                    </div>
                  </div>
                )}

                {activePage === 'FX/BUS' && d && (
                  <div
                    className="flex-1 min-h-0 grid grid-cols-2 gap-1 p-0.5 text-[6.5px] sm:text-[7.5px] cursor-pointer"
                    onClick={() => setParamIdx((p) => (p + 1) % 5)}
                    onWheel={(e) => {
                      e.preventDefault();
                      adjustActiveParam(e.deltaY < 0 ? 1 : -1);
                    }}
                  >
                    <div className="bg-[#061829] rounded px-1 py-0.5 flex flex-col justify-center">
                      <span className="text-sky-400">REVERB</span>
                      <span className="text-white font-bold">{Math.round(d.sendReverb * 100)}%</span>
                    </div>
                    <div className="bg-[#061829] rounded px-1 py-0.5 flex flex-col justify-center">
                      <span className="text-sky-400">DELAY</span>
                      <span className="text-white font-bold">{Math.round(d.sendDelay * 100)}%</span>
                    </div>
                    <div className="bg-[#061829] rounded px-1 py-0.5 flex flex-col justify-center">
                      <span className="text-amber-300">DRIVE</span>
                      <span className="text-white font-bold">{Math.round(d.satDrive * 100)}%</span>
                    </div>
                    <div className="bg-[#061829] rounded px-1 py-0.5 flex flex-col justify-center">
                      <span className="text-emerald-300">VCA GRP</span>
                      <span className="text-white font-bold">{d.vcaGroup ? `VCA ${d.vcaGroup}` : 'OFF'}</span>
                    </div>
                  </div>
                )}

                {activePage === 'METERS' && (
                  <div className="flex-1 min-h-0 flex items-end gap-[2px] px-0.5 pt-1">
                    {project.tracks.slice(0, 14).map((t) => {
                      const m = trackMeters[t.id]?.peak ?? 0;
                      return (
                        <div key={t.id} className="flex-1 h-full bg-black/50 flex flex-col justify-end overflow-hidden rounded-[1px]">
                          <div
                            className="w-full bg-gradient-to-t from-emerald-500 via-amber-400 to-rose-500 transition-[height] duration-75"
                            style={{ height: `${clamp(m * 100, 4, 100)}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                {activePage === 'SCENES' && (
                  <div className="flex-1 min-h-0 flex flex-col justify-center gap-0.5 px-1 text-[6.5px] sm:text-[7.5px]">
                    {project.snapshots.slice(0, 3).map((snap) => (
                      <button
                        key={snap.id}
                        type="button"
                        onClick={() => {
                          onRecallSnapshot(snap.id);
                          flashToast(`RECALL ${snap.name}`);
                        }}
                        className="w-full text-left px-1 py-[1px] rounded bg-sky-500/20 text-sky-100 truncate cursor-pointer"
                      >
                        ▸ {snap.name}
                      </button>
                    ))}
                    {project.snapshots.length === 0 && (
                      <div className="text-sky-300/70 text-center">No Scenes — Save below</div>
                    )}
                  </div>
                )}

                {activePage === 'SYS' && (
                  <div className="flex-1 min-h-0 flex flex-col justify-center px-1 text-[6.5px] sm:text-[7.5px] text-sky-200 space-y-0.5">
                    <div>ENGINE: 48kHz · 32-BIT FLOAT</div>
                    <div>
                      MAIN: {masterMeters.lufsApprox > -59 ? `${masterMeters.lufsApprox.toFixed(1)} LUFS` : '-- LUFS'} · PK{' '}
                      {masterMeters.truePeakDb > -59 ? `${masterMeters.truePeakDb.toFixed(1)}dB` : '--'}
                    </div>
                    <div>BANK: {faderBank === 0 ? 'CH 1–16' : 'CH 17–32'} · LOCK: {panelLocked ? 'ON' : 'OFF'}</div>
                  </div>
                )}
              </div>

              {/* Touchscreen Bottom Soft-Keys (Clickable Directly on Mixer Screen!) */}
              <div className="shrink-0 grid grid-cols-6 gap-[1px] bg-[#040B14] border-t border-sky-400/25">
                {(['OVERVIEW', 'EQ', 'DYN', 'FX/BUS', 'METERS', 'SCENES'] as MixerPage[]).map((pg) => (
                  <button
                    key={pg}
                    type="button"
                    onClick={() => {
                      setActivePage(pg);
                      setParamIdx(0);
                    }}
                    className={`py-[2px] text-[5.5px] sm:text-[6.5px] font-bold tracking-tight cursor-pointer ${
                      activePage === pg ? 'bg-sky-400 text-[#04101C]' : 'bg-[#0A2036] text-sky-200'
                    }`}
                  >
                    {pg === 'OVERVIEW' ? 'HOME' : pg === 'FX/BUS' ? 'FX' : pg === 'METERS' ? 'MTR' : pg === 'SCENES' ? 'SCN' : pg}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* ============================================================
            2. 100% TRANSPARENT PHYSICAL CHANNEL STRIP KNOBS (Upper-Left Panel)
            Zero boxes, zero hover tint, zero touch highlights!
           ============================================================ */}
        {consolePower && selectedTrack && d && (
          <>
            {/* Preamp Gain Knob */}
            <div
              role="slider"
              aria-label="Preamp Input Gain"
              title={`Preamp Gain: ${d.inputGainDb > 0 ? '+' : ''}${d.inputGainDb.toFixed(1)} dB (Drag vertikal / Scroll)`}
              style={{ left: '20.5%', top: '28.5%', width: '5.5%', height: '8.5%' }}
              className="absolute bg-transparent cursor-ns-resize select-none"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = { kind: 'knob', knobKey: 'gain', startY: e.clientY, startVal: d.inputGainDb };
                setActivePage('OVERVIEW');
              }}
              onWheel={(e) => {
                e.preventDefault();
                onUpdateTrackDsp(selectedTrack.id, { inputGainDb: clamp(d.inputGainDb + (e.deltaY < 0 ? 1 : -1), -24, 24) });
              }}
            />

            {/* Phase Invert Ø & HPF Toggle */}
            <button
              type="button"
              title={`Phase Invert 180° (${d.phaseInvert ? 'ON' : 'OFF'})`}
              style={{ left: '20.5%', top: '38.0%', width: '5.5%', height: '6.5%' }}
              className="absolute bg-transparent cursor-pointer select-none flex items-center justify-center"
              onClick={() => {
                onUpdateTrackDsp(selectedTrack.id, { phaseInvert: !d.phaseInvert });
                flashToast(`PHASE ${!d.phaseInvert ? '180° INV' : 'NORMAL'}`);
              }}
            >
              {d.phaseInvert && <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shadow-[0_0_6px_#38bdf8]" />}
            </button>

            {/* Dynamics Compressor Threshold Knob */}
            <div
              role="slider"
              aria-label="Compressor Threshold"
              title={`Comp Threshold: ${d.compThreshold.toFixed(1)} dB (Drag vertikal / Scroll)`}
              style={{ left: '30.5%', top: '28.5%', width: '5.5%', height: '8.5%' }}
              className="absolute bg-transparent cursor-ns-resize select-none"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = { kind: 'knob', knobKey: 'comp', startY: e.clientY, startVal: d.compThreshold };
                setActivePage('DYN');
              }}
              onWheel={(e) => {
                e.preventDefault();
                onUpdateTrackDsp(selectedTrack.id, {
                  compEnabled: true,
                  compThreshold: clamp(d.compThreshold + (e.deltaY < 0 ? 1 : -1), -40, 0),
                });
                setActivePage('DYN');
              }}
            />

            {/* Compressor Enable Button */}
            <button
              type="button"
              title={`Compressor ${d.compEnabled ? 'ON' : 'BYPASS'}`}
              style={{ left: '30.5%', top: '38.0%', width: '5.5%', height: '6.5%' }}
              className="absolute bg-transparent cursor-pointer select-none flex items-center justify-center"
              onClick={() => {
                onUpdateTrackDsp(selectedTrack.id, { compEnabled: !d.compEnabled });
                setActivePage('DYN');
                flashToast(`COMP ${!d.compEnabled ? 'ON' : 'BYPASS'}`);
              }}
            >
              {d.compEnabled && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_#fbbf24]" />}
            </button>

            {/* 4-Band EQ Knobs (Low / Mid1 / Mid2 / High) */}
            {(
              [
                { key: 'eqHigh', top: '28.0%', label: `EQ High: ${d.eqHighGain.toFixed(1)} dB`, val: d.eqHighGain },
                { key: 'eqMid2', top: '32.2%', label: `EQ High-Mid: ${d.eqMid2Gain.toFixed(1)} dB`, val: d.eqMid2Gain },
                { key: 'eqMid1', top: '36.5%', label: `EQ Low-Mid: ${d.eqMid1Gain.toFixed(1)} dB`, val: d.eqMid1Gain },
                { key: 'eqLow', top: '40.8%', label: `EQ Low: ${d.eqLowGain.toFixed(1)} dB`, val: d.eqLowGain },
              ] as const
            ).map((k) => (
              <div
                key={k.key}
                role="slider"
                aria-label={k.label}
                title={`${k.label} (Drag vertikal / Scroll)`}
                style={{ left: '37.5%', top: k.top, width: '5.2%', height: '4.1%' }}
                className="absolute bg-transparent cursor-ns-resize select-none"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  dragRef.current = { kind: 'knob', knobKey: k.key, startY: e.clientY, startVal: k.val };
                  setActivePage('EQ');
                }}
                onWheel={(e) => {
                  e.preventDefault();
                  const delta = e.deltaY < 0 ? 1 : -1;
                  setActivePage('EQ');
                  if (k.key === 'eqHigh') onUpdateTrackDsp(selectedTrack.id, { eqBypass: false, eqHighGain: clamp(d.eqHighGain + delta, -12, 12) });
                  if (k.key === 'eqMid2') onUpdateTrackDsp(selectedTrack.id, { eqBypass: false, eqMid2Gain: clamp(d.eqMid2Gain + delta, -12, 12) });
                  if (k.key === 'eqMid1') onUpdateTrackDsp(selectedTrack.id, { eqBypass: false, eqMid1Gain: clamp(d.eqMid1Gain + delta, -12, 12) });
                  if (k.key === 'eqLow') onUpdateTrackDsp(selectedTrack.id, { eqBypass: false, eqLowGain: clamp(d.eqLowGain + delta, -12, 12) });
                }}
              />
            ))}

            {/* Aux Sends & Pan Column (Reverb / Delay / Pan) */}
            <div
              role="slider"
              aria-label="Reverb Send"
              title={`Reverb Send: ${Math.round(d.sendReverb * 100)}% (Drag / Scroll)`}
              style={{ left: '43.5%', top: '28.5%', width: '5.2%', height: '5.2%' }}
              className="absolute bg-transparent cursor-ns-resize select-none"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = { kind: 'knob', knobKey: 'rev', startY: e.clientY, startVal: d.sendReverb };
                setActivePage('FX/BUS');
              }}
              onWheel={(e) => {
                e.preventDefault();
                onUpdateTrackDsp(selectedTrack.id, { sendReverb: clamp(d.sendReverb + (e.deltaY < 0 ? 0.05 : -0.05), 0, 1) });
                setActivePage('FX/BUS');
              }}
            />
            <div
              role="slider"
              aria-label="Delay Send"
              title={`Delay Send: ${Math.round(d.sendDelay * 100)}% (Drag / Scroll)`}
              style={{ left: '43.5%', top: '34.2%', width: '5.2%', height: '5.2%' }}
              className="absolute bg-transparent cursor-ns-resize select-none"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = { kind: 'knob', knobKey: 'dly', startY: e.clientY, startVal: d.sendDelay };
                setActivePage('FX/BUS');
              }}
              onWheel={(e) => {
                e.preventDefault();
                onUpdateTrackDsp(selectedTrack.id, { sendDelay: clamp(d.sendDelay + (e.deltaY < 0 ? 0.05 : -0.05), 0, 1) });
                setActivePage('FX/BUS');
              }}
            />
            <div
              role="slider"
              aria-label="Channel Pan"
              title={`Pan: ${Math.abs(d.pan) < 0.05 ? 'Center' : d.pan < 0 ? `L${Math.round(-d.pan * 100)}` : `R${Math.round(d.pan * 100)}`} (Drag / Scroll)`}
              style={{ left: '43.5%', top: '39.8%', width: '5.2%', height: '5.2%' }}
              className="absolute bg-transparent cursor-ns-resize select-none"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = { kind: 'knob', knobKey: 'pan', startY: e.clientY, startVal: d.pan };
              }}
              onWheel={(e) => {
                e.preventDefault();
                onUpdateTrackDsp(selectedTrack.id, { pan: clamp(d.pan + (e.deltaY < 0 ? 0.08 : -0.08), -1, 1) });
              }}
            />
          </>
        )}

        {/* ============================================================
            3. RIGHT-OF-SCREEN ROTARY DATA ENCODER & MASTER KNOB (100% Transparent)
           ============================================================ */}
        <div
          role="slider"
          aria-label="Console Rotary Data Encoder"
          title="Rotary Data Encoder — Drag vertikal atau scroll untuk ubah parameter LCD, klik untuk ganti parameter"
          style={{ left: '71.4%', top: '35.0%', width: '4.5%', height: '7.5%' }}
          className="absolute bg-transparent cursor-ns-resize select-none"
          onPointerDown={(e) => {
            if (!consolePower) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = { kind: 'encoder', startY: e.clientY, startVal: 0 };
          }}
          onClick={() => consolePower && setParamIdx((p) => (p + 1) % pageParamCount[activePage])}
          onWheel={(e) => {
            if (!consolePower) return;
            e.preventDefault();
            adjustActiveParam(e.deltaY < 0 ? 1 : -1);
          }}
        />
        {/* Encoder Page Prev / Next Transparent Hotspots */}
        <button
          type="button"
          title="Previous Screen Page"
          style={{ left: '71.4%', top: '42.8%', width: '2.2%', height: '2.8%' }}
          className="absolute bg-transparent cursor-pointer select-none"
          onClick={() => cyclePage(-1)}
        />
        <button
          type="button"
          title="Next Screen Page"
          style={{ left: '73.8%', top: '42.8%', width: '2.2%', height: '2.8%' }}
          className="absolute bg-transparent cursor-pointer select-none"
          onClick={() => cyclePage(1)}
        />
        {/* Monitor / Master Gain Rotary Knob (Top Right) */}
        <div
          role="slider"
          aria-label="Master Monitor Level"
          title={`Master Level: ${project.master.masterGainDb.toFixed(1)} dB (Drag vertikal / Scroll)`}
          style={{ left: '76.0%', top: '28.5%', width: '4.8%', height: '16.0%' }}
          className="absolute bg-transparent cursor-ns-resize select-none"
          onPointerDown={(e) => {
            if (!consolePower) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = { kind: 'master', startY: e.clientY, startVal: project.master.masterGainDb };
          }}
          onWheel={(e) => {
            if (!consolePower) return;
            e.preventDefault();
            const next = clamp(Math.round((project.master.masterGainDb + (e.deltaY < 0 ? 1 : -1)) * 10) / 10, -60, 6);
            onUpdateProject((p) => ({ ...p, master: { ...p.master, masterGainDb: next } }), false);
          }}
        />

        {/* ============================================================
            4. LOWER CONSOLE DESK: LIVE LED METERS, SEL/MUTE, MOTORIZED FADERS
               100% Transparent Hotspots mapped seamlessly over real console strips!
           ============================================================ */}
        {bankTracks.map((track, idx) => {
          const count = Math.max(8, bankTracks.length);
          const span = 63.5; // left 12.2% to 75.7%
          const stripW = span / count;
          const leftPct = 12.2 + idx * stripW;
          const meter = trackMeters[track.id] || { peak: 0, rms: 0, hold: 0, clipped: false };
          const isSelected = track.id === selectedTrack?.id;
          const faderPct = dbToFaderPct(track.dsp.volumeDb);

          return (
            <React.Fragment key={track.id}>
              {/* Live Channel Meter Bridge Indicator */}
              {consolePower && (
                <div
                  style={{ left: `${leftPct + stripW * 0.36}%`, top: '48.8%', width: `${Math.max(0.5, stripW * 0.28)}%`, height: '3.4%' }}
                  className="absolute pointer-events-none flex flex-col justify-end overflow-hidden"
                >
                  <div
                    className="w-full bg-gradient-to-t from-emerald-400 via-amber-400 to-rose-500 transition-[height] duration-75"
                    style={{ height: `${clamp(meter.peak * 100, 0, 100)}%` }}
                  />
                </div>
              )}

              {/* SEL / Scribble Strip (100% transparent, tiny LED dot only when selected) */}
              <button
                type="button"
                title={`Pilih CH ${idx + 1 + faderBank * 16}: ${track.name}`}
                style={{ left: `${leftPct}%`, top: '52.4%', width: `${stripW}%`, height: '3.6%' }}
                className="absolute bg-transparent cursor-pointer select-none flex items-center justify-center"
                onClick={() => {
                  onSelectTrack(track.id);
                  flashToast(`SEL CH${String(idx + 1 + faderBank * 16).padStart(2, '0')} ${track.name}`);
                }}
              >
                {consolePower && isSelected && (
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
                )}
              </button>

              {/* MUTE Button (100% transparent, tiny red LED dot only when muted) */}
              <button
                type="button"
                title={`${track.name} — ${track.dsp.mute ? 'MUTED (Klik untuk Unmute)' : 'ACTIVE (Klik untuk Mute)'}`}
                style={{ left: `${leftPct}%`, top: '56.1%', width: `${stripW}%`, height: '2.9%' }}
                className="absolute bg-transparent cursor-pointer select-none flex items-center justify-center"
                onClick={() => {
                  if (!consolePower) return;
                  onUpdateTrackDsp(track.id, { mute: !track.dsp.mute });
                  flashToast(`${track.name} ${!track.dsp.mute ? 'MUTED' : 'ON'}`);
                }}
              >
                {consolePower && track.dsp.mute && (
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
                )}
              </button>

              {/* MOTORIZED FADER TRACK (Drag vertically directly on the photo fader!) */}
              <div
                role="slider"
                aria-label={`${track.name} Fader`}
                title={`${track.name}: ${track.dsp.volumeDb.toFixed(1)} dB (Drag vertikal langsung di fader / Double-click 0 dB)`}
                style={{ left: `${leftPct}%`, top: '59.2%', width: `${stripW}%`, height: '13.4%' }}
                className="absolute bg-transparent cursor-ns-resize select-none"
                onPointerDown={(e) => {
                  if (!consolePower) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onSelectTrack(track.id);
                  dragRef.current = {
                    kind: 'fader',
                    trackId: track.id,
                    startY: e.clientY,
                    startVal: track.dsp.volumeDb,
                  };
                }}
                onDoubleClick={() => {
                  if (!consolePower || panelLocked) return;
                  onUpdateTrackDsp(track.id, { volumeDb: 0 });
                  flashToast(`${track.name} 0.0 dB`);
                }}
                onWheel={(e) => {
                  if (!consolePower || panelLocked) return;
                  e.preventDefault();
                  onSelectTrack(track.id);
                  const next = clamp(Math.round((track.dsp.volumeDb + (e.deltaY < 0 ? 1 : -1)) * 10) / 10, -60, 6);
                  onUpdateTrackDsp(track.id, { volumeDb: next });
                }}
              >
                {/* Minimal authentic motorized position indicator tick */}
                {consolePower && (
                  <div
                    className="pointer-events-none absolute left-[24%] right-[24%] h-[2px] rounded-full transition-[bottom] duration-75"
                    style={{
                      bottom: `${faderPct}%`,
                      backgroundColor: isSelected ? '#38BDF8' : 'rgba(230,207,160,0.65)',
                      boxShadow: isSelected ? '0 0 6px #38BDF8' : 'none',
                    }}
                  />
                )}
              </div>
            </React.Fragment>
          );
        })}

        {/* Physical MASTER FADER on Right Side of Console (100% Transparent Drag Zone) */}
        <div
          role="slider"
          aria-label="Master Fader"
          title={`MAIN L/R MASTER FADER: ${project.master.masterGainDb.toFixed(1)} dB (Drag vertikal / Double-click 0 dB)`}
          style={{ left: '78.2%', top: '59.2%', width: '5.5%', height: '13.4%' }}
          className="absolute bg-transparent cursor-ns-resize select-none"
          onPointerDown={(e) => {
            if (!consolePower) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = { kind: 'master', startY: e.clientY, startVal: project.master.masterGainDb };
          }}
          onDoubleClick={() => {
            if (!consolePower || panelLocked) return;
            onUpdateProject((p) => ({ ...p, master: { ...p.master, masterGainDb: 0 } }), false);
            flashToast('MAIN L/R 0.0 dB');
          }}
          onWheel={(e) => {
            if (!consolePower || panelLocked) return;
            e.preventDefault();
            const next = clamp(Math.round((project.master.masterGainDb + (e.deltaY < 0 ? 1 : -1)) * 10) / 10, -60, 6);
            onUpdateProject((p) => ({ ...p, master: { ...p.master, masterGainDb: next } }), false);
          }}
        >
          {consolePower && (
            <div
              className="pointer-events-none absolute left-[20%] right-[20%] h-[2.5px] rounded-full bg-[#E6CFA0] shadow-[0_0_8px_#C8A96A]"
              style={{ bottom: `${dbToFaderPct(project.master.masterGainDb)}%` }}
            />
          )}
        </div>

        {/* Far-Right Master Section Buttons (100% Transparent): BANK / CLEAR SOLO / SCENE / LOCK */}
        <button
          type="button"
          title="Switch Fader Bank (CH 1-16 / CH 17-32)"
          style={{ left: '84.5%', top: '49.5%', width: '4.5%', height: '5.0%' }}
          className="absolute bg-transparent cursor-pointer select-none"
          onClick={() => {
            setFaderBank((b) => (b === 0 ? 1 : 0));
            flashToast(faderBank === 0 ? 'BANK B (17-32)' : 'BANK A (1-16)');
          }}
        />
        <button
          type="button"
          title="Clear All Solos"
          style={{ left: '84.5%', top: '55.5%', width: '4.5%', height: '5.0%' }}
          className="absolute bg-transparent cursor-pointer select-none"
          onClick={clearAllSolos}
        />
        <button
          type="button"
          title="Save Quick Console Scene"
          style={{ left: '84.5%', top: '61.5%', width: '4.5%', height: '5.0%' }}
          className="absolute bg-transparent cursor-pointer select-none"
          onClick={() => {
            onSaveSnapshot();
            flashToast('SCENE SAVED');
          }}
        />
        <button
          type="button"
          title="Toggle Console Power"
          style={{ left: '84.5%', top: '67.2%', width: '4.5%', height: '5.0%' }}
          className="absolute bg-transparent cursor-pointer select-none"
          onClick={() => setConsolePower((p) => !p)}
        />
      </div>

      {/* CONSOLE PAGE TABS & SELECTED CHANNEL BAR (Synchronized with Touchscreen LCD) */}
      <div className="px-4 py-2 border-t border-b border-white/[0.08] bg-[#101218] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {MIXER_PAGES.map((pg) => (
            <button
              key={pg.id}
              type="button"
              disabled={!consolePower}
              onClick={() => {
                setActivePage(pg.id);
                setParamIdx(0);
              }}
              className={`h-7 px-2.5 rounded text-[11px] font-semibold tracking-wide cursor-pointer disabled:opacity-40 ${
                activePage === pg.id && consolePower
                  ? 'bg-[#C8A96A] text-[#09090C]'
                  : 'bg-[#181B24] text-zinc-300 border border-white/10'
              }`}
            >
              {pg.label}
            </button>
          ))}
        </div>

        {/* Selected Channel Switcher + Direct Plugin Rack Jump */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedTrack?.id ?? ''}
            onChange={(e) => onSelectTrack(e.target.value)}
            className="h-7 px-2.5 rounded bg-[#181B24] border border-white/10 text-xs text-white focus:outline-none"
            title="Select Active Console Channel"
          >
            {project.tracks.map((t, idx) => (
              <option key={t.id} value={t.id}>
                CH {String(idx + 1).padStart(2, '0')} · {t.name}
              </option>
            ))}
          </select>
          {selectedTrack && (
            <button
              type="button"
              onClick={() => onOpenTrackPlugins(selectedTrack.id)}
              className="h-7 px-2.5 rounded bg-[#181B24] border border-[#C8A96A]/40 text-[#E6CFA0] text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <Sliders className="w-3 h-3" /> Channel VST Rack
            </button>
          )}
        </div>
      </div>

      {/* SYNCHRONIZED PRECISION WORKBENCH FOR ACTIVE CONSOLE PAGE */}
      <div className={`p-4 bg-[#0D0F14] transition-opacity ${consolePower ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
        {activePage === 'OVERVIEW' && selectedTrack && d && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            {/* Channel Identity & Quick Toggles */}
            <div className="lg:col-span-3 p-3 rounded-lg bg-[#12151D] border border-white/[0.07] space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-mono text-zinc-400">
                    SELECTED STRIP · CH {String(selectedTrackIndex + 1).padStart(2, '0')}
                  </div>
                  <div className="text-sm font-bold text-white flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: selectedTrack.color }} />
                    {selectedTrack.name}
                  </div>
                </div>
                <span className="text-xs font-mono text-[#E6CFA0] font-bold">
                  {d.volumeDb.toFixed(1)} dB
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateTrackDsp(selectedTrack.id, { mute: !d.mute })}
                  className={`h-7 rounded text-[11px] font-bold cursor-pointer ${
                    d.mute ? 'bg-rose-500 text-white' : 'bg-[#1B1F2B] text-zinc-300'
                  }`}
                >
                  MUTE
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateTrackDsp(selectedTrack.id, { solo: !d.solo })}
                  className={`h-7 rounded text-[11px] font-bold cursor-pointer ${
                    d.solo ? 'bg-[#388BFF] text-white' : 'bg-[#1B1F2B] text-zinc-300'
                  }`}
                >
                  SOLO
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateTrackDsp(selectedTrack.id, { phaseInvert: !d.phaseInvert })}
                  className={`h-7 rounded text-[11px] font-mono font-bold cursor-pointer ${
                    d.phaseInvert ? 'bg-sky-500 text-white' : 'bg-[#1B1F2B] text-zinc-300'
                  }`}
                >
                  Ø 180°
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateTrackDsp(selectedTrack.id, { eqBypass: !d.eqBypass })}
                  className={`h-7 rounded text-[11px] font-bold cursor-pointer ${
                    !d.eqBypass ? 'bg-[#C8A96A]/25 text-[#E6CFA0] border border-[#C8A96A]/40' : 'bg-[#1B1F2B] text-zinc-500'
                  }`}
                >
                  EQ ON
                </button>
              </div>
            </div>

            {/* Channel Strip Core Knobs */}
            <div className="lg:col-span-6 p-3 rounded-lg bg-[#12151D] border border-white/[0.07] flex flex-wrap items-center justify-around gap-3">
              <RotaryKnob
                label="Pre Gain"
                value={d.inputGainDb}
                min={-24}
                max={24}
                defaultValue={0}
                bipolar
                size={42}
                formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}dB`}
                onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { inputGainDb: v })}
              />
              <RotaryKnob
                label="HPF"
                value={d.hpfFreq}
                min={20}
                max={400}
                step={5}
                defaultValue={20}
                size={42}
                formatValue={(v) => `${Math.round(v)}Hz`}
                onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { hpfFreq: v })}
              />
              <RotaryKnob
                label="Low EQ"
                value={d.eqLowGain}
                min={-12}
                max={12}
                defaultValue={0}
                bipolar
                size={42}
                onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { eqLowGain: v, eqBypass: false })}
              />
              <RotaryKnob
                label="High EQ"
                value={d.eqHighGain}
                min={-12}
                max={12}
                defaultValue={0}
                bipolar
                size={42}
                onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { eqHighGain: v, eqBypass: false })}
              />
              <RotaryKnob
                label="Comp Thr"
                value={d.compThreshold}
                min={-40}
                max={0}
                defaultValue={-18}
                accent="#F59E0B"
                size={42}
                formatValue={(v) => `${v.toFixed(0)}dB`}
                onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { compThreshold: v, compEnabled: true })}
              />
              <RotaryKnob
                label="Reverb"
                value={d.sendReverb}
                min={0}
                max={1}
                step={0.02}
                defaultValue={0.15}
                accent="#388BFF"
                size={42}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { sendReverb: v })}
              />
              <RotaryKnob
                label="Pan"
                value={d.pan}
                min={-1}
                max={1}
                step={0.05}
                defaultValue={0}
                bipolar
                size={42}
                formatValue={(v) => (Math.abs(v) < 0.05 ? 'C' : v < 0 ? `L${Math.round(-v * 100)}` : `R${Math.round(v * 100)}`)}
                onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { pan: v })}
              />
            </div>

            {/* Live Master Telemetry Box */}
            <div className="lg:col-span-3 p-3 rounded-lg bg-[#12151D] border border-white/[0.07] font-mono text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-zinc-400">LOUDNESS</span>
                <span className="text-[#E6CFA0] font-bold">
                  {masterMeters.lufsApprox > -59 ? `${masterMeters.lufsApprox.toFixed(1)} LUFS` : '--.- LUFS'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">TRUE PEAK</span>
                <span className={masterMeters.truePeakDb > -0.5 ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                  {masterMeters.truePeakDb > -59 ? `${masterMeters.truePeakDb.toFixed(1)} dBTP` : '--.- dB'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">COMP GR</span>
                <span className="text-amber-300 font-bold">-{selectedGrDb.toFixed(1)} dB</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">CORR / CLIPS</span>
                <span className="text-zinc-200">
                  {masterMeters.correlation.toFixed(2)} /{' '}
                  <span className={masterMeters.clipCount > 0 ? 'text-rose-400' : 'text-emerald-400'}>{masterMeters.clipCount}</span>
                </span>
              </div>
            </div>
          </div>
        )}

        {activePage === 'EQ' && selectedTrack && d && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5 bg-[#080C12] rounded-lg border border-sky-400/20 p-3">
              <div className="flex items-center justify-between text-[11px] font-mono mb-2">
                <span className="text-sky-300 font-semibold flex items-center gap-1.5">
                  <Waves className="w-3.5 h-3.5" /> 4-BAND PARAMETRIC EQ · {selectedTrack.name}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateTrackDsp(selectedTrack.id, { eqBypass: !d.eqBypass })}
                    className={`px-2 py-0.5 rounded text-[10px] cursor-pointer ${
                      !d.eqBypass ? 'bg-sky-500/25 text-sky-200' : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {d.eqBypass ? 'BYPASSED' : 'ACTIVE'}
                  </button>
                  <button
                    type="button"
                    onClick={resetSelectedChannelEq}
                    className="px-2 py-0.5 rounded text-[10px] bg-zinc-800 text-zinc-300 cursor-pointer"
                  >
                    FLAT
                  </button>
                </div>
              </div>
              <svg viewBox="0 0 360 115" className="w-full h-28 bg-[#05080D] rounded border border-white/[0.06]">
                <line x1="0" y1="57.5" x2="360" y2="57.5" stroke="rgba(255,255,255,0.16)" strokeWidth="0.8" />
                {[50, 100, 250, 500, 1000, 2500, 5000, 10000].map((f) => (
                  <line key={f} x1={freqToX(f, 360)} y1="0" x2={freqToX(f, 360)} y2="115" stroke="rgba(255,255,255,0.06)" strokeWidth="0.7" />
                ))}
                <path
                  d={buildChannelEqPath(d, 360, 115)}
                  fill="none"
                  stroke={d.eqBypass ? '#64748B' : '#38BDF8'}
                  strokeWidth="2.2"
                />
                <circle cx={freqToX(100, 360)} cy={dbToY(d.eqLowGain, 115, 15)} r="4" fill="#F59E0B" />
                <circle cx={freqToX(d.eqMid1Freq, 360)} cy={dbToY(d.eqMid1Gain, 115, 15)} r="4" fill="#34D399" />
                <circle cx={freqToX(d.eqMid2Freq, 360)} cy={dbToY(d.eqMid2Gain, 115, 15)} r="4" fill="#38BDF8" />
                <circle cx={freqToX(8000, 360)} cy={dbToY(d.eqHighGain, 115, 15)} r="4" fill="#C084FC" />
              </svg>
            </div>
            <div className="lg:col-span-7 flex flex-wrap items-center justify-around gap-3 p-3 rounded-lg bg-[#12151D] border border-white/[0.07]">
              <RotaryKnob label="HPF" value={d.hpfFreq} min={20} max={400} step={5} defaultValue={20} size={40} formatValue={(v) => `${Math.round(v)}Hz`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { hpfFreq: v, eqBypass: false })} />
              <RotaryKnob label="Low" value={d.eqLowGain} min={-12} max={12} defaultValue={0} bipolar size={40} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { eqLowGain: v, eqBypass: false })} />
              <RotaryKnob label="Mid1 Hz" value={d.eqMid1Freq} min={200} max={2000} step={20} defaultValue={500} size={40} formatValue={(v) => `${Math.round(v)}`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { eqMid1Freq: v, eqBypass: false })} />
              <RotaryKnob label="Mid1 dB" value={d.eqMid1Gain} min={-12} max={12} defaultValue={0} bipolar accent="#34D399" size={40} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { eqMid1Gain: v, eqBypass: false })} />
              <RotaryKnob label="Mid2 Hz" value={d.eqMid2Freq} min={1200} max={8000} step={100} defaultValue={3000} size={40} formatValue={(v) => `${(v / 1000).toFixed(1)}k`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { eqMid2Freq: v, eqBypass: false })} />
              <RotaryKnob label="Mid2 dB" value={d.eqMid2Gain} min={-12} max={12} defaultValue={0} bipolar accent="#38BDF8" size={40} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { eqMid2Gain: v, eqBypass: false })} />
              <RotaryKnob label="High" value={d.eqHighGain} min={-12} max={12} defaultValue={0} bipolar accent="#C084FC" size={40} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { eqHighGain: v, eqBypass: false })} />
              <RotaryKnob label="LPF" value={d.lpfFreq} min={1000} max={20000} step={250} defaultValue={20000} size={40} formatValue={(v) => `${(v / 1000).toFixed(1)}k`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { lpfFreq: v, eqBypass: false })} />
            </div>
          </div>
        )}

        {activePage === 'DYN' && selectedTrack && d && (
          <div className="flex flex-wrap items-center justify-between gap-4 p-3 rounded-lg bg-[#12151D] border border-white/[0.07]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onUpdateTrackDsp(selectedTrack.id, { compEnabled: !d.compEnabled })}
                className={`h-8 px-3 rounded text-xs font-bold cursor-pointer ${
                  d.compEnabled ? 'bg-amber-400 text-black' : 'bg-[#1C202B] text-zinc-400'
                }`}
              >
                COMPRESSOR {d.compEnabled ? 'ON' : 'OFF'}
              </button>
              <div className="font-mono text-xs">
                <div className="text-zinc-400">LIVE GAIN REDUCTION</div>
                <div className="text-amber-300 font-bold text-sm">-{selectedGrDb.toFixed(1)} dB</div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <RotaryKnob label="Threshold" value={d.compThreshold} min={-40} max={0} defaultValue={-18} accent="#F59E0B" size={44} formatValue={(v) => `${v.toFixed(1)}dB`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { compThreshold: v, compEnabled: true })} />
              <RotaryKnob label="Ratio" value={d.compRatio} min={1} max={20} step={0.5} defaultValue={3} accent="#F59E0B" size={44} formatValue={(v) => `${v.toFixed(1)}:1`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { compRatio: v, compEnabled: true })} />
              <RotaryKnob label="Attack" value={d.compAttack * 1000} min={1} max={200} step={1} defaultValue={12} size={44} formatValue={(v) => `${Math.round(v)}ms`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { compAttack: v / 1000, compEnabled: true })} />
              <RotaryKnob label="Release" value={d.compRelease * 1000} min={20} max={1000} step={10} defaultValue={160} size={44} formatValue={(v) => `${Math.round(v)}ms`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { compRelease: v / 1000, compEnabled: true })} />
              <RotaryKnob label="Makeup" value={d.compMakeupDb ?? 0} min={-12} max={12} defaultValue={0} bipolar accent="#34D399" size={44} formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}dB`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { compMakeupDb: v, compEnabled: true })} />
            </div>
          </div>
        )}

        {activePage === 'FX/BUS' && selectedTrack && d && (
          <div className="flex flex-wrap items-center justify-around gap-4 p-3 rounded-lg bg-[#12151D] border border-white/[0.07]">
            <RotaryKnob label="Reverb Send" value={d.sendReverb} min={0} max={1} step={0.02} defaultValue={0.15} accent="#388BFF" size={44} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { sendReverb: v })} />
            <RotaryKnob label="Delay Send" value={d.sendDelay} min={0} max={1} step={0.02} defaultValue={0.08} accent="#388BFF" size={44} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { sendDelay: v })} />
            <RotaryKnob label="Chorus Send" value={d.sendChorus} min={0} max={1} step={0.02} defaultValue={0} accent="#A855F7" size={44} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { sendChorus: v })} />
            <RotaryKnob label="Tube Drive" value={d.satDrive} min={0} max={1} step={0.02} defaultValue={0} accent="#F59E0B" size={44} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { satDrive: v })} />
            <RotaryKnob label="Vocal Air" value={d.vocalExciter ?? 0} min={0} max={1} step={0.02} defaultValue={0} accent="#34D399" size={44} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateTrackDsp(selectedTrack.id, { vocalFxEnabled: true, vocalExciter: v })} />
            <div className="flex flex-col items-center gap-1.5">
              <span className="text-[10px] font-mono text-zinc-400">VCA GROUP</span>
              <div className="flex items-center gap-1">
                {[0, 1, 2, 3, 4].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => onUpdateTrackDsp(selectedTrack.id, { vcaGroup: v })}
                    className={`w-7 h-7 rounded text-[11px] font-mono font-bold cursor-pointer ${
                      d.vcaGroup === v ? 'bg-[#388BFF] text-white' : 'bg-[#1A1E29] text-zinc-400'
                    }`}
                  >
                    {v === 0 ? '-' : v}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activePage === 'METERS' && (
          <div className="p-3 rounded-lg bg-[#12151D] border border-white/[0.07] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-emerald-400" /> LIVE CONSOLE METER BRIDGE ({project.tracks.length} CH + MAIN L/R)
              </span>
              <button
                type="button"
                onClick={() => audioEngine.resetClipCounter()}
                className="h-7 px-2.5 rounded bg-[#1B1F2A] border border-white/10 text-zinc-200 text-xs flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Reset Clips ({masterMeters.clipCount})
              </button>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-12 gap-2">
              {project.tracks.map((t, i) => {
                const m = trackMeters[t.id] || { peak: 0, rms: 0, hold: 0, clipped: false };
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTrack(t.id)}
                    className={`p-2 rounded bg-[#0A0C10] border text-left cursor-pointer ${
                      t.id === selectedTrack?.id ? 'border-sky-400/60' : 'border-white/[0.07]'
                    }`}
                  >
                    <div className="text-[9px] font-mono text-zinc-400 truncate">
                      {String(i + 1).padStart(2, '0')} {t.name}
                    </div>
                    <div className="mt-1.5 h-2 w-full bg-zinc-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500 transition-[width] duration-75"
                        style={{ width: `${clamp(m.peak * 100, 0, 100)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activePage === 'SCENES' && (
          <div className="p-3 rounded-lg bg-[#12151D] border border-white/[0.07] space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Nama Scene Mixer (mis. Live Full Band / Vocal Solo)..."
                value={sceneInput}
                onChange={(e) => setSceneInput(e.target.value)}
                className="h-8 flex-1 min-w-[200px] px-3 rounded bg-[#0A0C10] border border-white/10 text-xs text-white focus:outline-none focus:border-[#C8A96A]"
              />
              <button
                type="button"
                onClick={() => {
                  onSaveSnapshot(sceneInput);
                  setSceneInput('');
                  flashToast('NEW SCENE SAVED');
                }}
                className="h-8 px-3 rounded accent-btn text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" /> Save Scene
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {project.snapshots.map((snap) => (
                <div key={snap.id} className="flex items-center rounded bg-[#181C26] border border-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      onRecallSnapshot(snap.id);
                      flashToast(`RECALL ${snap.name}`);
                    }}
                    className="h-7 px-3 text-xs text-white cursor-pointer"
                  >
                    {snap.name}
                  </button>
                  <button
                    type="button"
                    title="Hapus Scene"
                    onClick={() =>
                      onUpdateProject(
                        (p) => ({ ...p, snapshots: p.snapshots.filter((s) => s.id !== snap.id) }),
                        true,
                      )
                    }
                    className="h-7 px-2 text-zinc-400 hover:text-rose-400 border-l border-white/10 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activePage === 'SYS' && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#12151D] border border-white/[0.07]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={clearAllSolos}
                className="h-8 px-3 rounded bg-[#1B1F2B] border border-white/10 text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5 text-sky-400" /> Clear All Solos
              </button>
              <button
                type="button"
                onClick={unmuteAll}
                className="h-8 px-3 rounded bg-[#1B1F2B] border border-white/10 text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> Unmute All Channels
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateProject(
                    (p) => ({
                      ...p,
                      tracks: p.tracks.map((t) => ({ ...t, dsp: { ...t.dsp, volumeDb: 0 } })),
                      master: { ...p.master, masterGainDb: 0 },
                    }),
                    true,
                  );
                  flashToast('ALL FADERS 0.0 dB');
                }}
                className="h-8 px-3 rounded bg-[#1B1F2B] border border-white/10 text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#E6CFA0]" /> Zero All Faders (0 dB)
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateProject(
                    (p) => ({
                      ...p,
                      tracks: p.tracks.map((t) => ({ ...t, dsp: { ...t.dsp, mute: true } })),
                    }),
                    false,
                  );
                  flashToast('ALL CHANNELS MUTED');
                }}
                className="h-8 px-3 rounded bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-1.5 cursor-pointer"
              >
                <VolumeX className="w-3.5 h-3.5" /> Mute All
              </button>
            </div>
            <div className="text-[11px] font-mono text-zinc-400">
              BPA AURA-X 32D · 48kHz / 32-BIT FLOAT · {project.tracks.length} ACTIVE STRIPS
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
