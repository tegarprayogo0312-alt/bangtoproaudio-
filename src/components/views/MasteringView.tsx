import React, { useRef, useState } from 'react';
import { Download, Upload, Power, Check } from 'lucide-react';
import type { DawProject, MasterDSP, MeterLevels } from '../../types/daw';
import { GENRE_PRESETS } from '../../audio/presets';
import { audioEngine } from '../../audio/engine';
import { OscilloscopeCanvas, PhaseScopeCanvas, RotaryKnob, SpectrumCanvas } from '../StudioControls';
import MASTER_IMG from '../../assets/images/bpa_mastering_suite_1798238995431.jpg';

interface MasteringViewProps {
  project: DawProject;
  masterMeters: MeterLevels;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
}

export const MasteringView: React.FC<MasteringViewProps> = ({
  project,
  masterMeters,
  onUpdateProject,
}) => {
  const [bitDepth, setBitDepth] = useState<'16-bit' | '24-bit' | '32-bit float'>('24-bit');
  const [targetLufs, setTargetLufs] = useState(-14.0);
  const [exporting, setExporting] = useState(false);
  const [exportDone, setExportDone] = useState<string | null>(null);
  const [refName, setRefName] = useState<string | null>(null);
  const [refActive, setRefActive] = useState(false);
  const refFileRef = useRef<HTMLInputElement>(null);

  const m = project.master;

  const updateMaster = (patch: Partial<MasterDSP>) => {
    onUpdateProject((p) => ({ ...p, master: { ...p.master, ...patch } }), false);
  };

  const applyGenrePreset = (genre: string) => {
    const preset = GENRE_PRESETS.find((g) => g.genre === genre);
    if (!preset) return;
    onUpdateProject(
      (p) => ({ ...p, genre: preset.genre, master: { ...p.master, ...preset.master, bypassMastering: false } }),
      true,
    );
  };

  const handleLoadReference = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const loaded = await audioEngine.loadReferenceTrack(file);
    setRefName(loaded.name);
    e.target.value = '';
  };

  const toggleReferenceAB = () => {
    if (!refName) return;
    const next = !refActive;
    setRefActive(next);
    audioEngine.setReferenceAB(next);
  };

  const handleBounceWav = async () => {
    setExporting(true);
    setExportDone(null);
    try {
      const wavBlob = await audioEngine.bounceProjectToWav(project, bitDepth);
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      const safeName = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      a.href = url;
      a.download = `${safeName}-master-${bitDepth.replace(/\s+/g, '')}.wav`;
      a.click();
      URL.revokeObjectURL(url);
      setExportDone(`Exported ${(wavBlob.size / (1024 * 1024)).toFixed(2)} MB WAV (${bitDepth})`);
    } catch (err) {
      setExportDone(`Export failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 bg-[#0A0A0D] studio-view-enter">
      {/* Header Banner */}
      <div className="relative rounded-xl overflow-hidden border border-white/[0.08] h-36 flex items-end">
        <img src={MASTER_IMG} alt="BPA Mastering Suite" referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/75 to-[#09090B]/25" />
        <div className="relative z-10 p-5 w-full flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs text-[#C8A96A] font-medium">Final Stereo Bus Processing & Loudness Delivery</div>
            <h2 className="font-[Plus_Jakarta_Sans] text-2xl font-bold text-white mt-0.5">Signature Mastering Suite</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input ref={refFileRef} type="file" accept="audio/*" onChange={handleLoadReference} className="hidden" />
            <button
              type="button"
              onClick={() => refFileRef.current?.click()}
              className="h-9 px-3 text-xs rounded-md bg-[#16161C]/90 border border-white/15 text-zinc-200 hover:text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> {refName ? 'Change Ref' : 'Load Ref Track'}
            </button>
            <button
              type="button"
              disabled={!refName}
              onClick={toggleReferenceAB}
              className={`h-9 px-3 text-xs font-mono font-semibold rounded-md border disabled:opacity-35 cursor-pointer ${
                refActive ? 'bg-[#388BFF] border-[#388BFF] text-white' : 'bg-[#16161C]/90 border-white/15 text-zinc-200'
              }`}
            >
              {refActive ? 'Listening: REF' : 'Listening: MASTER'}
            </button>
            <button
              type="button"
              onClick={() => updateMaster({ bypassMastering: !m.bypassMastering })}
              className={`h-9 px-3 text-xs font-medium rounded-md border flex items-center gap-1.5 cursor-pointer ${
                m.bypassMastering ? 'bg-rose-500/20 border-rose-500/45 text-rose-300' : 'bg-[#16161C]/90 border-white/15 text-emerald-400'
              }`}
            >
              <Power className="w-3.5 h-3.5" /> {m.bypassMastering ? 'Bypassed' : 'Chain Active'}
            </button>
          </div>
        </div>
      </div>

      {/* Real Metering Readouts + Dynamic Range & Delivery Target */}
      <section className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="studio-panel rounded-lg p-4">
          <div className="text-[11px] text-zinc-400">Loudness (Est.)</div>
          <div className="text-2xl font-mono tabular-nums font-bold text-[#E6CFA0] mt-1">
            {masterMeters.lufsApprox > -59 ? `${masterMeters.lufsApprox.toFixed(1)}` : '--.-'} <span className="text-xs font-normal text-zinc-400">LUFS</span>
          </div>
        </div>
        <div className="studio-panel rounded-lg p-4">
          <div className="text-[11px] text-zinc-400">True Peak Max</div>
          <div className={`text-2xl font-mono tabular-nums font-bold mt-1 ${masterMeters.truePeakDb > -0.3 ? 'text-rose-400' : 'text-white'}`}>
            {masterMeters.truePeakDb > -59 ? `${masterMeters.truePeakDb.toFixed(1)}` : '--.-'} <span className="text-xs font-normal text-zinc-400">dBTP</span>
          </div>
        </div>
        <div className="studio-panel rounded-lg p-4">
          <div className="text-[11px] text-zinc-400">Crest / Dynamic Range</div>
          <div className="text-2xl font-mono tabular-nums font-bold text-white mt-1">
            {masterMeters.truePeakDb > -55 && masterMeters.lufsApprox > -55
              ? `${Math.max(0, masterMeters.truePeakDb - masterMeters.lufsApprox).toFixed(1)}`
              : '--.-'}{' '}
            <span className="text-xs font-normal text-zinc-400">dB</span>
          </div>
        </div>
        <div className="studio-panel rounded-lg p-4">
          <div className="text-[11px] text-zinc-400">Phase Correlation</div>
          <div className={`text-2xl font-mono tabular-nums font-bold mt-1 ${masterMeters.correlation < 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
            {masterMeters.correlation.toFixed(2)}
          </div>
        </div>
        <div className="studio-panel rounded-lg p-4">
          <div className="flex items-center justify-between gap-1 text-[11px] text-zinc-400">
            <span>Target Delta</span>
            <select
              value={targetLufs}
              onChange={(e) => setTargetLufs(Number(e.target.value))}
              className="bg-[#181820] text-[10px] font-mono text-zinc-200 rounded px-1 py-0.5 focus:outline-none"
            >
              <option value={-14}>Spotify -14</option>
              <option value={-16}>Apple -16</option>
              <option value={-10.5}>Dangdut -10.5</option>
              <option value={-8.5}>Club DJ -8.5</option>
              <option value={-23}>Broadcast -23</option>
            </select>
          </div>
          <div className="text-2xl font-mono tabular-nums font-bold text-[#388BFF] mt-1">
            {masterMeters.lufsApprox > -55
              ? `${masterMeters.lufsApprox - targetLufs > 0 ? '+' : ''}${(masterMeters.lufsApprox - targetLufs).toFixed(1)}`
              : '--.-'}{' '}
            <span className="text-xs font-normal text-zinc-400">LU</span>
          </div>
        </div>
      </section>

      {/* Analyzers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="studio-panel rounded-lg p-4">
          <div className="text-xs font-medium text-zinc-300 mb-2">Spectrum Analyzer (RTA)</div>
          <SpectrumCanvas height={180} barCount={48} />
        </div>
        <div className="studio-panel rounded-lg p-4">
          <div className="text-xs font-medium text-zinc-300 mb-2">Stereo Oscilloscope</div>
          <OscilloscopeCanvas height={180} />
        </div>
        <div className="studio-panel rounded-lg p-4">
          <div className="text-xs font-medium text-zinc-300 mb-2">Phase Vectorscope</div>
          <PhaseScopeCanvas height={180} />
        </div>
      </div>

      {/* Mastering Processor Strip */}
      <section className="studio-panel rounded-lg p-6">
        <h3 className="text-sm font-semibold text-white mb-5">Master Bus Signal Chain</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-5">
          <RotaryKnob label="Low Shelf" value={m.lowGainDb} min={-8} max={8} defaultValue={0} bipolar unit="dB" size={54} onChange={(v) => updateMaster({ lowGainDb: v })} />
          <RotaryKnob label="Mid Focus" value={m.midGainDb} min={-8} max={8} defaultValue={0} bipolar unit="dB" size={54} onChange={(v) => updateMaster({ midGainDb: v })} />
          <RotaryKnob label="High Air" value={m.highGainDb} min={-8} max={8} defaultValue={0} bipolar unit="dB" size={54} onChange={(v) => updateMaster({ highGainDb: v })} />
          <RotaryKnob label="Comp Thr" value={m.compThresholdDb} min={-36} max={0} defaultValue={-14} unit="dB" size={54} accent="#388BFF" onChange={(v) => updateMaster({ compThresholdDb: v })} />
          <RotaryKnob label="Ratio" value={m.compRatio} min={1} max={10} step={0.2} defaultValue={2.5} unit=":1" size={54} accent="#388BFF" onChange={(v) => updateMaster({ compRatio: v })} />
          <RotaryKnob label="Tape Sat" value={m.saturationDrive} min={0} max={1} step={0.02} defaultValue={0.12} size={54} accent="#E59A34" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateMaster({ saturationDrive: v })} />
          <RotaryKnob label="Width" value={m.stereoWidth} min={0} max={2} step={0.05} defaultValue={1.12} size={54} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateMaster({ stereoWidth: v })} />
          <RotaryKnob label="TP Ceiling" value={m.limiterCeilingDb} min={-6} max={-0.1} step={0.1} defaultValue={-0.8} unit="dB" size={54} accent="#EF4444" onChange={(v) => updateMaster({ limiterCeilingDb: v })} />
        </div>
      </section>

      {/* Genre Mastering Presets & Offline WAV Bounce */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 studio-panel rounded-lg p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Genre Mastering Presets</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {GENRE_PRESETS.map((gp) => (
              <button
                key={gp.genre}
                type="button"
                onClick={() => applyGenrePreset(gp.genre)}
                className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                  project.genre === gp.genre
                    ? 'bg-[#1F1C15] border-[#C8A96A]/60 text-white'
                    : 'bg-[#14141B] border-white/[0.06] text-zinc-300 hover:bg-[#1D1D26]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold">{gp.genre}</span>
                  <span className="text-[9px] font-mono text-[#C8A96A]">{gp.targetLufs.replace(' LUFS', '')}</span>
                </div>
                <p className="text-[10px] text-zinc-400 mt-1 line-clamp-2">{gp.description}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="studio-panel rounded-lg p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-white">Offline Master WAV Export</h3>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Renders the active arranger timeline through your EQ, Compressor, Stereo Bus, and True-Peak Limiter into a real WAV master file.
            </p>
            <div className="mt-4">
              <label className="text-[11px] text-zinc-400 block mb-1.5">Export Bit Depth</label>
              <select
                value={bitDepth}
                onChange={(e) => setBitDepth(e.target.value as '16-bit' | '24-bit' | '32-bit float')}
                className="w-full h-9 px-3 text-xs rounded-md bg-[#17171F] border border-white/10 text-white"
              >
                <option value="16-bit">16-bit PCM WAV (CD / Streaming)</option>
                <option value="24-bit">24-bit PCM WAV (Studio Master)</option>
                <option value="32-bit float">32-bit Float WAV (Archival)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={exporting}
              onClick={handleBounceWav}
              className="w-full h-10 text-xs font-semibold rounded-md accent-btn flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'Rendering Offline Mixdown...' : 'Bounce & Download Master WAV'}
            </button>
            {exportDone && (
              <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{exportDone}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
