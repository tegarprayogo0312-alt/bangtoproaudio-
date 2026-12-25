import React from 'react';
import { Radio, Volume2, VolumeX } from 'lucide-react';
import type { DawProject, LiveSoundDSP, MeterLevels } from '../../types/daw';
import { LIVE_SOUND_PRESETS } from '../../audio/presets';
import { PeakMeterBar, RotaryKnob, SpectrumCanvas } from '../StudioControls';
import LIVE_IMG from '../../assets/images/bpa_live_stage_1798238997003.jpg';

interface LiveSoundViewProps {
  project: DawProject;
  masterMeters: MeterLevels;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
}

export const LiveSoundView: React.FC<LiveSoundViewProps> = ({
  project,
  masterMeters,
  onUpdateProject,
}) => {
  const live = project.liveSound;

  const updateLive = (patch: Partial<LiveSoundDSP>) => {
    onUpdateProject((p) => ({ ...p, liveSound: { ...p.liveSound, ...patch } }), false);
  };

  const applyPreset = (name: string) => {
    const preset = LIVE_SOUND_PRESETS.find((pr) => pr.name === name);
    if (!preset) return;
    updateLive({ ...preset.config, fohPreset: preset.name });
  };

  const bands = [
    {
      id: 'sub',
      label: 'Subwoofer Output',
      range: `20 – ${live.subFreq} Hz`,
      gain: live.subGainDb,
      delay: live.subDelayMs,
      mute: live.subMute,
      color: '#E06C4D',
      onGain: (v: number) => updateLive({ subGainDb: v }),
      onDelay: (v: number) => updateLive({ subDelayMs: v }),
      onMute: () => updateLive({ subMute: !live.subMute }),
    },
    ...(live.crossoverMode !== '2-way'
      ? [
          {
            id: 'low',
            label: 'Low Mid Output',
            range: `${live.subFreq} – ${live.lowMidFreq} Hz`,
            gain: live.lowGainDb,
            delay: live.lowDelayMs,
            mute: live.lowMute,
            color: '#C8A96A',
            onGain: (v: number) => updateLive({ lowGainDb: v }),
            onDelay: (v: number) => updateLive({ lowDelayMs: v }),
            onMute: () => updateLive({ lowMute: !live.lowMute }),
          },
        ]
      : []),
    ...(live.crossoverMode === '4-way' || live.crossoverMode === '3-way'
      ? [
          {
            id: 'mid',
            label: 'Mid Output',
            range: `${live.lowMidFreq} – ${live.midHighFreq} Hz`,
            gain: live.midGainDb,
            delay: live.midDelayMs,
            mute: live.midMute,
            color: '#388BFF',
            onGain: (v: number) => updateLive({ midGainDb: v }),
            onDelay: (v: number) => updateLive({ midDelayMs: v }),
            onMute: () => updateLive({ midMute: !live.midMute }),
          },
        ]
      : []),
    {
      id: 'high',
      label: 'High Horn Output',
      range: `${live.midHighFreq} – 20 kHz`,
      gain: live.highGainDb,
      delay: live.highDelayMs,
      mute: live.highMute,
      color: '#36B37E',
      onGain: (v: number) => updateLive({ highGainDb: v }),
      onDelay: (v: number) => updateLive({ highDelayMs: v }),
      onMute: () => updateLive({ highMute: !live.highMute }),
    },
  ];

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 bg-[#0A0A0D] studio-view-enter">
      {/* Banner */}
      <div className="relative rounded-xl overflow-hidden border border-white/[0.08] h-36 flex items-end">
        <img src={LIVE_IMG} alt="Live Sound FOH" referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/70 to-[#09090B]/30" />
        <div className="relative z-10 p-5 w-full flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#C8A96A]">
              <Radio className="w-3.5 h-3.5" /> FOH & Speaker Management Processor
            </div>
            <h2 className="font-[Plus_Jakarta_Sans] text-2xl font-bold text-white mt-0.5">Signature Live Sound System</h2>
            <p className="text-xs text-zinc-300 mt-0.5">Active tuning: {live.fohPreset} · {live.crossoverMode.toUpperCase()} Crossover</p>
          </div>
          <div className="flex items-center gap-1.5 bg-[#0B0B10]/85 p-1 rounded-md border border-white/10">
            {(['2-way', '3-way', '4-way'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => updateLive({ crossoverMode: mode })}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                  live.crossoverMode === mode ? 'bg-[#C8A96A] text-black' : 'text-zinc-300 hover:text-white'
                }`}
              >
                {mode.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Sound Presets */}
      <section className="studio-panel rounded-lg p-5">
        <h3 className="text-sm font-semibold text-white mb-3">FOH Stage & Genre Presets</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {LIVE_SOUND_PRESETS.map((pr) => (
            <button
              key={pr.name}
              type="button"
              onClick={() => applyPreset(pr.name)}
              className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
                live.fohPreset === pr.name
                  ? 'bg-[#1F1C15] border-[#C8A96A]/60 text-white'
                  : 'bg-[#14141B] border-white/[0.06] text-zinc-300 hover:bg-[#1C1C25]'
              }`}
            >
              <div className="text-xs font-semibold truncate">{pr.name}</div>
              <div className="text-[10px] text-zinc-400 mt-1 line-clamp-2">{pr.description}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Crossover Output Management + RTA */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {bands.map((b) => (
            <div key={b.id} className="studio-panel rounded-lg p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-white">{b.label}</div>
                  <div className="text-[11px] font-mono text-zinc-400">{b.range}</div>
                </div>
                <button
                  type="button"
                  onClick={b.onMute}
                  className={`h-7 px-2.5 text-xs font-medium rounded border flex items-center gap-1 cursor-pointer ${
                    b.mute ? 'bg-rose-500/20 border-rose-500/50 text-rose-300' : 'bg-[#1A1A22] border-white/10 text-zinc-300'
                  }`}
                >
                  {b.mute ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  {b.mute ? 'Muted' : 'On'}
                </button>
              </div>
              <div className="h-1 rounded-full w-full" style={{ backgroundColor: b.color, opacity: b.mute ? 0.25 : 0.8 }} />
              <div className="flex items-center justify-around">
                <RotaryKnob label="Output Gain" value={b.gain} min={-18} max={12} defaultValue={0} bipolar unit="dB" accent={b.color} size={50} onChange={b.onGain} />
                <RotaryKnob label="Align Delay" value={b.delay} min={0} max={20} step={0.1} defaultValue={0} unit="ms" accent="#388BFF" size={50} onChange={b.onDelay} />
                <div className="text-center">
                  <div className="text-[10px] text-zinc-400">Acoustic Dist.</div>
                  <div className="text-xs font-mono tabular-nums text-white mt-1">{(b.delay * 0.343).toFixed(2)} m</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Live RTA + Main L/R Output EQ */}
        <div className="studio-panel rounded-lg p-5 space-y-5 flex flex-col">
          <div>
            <h3 className="text-sm font-semibold text-white">Live FOH Output EQ & RTA</h3>
            <p className="text-xs text-zinc-400 mt-0.5">Directly shapes the active audio engine output bus.</p>
          </div>
          <SpectrumCanvas height={150} barCount={36} accent="#E59A34" />
          <div className="flex items-center justify-around py-2">
            <RotaryKnob label="Low" value={live.outputEqLow} min={-12} max={12} defaultValue={0} bipolar unit="dB" size={48} onChange={(v) => updateLive({ outputEqLow: v })} />
            <RotaryKnob label="Mid" value={live.outputEqMid} min={-12} max={12} defaultValue={0} bipolar unit="dB" size={48} onChange={(v) => updateLive({ outputEqMid: v })} />
            <RotaryKnob label="High" value={live.outputEqHigh} min={-12} max={12} defaultValue={0} bipolar unit="dB" size={48} onChange={(v) => updateLive({ outputEqHigh: v })} />
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-white/[0.07]">
            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={live.subPolarityInvert}
                onChange={(e) => updateLive({ subPolarityInvert: e.target.checked })}
                className="accent-[#C8A96A]"
              />
              Sub Polarity Invert (180°)
            </label>
            <div className="flex items-center gap-1.5">
              <PeakMeterBar peak={masterMeters.peakL} height={42} width={8} />
              <PeakMeterBar peak={masterMeters.peakR} height={42} width={8} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
