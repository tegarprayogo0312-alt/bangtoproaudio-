import React, { useState } from 'react';
import { RotateCcw, Power, Sliders } from 'lucide-react';
import type { ChannelDSP, DawProject, MasterDSP, ReverbPreset } from '../../types/daw';
import { EqCurveCanvas, RotaryKnob, SpectrumCanvas } from '../StudioControls';
import { DEFAULT_CHANNEL_DSP, DEFAULT_MASTER_DSP } from '../../audio/presets';
import { EQ31_FREQUENCIES } from '../../audio/sampleSynth';

interface PluginsViewProps {
  project: DawProject;
  selectedTrackId: string | null;
  onSelectTrack: (id: string) => void;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
}

type PluginTab = 'eq' | 'dynamics' | 'reverb_delay' | 'saturation' | 'eq31';

export const PluginsView: React.FC<PluginsViewProps> = ({
  project,
  selectedTrackId,
  onSelectTrack,
  onUpdateProject,
}) => {
  const [activePlugin, setActivePlugin] = useState<PluginTab>('eq');
  const [abState, setAbState] = useState<'A' | 'B'>('A');
  const [snapshotB, setSnapshotB] = useState<ChannelDSP | null>(null);

  const track = project.tracks.find((t) => t.id === selectedTrackId) || project.tracks[0];
  if (!track) return null;

  const updateDsp = (patch: Partial<ChannelDSP>) => {
    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) => (t.id === track.id ? { ...t, dsp: { ...t.dsp, ...patch } } : t)),
      }),
      false,
    );
  };

  const updateMaster = (patch: Partial<MasterDSP>) => {
    onUpdateProject((p) => ({ ...p, master: { ...p.master, ...patch } }), false);
  };

  const toggleAB = () => {
    if (abState === 'A') {
      setSnapshotB({ ...track.dsp });
      setAbState('B');
    } else {
      if (snapshotB) updateDsp(snapshotB);
      setAbState('A');
    }
  };

  const resetChannel = () => {
    updateDsp({
      ...DEFAULT_CHANNEL_DSP,
      volumeDb: track.dsp.volumeDb,
      pan: track.dsp.pan,
      mute: track.dsp.mute,
      solo: track.dsp.solo,
    });
  };

  const d = track.dsp;
  const m = project.master;

  const plugins: { id: PluginTab; name: string; series: string }[] = [
    { id: 'eq', name: 'BPA Signature Parametric EQ', series: 'Equalizer' },
    { id: 'eq31', name: 'BPA Precision 31-Band EQ', series: 'Master / Live' },
    { id: 'dynamics', name: 'BPA Signature Compressor', series: 'Dynamics' },
    { id: 'reverb_delay', name: 'BPA Grand Hall & Tape Echo', series: 'Time & Space' },
    { id: 'saturation', name: 'BPA Analog Saturator & Chorus', series: 'Color & Mod' },
  ];

  const reverbPresets: { id: ReverbPreset; label: string }[] = [
    { id: 'grand_hall', label: 'BPA Grand Hall' },
    { id: 'studio_room', label: 'BPA Studio Room' },
    { id: 'vintage_plate', label: 'BPA Vintage Plate' },
    { id: 'concert_hall', label: 'BPA Concert Hall' },
    { id: 'spring', label: 'BPA Spring Reverb' },
  ];

  return (
    <div className="h-full flex flex-col md:flex-row overflow-hidden studio-view-enter">
      {/* Left Sidebar: Plugin Browser & Track Selector */}
      <aside className="w-full md:w-[270px] shrink-0 border-b md:border-b-0 md:border-r border-white/[0.07] bg-[#0E0E13] p-4 flex flex-col gap-5 overflow-y-auto">
        <div>
          <label className="text-[11px] font-medium text-zinc-400 block mb-2">Target Channel Strip</label>
          <select
            value={track.id}
            onChange={(e) => onSelectTrack(e.target.value)}
            className="w-full h-9 px-3 rounded-md bg-[#181820] border border-white/10 text-xs font-medium text-white focus:outline-none focus:border-[#C8A96A]"
          >
            {project.tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.type})
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="text-[11px] font-medium text-zinc-400 mb-2">BPA Signature DSP Collection</div>
          <div className="space-y-1.5">
            {plugins.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => setActivePlugin(pl.id)}
                className={`w-full px-3 py-2.5 rounded-md text-left border transition-colors cursor-pointer ${
                  activePlugin === pl.id
                    ? 'bg-[#1C1A15] border-[#C8A96A]/55 text-white'
                    : 'bg-[#14141A] border-white/[0.05] text-zinc-300 hover:bg-[#1B1B23]'
                }`}
              >
                <div className="text-xs font-semibold">{pl.name}</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">{pl.series}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-auto pt-4 border-t border-white/[0.07] space-y-2 text-[11px] text-zinc-400">
          <div className="font-semibold text-zinc-200 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-[#C8A96A]" />
            VST3 Ecosystem Status
          </div>
          <p className="leading-relaxed">
            Built-in BPA Signature DSP runs natively inside the Web Audio engine with zero latency.
            External VST3 scanning and hosting require the Windows desktop C++/JUCE runtime build.
          </p>
        </div>
      </aside>

      {/* Main Plugin GUI Workspace */}
      <div className="flex-1 overflow-y-auto p-6 bg-[#0A0A0D] space-y-5">
        {/* Plugin Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.07]">
          <div>
            <div className="text-[11px] text-[#C8A96A] font-medium">
              {plugins.find((p) => p.id === activePlugin)?.series} · Channel: {track.name}
            </div>
            <h2 className="font-[Plus_Jakarta_Sans] text-xl font-bold text-white mt-0.5">
              {plugins.find((p) => p.id === activePlugin)?.name}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleAB}
              className="h-8 px-3 text-xs font-mono font-semibold rounded-md bg-[#1A1A22] border border-white/10 text-zinc-200 hover:border-[#C8A96A] cursor-pointer"
            >
              A/B: {abState}
            </button>
            <button
              type="button"
              onClick={() => updateDsp({ eqBypass: !d.eqBypass })}
              className={`h-8 px-3 text-xs font-medium rounded-md border flex items-center gap-1.5 cursor-pointer ${
                d.eqBypass
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                  : 'bg-[#1A1A22] border-white/10 text-emerald-400'
              }`}
            >
              <Power className="w-3.5 h-3.5" /> {d.eqBypass ? 'Bypassed' : 'Active'}
            </button>
            <button
              type="button"
              onClick={resetChannel}
              className="h-8 px-3 text-xs rounded-md bg-[#1A1A22] border border-white/10 text-zinc-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>

        {/* PARAMETRIC EQ */}
        {activePlugin === 'eq' && (
          <div className="space-y-5">
            <div className="studio-panel rounded-lg p-5">
              <EqCurveCanvas
                lowGain={d.eqLowGain}
                mid1Freq={d.eqMid1Freq}
                mid1Gain={d.eqMid1Gain}
                mid2Freq={d.eqMid2Freq}
                mid2Gain={d.eqMid2Gain}
                highGain={d.eqHighGain}
                hpfFreq={d.hpfFreq}
                lpfFreq={d.lpfFreq}
                height={180}
              />
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
                <RotaryKnob label="HPF" value={d.hpfFreq} min={20} max={400} step={5} defaultValue={30} unit="Hz" onChange={(v) => updateDsp({ hpfFreq: v })} />
                <RotaryKnob label="Low Gain" value={d.eqLowGain} min={-12} max={12} defaultValue={0} bipolar unit="dB" onChange={(v) => updateDsp({ eqLowGain: v })} />
                <RotaryKnob label="Mid1 Freq" value={d.eqMid1Freq} min={200} max={2000} step={20} defaultValue={450} unit="Hz" accent="#388BFF" onChange={(v) => updateDsp({ eqMid1Freq: v })} />
                <RotaryKnob label="Mid1 Gain" value={d.eqMid1Gain} min={-12} max={12} defaultValue={0} bipolar unit="dB" accent="#388BFF" onChange={(v) => updateDsp({ eqMid1Gain: v })} />
                <RotaryKnob label="Mid2 Freq" value={d.eqMid2Freq} min={1200} max={8000} step={50} defaultValue={2800} unit="Hz" accent="#E59A34" onChange={(v) => updateDsp({ eqMid2Freq: v })} />
                <RotaryKnob label="Mid2 Gain" value={d.eqMid2Gain} min={-12} max={12} defaultValue={0} bipolar unit="dB" accent="#E59A34" onChange={(v) => updateDsp({ eqMid2Gain: v })} />
                <RotaryKnob label="High Gain" value={d.eqHighGain} min={-12} max={12} defaultValue={0} bipolar unit="dB" onChange={(v) => updateDsp({ eqHighGain: v })} />
                <RotaryKnob label="LPF" value={d.lpfFreq} min={1200} max={20000} step={200} defaultValue={19500} formatValue={(v) => `${(v / 1000).toFixed(1)}k`} onChange={(v) => updateDsp({ lpfFreq: v })} />
              </div>
            </div>
            <div className="studio-panel rounded-lg p-4">
              <div className="text-xs font-medium text-zinc-400 mb-2">Live Master Spectrum Reference</div>
              <SpectrumCanvas height={120} />
            </div>
          </div>
        )}

        {/* 31-BAND GRAPHIC EQ */}
        {activePlugin === 'eq31' && (
          <div className="studio-panel rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-white">Master Bus 31-Band ISO Graphic Equalizer</div>
                <p className="text-xs text-zinc-400 mt-0.5">Real-time biquad filter bank from 20 Hz to 20 kHz.</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateMaster({ eq31Enabled: !m.eq31Enabled })}
                  className={`h-8 px-3 text-xs font-semibold rounded-md border cursor-pointer ${
                    m.eq31Enabled ? 'bg-[#C8A96A] text-black border-[#C8A96A]' : 'bg-[#1A1A22] text-zinc-300 border-white/10'
                  }`}
                >
                  {m.eq31Enabled ? '31-Band Active' : 'Enable 31-Band'}
                </button>
                <button
                  type="button"
                  onClick={() => updateMaster({ eq31Gains: Array(31).fill(0) })}
                  className="h-8 px-3 text-xs rounded-md bg-[#1A1A22] border border-white/10 text-zinc-300 hover:text-white cursor-pointer"
                >
                  Flatten All
                </button>
              </div>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="flex items-end gap-1.5 min-w-[780px] h-[230px] pt-4 pb-2 px-2 bg-[#09090D] rounded-md border border-white/[0.06]">
                {EQ31_FREQUENCIES.map((freq, idx) => {
                  const val = m.eq31Gains[idx] ?? 0;
                  return (
                    <div key={freq} className="flex-1 flex flex-col items-center h-full justify-between">
                      <span className="text-[9px] font-mono tabular-nums text-zinc-400">
                        {val > 0 ? `+${val.toFixed(0)}` : val.toFixed(0)}
                      </span>
                      <div className="relative h-[150px] flex items-center justify-center">
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={0.5}
                          value={val}
                          onChange={(e) => {
                            const next = [...m.eq31Gains];
                            next[idx] = Number(e.target.value);
                            updateMaster({ eq31Gains: next, eq31Enabled: true });
                          }}
                          className="studio-slider"
                          style={{
                            width: 140,
                            transform: 'rotate(-90deg)',
                          }}
                        />
                      </div>
                      <span className="text-[9px] font-mono text-zinc-500">
                        {freq >= 1000 ? `${(freq / 1000).toFixed(freq >= 10000 ? 0 : 1)}k` : freq}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* DYNAMICS COMPRESSOR */}
        {activePlugin === 'dynamics' && (
          <div className="studio-panel rounded-lg p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-white">Channel Dynamics Processor</div>
                <p className="text-xs text-zinc-400 mt-0.5">Real Web Audio DynamicsCompressorNode processing {track.name}.</p>
              </div>
              <button
                type="button"
                onClick={() => updateDsp({ compEnabled: !d.compEnabled })}
                className={`h-8 px-3 text-xs font-semibold rounded-md border cursor-pointer ${
                  d.compEnabled ? 'bg-[#C8A96A] text-black border-[#C8A96A]' : 'bg-[#1A1A22] text-zinc-300 border-white/10'
                }`}
              >
                {d.compEnabled ? 'Compressor On' : 'Bypassed'}
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-6 py-4">
              <RotaryKnob label="Threshold" value={d.compThreshold} min={-40} max={0} defaultValue={-18} unit="dB" size={64} onChange={(v) => updateDsp({ compThreshold: v })} />
              <RotaryKnob label="Ratio" value={d.compRatio} min={1} max={20} step={0.5} defaultValue={3} unit=":1" size={64} accent="#388BFF" onChange={(v) => updateDsp({ compRatio: v })} />
              <RotaryKnob label="Attack" value={d.compAttack * 1000} min={1} max={200} step={1} defaultValue={12} unit="ms" size={64} onChange={(v) => updateDsp({ compAttack: v / 1000 })} />
              <RotaryKnob label="Release" value={d.compRelease * 1000} min={20} max={1000} step={10} defaultValue={140} unit="ms" size={64} onChange={(v) => updateDsp({ compRelease: v / 1000 })} />
              <RotaryKnob label="Input Trim" value={d.inputGainDb} min={-18} max={18} defaultValue={0} bipolar unit="dB" size={64} accent="#E59A34" onChange={(v) => updateDsp({ inputGainDb: v })} />
            </div>
          </div>
        )}

        {/* REVERB & DELAY */}
        {activePlugin === 'reverb_delay' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="studio-panel rounded-lg p-5 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-white">BPA Convolution Reverb Engine</h3>
                <p className="text-xs text-zinc-400 mt-0.5">Synthesized stereo impulse responses rendered directly in-engine.</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {reverbPresets.map((rp) => (
                  <button
                    key={rp.id}
                    type="button"
                    onClick={() => updateMaster({ reverbPreset: rp.id })}
                    className={`px-3 py-2 text-xs rounded-md border text-left cursor-pointer ${
                      m.reverbPreset === rp.id
                        ? 'bg-[#388BFF]/20 border-[#388BFF]/55 text-white'
                        : 'bg-[#15151C] border-white/[0.06] text-zinc-300 hover:bg-[#1E1E27]'
                    }`}
                  >
                    {rp.label}
                  </button>
                ))}
              </div>
              <div className="flex justify-around pt-2">
                <RotaryKnob label="Channel Send" value={d.sendReverb} min={0} max={1} step={0.02} defaultValue={0.16} size={58} accent="#388BFF" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateDsp({ sendReverb: v })} />
                <RotaryKnob label="Master Return" value={m.reverbMix} min={0} max={1} step={0.02} defaultValue={0.24} size={58} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateMaster({ reverbMix: v })} />
              </div>
            </div>

            <div className="studio-panel rounded-lg p-5 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-white">BPA Stereo Ping-Pong Delay</h3>
                <p className="text-xs text-zinc-400 mt-0.5">Cross-coupled stereo feedback line with smooth time scaling.</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3">
                <RotaryKnob label="Time" value={m.delayTimeMs} min={40} max={1200} step={5} defaultValue={375} unit="ms" size={56} onChange={(v) => updateMaster({ delayTimeMs: v })} />
                <RotaryKnob label="Feedback" value={m.delayFeedback} min={0} max={0.85} step={0.02} defaultValue={0.34} size={56} accent="#E59A34" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateMaster({ delayFeedback: v })} />
                <RotaryKnob label="Send" value={d.sendDelay} min={0} max={1} step={0.02} defaultValue={0.08} size={56} accent="#388BFF" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateDsp({ sendDelay: v })} />
                <RotaryKnob label="Return" value={m.delayMix} min={0} max={1} step={0.02} defaultValue={0.16} size={56} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateMaster({ delayMix: v })} />
              </div>
            </div>
          </div>
        )}

        {/* SATURATION & CHORUS */}
        {activePlugin === 'saturation' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="studio-panel rounded-lg p-5 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-white">BPA Analog Tape & Tube Saturator</h3>
                <p className="text-xs text-zinc-400 mt-0.5">2x oversampled hyperbolic tangent WaveShaper harmonic processor.</p>
              </div>
              <div className="flex justify-around py-4">
                <RotaryKnob label="Channel Drive" value={d.satDrive} min={0} max={1} step={0.02} defaultValue={0.08} size={66} accent="#E59A34" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateDsp({ satDrive: v })} />
                <RotaryKnob label="Master Tape" value={m.saturationDrive} min={0} max={1} step={0.02} defaultValue={0.12} size={66} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateMaster({ saturationDrive: v })} />
              </div>
            </div>

            <div className="studio-panel rounded-lg p-5 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-white">BPA Stereo Chorus Modulator</h3>
                <p className="text-xs text-zinc-400 mt-0.5">LFO-modulated delay line for widening keys, guitars, and strings.</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4">
                <RotaryKnob label="Rate" value={m.chorusRateHz} min={0.1} max={6} step={0.05} defaultValue={1.15} unit="Hz" size={54} accent="#388BFF" onChange={(v) => updateMaster({ chorusRateHz: v })} />
                <RotaryKnob label="Depth" value={m.chorusDepth} min={0} max={1} step={0.02} defaultValue={0.3} size={54} accent="#388BFF" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateMaster({ chorusDepth: v })} />
                <RotaryKnob label="Send" value={d.sendChorus} min={0} max={1} step={0.02} defaultValue={0.04} size={54} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateDsp({ sendChorus: v })} />
                <RotaryKnob label="Return" value={m.chorusMix} min={0} max={1} step={0.02} defaultValue={0.12} size={54} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateMaster({ chorusMix: v })} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
