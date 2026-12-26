import React, { useState } from 'react';
import { Power, RotateCcw, Sliders, Activity, Flame, Waves, Clock, Sparkles, Maximize2, Shield, Cpu, Radio, Mic2, Wind, Layers, Volume2 } from 'lucide-react';
import type { ChannelDSP, DawProject, MasterDSP, MeterLevels, ReverbPreset, Track, TrackMeterLevel } from '../../types/daw';
import { audioEngine } from '../../audio/engine';
import { EQ31_FREQUENCIES } from '../../audio/sampleSynth';
import {
  AnalogVuMeter,
  HardwareKnob,
  LedLadderMeter,
  RackGraphicFader,
  RackScrew,
} from '../HardwareRackWidgets';
import {
  EqCurveCanvas,
  OscilloscopeCanvas,
  PeakMeterBar,
  PhaseScopeCanvas,
  RotaryKnob,
  SpectrumCanvas,
} from '../StudioControls';

export type VstPluginId =
  | 'vocal_pro'
  | 'deesser'
  | 'doubler'
  | 'exciter'
  | 'preamp'
  | 'proq4'
  | 'comp160'
  | 'tube12'
  | 'reverb_m7'
  | 'delay_pcm'
  | 'chorus_dim'
  | 'eq31_dn360'
  | 'imager_s'
  | 'limiter_96k';

interface VstPluginMeta {
  id: VstPluginId;
  code: string;
  name: string;
  category: 'Vocal FX' | 'Channel' | 'EQ' | 'Dynamics' | 'Analog' | 'Time FX' | 'Mastering';
  scope: 'Track' | 'Master';
  accent: string;
  tagline: string;
  icon: React.ReactNode;
}

