import React, { useState } from 'react';
import { RotateCcw, Power, LayoutGrid, SlidersHorizontal, Layers, Cpu } from 'lucide-react';
import type {
  ChannelDSP,
  DawProject,
  MasterDSP,
  MeterLevels,
  TrackMeterLevel,
} from '../../types/daw';
import { DEFAULT_CHANNEL_DSP } from '../../audio/presets';
import { FlightCaseRack } from '../racks/FlightCaseRack';
import { WalnutStudioRack } from '../racks/WalnutStudioRack';
import { VstPluginSuite } from '../racks/VstPluginSuite';
import { EqCurveCanvas, SpectrumCanvas } from '../StudioControls';

interface PluginsViewProps {
  project: DawProject;
  selectedTrackId: string | null;
  masterMeters: MeterLevels;
  trackMeters: Record<string, TrackMeterLevel>;
  onSelectTrack: (id: string) => void;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
}

type RackMode = 'vst_plugins' | 'flight_case' | 'walnut_wall' | 'both';

export const PluginsView: React.FC<PluginsViewProps> = ({
  project,
  selectedTrackId,
  masterMeters,
  trackMeters,
  onSelectTrack,
  onUpdateProject,
}) => {
  const [rackMode, setRackMode] = useState<RackMode>('vst_plugins');
  const [abState, setAbState] = useState<'A' | 'B'>('A');
  const [snapshotB, setSnapshotB] = useState<ChannelDSP | null>(null);
  const [showAnalyzers, setShowAnalyzers] = useState(false);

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

  return (
    <div className="h-full flex flex-col overflow-hidden studio-view-enter bg-[#070709]">
      {/* Compact Studio Rack Top Toolbar */}
      <div className="shrink-0 px-3 sm:px-5 py-2.5 border-b border-white/[0.08] bg-[#0D0D12] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#14141C] border border-white/10 rounded-md p-0.5">
            {(
              [
                { id: 'vst_plugins', label: 'Plugin VST (1-per-1)', icon: <Cpu className="w-3.5 h-3.5" /> },
                { id: 'flight_case', label: 'Rak 1: Flight Case', icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
                { id: 'walnut_wall', label: 'Rak 2: Kayu Studio', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
                { id: 'both', label: 'Semua Rak', icon: <Layers className="w-3.5 h-3.5" /> },
              ] as { id: RackMode; label: string; icon: React.ReactNode }[]
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setRackMode(btn.id)}
                className={`h-7 px-2.5 text-[11px] font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  rackMode === btn.id
                    ? 'bg-[#C8A96A] text-black shadow-sm'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                {btn.icon}
                <span className="hidden sm:inline">{btn.label}</span>
                <span className="sm:hidden">
                  {btn.id === 'vst_plugins' ? 'VST' : btn.id === 'both' ? 'Semua' : btn.id === 'flight_case' ? 'Rak 1' : 'Rak 2'}
                </span>
              </button>
            ))}
          </div>

          <select
            value={track.id}
            onChange={(e) => onSelectTrack(e.target.value)}
            aria-label="Target Channel Strip"
            className="h-8 px-2.5 rounded-md bg-[#16161E] border border-white/15 text-xs font-medium text-white focus:outline-none focus:border-[#C8A96A]"
          >
            {project.tracks.map((t) => (
              <option key={t.id} value={t.id}>
                Insert: {t.name} ({t.type})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowAnalyzers((v) => !v)}
            className={`h-8 px-2.5 text-[11px] font-medium rounded border cursor-pointer ${
              showAnalyzers
                ? 'bg-[#388BFF]/20 border-[#388BFF]/55 text-[#8EC0FF]'
                : 'bg-[#17171F] border-white/10 text-zinc-300 hover:text-white'
            }`}
          >
            EQ & RTA
          </button>
          <button
            type="button"
            onClick={toggleAB}
            className="h-8 px-2.5 text-[11px] font-mono font-semibold rounded bg-[#17171F] border border-white/10 text-zinc-200 hover:border-[#C8A96A] cursor-pointer"
          >
            A/B: {abState}
          </button>
          <button
            type="button"
            onClick={() => updateDsp({ eqBypass: !track.dsp.eqBypass })}
            className={`h-8 px-2.5 text-[11px] font-semibold rounded border flex items-center gap-1 cursor-pointer ${
              track.dsp.eqBypass
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
            }`}
          >
            <Power className="w-3 h-3" /> {track.dsp.eqBypass ? 'Bypass' : 'Active'}
          </button>
          <button
            type="button"
            onClick={resetChannel}
            className="h-8 px-2.5 text-[11px] rounded bg-[#17171F] border border-white/10 text-zinc-300 hover:text-white flex items-center gap-1 cursor-pointer"
            title="Reset Channel DSP"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        </div>
      </div>

      {/* Scrollable Rack Stage */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-6">
        {showAnalyzers && (
          <div className="max-w-[1260px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg bg-[#0d0e13] border border-white/10 p-3">
              <div className="text-[10px] font-mono uppercase text-zinc-400 mb-1.5">
                Channel EQ Response · {track.name}
              </div>
              <EqCurveCanvas
                lowGain={track.dsp.eqLowGain}
                mid1Freq={track.dsp.eqMid1Freq}
                mid1Gain={track.dsp.eqMid1Gain}
                mid2Freq={track.dsp.eqMid2Freq}
                mid2Gain={track.dsp.eqMid2Gain}
                highGain={track.dsp.eqHighGain}
                hpfFreq={track.dsp.hpfFreq}
                lpfFreq={track.dsp.lpfFreq}
                height={110}
              />
            </div>
            <div className="rounded-lg bg-[#0d0e13] border border-white/10 p-3">
              <div className="text-[10px] font-mono uppercase text-zinc-400 mb-1.5">
                Live Master Spectrum Reference
              </div>
              <SpectrumCanvas height={110} />
            </div>
          </div>
        )}

        {rackMode === 'vst_plugins' && (
          <VstPluginSuite
            project={project}
            track={track}
            masterMeters={masterMeters}
            trackMeters={trackMeters}
            onUpdateDsp={updateDsp}
            onUpdateMaster={updateMaster}
          />
        )}

        {(rackMode === 'flight_case' || rackMode === 'both') && (
          <section className="space-y-2">
            <div className="max-w-[1220px] mx-auto flex items-center justify-between px-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#E6CFA0]">
                Rak 1 · Aluminum Flight Case Live & Mastering (8 Unit Lengkap)
              </h3>
              <span className="text-[10px] font-mono text-zinc-500">
                PL-Plus · Finalizer 96K · DN504 Quad · C2 Blue · LA-12 Purple · 2× 160A · DN360 Dual 31-Band
              </span>
            </div>
            <FlightCaseRack
              project={project}
              track={track}
              masterMeters={masterMeters}
              trackMeters={trackMeters}
              onUpdateDsp={updateDsp}
              onUpdateMaster={updateMaster}
            />
          </section>
        )}

        {(rackMode === 'walnut_wall' || rackMode === 'both') && (
          <section className="space-y-2 pb-4">
            <div className="max-w-[1260px] mx-auto flex items-center justify-between px-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#E6CFA0]">
                Rak 2 · Kabinet Kayu Walnut Studio Mastering (2 Kolom Penuh · 29 Unit)
              </h3>
              <span className="text-[10px] font-mono text-zinc-500">
                Sta-Level · LA-2A · CL-1B · 33609 · 1176LN ×2 · Distressor ×4 · M7 · PCM-42/41 · BX-5 · H-949 · PSA-1
              </span>
            </div>
            <WalnutStudioRack
              project={project}
              track={track}
              masterMeters={masterMeters}
              trackMeters={trackMeters}
              onUpdateDsp={updateDsp}
              onUpdateMaster={updateMaster}
            />
          </section>
        )}
      </div>
    </div>
  );
};
