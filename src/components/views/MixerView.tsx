import React, { useState } from 'react';
import { Camera, Copy, ClipboardPaste, RotateCcw, Sliders, ChevronDown, ChevronUp } from 'lucide-react';
import type { ChannelDSP, DawProject, MeterLevels, TrackMeterLevel } from '../../types/daw';
import { ChannelFader, PeakMeterBar, RotaryKnob } from '../StudioControls';
import { audioEngine } from '../../audio/engine';
import { InteractiveDigitalMixer } from '../racks/InteractiveDigitalMixer';

interface MixerViewProps {
  project: DawProject;
  trackMeters: Record<string, TrackMeterLevel>;
  masterMeters: MeterLevels;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
  onOpenTrackPlugins: (trackId: string) => void;
}

export const MixerView: React.FC<MixerViewProps> = ({
  project,
  trackMeters,
  masterMeters,
  onUpdateProject,
  onOpenTrackPlugins,
}) => {
  const [clipboardDsp, setClipboardDsp] = useState<ChannelDSP | null>(null);
  const [snapshotName, setSnapshotName] = useState('');
  const [showConsoleHardware, setShowConsoleHardware] = useState(true);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(project.tracks[0]?.id ?? '');

  const activeTrackId = project.tracks.some((t) => t.id === selectedTrackId)
    ? selectedTrackId
    : (project.tracks[0]?.id ?? '');

  const updateTrackDsp = (trackId: string, patch: Partial<ChannelDSP>) => {
    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, dsp: { ...t.dsp, ...patch } } : t)),
      }),
      false,
    );
  };

  const saveSnapshot = (customName?: string) => {
    const label = (customName ?? snapshotName).trim() || `Scene ${project.snapshots.length + 1}`;
    const snap = {
      id: `snap-${Date.now()}`,
      name: label,
      savedAt: new Date().toISOString(),
      trackVolumes: Object.fromEntries(
        project.tracks.map((t) => [t.id, { volumeDb: t.dsp.volumeDb, pan: t.dsp.pan, mute: t.dsp.mute, solo: t.dsp.solo }]),
      ),
      masterGainDb: project.master.masterGainDb,
    };
    onUpdateProject((p) => ({ ...p, snapshots: [...p.snapshots, snap] }), true);
    if (customName === undefined) setSnapshotName('');
  };

  const recallSnapshot = (snapId: string) => {
    const snap = project.snapshots.find((s) => s.id === snapId);
    if (!snap) return;
    onUpdateProject(
      (p) => ({
        ...p,
        master: { ...p.master, masterGainDb: snap.masterGainDb },
        tracks: p.tracks.map((t) => {
          const entry = snap.trackVolumes[t.id];
          return entry ? { ...t, dsp: { ...t.dsp, ...entry } } : t;
        }),
      }),
      true,
    );
  };

  return (
    <div className="h-full overflow-y-auto bg-[#0A0A0D] studio-view-enter">
      {/* Console Top Bar: Snapshots & VCA Groups */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 px-5 py-2.5 border-b border-white/[0.07] bg-[#101015]/95 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-white mr-1">Snapshots:</span>
          {project.snapshots.map((snap) => (
            <button
              key={snap.id}
              type="button"
              onClick={() => recallSnapshot(snap.id)}
              className="h-7 px-2.5 text-xs rounded bg-[#1B1B23] hover:bg-[#252530] border border-white/10 text-zinc-200 cursor-pointer"
            >
              {snap.name}
            </button>
          ))}
          <div className="flex items-center gap-1 ml-1">
            <input
              type="text"
              placeholder="New scene name..."
              value={snapshotName}
              onChange={(e) => setSnapshotName(e.target.value)}
              className="h-7 w-36 px-2.5 text-xs rounded bg-[#0D0D12] border border-white/10 text-white focus:outline-none focus:border-[#C8A96A]"
            />
            <button
              type="button"
              onClick={() => saveSnapshot()}
              className="h-7 px-2.5 text-xs font-medium rounded accent-btn flex items-center gap-1 cursor-pointer"
            >
              <Camera className="w-3 h-3" /> Save
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowConsoleHardware((s) => !s)}
            className="h-7 px-2.5 text-xs rounded bg-[#1A1A22] border border-white/10 text-[#E6CFA0] hover:text-white flex items-center gap-1 cursor-pointer"
          >
            {showConsoleHardware ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            Interactive Digital Console
          </button>
          <button
            type="button"
            onClick={() => audioEngine.resetClipCounter()}
            className="h-7 px-2.5 text-xs rounded bg-[#1A1A22] border border-white/10 text-zinc-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Reset Clip Indicators
          </button>
        </div>
      </div>

      {/* Photorealistic Interactive Digital Mixing Console (Matching DLMS Architecture) */}
      {showConsoleHardware && (
        <div className="p-4 pb-2">
          <InteractiveDigitalMixer
            project={project}
            selectedTrackId={activeTrackId}
            onSelectTrack={setSelectedTrackId}
            trackMeters={trackMeters}
            masterMeters={masterMeters}
            onUpdateTrackDsp={updateTrackDsp}
            onUpdateProject={onUpdateProject}
            onSaveSnapshot={saveSnapshot}
            onRecallSnapshot={recallSnapshot}
            onOpenTrackPlugins={onOpenTrackPlugins}
          />
        </div>
      )}

      {/* Independent Multi-Channel Motorized Fader Bank */}
      <div className="flex overflow-x-auto overflow-y-hidden p-4 gap-2.5 min-h-[485px]">
        {project.tracks.map((track) => {
          const meter = trackMeters[track.id] || { peak: 0, rms: 0, hold: 0, clipped: false };
          const d = track.dsp;
          const isSelected = track.id === activeTrackId;
          return (
            <div
              key={track.id}
              onPointerDown={() => setSelectedTrackId(track.id)}
              className={`w-[114px] shrink-0 rounded-lg studio-panel flex flex-col overflow-hidden transition-colors ${
                isSelected ? 'border-sky-400/50' : ''
              }`}
            >
              {/* Color Strip & Name */}
              <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: track.color }} />
              <div className="px-2 pt-2 pb-1.5 border-b border-white/[0.06] text-center">
                <div className="text-[11px] font-semibold text-white truncate">{track.name}</div>
                <div className="text-[9px] text-zinc-500 uppercase mt-0.5">{track.type}</div>
              </div>

              {/* Input & Phase & FX */}
              <div className="px-2 py-2 border-b border-white/[0.06] flex flex-col items-center gap-1.5">
                <div className="flex items-center gap-1 w-full">
                  <button
                    type="button"
                    onClick={() => updateTrackDsp(track.id, { phaseInvert: !d.phaseInvert })}
                    title="Phase Invert (180°)"
                    className={`flex-1 h-5 text-[10px] font-mono rounded cursor-pointer ${
                      d.phaseInvert ? 'bg-[#388BFF] text-white' : 'bg-[#1D1D25] text-zinc-400 hover:text-white'
                    }`}
                  >
                    Ø
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTrackDsp(track.id, { eqBypass: !d.eqBypass })}
                    title="Toggle EQ"
                    className={`flex-1 h-5 text-[10px] rounded cursor-pointer ${
                      !d.eqBypass ? 'bg-[#C8A96A]/25 text-[#E6CFA0] border border-[#C8A96A]/40' : 'bg-[#1D1D25] text-zinc-500'
                    }`}
                  >
                    EQ
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTrackPlugins(track.id)}
                    title="Open Channel Plugin Rack"
                    className="h-5 px-1.5 text-[10px] rounded bg-[#1D1D25] text-zinc-300 hover:text-white cursor-pointer"
                  >
                    <Sliders className="w-2.5 h-2.5" />
                  </button>
                </div>
                <div className="flex items-center justify-around w-full pt-0.5">
                  <RotaryKnob
                    label="Low"
                    value={d.eqLowGain}
                    min={-12}
                    max={12}
                    defaultValue={0}
                    bipolar
                    size={36}
                    onChange={(v) => updateTrackDsp(track.id, { eqLowGain: v })}
                  />
                  <RotaryKnob
                    label="High"
                    value={d.eqHighGain}
                    min={-12}
                    max={12}
                    defaultValue={0}
                    bipolar
                    size={36}
                    onChange={(v) => updateTrackDsp(track.id, { eqHighGain: v })}
                  />
                </div>
              </div>

              {/* Aux Sends */}
              <div className="px-2 py-2 border-b border-white/[0.06] flex items-center justify-around">
                <RotaryKnob
                  label="Rev"
                  value={d.sendReverb}
                  min={0}
                  max={1}
                  step={0.02}
                  defaultValue={0.15}
                  accent="#388BFF"
                  size={34}
                  formatValue={(v) => `${Math.round(v * 100)}`}
                  onChange={(v) => updateTrackDsp(track.id, { sendReverb: v })}
                />
                <RotaryKnob
                  label="Dly"
                  value={d.sendDelay}
                  min={0}
                  max={1}
                  step={0.02}
                  defaultValue={0.08}
                  accent="#388BFF"
                  size={34}
                  formatValue={(v) => `${Math.round(v * 100)}`}
                  onChange={(v) => updateTrackDsp(track.id, { sendDelay: v })}
                />
              </div>

              {/* Pan + Mute/Solo */}
              <div className="px-2 py-2 border-b border-white/[0.06] flex flex-col items-center gap-1.5">
                <RotaryKnob
                  label="Pan"
                  value={d.pan}
                  min={-1}
                  max={1}
                  step={0.05}
                  defaultValue={0}
                  bipolar
                  size={36}
                  formatValue={(v) => (Math.abs(v) < 0.05 ? 'C' : v < 0 ? `L${Math.round(-v * 100)}` : `R${Math.round(v * 100)}`)}
                  onChange={(v) => updateTrackDsp(track.id, { pan: v })}
                />
                <div className="flex items-center gap-1.5 w-full">
                  <button
                    type="button"
                    onClick={() => updateTrackDsp(track.id, { mute: !d.mute })}
                    className={`flex-1 h-6 text-[10px] font-bold rounded cursor-pointer ${
                      d.mute ? 'bg-amber-500 text-black' : 'bg-[#1D1D25] text-zinc-400 hover:text-white'
                    }`}
                  >
                    M
                  </button>
                  <button
                    type="button"
                    onClick={() => updateTrackDsp(track.id, { solo: !d.solo })}
                    className={`flex-1 h-6 text-[10px] font-bold rounded cursor-pointer ${
                      d.solo ? 'bg-[#388BFF] text-white' : 'bg-[#1D1D25] text-zinc-400 hover:text-white'
                    }`}
                  >
                    S
                  </button>
                </div>
              </div>

              {/* Fader + Live Meter + Compressor GR */}
              <div className="flex-1 flex items-center justify-center gap-2 py-3 px-2 min-h-[160px]">
                <ChannelFader
                  valueDb={d.volumeDb}
                  height={138}
                  onChange={(db) => updateTrackDsp(track.id, { volumeDb: db })}
                />
                <div className="flex flex-col items-center gap-1">
                  <div className={`w-3 h-1.5 rounded-[1px] ${meter.clipped ? 'bg-rose-500' : 'bg-white/10'}`} title="Clip Indicator" />
                  <PeakMeterBar peak={meter.peak} rms={meter.rms} hold={meter.hold} height={132} width={10} />
                </div>
                <div className="flex flex-col items-center gap-1" title="Compressor Gain Reduction">
                  <span className="text-[8px] font-mono text-amber-400">GR</span>
                  <div className="w-1.5 h-[132px] bg-[#070709] border border-white/[0.06] rounded-[1px] overflow-hidden relative">
                    <div
                      className="absolute top-0 left-0 right-0 bg-amber-400 transition-[height] duration-75"
                      style={{ height: `${Math.min(100, Math.abs(audioEngine.getTrackGainReduction(track.id)) * 8)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Copy/Paste DSP */}
              <div className="px-2 py-1.5 border-t border-white/[0.06] flex items-center justify-between gap-1 bg-[#0C0C10]">
                <button
                  type="button"
                  onClick={() => setClipboardDsp({ ...d })}
                  title="Copy Channel Settings"
                  className="p-1 text-zinc-500 hover:text-white cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                </button>
                <select
                  value={d.vcaGroup}
                  onChange={(e) => updateTrackDsp(track.id, { vcaGroup: Number(e.target.value) })}
                  className="bg-transparent text-[9px] font-mono text-zinc-400 focus:outline-none"
                  title="Assign VCA Group"
                >
                  <option value={0}>VCA -</option>
                  <option value={1}>VCA 1</option>
                  <option value={2}>VCA 2</option>
                  <option value={3}>VCA 3</option>
                  <option value={4}>VCA 4</option>
                </select>
                <button
                  type="button"
                  disabled={!clipboardDsp}
                  onClick={() => clipboardDsp && updateTrackDsp(track.id, { ...clipboardDsp, mute: d.mute, solo: d.solo })}
                  title="Paste Channel Settings"
                  className="p-1 text-zinc-500 hover:text-[#C8A96A] disabled:opacity-25 cursor-pointer"
                >
                  <ClipboardPaste className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}

        {/* VCA Group Strip */}
        <div className="w-[104px] shrink-0 h-full rounded-lg border border-white/[0.08] bg-[#101016] flex flex-col">
          <div className="h-1.5 w-full bg-[#388BFF]" />
          <div className="px-2 py-2 border-b border-white/[0.06] text-center">
            <div className="text-[11px] font-semibold text-[#8EC0FF]">VCA Groups</div>
            <div className="text-[9px] text-zinc-500 mt-0.5">Trim Control</div>
          </div>
          <div className="flex-1 flex flex-col justify-around px-2 py-3">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="flex flex-col items-center gap-1">
                <span className="text-[10px] font-mono text-zinc-400">VCA {idx + 1}</span>
                <input
                  type="range"
                  min={-24}
                  max={6}
                  step={0.5}
                  value={project.vcaGains[idx] ?? 0}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onUpdateProject((p) => {
                      const next = [...p.vcaGains];
                      next[idx] = val;
                      return { ...p, vcaGains: next };
                    }, false);
                  }}
                  className="studio-slider w-full"
                />
                <span className="text-[10px] font-mono tabular-nums text-zinc-200">
                  {(project.vcaGains[idx] ?? 0) > 0 ? '+' : ''}{(project.vcaGains[idx] ?? 0).toFixed(1)} dB
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* MASTER STEREO BUS */}
        <div className="w-[146px] shrink-0 h-full rounded-lg border border-[#C8A96A]/40 bg-gradient-to-b from-[#1A1814] to-[#0E0E12] flex flex-col ml-auto sticky right-0 shadow-2xl">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#C8A96A] to-[#E6CFA0]" />
          <div className="px-3 py-2 border-b border-white/10 text-center">
            <div className="text-xs font-bold tracking-wide text-[#E6CFA0]">MAIN OUT</div>
            <div className="text-[10px] text-zinc-400 font-mono tabular-nums mt-0.5">
              {masterMeters.lufsApprox > -59 ? `${masterMeters.lufsApprox.toFixed(1)} LUFS` : '-- LUFS'}
            </div>
          </div>

          <div className="px-2 py-2.5 border-b border-white/[0.08] flex flex-col items-center gap-2">
            <div className="flex items-center justify-around w-full">
              <RotaryKnob
                label="Width"
                value={project.master.stereoWidth}
                min={0}
                max={2}
                step={0.05}
                defaultValue={1}
                size={36}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateProject((p) => ({ ...p, master: { ...p.master, stereoWidth: v } }), false)}
              />
              <RotaryKnob
                label="Drive"
                value={project.master.saturationDrive}
                min={0}
                max={1}
                step={0.02}
                defaultValue={0.12}
                size={36}
                accent="#E59A34"
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateProject((p) => ({ ...p, master: { ...p.master, saturationDrive: v } }), false)}
              />
            </div>
            <div className="w-full px-1 space-y-1 text-[10px] font-mono tabular-nums">
              <div className="flex justify-between text-zinc-400">
                <span>Peak</span>
                <span className={masterMeters.truePeakDb > -0.5 ? 'text-rose-400' : 'text-zinc-200'}>
                  {masterMeters.truePeakDb > -59 ? `${masterMeters.truePeakDb.toFixed(1)} dB` : '-inf'}
                </span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Corr</span>
                <span className="text-zinc-200">{masterMeters.correlation.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Clips</span>
                <span className={masterMeters.clipCount > 0 ? 'text-rose-400' : 'text-emerald-400'}>{masterMeters.clipCount}</span>
              </div>
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center gap-3 py-3 px-2 min-h-[170px]">
            <ChannelFader
              valueDb={project.master.masterGainDb}
              height={158}
              label="Master"
              onChange={(db) => onUpdateProject((p) => ({ ...p, master: { ...p.master, masterGainDb: db } }), false)}
            />
            <div className="flex items-end gap-1.5 pb-4">
              <PeakMeterBar peak={masterMeters.peakL} rms={masterMeters.rmsL} height={154} width={11} />
              <PeakMeterBar peak={masterMeters.peakR} rms={masterMeters.rmsR} height={154} width={11} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