const VST_PLUGINS: VstPluginMeta[] = [
  { id: 'vocal_pro', code: 'VOCAL-PRO', name: 'Studio Vocal FX Suite', category: 'Vocal FX', scope: 'Track', accent: '#EC4899', tagline: 'Warmth · De-Esser · Air Exciter · ADT Doubler · Vocal Echo/Hall', icon: <Mic2 className="w-3.5 h-3.5" /> },
  { id: 'deesser', code: 'DE-ESS 6.5K', name: 'Precision Vocal De-Esser', category: 'Vocal FX', scope: 'Track', accent: '#F43F5E', tagline: 'Surgical 6.5 kHz Sibilance Suppressor (Anti-Desis)', icon: <Volume2 className="w-3.5 h-3.5" /> },
  { id: 'doubler', code: 'ADT-DOUBLE', name: 'Vocal Doubler & Pitch Color', category: 'Vocal FX', scope: 'Track', accent: '#D946EF', tagline: 'Stereo Vocal Thickener · Micro-Pitch Shifter ±100 Cents', icon: <Layers className="w-3.5 h-3.5" /> },
  { id: 'exciter', code: 'AIR-EXCIT', name: 'Harmonic Air & Vocal Exciter', category: 'Vocal FX', scope: 'Track', accent: '#38BDF8', tagline: '10.5 kHz Silky Studio Air & 210 Hz Chest Warmth', icon: <Wind className="w-3.5 h-3.5" /> },
  { id: 'preamp', code: 'BPA-PRE', name: 'Console Preamp & Filter', category: 'Channel', scope: 'Track', accent: '#C8A96A', tagline: 'Class-A Input Trim · Phase · HPF/LPF · Output', icon: <Radio className="w-3.5 h-3.5" /> },
  { id: 'proq4', code: 'PRO-Q4', name: 'Signature Parametric EQ', category: 'EQ', scope: 'Track', accent: '#388BFF', tagline: '4-Band Surgical EQ + Live RTA Curve', icon: <Sliders className="w-3.5 h-3.5" /> },
  { id: 'comp160', code: '160A / 1176', name: 'Studio VCA/FET Compressor', category: 'Dynamics', scope: 'Track', accent: '#EF4444', tagline: 'Independent Make-Up Gain + Live Analog GR VU', icon: <Activity className="w-3.5 h-3.5" /> },
  { id: 'tube12', code: 'LA-12 TUBE', name: 'Vacuum Tube Saturator', category: 'Analog', scope: 'Track', accent: '#F97316', tagline: 'Clean Soft-Clip Warmth (Zero Harsh Clipping)', icon: <Flame className="w-3.5 h-3.5" /> },
  { id: 'reverb_m7', code: 'LEX-M7', name: 'Convolution Reverb Studio', category: 'Time FX', scope: 'Master', accent: '#A855F7', tagline: '5 True Studio Spaces · Abbey-Road HPF 220 Hz', icon: <Waves className="w-3.5 h-3.5" /> },
  { id: 'delay_pcm', code: 'PCM-42', name: 'Stereo Ping-Pong Delay', category: 'Time FX', scope: 'Master', accent: '#06B6D4', tagline: 'BPM Tempo Sync · Analog Band-Limited Echo', icon: <Clock className="w-3.5 h-3.5" /> },
  { id: 'chorus_dim', code: 'DIM-C', name: 'Dimension Stereo Chorus', category: 'Time FX', scope: 'Master', accent: '#22C55E', tagline: 'Lush Modulation Widener for Vocal & Keys', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { id: 'eq31_dn360', code: 'DN-360 A/B', name: 'Dual 31-Band Graphic EQ', category: 'EQ', scope: 'Master', accent: '#D4D8E0', tagline: 'Pisah Channel A (Left) & Channel B (Right) Independen', icon: <Cpu className="w-3.5 h-3.5" /> },
  { id: 'imager_s', code: 'IMAGER-S', name: 'M/S Stereo Field & Phase', category: 'Mastering', scope: 'Master', accent: '#38BDF8', tagline: 'Mid/Side Width Matrix + Live Vectorscope', icon: <Maximize2 className="w-3.5 h-3.5" /> },
  { id: 'limiter_96k', code: 'FIN-96K', name: 'Finalizer True-Peak Limiter', category: 'Mastering', scope: 'Master', accent: '#E5C158', tagline: 'Master Bus Glue + Brickwall Ceiling + LUFS', icon: <Shield className="w-3.5 h-3.5" /> },
];

interface VstPluginSuiteProps {
  project: DawProject;
  track: Track;
  masterMeters: MeterLevels;
  trackMeters: Record<string, TrackMeterLevel>;
  onUpdateDsp: (patch: Partial<ChannelDSP>) => void;
  onUpdateMaster: (patch: Partial<MasterDSP>) => void;
}

export const VstPluginSuite: React.FC<VstPluginSuiteProps> = ({
  project,
  track,
  masterMeters,
  trackMeters,
  onUpdateDsp,
  onUpdateMaster,
}) => {
  const [activeId, setActiveId] = useState<VstPluginId>('vocal_pro');

  const d = track.dsp;
  const m = project.master;
  const trMeter = trackMeters[track.id] || { peak: 0, rms: 0, hold: 0, clipped: false };
  const liveTrackGrDb = Math.max(0, Math.abs(audioEngine.getTrackGainReduction(track.id)));
  const liveMasterGrDb = Math.max(0, Math.abs(masterMeters.compReductionDb || 0));

  const isPluginActive = (id: VstPluginId): boolean => {
    switch (id) {
      case 'vocal_pro':
        return Boolean(d.vocalFxEnabled);
      case 'deesser':
        return Boolean(d.vocalFxEnabled && (d.vocalDeEsser ?? 0) > 0.02);
      case 'doubler':
        return Boolean(d.vocalFxEnabled && (d.vocalDoubler ?? 0) > 0.02);
      case 'exciter':
        return Boolean(d.vocalFxEnabled && ((d.vocalExciter ?? 0) > 0.02 || (d.vocalWarmth ?? 0) > 0.02));
      case 'preamp':
        return !d.mute;
      case 'proq4':
        return !d.eqBypass;
      case 'comp160':
        return d.compEnabled;
      case 'tube12':
        return d.satDrive > 0.01;
      case 'reverb_m7':
        return m.reverbMix > 0.01;
      case 'delay_pcm':
        return m.delayMix > 0.01;
      case 'chorus_dim':
        return m.chorusMix > 0.01;
      case 'eq31_dn360':
        return m.eq31Enabled && !m.bypassMastering;
      case 'imager_s':
        return !m.bypassMastering;
      case 'limiter_96k':
        return m.limiterEnabled && !m.bypassMastering;
    }
  };

  const togglePluginBypass = (id: VstPluginId) => {
    switch (id) {
      case 'vocal_pro':
        onUpdateDsp({ vocalFxEnabled: !d.vocalFxEnabled });
        break;
      case 'deesser':
        onUpdateDsp({ vocalFxEnabled: true, vocalDeEsser: (d.vocalDeEsser ?? 0) > 0.02 ? 0 : 0.45 });
        break;
      case 'doubler':
        onUpdateDsp({ vocalFxEnabled: true, vocalDoubler: (d.vocalDoubler ?? 0) > 0.02 ? 0 : 0.35 });
        break;
      case 'exciter':
        onUpdateDsp({ vocalFxEnabled: true, vocalExciter: (d.vocalExciter ?? 0) > 0.02 ? 0 : 0.4 });
        break;
      case 'preamp':
        onUpdateDsp({ mute: !d.mute });
        break;
      case 'proq4':
        onUpdateDsp({ eqBypass: !d.eqBypass });
        break;
      case 'comp160':
        onUpdateDsp({ compEnabled: !d.compEnabled });
        break;
      case 'tube12':
        onUpdateDsp({ satDrive: d.satDrive > 0.01 ? 0 : 0.2 });
        break;
      case 'reverb_m7':
        onUpdateMaster({ reverbMix: m.reverbMix > 0.01 ? 0 : 0.22 });
        break;
      case 'delay_pcm':
        onUpdateMaster({ delayMix: m.delayMix > 0.01 ? 0 : 0.16 });
        break;
      case 'chorus_dim':
        onUpdateMaster({ chorusMix: m.chorusMix > 0.01 ? 0 : 0.14 });
        break;
      case 'eq31_dn360':
        onUpdateMaster({ eq31Enabled: !m.eq31Enabled });
        break;
      case 'imager_s':
        onUpdateMaster({ stereoWidth: Math.abs(m.stereoWidth - 1) > 0.02 ? 1 : 1.25 });
        break;
      case 'limiter_96k':
        onUpdateMaster({ limiterEnabled: !m.limiterEnabled });
        break;
    }
  };

  const activeMeta = VST_PLUGINS.find((p) => p.id === activeId) || VST_PLUGINS[0];
  const activeOn = isPluginActive(activeId);

  // Build compressor static transfer curve path (input -60..0 -> output -60..0)
  const buildCompCurve = (thr: number, ratio: number) => {
    const pts: string[] = [];
    for (let xDb = -60; xDb <= 0; xDb += 2) {
      const yDb = xDb <= thr ? xDb : thr + (xDb - thr) / Math.max(1, ratio);
      const x = ((xDb + 60) / 60) * 200;
      const y = 120 - ((yDb + 60) / 60) * 120;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return `M ${pts.join(' L ')}`;
  };

  const setEq31Curve = (curve: 'flat' | 'dangdut' | 'vocal' | 'sub' | 'smiley') => {
    const next = EQ31_FREQUENCIES.map((freq) => {
      if (curve === 'flat') return 0;
      if (curve === 'dangdut') {
        if (freq <= 80) return 4.2;
        if (freq >= 250 && freq <= 500) return -2.2;
        if (freq >= 2500 && freq <= 6300) return 2.4;
        if (freq >= 10000) return 3.2;
        return 0;
      }
      if (curve === 'vocal') {
        if (freq <= 100) return -5;
        if (freq >= 250 && freq <= 400) return -2.5;
        if (freq >= 2500 && freq <= 5000) return 3.8;
        if (freq >= 10000) return 2.5;
        return 0;
      }
      if (curve === 'sub') {
        if (freq <= 63) return 6.0;
        if (freq >= 80 && freq <= 125) return 3.5;
        if (freq >= 250 && freq <= 500) return -2.0;
        return 0;
      }
      // smiley hi-fi
      if (freq <= 100) return 3.8;
      if (freq >= 500 && freq <= 2000) return -1.8;
      if (freq >= 8000) return 4.0;
      return 0;
    });
    onUpdateMaster({ eq31Enabled: true, eq31Gains: next, eq31GainsB: [...next] });
  };

  const applyBpmDelay = (mult: number) => {
    const beatMs = 60000 / Math.max(40, project.bpm);
    const ms = Math.max(40, Math.min(1200, Math.round(beatMs * mult)));
    onUpdateMaster({ delayTimeMs: ms });
  };

  return (
    <div className="max-w-[1320px] mx-auto space-y-4">
      {/* Live Insert Signal Chain Strip */}
      <div className="rounded-lg bg-[#0E0E14] border border-white/[0.08] p-2.5 overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 px-2">
            Signal Chain:
          </span>
          {VST_PLUGINS.map((pl, idx) => {
            const selected = activeId === pl.id;
            const on = isPluginActive(pl.id);
            return (
              <React.Fragment key={pl.id}>
                <div
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold transition-all ${
                    selected
                      ? 'bg-[#1D1B16] border-[#C8A96A] text-white shadow'
                      : 'bg-[#13131B] border-white/[0.07] text-zinc-300 hover:border-white/25'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => togglePluginBypass(pl.id)}
                    title={on ? `Bypass ${pl.name}` : `Aktifkan ${pl.name}`}
                    className={`w-2.5 h-2.5 rounded-full shrink-0 cursor-pointer border border-black ${
                      on ? 'bg-emerald-400 shadow-[0_0_6px_#22c55e]' : 'bg-zinc-600'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setActiveId(pl.id)}
                    className="cursor-pointer whitespace-nowrap"
                  >
                    {pl.code}
                  </button>
                </div>
                {idx < VST_PLUGINS.length - 1 && (
                  <span className="text-zinc-600 text-[10px] font-mono">→</span>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Main Split: Left Built-in VST Browser + Right Full Detailed Standalone VST Window */}
      <div className="grid grid-cols-1 lg:grid-cols-[270px_1fr] gap-4 items-start">
        {/* Left: Built-In VST Plugin Browser */}
        <aside className="rounded-xl bg-[#0E0E14] border border-white/[0.08] p-3 space-y-1.5">
          <div className="px-2 pb-2 border-b border-white/[0.06] flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#E6CFA0]">
              Built-in VST Plugins ({VST_PLUGINS.length})
            </span>
            <span className="text-[10px] font-mono text-zinc-500">64-bit DSP</span>
          </div>
          {VST_PLUGINS.map((pl) => {
            const selected = activeId === pl.id;
            const on = isPluginActive(pl.id);
            return (
              <div
                key={pl.id}
                className={`w-full rounded-lg border p-2.5 flex items-center justify-between gap-2 transition-colors ${
                  selected
                    ? 'bg-[#1A1814] border-[#C8A96A]/65 text-white'
                    : 'bg-[#121219] border-white/[0.05] text-zinc-300 hover:bg-[#181822]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveId(pl.id)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span
                    className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 border border-white/10"
                    style={{ backgroundColor: `${pl.accent}20`, color: pl.accent }}
                  >
                    {pl.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{pl.name}</div>
                    <div className="text-[10px] font-mono text-zinc-500 truncate">
                      {pl.code} · {pl.scope}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => togglePluginBypass(pl.id)}
                  title={on ? 'Active (klik untuk bypass)' : 'Bypassed (klik untuk aktifkan)'}
                  className={`w-6 h-6 rounded flex items-center justify-center shrink-0 cursor-pointer border ${
                    on
                      ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-400'
                      : 'bg-[#0C0C11] border-white/10 text-zinc-600'
                  }`}
                >
                  <Power className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </aside>

        {/* Right: Standalone Hardware-Modeled VST Plugin Window */}
        <section
          className="rounded-xl border-[2px] overflow-hidden shadow-2xl"
          style={{
            borderColor: '#3a3e49',
            background:
              'linear-gradient(180deg, #1b1d24 0%, #121318 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 24px 60px rgba(0,0,0,0.85)',
          }}
        >
          {/* VST Window Title Bar */}
          <div className="px-4 py-3 bg-[#0D0E12] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <RackScrew />
              <div
                className="w-8 h-8 rounded-md flex items-center justify-center border border-white/15"
                style={{ backgroundColor: `${activeMeta.accent}22`, color: activeMeta.accent }}
              >
                {activeMeta.icon}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-[Plus_Jakarta_Sans] text-sm font-extrabold tracking-tight text-white">
                    {activeMeta.name}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-[#E6CFA0]">
                    {activeMeta.code}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500">
                    {activeMeta.scope === 'Track' ? `Track: ${track.name}` : 'Master Stereo Bus'}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-400">{activeMeta.tagline}</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => togglePluginBypass(activeId)}
                className={`h-8 px-3 rounded text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
                  activeOn
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                {activeOn ? 'ACTIVE' : 'BYPASSED'}
              </button>
              <RackScrew />
            </div>
          </div>

          {/* VST Body Content */}
          <div className="p-5 sm:p-6 space-y-6">
            {/* 0A. STUDIO VOCAL FX SUITE (ALL-IN-ONE VOCAL RACK) */}
            {activeId === 'vocal_pro' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-zinc-400">Preset Efek Vokal Profesional:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Vokal Dangdut Panggung', p: { vocalFxEnabled: true, vocalWarmth: 0.35, vocalDeEsser: 0.45, vocalExciter: 0.55, vocalDoubler: 0.28, vocalPitchCents: 6, vocalEchoMix: 0.32, vocalReverbMix: 0.42 } },
                      { label: 'Vokal Pop Studio Jernih', p: { vocalFxEnabled: true, vocalWarmth: 0.25, vocalDeEsser: 0.5, vocalExciter: 0.48, vocalDoubler: 0.18, vocalPitchCents: 4, vocalEchoMix: 0.14, vocalReverbMix: 0.28 } },
                      { label: 'Karaoke / Hall Lebar', p: { vocalFxEnabled: true, vocalWarmth: 0.3, vocalDeEsser: 0.35, vocalExciter: 0.42, vocalDoubler: 0.35, vocalPitchCents: 8, vocalEchoMix: 0.42, vocalReverbMix: 0.58 } },
                      { label: 'MC / Podcast Broadcast', p: { vocalFxEnabled: true, vocalWarmth: 0.5, vocalDeEsser: 0.6, vocalExciter: 0.3, vocalDoubler: 0, vocalPitchCents: 0, vocalEchoMix: 0, vocalReverbMix: 0.05 } },
                      { label: 'Reset Vokal', p: { vocalFxEnabled: false, vocalWarmth: 0, vocalDeEsser: 0, vocalExciter: 0, vocalDoubler: 0, vocalPitchCents: 0, vocalEchoMix: 0, vocalReverbMix: 0 } },
                    ].map((pr) => (
                      <button
                        key={pr.label}
                        type="button"
                        onClick={() => onUpdateDsp(pr.p)}
                        className="px-2.5 py-1 text-[11px] rounded bg-[#181922] hover:bg-pink-500 hover:text-white border border-white/10 text-zinc-200 cursor-pointer"
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-gradient-to-r from-[#1A0D16] via-[#120E18] to-[#0D131D] border border-pink-500/30 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-pink-300">BPA VOCAL-PRO DSP ENGINE · ZERO-DISTORTION CLARITY</div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      Efek Vokal Independen (Warmth · De-Esser · Air Exciter · Stereo Doubler · Echo · Reverb)
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <LedLadderMeter value={trMeter.peak} count={14} mode="signal" label="VOCAL IN" />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4 p-5 rounded-lg bg-[#0D0E13] border border-white/[0.07] justify-items-center">
                  <RotaryKnob label="Warmth 210Hz" value={d.vocalWarmth ?? 0} min={0} max={1} step={0.02} defaultValue={0.2} size={50} accent="#F97316" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateDsp({ vocalWarmth: v, vocalFxEnabled: true })} />
                  <RotaryKnob label="De-Esser 6.5k" value={d.vocalDeEsser ?? 0} min={0} max={1} step={0.02} defaultValue={0.35} size={50} accent="#F43F5E" formatValue={(v) => `-${(v * 9.5).toFixed(1)}dB`} onChange={(v) => onUpdateDsp({ vocalDeEsser: v, vocalFxEnabled: true })} />
                  <RotaryKnob label="Air Exciter" value={d.vocalExciter ?? 0} min={0} max={1} step={0.02} defaultValue={0.35} size={50} accent="#38BDF8" formatValue={(v) => `+${(v * 6).toFixed(1)}dB`} onChange={(v) => onUpdateDsp({ vocalExciter: v, vocalFxEnabled: true })} />
                  <RotaryKnob label="ADT Doubler" value={d.vocalDoubler ?? 0} min={0} max={1} step={0.02} defaultValue={0.2} size={50} accent="#D946EF" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateDsp({ vocalDoubler: v, vocalFxEnabled: true })} />
                  <RotaryKnob label="Pitch Color" value={d.vocalPitchCents ?? 0} min={-100} max={100} step={2} defaultValue={0} bipolar size={50} accent="#A855F7" unit="ct" onChange={(v) => onUpdateDsp({ vocalPitchCents: v, vocalFxEnabled: true })} />
                  <RotaryKnob label="Vocal Echo" value={d.vocalEchoMix ?? 0} min={0} max={1} step={0.02} defaultValue={0.2} size={50} accent="#06B6D4" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateDsp({ vocalEchoMix: v, vocalFxEnabled: true })} />
                  <RotaryKnob label="Vocal Hall" value={d.vocalReverbMix ?? 0} min={0} max={1} step={0.02} defaultValue={0.25} size={50} accent="#EC4899" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateDsp({ vocalReverbMix: v, vocalFxEnabled: true })} />
                </div>
              </div>
            )}

            {/* 0B. PRECISION VOCAL DE-ESSER */}
            {activeId === 'deesser' && (
              <div className="space-y-5">
                <div className="p-4 rounded-lg bg-[#160B0E] border border-rose-500/30 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-[10px] font-mono text-rose-400">DE-ESS 6.5K · VOCAL SIBILANCE SUPPRESSOR</div>
                    <div className="text-lg font-mono font-bold text-white mt-0.5">
                      Attenuation: -{((d.vocalDeEsser ?? 0) * 9.5).toFixed(1)} dB @ 6.5 kHz
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {[
                      { label: 'Male Smooth (35%)', v: 0.35 },
                      { label: 'Female Crisp (55%)', v: 0.55 },
                      { label: 'Live Mic Max (80%)', v: 0.8 },
                    ].map((pr) => (
                      <button key={pr.label} type="button" onClick={() => onUpdateDsp({ vocalFxEnabled: true, vocalDeEsser: pr.v })} className="px-2.5 py-1 text-[11px] rounded bg-[#221116] hover:bg-rose-500 hover:text-white border border-rose-500/30 text-rose-200 cursor-pointer">
                        {pr.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 p-6 rounded-lg bg-[#0D0E13] border border-white/[0.07] items-center justify-items-center">
                  <RotaryKnob label="De-Ess Amount" value={d.vocalDeEsser ?? 0} min={0} max={1} step={0.02} defaultValue={0.35} size={64} accent="#F43F5E" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateDsp({ vocalDeEsser: v, vocalFxEnabled: true })} />
                  <AnalogVuMeter level={Math.min(1, (d.vocalDeEsser ?? 0) * (0.4 + trMeter.peak * 0.8))} label="SIBILANCE GR" mode="gr" tint="amber" width={200} height={90} />
                  <RotaryKnob label="Air Balance" value={d.vocalExciter ?? 0} min={0} max={1} step={0.02} defaultValue={0.2} size={56} accent="#38BDF8" formatValue={(v) => `+${(v * 6).toFixed(1)}dB`} onChange={(v) => onUpdateDsp({ vocalExciter: v, vocalFxEnabled: true })} />
                </div>
              </div>
            )}

            {/* 0C. ADT VOCAL DOUBLER & PITCH COLOR */}
            {activeId === 'doubler' && (
              <div className="space-y-5">
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Tight Studio Double', dbl: 0.35, ct: 12 },
                    { label: 'Wide Chorus Vocal', dbl: 0.65, ct: 28 },
                    { label: 'Deep Choir Spread', dbl: 0.85, ct: -35 },
                    { label: 'Off / Dry', dbl: 0, ct: 0 },
                  ].map((pr) => (
                    <button key={pr.label} type="button" onClick={() => onUpdateDsp({ vocalFxEnabled: pr.dbl > 0, vocalDoubler: pr.dbl, vocalPitchCents: pr.ct })} className="px-3 py-1.5 text-xs rounded bg-[#181422] hover:bg-fuchsia-500 hover:text-white border border-fuchsia-500/30 text-fuchsia-200 cursor-pointer">
                      {pr.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 p-6 rounded-lg bg-[#0D0E13] border border-white/[0.07] justify-items-center">
                  <RotaryKnob label="Doubler Wet" value={d.vocalDoubler ?? 0} min={0} max={1} step={0.02} defaultValue={0.35} size={60} accent="#D946EF" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateDsp({ vocalDoubler: v, vocalFxEnabled: true })} />
                  <RotaryKnob label="Micro Pitch" value={d.vocalPitchCents ?? 0} min={-100} max={100} step={2} defaultValue={10} bipolar size={60} accent="#A855F7" unit="ct" onChange={(v) => onUpdateDsp({ vocalPitchCents: v, vocalFxEnabled: true })} />
                  <RotaryKnob label="Vocal Echo" value={d.vocalEchoMix ?? 0} min={0} max={1} step={0.02} defaultValue={0.18} size={56} accent="#06B6D4" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateDsp({ vocalEchoMix: v, vocalFxEnabled: true })} />
                  <RotaryKnob label="Vocal Hall" value={d.vocalReverbMix ?? 0} min={0} max={1} step={0.02} defaultValue={0.22} size={56} accent="#EC4899" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateDsp({ vocalReverbMix: v, vocalFxEnabled: true })} />
                </div>
              </div>
            )}

            {/* 0D. HARMONIC AIR & VOCAL EXCITER */}
            {activeId === 'exciter' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 p-6 rounded-lg bg-[#0D0E13] border border-white/[0.07] justify-items-center items-center">
                  <RotaryKnob label="Body Warmth" value={d.vocalWarmth ?? 0} min={0} max={1} step={0.02} defaultValue={0.3} size={64} accent="#F97316" formatValue={(v) => `+${(v * 4.5).toFixed(1)}dB`} onChange={(v) => onUpdateDsp({ vocalWarmth: v, vocalFxEnabled: true })} />
                  <RotaryKnob label="Silky Air 10.5k" value={d.vocalExciter ?? 0} min={0} max={1} step={0.02} defaultValue={0.45} size={64} accent="#38BDF8" formatValue={(v) => `+${(v * 6.0).toFixed(1)}dB`} onChange={(v) => onUpdateDsp({ vocalExciter: v, vocalFxEnabled: true })} />
                  <RotaryKnob label="Sibilance Guard" value={d.vocalDeEsser ?? 0} min={0} max={1} step={0.02} defaultValue={0.3} size={56} accent="#F43F5E" formatValue={(v) => `-${(v * 9.5).toFixed(1)}dB`} onChange={(v) => onUpdateDsp({ vocalDeEsser: v, vocalFxEnabled: true })} />
                </div>
              </div>
            )}

            {/* 1. CONSOLE PREAMP & FILTER */}
            {activeId === 'preamp' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-zinc-400">Preset Channel Strip:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Vocal Clean', patch: { inputGainDb: 3, hpfFreq: 95, lpfFreq: 19000, phaseInvert: false } },
                      { label: 'Kick / Sub Tight', patch: { inputGainDb: 2, hpfFreq: 32, lpfFreq: 14000, phaseInvert: false } },
                      { label: 'Electric Guitar Crisp', patch: { inputGainDb: 2.5, hpfFreq: 95, lpfFreq: 18500, phaseInvert: false } },
                      { label: 'Reset Flat', patch: { inputGainDb: 0, hpfFreq: 30, lpfFreq: 19500, pan: 0, phaseInvert: false } },
                    ].map((pr) => (
                      <button
                        key={pr.label}
                        type="button"
                        onClick={() => onUpdateDsp(pr.patch)}
                        className="px-2.5 py-1 text-[11px] rounded bg-[#181922] hover:bg-[#C8A96A] hover:text-black border border-white/10 text-zinc-200 cursor-pointer"
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[1fr_140px] gap-6 items-center">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-5 p-5 rounded-lg bg-[#0D0E13] border border-white/[0.07]">
                    <RotaryKnob label="Preamp Gain" value={d.inputGainDb} min={-24} max={24} defaultValue={0} bipolar unit="dB" size={56} onChange={(v) => onUpdateDsp({ inputGainDb: v })} />
                    <RotaryKnob label="High-Pass" value={d.hpfFreq} min={20} max={400} step={2} defaultValue={30} unit="Hz" size={56} accent="#388BFF" onChange={(v) => onUpdateDsp({ hpfFreq: v })} />
                    <RotaryKnob label="Low-Pass" value={d.lpfFreq} min={1000} max={20000} step={100} defaultValue={19500} unit="Hz" size={56} accent="#388BFF" onChange={(v) => onUpdateDsp({ lpfFreq: v })} />
                    <RotaryKnob label="Stereo Pan" value={d.pan} min={-1} max={1} step={0.02} defaultValue={0} bipolar size={56} formatValue={(v) => (Math.abs(v) < 0.03 ? 'C' : v < 0 ? `L${Math.round(-v * 100)}` : `R${Math.round(v * 100)}`)} onChange={(v) => onUpdateDsp({ pan: v })} />
                    <RotaryKnob label="Fader Out" value={d.volumeDb} min={-48} max={6} defaultValue={0} bipolar unit="dB" size={56} accent="#22C55E" onChange={(v) => onUpdateDsp({ volumeDb: v })} />
                  </div>

                  <div className="p-4 rounded-lg bg-[#0D0E13] border border-white/[0.07] flex flex-col items-center gap-3">
                    <PeakMeterBar peak={trMeter.peak} rms={trMeter.rms} height={110} width={18} />
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUpdateDsp({ phaseInvert: !d.phaseInvert })}
                        className={`h-7 px-2 text-[10px] font-mono font-bold rounded border cursor-pointer ${
                          d.phaseInvert ? 'bg-amber-500 text-black border-amber-300' : 'bg-[#191A22] border-white/10 text-zinc-300'
                        }`}
                      >
                        Ø PHASE
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateDsp({ solo: !d.solo })}
                        className={`h-7 px-2 text-[10px] font-mono font-bold rounded border cursor-pointer ${
                          d.solo ? 'bg-[#C8A96A] text-black border-[#E6CFA0]' : 'bg-[#191A22] border-white/10 text-zinc-300'
                        }`}
                      >
                        SOLO
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 2. PRO-Q4 PARAMETRIC EQ */}
            {activeId === 'proq4' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-zinc-400">Factory EQ Presets:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Vocal Air & Clarity', p: { eqBypass: false, hpfFreq: 90, eqLowGain: -1.5, eqMid1Freq: 320, eqMid1Gain: -2.4, eqMid1Q: 1.8, eqMid2Freq: 3400, eqMid2Gain: 3.2, eqMid2Q: 1.4, eqHighGain: 3.0 } },
                      { label: 'Electric Guitar Bite', p: { eqBypass: false, hpfFreq: 85, eqLowGain: 2.2, eqMid1Freq: 420, eqMid1Gain: -1.8, eqMid1Q: 1.5, eqMid2Freq: 2600, eqMid2Gain: 3.2, eqMid2Q: 1.6, eqHighGain: 1.8 } },
                      { label: 'Bass Tight', p: { eqBypass: false, hpfFreq: 35, eqLowGain: 4.5, eqMid1Freq: 260, eqMid1Gain: -2.5, eqMid1Q: 1.4, eqMid2Freq: 1400, eqMid2Gain: 1.5, eqMid2Q: 1.2, eqHighGain: -2.0 } },
                      { label: 'Flat Zero', p: { eqBypass: false, hpfFreq: 30, lpfFreq: 19500, eqLowGain: 0, eqMid1Gain: 0, eqMid2Gain: 0, eqHighGain: 0 } },
                    ].map((pr) => (
                      <button
                        key={pr.label}
                        type="button"
                        onClick={() => onUpdateDsp(pr.p)}
                        className="px-2.5 py-1 text-[11px] rounded bg-[#181922] hover:bg-[#388BFF] hover:text-white border border-white/10 text-zinc-200 cursor-pointer"
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg bg-[#08090D] border border-white/10 p-3">
                  <EqCurveCanvas
                    lowGain={d.eqBypass ? 0 : d.eqLowGain}
                    mid1Freq={d.eqMid1Freq}
                    mid1Gain={d.eqBypass ? 0 : d.eqMid1Gain}
                    mid2Freq={d.eqMid2Freq}
                    mid2Gain={d.eqBypass ? 0 : d.eqMid2Gain}
                    highGain={d.eqBypass ? 0 : d.eqHighGain}
                    hpfFreq={d.hpfFreq}
                    lpfFreq={d.lpfFreq}
                    height={165}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 p-4 rounded-lg bg-[#0D0E13] border border-white/[0.07]">
                  <RotaryKnob label="HPF Cut" value={d.hpfFreq} min={20} max={400} step={2} defaultValue={30} unit="Hz" size={50} accent="#94A3B8" onChange={(v) => onUpdateDsp({ hpfFreq: v })} />
                  <RotaryKnob label="Low Shelf" value={d.eqLowGain} min={-12} max={12} defaultValue={0} bipolar unit="dB" size={50} accent="#388BFF" onChange={(v) => onUpdateDsp({ eqLowGain: v, eqBypass: false })} />
                  <RotaryKnob label="Mid 1 Freq" value={d.eqMid1Freq} min={200} max={2000} step={10} defaultValue={450} unit="Hz" size={50} accent="#22C55E" onChange={(v) => onUpdateDsp({ eqMid1Freq: v, eqBypass: false })} />
                  <RotaryKnob label="Mid 1 Gain" value={d.eqMid1Gain} min={-12} max={12} defaultValue={0} bipolar unit="dB" size={50} accent="#22C55E" onChange={(v) => onUpdateDsp({ eqMid1Gain: v, eqBypass: false })} />
                  <RotaryKnob label="Mid 1 Q" value={d.eqMid1Q} min={0.5} max={6} step={0.1} defaultValue={1.2} size={50} accent="#22C55E" onChange={(v) => onUpdateDsp({ eqMid1Q: v, eqBypass: false })} />

                  <RotaryKnob label="LPF Cut" value={d.lpfFreq} min={1000} max={20000} step={100} defaultValue={19500} unit="Hz" size={50} accent="#94A3B8" onChange={(v) => onUpdateDsp({ lpfFreq: v })} />
                  <RotaryKnob label="Mid 2 Freq" value={d.eqMid2Freq} min={1200} max={8000} step={20} defaultValue={2800} unit="Hz" size={50} accent="#E59A34" onChange={(v) => onUpdateDsp({ eqMid2Freq: v, eqBypass: false })} />
                  <RotaryKnob label="Mid 2 Gain" value={d.eqMid2Gain} min={-12} max={12} defaultValue={0} bipolar unit="dB" size={50} accent="#E59A34" onChange={(v) => onUpdateDsp({ eqMid2Gain: v, eqBypass: false })} />
                  <RotaryKnob label="Mid 2 Q" value={d.eqMid2Q} min={0.5} max={6} step={0.1} defaultValue={1.4} size={50} accent="#E59A34" onChange={(v) => onUpdateDsp({ eqMid2Q: v, eqBypass: false })} />
                  <RotaryKnob label="High Air" value={d.eqHighGain} min={-12} max={12} defaultValue={0} bipolar unit="dB" size={50} accent="#C8A96A" onChange={(v) => onUpdateDsp({ eqHighGain: v, eqBypass: false })} />
                </div>
              </div>
            )}

            {/* 3. 160A / 1176 STUDIO COMPRESSOR */}
            {activeId === 'comp160' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-zinc-400">Dynamics Presets:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Vocal Smooth Opto', p: { compEnabled: true, compThreshold: -18, compRatio: 3.2, compAttack: 0.015, compRelease: 0.18 } },
                      { label: 'Drum & Guitar Punch', p: { compEnabled: true, compThreshold: -20, compRatio: 5.5, compAttack: 0.006, compRelease: 0.1 } },
                      { label: 'Broadcast Leveler', p: { compEnabled: true, compThreshold: -24, compRatio: 4.5, compAttack: 0.008, compRelease: 0.22 } },
                      { label: 'Gentle Glue', p: { compEnabled: true, compThreshold: -12, compRatio: 2.0, compAttack: 0.03, compRelease: 0.25 } },
                    ].map((pr) => (
                      <button
                        key={pr.label}
                        type="button"
                        onClick={() => onUpdateDsp(pr.p)}
                        className="px-2.5 py-1 text-[11px] rounded bg-[#181922] hover:bg-rose-500 hover:text-white border border-white/10 text-zinc-200 cursor-pointer"
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Analog VU Gain Reduction */}
                  <div className="p-4 rounded-lg bg-[#0D0E13] border border-white/[0.08] flex flex-col items-center justify-center gap-3">
                    <AnalogVuMeter
                      level={Math.min(1, liveTrackGrDb / 18)}
                      label="GR (dB)"
                      mode="gr"
                      tint="amber"
                      width={210}
                      height={92}
                    />
                    <div className="flex items-center gap-3 text-xs font-mono">
                      <span className="text-zinc-400">GR Live:</span>
                      <span className="text-amber-300 font-bold">-{liveTrackGrDb.toFixed(1)} dB</span>
                    </div>
                  </div>

                  {/* Transfer Curve Graph */}
                  <div className="p-4 rounded-lg bg-[#0D0E13] border border-white/[0.08] flex flex-col items-center justify-center">
                    <div className="text-[10px] font-mono uppercase text-zinc-400 mb-1.5">Compression Transfer Curve</div>
                    <svg viewBox="0 0 200 120" className="w-full max-w-[260px] h-28 bg-[#07080B] rounded border border-white/10">
                      <line x1="0" y1="120" x2="200" y2="0" stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
                      <path
                        d={buildCompCurve(d.compEnabled ? d.compThreshold : 0, d.compEnabled ? d.compRatio : 1)}
                        fill="none"
                        stroke="#EF4444"
                        strokeWidth="2.5"
                      />
                    </svg>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 p-4 rounded-lg bg-[#0D0E13] border border-white/[0.07]">
                  <HardwareKnob label="Threshold" value={d.compThreshold} min={-40} max={0} defaultValue={-16} unit="dB" capColor="red" size={48} onChange={(v) => onUpdateDsp({ compThreshold: v, compEnabled: true })} />
                  <HardwareKnob label="Ratio" value={d.compRatio} min={1} max={20} step={0.2} defaultValue={3.5} unit=":1" capColor="blue" size={48} onChange={(v) => onUpdateDsp({ compRatio: v, compEnabled: true })} />
                  <HardwareKnob label="Attack" value={d.compAttack * 1000} min={1} max={150} step={1} defaultValue={12} unit="ms" capColor="silver" size={48} onChange={(v) => onUpdateDsp({ compAttack: v / 1000, compEnabled: true })} />
                  <HardwareKnob label="Release" value={d.compRelease * 1000} min={20} max={900} step={10} defaultValue={180} unit="ms" capColor="silver" size={48} onChange={(v) => onUpdateDsp({ compRelease: v / 1000, compEnabled: true })} />
                  <HardwareKnob label="Make-Up" value={d.compMakeupDb ?? 0} min={-12} max={12} step={0.5} defaultValue={0} unit="dB" capColor="green" size={48} onChange={(v) => onUpdateDsp({ compMakeupDb: v, compEnabled: true })} />
                </div>
              </div>
            )}

            {/* 4. LA-12 VACUUM TUBE SATURATOR */}
            {activeId === 'tube12' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-zinc-400">Harmonic Coloration Presets:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Clean Bypass', drive: 0 },
                      { label: 'Warm Tape 18%', drive: 0.18 },
                      { label: 'Tube Vocal 35%', drive: 0.35 },
                      { label: 'Analog Grit 65%', drive: 0.65 },
                    ].map((pr) => (
                      <button
                        key={pr.label}
                        type="button"
                        onClick={() => onUpdateDsp({ satDrive: pr.drive })}
                        className="px-2.5 py-1 text-[11px] rounded bg-[#181922] hover:bg-orange-500 hover:text-black border border-white/10 text-zinc-200 cursor-pointer"
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Glowing Vacuum Tubes Visualizer */}
                <div className="p-6 rounded-lg bg-[#09090D] border border-white/10 flex flex-col sm:flex-row items-center justify-around gap-6">
                  <div className="flex items-center gap-5">
                    {[0, 1].map((idx) => {
                      const glow = Math.min(1, d.satDrive * 0.9 + trMeter.rms * 0.6);
                      return (
                        <div key={idx} className="flex flex-col items-center gap-1.5">
                          <div
                            className="w-12 h-24 rounded-t-full rounded-b-md border border-white/20 relative overflow-hidden flex items-center justify-center"
                            style={{
                              background: `radial-gradient(circle at 50% 62%, rgba(251,146,60,${0.2 + glow * 0.78}) 0%, rgba(180,83,9,${0.12 + glow * 0.45}) 45%, #0c0c10 85%)`,
                              boxShadow: glow > 0.05 ? `0 0 ${10 + glow * 26}px rgba(249,115,22,${glow * 0.65})` : undefined,
                            }}
                          >
                            <div className="w-4 h-12 rounded-sm border border-zinc-500/60 bg-black/40 flex items-center justify-center">
                              <div
                                className="w-1 h-8 rounded-full"
                                style={{
                                  backgroundColor: '#fdba74',
                                  opacity: 0.25 + glow * 0.75,
                                }}
                              />
                            </div>
                          </div>
                          <span className="text-[9px] font-mono text-zinc-500">12AX7 · CH {idx + 1}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-8">
                    <HardwareKnob label="Track Tube Drive" value={d.satDrive} min={0} max={1} step={0.02} defaultValue={0} capColor="gold" size={60} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateDsp({ satDrive: v })} />
                    <HardwareKnob label="Master Bus Tape" value={m.saturationDrive} min={0} max={1} step={0.02} defaultValue={0} capColor="purple" size={56} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateMaster({ saturationDrive: v })} />
                  </div>
                </div>
              </div>
            )}

            {/* 5. LEX-M7 CONVOLUTION REVERB */}
            {activeId === 'reverb_m7' && (
              <div className="space-y-5">
                {/* Vintage Red/Amber Studio LCD Display */}
                <div className="p-4 rounded-lg bg-[#0B0607] border-2 border-[#3b2024] flex flex-wrap items-center justify-between gap-4 shadow-inner">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-rose-400/75">LEX-M7 IMPULSE ENGINE · 220 Hz HPF CLEAN</div>
                    <div className="text-xl font-mono font-bold tracking-wider text-rose-400 mt-0.5 uppercase">
                      {m.reverbPreset.replace('_', ' ')} · WET {Math.round(m.reverbMix * 100)}%
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'grand_hall', label: 'Grand Hall' },
                        { id: 'studio_room', label: 'Studio Room' },
                        { id: 'vintage_plate', label: 'Vintage Plate' },
                        { id: 'concert_hall', label: 'Concert Hall' },
                        { id: 'spring', label: 'Spring' },
                      ] as { id: ReverbPreset; label: string }[]
                    ).map((rp) => (
                      <button
                        key={rp.id}
                        type="button"
                        onClick={() => onUpdateMaster({ reverbPreset: rp.id, reverbMix: Math.max(0.18, m.reverbMix) })}
                        className={`px-2.5 py-1 text-[11px] font-mono rounded border cursor-pointer ${
                          m.reverbPreset === rp.id
                            ? 'bg-rose-500 text-white border-rose-300'
                            : 'bg-[#1a1012] border-rose-500/25 text-rose-200 hover:bg-rose-500/20'
                        }`}
                      >
                        {rp.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-5 p-5 rounded-lg bg-[#0D0E13] border border-white/[0.07] justify-items-center">
                  <RotaryKnob label="Track Send" value={d.sendReverb} min={0} max={1} step={0.02} defaultValue={0.12} size={56} accent="#A855F7" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateDsp({ sendReverb: v })} />
                  <RotaryKnob label="Vocal Space" value={d.vocalReverbMix ?? 0} min={0} max={1} step={0.02} defaultValue={0.18} size={56} accent="#EC4899" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateDsp({ vocalReverbMix: v, vocalFxEnabled: true })} />
                  <RotaryKnob label="Master Return" value={m.reverbMix} min={0} max={1} step={0.02} defaultValue={0.18} size={56} accent="#EF4444" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateMaster({ reverbMix: v })} />
                </div>
              </div>
            )}

            {/* 6. PCM-42 STEREO PING-PONG DELAY */}
            {activeId === 'delay_pcm' && (
              <div className="space-y-5">
                <div className="p-4 rounded-lg bg-[#070B0E] border-2 border-cyan-500/30 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-cyan-400/75">PCM-42 ANALOG PING-PONG · TEMPO {project.bpm} BPM</div>
                    <div className="text-xl font-mono font-bold text-cyan-300 mt-0.5">
                      {Math.round(m.delayTimeMs)} ms · FB {Math.round(m.delayFeedback * 100)}%
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-mono text-zinc-400 mr-1">Sync BPM:</span>
                    {[
                      { label: '1/16', mult: 0.25 },
                      { label: '1/8', mult: 0.5 },
                      { label: '1/8 Dot', mult: 0.75 },
                      { label: '1/4', mult: 1.0 },
                    ].map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => applyBpmDelay(s.mult)}
                        className="px-2.5 py-1 text-[11px] font-mono font-bold rounded bg-[#102029] hover:bg-cyan-400 hover:text-black border border-cyan-500/35 text-cyan-200 cursor-pointer"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 p-5 rounded-lg bg-[#0D0E13] border border-white/[0.07]">
                  <RotaryKnob label="Delay Time" value={m.delayTimeMs} min={40} max={1200} step={5} defaultValue={375} unit="ms" size={56} accent="#06B6D4" onChange={(v) => onUpdateMaster({ delayTimeMs: v })} />
                  <RotaryKnob label="Feedback" value={m.delayFeedback} min={0} max={0.85} step={0.02} defaultValue={0.34} size={56} accent="#388BFF" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateMaster({ delayFeedback: v })} />
                  <RotaryKnob label="Track Send" value={d.sendDelay} min={0} max={1} step={0.02} defaultValue={0.18} size={56} accent="#C8A96A" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateDsp({ sendDelay: v })} />
                  <RotaryKnob label="Master Mix" value={m.delayMix} min={0} max={1} step={0.02} defaultValue={0.16} size={56} accent="#22C55E" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateMaster({ delayMix: v })} />
                </div>
              </div>
            )}

            {/* 7. DIMENSION-C STEREO CHORUS */}
            {activeId === 'chorus_dim' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-zinc-400">Dimension Mode Buttons:</span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: 'Mode 1 · Subtle', rate: 0.6, depth: 0.28, mix: 0.14 },
                      { label: 'Mode 2 · Vocal Thick', rate: 1.15, depth: 0.45, mix: 0.22 },
                      { label: 'Mode 3 · Lush Keys', rate: 1.8, depth: 0.65, mix: 0.3 },
                      { label: 'Mode 4 · Wide Ensemble', rate: 2.6, depth: 0.85, mix: 0.38 },
                    ].map((cm) => (
                      <button
                        key={cm.label}
                        type="button"
                        onClick={() => onUpdateMaster({ chorusRateHz: cm.rate, chorusDepth: cm.depth, chorusMix: cm.mix })}
                        className="px-3 py-1.5 text-[11px] font-semibold rounded bg-[#162019] hover:bg-emerald-500 hover:text-black border border-emerald-500/35 text-emerald-200 cursor-pointer"
                      >
                        {cm.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 p-5 rounded-lg bg-[#0D0E13] border border-white/[0.07]">
                  <RotaryKnob label="LFO Rate" value={m.chorusRateHz} min={0.1} max={6} step={0.05} defaultValue={1.15} unit="Hz" size={56} accent="#22C55E" onChange={(v) => onUpdateMaster({ chorusRateHz: v })} />
                  <RotaryKnob label="Mod Depth" value={m.chorusDepth} min={0} max={1} step={0.02} defaultValue={0.45} size={56} accent="#06B6D4" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateMaster({ chorusDepth: v })} />
                  <RotaryKnob label="Track Send" value={d.sendChorus} min={0} max={1} step={0.02} defaultValue={0.15} size={56} accent="#C8A96A" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateDsp({ sendChorus: v })} />
                  <RotaryKnob label="Master Mix" value={m.chorusMix} min={0} max={1} step={0.02} defaultValue={0.15} size={56} accent="#22C55E" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateMaster({ chorusMix: v })} />
                </div>
              </div>
            )}

            {/* 8. DN-360 DUAL INDEPENDENT 31-BAND GRAPHIC EQ (CH A LEFT ≠ CH B RIGHT) */}
            {activeId === 'eq31_dn360' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-400">Mode Fader A &amp; B:</span>
                    <button
                      type="button"
                      onClick={() => onUpdateMaster({ eq31Linked: !m.eq31Linked })}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded border cursor-pointer ${
                        m.eq31Linked
                          ? 'bg-blue-600 text-white border-blue-400'
                          : 'bg-emerald-600/25 text-emerald-300 border-emerald-500/50'
                      }`}
                    >
                      {m.eq31Linked ? 'LINKED (A = B)' : 'PISAH INDEPENDEN (A ≠ B)'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'flat', label: 'Flat A+B' },
                        { id: 'dangdut', label: 'Dangdut FOH' },
                        { id: 'vocal', label: 'Vocal Cut' },
                        { id: 'sub', label: 'Sub Bass Boost' },
                        { id: 'smiley', label: 'Hi-Fi Smiley' },
                      ] as const
                    ).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setEq31Curve(c.id)}
                        className="px-2.5 py-1 text-[11px] font-medium rounded bg-[#181922] hover:bg-[#C8A96A] hover:text-black border border-white/10 text-zinc-200 cursor-pointer"
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Brushed Silver Hardware Panel: Channel A (Left) & Channel B (Right) Completely Independent */}
                {(['A', 'B'] as const).map((bank) => {
                  const gainsB = m.eq31GainsB && m.eq31GainsB.length === 31 ? m.eq31GainsB : Array(31).fill(0);
                  const currentArr = bank === 'A' ? m.eq31Gains : (m.eq31Linked ? m.eq31Gains : gainsB);
                  return (
                    <div
                      key={bank}
                      className="rounded-lg p-3.5 border-2 overflow-x-auto"
                      style={{
                        background: 'linear-gradient(180deg, #dcdfe5 0%, #c1c6cf 50%, #aab0ba 100%)',
                        borderColor: '#6f7582',
                      }}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-black tracking-wider text-zinc-900">
                          CHANNEL {bank} ({bank === 'A' ? 'LEFT STEREO' : 'RIGHT STEREO'}) — {m.eq31Linked ? 'LINKED' : 'INDEPENDEN'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            bank === 'A'
                              ? onUpdateMaster({ eq31Gains: Array(31).fill(0), eq31LevelA: 0 })
                              : onUpdateMaster({ eq31GainsB: Array(31).fill(0), eq31LevelB: 0 })
                          }
                          className="px-2 py-0.5 text-[10px] font-bold rounded bg-zinc-800 text-white hover:bg-black cursor-pointer"
                        >
                          Flat Ch {bank}
                        </button>
                      </div>
                      <div className="flex items-end gap-1 min-w-[760px] pb-1">
                        {EQ31_FREQUENCIES.map((freq, idx) => (
                          <RackGraphicFader
                            key={`${bank}-${freq}`}
                            freqLabel={freq >= 1000 ? `${freq / 1000}k` : String(freq)}
                            value={currentArr[idx] ?? 0}
                            onChange={(val) => {
                              if (m.eq31Linked) {
                                const next = [...m.eq31Gains];
                                next[idx] = val;
                                onUpdateMaster({ eq31Enabled: true, eq31Gains: next, eq31GainsB: [...next] });
                              } else if (bank === 'A') {
                                const nextA = [...m.eq31Gains];
                                nextA[idx] = val;
                                onUpdateMaster({ eq31Enabled: true, eq31Gains: nextA });
                              } else {
                                const nextB = [...gainsB];
                                nextB[idx] = val;
                                onUpdateMaster({ eq31Enabled: true, eq31GainsB: nextB });
                              }
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 9. IMAGER-S STEREO FIELD & PHASE */}
            {activeId === 'imager_s' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-zinc-400">Stereo Field Presets:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Mono Check (0%)', w: 0 },
                      { label: 'Natural (100%)', w: 1.0 },
                      { label: 'Studio Wide (130%)', w: 1.3 },
                      { label: 'Arena Club (160%)', w: 1.6 },
                    ].map((pr) => (
                      <button
                        key={pr.label}
                        type="button"
                        onClick={() => onUpdateMaster({ stereoWidth: pr.w })}
                        className="px-2.5 py-1 text-[11px] rounded bg-[#181922] hover:bg-sky-400 hover:text-black border border-white/10 text-zinc-200 cursor-pointer"
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  <div className="p-4 rounded-lg bg-[#090A0E] border border-white/10">
                    <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 mb-2">
                      <span>LIVE PHASE VECTORSCOPE</span>
                      <span className={masterMeters.correlation < 0 ? 'text-amber-400' : 'text-emerald-400'}>
                        CORR: {masterMeters.correlation.toFixed(2)}
                      </span>
                    </div>
                    <PhaseScopeCanvas height={170} />
                  </div>

                  <div className="p-5 rounded-lg bg-[#0D0E13] border border-white/[0.07] space-y-5">
                    <div className="grid grid-cols-2 gap-6 justify-items-center">
                      <RotaryKnob
                        label="M/S Width"
                        value={m.stereoWidth}
                        min={0}
                        max={1.8}
                        step={0.05}
                        defaultValue={1.0}
                        size={64}
                        accent="#38BDF8"
                        formatValue={(v) => `${Math.round(v * 100)}%`}
                        onChange={(v) => onUpdateMaster({ stereoWidth: v })}
                      />
                      <RotaryKnob
                        label="Track Pan"
                        value={d.pan}
                        min={-1}
                        max={1}
                        step={0.02}
                        defaultValue={0}
                        bipolar
                        size={64}
                        accent="#C8A96A"
                        formatValue={(v) => (Math.abs(v) < 0.03 ? 'CENTER' : v < 0 ? `L ${Math.round(-v * 100)}` : `R ${Math.round(v * 100)}`)}
                        onChange={(v) => onUpdateDsp({ pan: v })}
                      />
                    </div>
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={() => onUpdateDsp({ phaseInvert: !d.phaseInvert })}
                        className={`h-8 px-4 text-xs font-mono font-bold rounded border cursor-pointer ${
                          d.phaseInvert ? 'bg-amber-500 text-black border-amber-300' : 'bg-[#171821] border-white/15 text-zinc-300'
                        }`}
                      >
                        Ø Polarity Invert ({d.phaseInvert ? 'INVERTED' : 'NORMAL'})
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 10. FINALIZER 96K MASTERING LIMITER */}
            {activeId === 'limiter_96k' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-zinc-400">Mastering Delivery Presets:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Spotify (-1.0 dBTP)', p: { limiterEnabled: true, limiterCeilingDb: -1.0, compThresholdDb: -15, compRatio: 2.4, masterGainDb: 0 } },
                      { label: 'Dangdut Loud (-0.3 dBTP)', p: { limiterEnabled: true, limiterCeilingDb: -0.3, compThresholdDb: -18, compRatio: 3.4, masterGainDb: 1.5 } },
                      { label: 'Club DJ Max (-0.2 dBTP)', p: { limiterEnabled: true, limiterCeilingDb: -0.2, compThresholdDb: -20, compRatio: 4.0, masterGainDb: 2.0 } },
                      { label: 'Broadcast Safe (-1.5 dBTP)', p: { limiterEnabled: true, limiterCeilingDb: -1.5, compThresholdDb: -16, compRatio: 3.0, masterGainDb: 0 } },
                    ].map((pr) => (
                      <button
                        key={pr.label}
                        type="button"
                        onClick={() => onUpdateMaster({ ...pr.p, bypassMastering: false })}
                        className="px-2.5 py-1 text-[11px] rounded bg-[#181922] hover:bg-[#C8A96A] hover:text-black border border-white/10 text-zinc-200 cursor-pointer"
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3 rounded-lg bg-[#08090D] border border-white/10">
                    <div className="text-[10px] font-mono text-zinc-400 mb-1">LIVE MASTER SPECTRUM (RTA)</div>
                    <SpectrumCanvas height={125} barCount={40} />
                  </div>
                  <div className="p-3 rounded-lg bg-[#08090D] border border-white/10">
                    <div className="text-[10px] font-mono text-zinc-400 mb-1">STEREO OSCILLOSCOPE</div>
                    <OscilloscopeCanvas height={125} />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-4 p-4 rounded-lg bg-[#0D0E13] border border-white/[0.07] items-center">
                  <RotaryKnob label="Low Bus" value={m.lowGainDb} min={-6} max={6} defaultValue={0} bipolar unit="dB" size={48} onChange={(v) => onUpdateMaster({ lowGainDb: v })} />
                  <RotaryKnob label="High Bus" value={m.highGainDb} min={-6} max={6} defaultValue={0} bipolar unit="dB" size={48} onChange={(v) => onUpdateMaster({ highGainDb: v })} />
                  <RotaryKnob label="Glue Thr" value={m.compThresholdDb} min={-32} max={0} defaultValue={-14} unit="dB" size={48} accent="#388BFF" onChange={(v) => onUpdateMaster({ compThresholdDb: v, compEnabled: true })} />
                  <RotaryKnob label="Glue Ratio" value={m.compRatio} min={1} max={10} step={0.2} defaultValue={2.5} unit=":1" size={48} accent="#388BFF" onChange={(v) => onUpdateMaster({ compRatio: v, compEnabled: true })} />
                  <RotaryKnob label="TP Ceiling" value={m.limiterCeilingDb} min={-6} max={-0.1} step={0.1} defaultValue={-0.6} unit="dB" size={54} accent="#EF4444" onChange={(v) => onUpdateMaster({ limiterCeilingDb: v, limiterEnabled: true })} />
                  <RotaryKnob label="Master Out" value={m.masterGainDb} min={-24} max={6} defaultValue={0} bipolar unit="dB" size={54} accent="#C8A96A" onChange={(v) => onUpdateMaster({ masterGainDb: v })} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-[#090A0E] border border-white/[0.07] font-mono text-xs">
                  <span>LUFS: <strong className="text-[#E6CFA0]">{masterMeters.lufsApprox > -59 ? masterMeters.lufsApprox.toFixed(1) : '--.-'}</strong></span>
                  <span>TRUE PEAK: <strong className={masterMeters.truePeakDb > -0.3 ? 'text-rose-400' : 'text-emerald-400'}>{masterMeters.truePeakDb > -59 ? `${masterMeters.truePeakDb.toFixed(1)} dBTP` : '--.-'}</strong></span>
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-400 text-[10px]">BUS GR</span>
                    <LedLadderMeter value={Math.min(1, liveMasterGrDb / 14)} count={14} mode="gr" />
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateMaster({ lowGainDb: 0, midGainDb: 0, highGainDb: 0, compThresholdDb: -14, compRatio: 2.5, limiterCeilingDb: -0.6, masterGainDb: 0 })}
                    className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset Master
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
