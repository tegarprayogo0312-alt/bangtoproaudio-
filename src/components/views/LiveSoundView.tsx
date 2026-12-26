import React from 'react';
import { Flame, Power, Speaker, Volume2, VolumeX, Zap } from 'lucide-react';
import type { DawProject, LiveSoundDSP, MeterLevels } from '../../types/daw';
import { LIVE_SOUND_PRESETS } from '../../audio/presets';
import { PeakMeterBar, RotaryKnob, SpectrumCanvas } from '../StudioControls';
import { LedLadderMeter } from '../HardwareRackWidgets';
import { InteractiveDlmsUnit } from '../racks/InteractiveDlmsUnit';
import POWER_AMP_PHOTO from '../../assets/images/power_amp_rack_1798255632834.jpg';
import TUBE_PREAMP_PHOTO from '../../assets/images/tube_preamp_rack_1798257105790.jpg';
import PA_SPEAKER_PHOTO from '../../assets/images/pa_line_array_speakers_1798257106294.jpg';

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
  const ampPowerOn = live.ampPowerOn ?? true;
  const preampPowerOn = live.preampPowerOn ?? true;
  const speakerCabModel = live.speakerCabModel ?? 'line_array_18';
  const speakerSubActive = live.speakerSubActive ?? true;
  const speakerTopActive = live.speakerTopActive ?? true;
  const speakerMonitorActive = live.speakerMonitorActive ?? true;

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
      label: 'OUT 1 · Subwoofer',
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
            label: 'OUT 2 · Low-Mid',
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
            label: 'OUT 3 · Mid-High',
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
      label: 'OUT 4 · High Horn',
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

  // Estimate live energy per amp band from master spectrum
  const bandEnergy = (idx: number, muted: boolean, gainDb: number) => {
    if (!ampPowerOn || muted) return 0;
    const rawDb = masterMeters.spectrumBands[idx] ?? -60;
    const norm = Math.max(0, Math.min(1, (rawDb + 55) / 50));
    const gainScale = Math.max(0.1, Math.min(1.35, Math.pow(10, gainDb / 20)));
    return Math.min(1, norm * gainScale);
  };

  const powerAmps = [
    {
      id: 'amp-sub',
      model: 'BPA TD-4400X · SUBWOOFER',
      watts: live.ampSubBridge ? '4400W BRIDGE MONO @ 4Ω' : '2 × 2200W STEREO @ 4Ω',
      gainDb: live.ampSubGainDb ?? 0,
      muted: Boolean(live.ampSubMute) || live.subMute,
      bridge: Boolean(live.ampSubBridge),
      canBridge: true,
      level: bandEnergy(0, Boolean(live.ampSubMute) || live.subMute, live.ampSubGainDb ?? 0),
      accent: '#E06C4D',
      onGain: (v: number) => updateLive({ ampSubGainDb: v }),
      onMute: () => updateLive({ ampSubMute: !live.ampSubMute }),
      onBridge: () => updateLive({ ampSubBridge: !live.ampSubBridge }),
    },
    {
      id: 'amp-low',
      model: 'BPA TD-3600X · LOW-MID',
      watts: '2 × 1800W CLASS-TD @ 4Ω',
      gainDb: live.ampLowGainDb ?? 0,
      muted: Boolean(live.ampLowMute) || live.lowMute,
      bridge: false,
      canBridge: false,
      level: bandEnergy(2, Boolean(live.ampLowMute) || live.lowMute, live.ampLowGainDb ?? 0),
      accent: '#C8A96A',
      onGain: (v: number) => updateLive({ ampLowGainDb: v }),
      onMute: () => updateLive({ ampLowMute: !live.ampLowMute }),
      onBridge: () => {},
    },
    {
      id: 'amp-mid',
      model: 'BPA TD-2800X · MID-HIGH',
      watts: '2 × 1400W CLASS-TD @ 4Ω',
      gainDb: live.ampMidGainDb ?? 0,
      muted: Boolean(live.ampMidMute) || live.midMute,
      bridge: false,
      canBridge: false,
      level: bandEnergy(4, Boolean(live.ampMidMute) || live.midMute, live.ampMidGainDb ?? 0),
      accent: '#388BFF',
      onGain: (v: number) => updateLive({ ampMidGainDb: v }),
      onMute: () => updateLive({ ampMidMute: !live.ampMidMute }),
      onBridge: () => {},
    },
    {
      id: 'amp-high',
      model: 'BPA TD-2000X · HIGH / MONITOR',
      watts: '2 × 1000W HI-DEFINITION @ 8Ω',
      gainDb: live.ampHighGainDb ?? 0,
      muted: Boolean(live.ampHighMute) || live.highMute,
      bridge: false,
      canBridge: false,
      level: bandEnergy(6, Boolean(live.ampHighMute) || live.highMute, live.ampHighGainDb ?? 0),
      accent: '#36B37E',
      onGain: (v: number) => updateLive({ ampHighGainDb: v }),
      onMute: () => updateLive({ ampHighMute: !live.ampHighMute }),
      onBridge: () => {},
    },
  ];

  return (
    <div className="h-full overflow-y-auto p-5 sm:p-6 space-y-6 bg-[#0A0A0D] studio-view-enter">
      {/* SECTION 1: INTERACTIVE PHOTOREALISTIC DLMS HARDWARE UNIT (DSP 408) */}
      <InteractiveDlmsUnit
        live={live}
        masterMeters={masterMeters}
        onUpdateLive={updateLive}
        onApplyPreset={applyPreset}
      />

      {/* SECTION 2: PHOTOREALISTIC CLASS-A VACUUM TUBE PREAMP RACK (TUBE MASTER 800) */}
      <section className="rounded-xl border border-white/15 bg-[#0E0F15] overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 bg-[#12131B] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Flame className="w-4 h-4 text-amber-400" />
            <div>
              <h3 className="text-sm font-bold text-white">
                TUBE MASTER 800 · Dual-Channel 12AX7 Class-A Vacuum Tube Preamp
              </h3>
              <p className="text-[11px] text-zinc-400">
                Preamp tabung studio &amp; FOH dengan Input Trim, Tube Warmth Drive, +48V Phantom, -20dB Pad, 80Hz Low-Cut &amp; Phase Invert.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => updateLive({ preampPowerOn: !preampPowerOn })}
            className={`h-9 px-4 rounded-md text-xs font-bold border flex items-center gap-2 cursor-pointer ${
              preampPowerOn
                ? 'bg-amber-500 text-black border-amber-300'
                : 'bg-zinc-800 text-zinc-400 border-white/15'
            }`}
          >
            <Power className="w-4 h-4" />
            {preampPowerOn ? 'TUBE PREAMP: ON' : 'TUBE PREAMP: STANDBY'}
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[440px_1fr]">
          <div className="relative bg-black border-b xl:border-b-0 xl:border-r border-white/10 aspect-[16/9] xl:aspect-auto min-h-[220px] overflow-hidden select-none">
            <img
              src={TUBE_PREAMP_PHOTO}
              alt="TUBE MASTER 800 Dual-Channel Class-A Vacuum Tube Preamplifier"
              referrerPolicy="no-referrer"
              draggable={false}
              className={`w-full h-full object-cover transition-all duration-300 ${
                preampPowerOn ? 'brightness-100' : 'brightness-[0.35] grayscale'
              }`}
            />
            {/* Transparent power toggle hotspot on physical power switch */}
            <button
              type="button"
              title="Power Tube Preamp"
              onClick={() => updateLive({ preampPowerOn: !preampPowerOn })}
              style={{ left: '76%', top: '71%', width: '5%', height: '10%' }}
              className="absolute bg-transparent cursor-pointer"
            />
          </div>

          <div className="p-4 sm:p-5 bg-[#0C0D12] flex flex-col justify-between gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-center">
              <RotaryKnob
                label="Preamp Gain"
                value={live.preampGainDb ?? 0}
                min={-12}
                max={18}
                step={0.5}
                defaultValue={0}
                bipolar
                unit="dB"
                accent="#F59E0B"
                size={52}
                onChange={(v) => updateLive({ preampGainDb: v })}
              />
              <RotaryKnob
                label="Tube Warmth"
                value={live.preampTubeDrive ?? 0}
                min={0}
                max={1}
                step={0.02}
                defaultValue={0}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                accent="#E06C4D"
                size={52}
                onChange={(v) => updateLive({ preampTubeDrive: v })}
              />
              <div className="col-span-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updateLive({ preampPhantom48v: !(live.preampPhantom48v ?? true) })}
                  className={`h-9 px-3 rounded text-xs font-mono font-bold border cursor-pointer ${
                    live.preampPhantom48v ?? true
                      ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                      : 'bg-[#171923] text-zinc-400 border-white/10'
                  }`}
                >
                  +48V PHANTOM: {live.preampPhantom48v ?? true ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => updateLive({ preampPad20db: !live.preampPad20db })}
                  className={`h-9 px-3 rounded text-xs font-mono font-bold border cursor-pointer ${
                    live.preampPad20db
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/50'
                      : 'bg-[#171923] text-zinc-400 border-white/10'
                  }`}
                >
                  -20dB PAD: {live.preampPad20db ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => updateLive({ preampHpf80: !live.preampHpf80 })}
                  className={`h-9 px-3 rounded text-xs font-mono font-bold border cursor-pointer ${
                    live.preampHpf80
                      ? 'bg-blue-500/20 text-blue-300 border-blue-400/50'
                      : 'bg-[#171923] text-zinc-400 border-white/10'
                  }`}
                >
                  80Hz LOW-CUT: {live.preampHpf80 ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => updateLive({ preampPhaseInvert: !live.preampPhaseInvert })}
                  className={`h-9 px-3 rounded text-xs font-mono font-bold border cursor-pointer ${
                    live.preampPhaseInvert
                      ? 'bg-rose-500/20 text-rose-300 border-rose-400/50'
                      : 'bg-[#171923] text-zinc-400 border-white/10'
                  }`}
                >
                  Ø PHASE: {live.preampPhaseInvert ? '180° INV' : '0° NORM'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
              <LedLadderMeter
                value={preampPowerOn ? Math.min(1, masterMeters.peakL) : 0}
                count={16}
                mode="signal"
                label="CH A · 12AX7 VU OUTPUT"
              />
              <LedLadderMeter
                value={preampPowerOn ? Math.min(1, masterMeters.peakR) : 0}
                count={16}
                mode="signal"
                label="CH B · 12AX7 VU OUTPUT"
              />
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: PHOTOREALISTIC COMPLETE POWER AMPLIFIER RACK (4 FUNCTIONAL AMPS) */}
      <section className="rounded-xl border border-white/15 bg-[#0E0F15] overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 bg-[#12131B] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Zap className="w-4 h-4 text-[#C8A96A]" />
            <div>
              <h3 className="text-sm font-bold text-white">
                Rak Power Amplifier Touring 4-Channel (TD-4400X Series)
              </h3>
              <p className="text-[11px] text-zinc-400">
                Semua attenuator gain, tombol Mute, Bridge Sub, dan Master Power berfungsi langsung pada audio live.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => updateLive({ ampPowerOn: !ampPowerOn })}
            className={`h-9 px-4 rounded-md text-xs font-bold border flex items-center gap-2 cursor-pointer transition-all ${
              ampPowerOn
                ? 'bg-blue-600 hover:bg-blue-500 text-white border-blue-400 shadow-[0_0_14px_rgba(37,99,235,0.45)]'
                : 'bg-zinc-800 text-zinc-400 border-white/15'
            }`}
          >
            <Power className="w-4 h-4" />
            {ampPowerOn ? 'POWER RACK: ON' : 'POWER RACK: OFF (MUTE)'}
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[430px_1fr] gap-0">
          {/* Left: Photorealistic Real Power Amp Rack Hardware Photo */}
          <div className="relative bg-black border-b xl:border-b-0 xl:border-r border-white/10 min-h-[260px] flex flex-col justify-between overflow-hidden">
            <img
              src={POWER_AMP_PHOTO}
              alt="4-Unit Class-TD Touring Power Amplifier Rack"
              className={`w-full h-full object-cover transition-all duration-300 ${
                ampPowerOn ? 'brightness-100' : 'brightness-[0.35] grayscale'
              }`}
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/60 to-transparent p-4 flex items-center justify-between">
              <div className="text-[11px] font-mono">
                <div className={ampPowerOn ? 'text-emerald-400 font-bold' : 'text-zinc-500 font-bold'}>
                  ● {ampPowerOn ? '220V AC · 4 AMPS ACTIVE · 12,800W TOTAL' : 'STANDBY · OUTPUT DISCONNECTED'}
                </div>
                <div className="text-zinc-400 text-[10px]">
                  Class-TD High-Current · Dual Thermal Fan · Speaker Guard
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <PeakMeterBar peak={ampPowerOn ? masterMeters.peakL : 0} height={36} width={7} />
                <PeakMeterBar peak={ampPowerOn ? masterMeters.peakR : 0} height={36} width={7} />
              </div>
            </div>
          </div>

          {/* Right: 4 Independent Working Power Amplifier Units */}
          <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-[#0C0D12]">
            {powerAmps.map((amp) => {
              const isClip = amp.level > 0.92;
              return (
                <div
                  key={amp.id}
                  className={`rounded-lg border p-3.5 space-y-3 transition-opacity ${
                    !ampPowerOn
                      ? 'opacity-45 bg-[#101118] border-white/[0.06]'
                      : amp.muted
                      ? 'bg-[#121118] border-rose-500/30'
                      : 'bg-[#14151E] border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{amp.model}</div>
                      <div className="text-[10px] font-mono text-zinc-400">{amp.watts}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          ampPowerOn && !amp.muted ? 'bg-blue-400 shadow-[0_0_6px_#60a5fa]' : 'bg-zinc-700'
                        }`}
                        title="Power"
                      />
                      <span
                        className={`w-2 h-2 rounded-full ${
                          amp.level > 0.08 ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-zinc-700'
                        }`}
                        title="Signal"
                      />
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isClip ? 'bg-rose-500 shadow-[0_0_6px_#f43f5e]' : 'bg-zinc-700'
                        }`}
                        title="Clip"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <RotaryKnob
                      label="Amp Gain"
                      value={amp.gainDb}
                      min={-24}
                      max={6}
                      step={0.5}
                      defaultValue={0}
                      bipolar
                      unit="dB"
                      accent={amp.accent}
                      size={48}
                      onChange={amp.onGain}
                    />

                    <div className="flex-1 space-y-2">
                      <LedLadderMeter
                        value={amp.level}
                        count={12}
                        mode="signal"
                        label={amp.muted ? 'MUTED' : `OUT ${amp.gainDb >= 0 ? '+' : ''}${amp.gainDb.toFixed(1)}dB`}
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={amp.onMute}
                          className={`flex-1 h-7 px-2 rounded text-[10px] font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                            amp.muted
                              ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                              : 'bg-[#1B1D28] border-white/15 text-zinc-200 hover:bg-[#242636]'
                          }`}
                        >
                          {amp.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                          {amp.muted ? 'MUTED' : 'ACTIVE'}
                        </button>
                        {amp.canBridge && (
                          <button
                            type="button"
                            onClick={amp.onBridge}
                            className={`h-7 px-2 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                              amp.bridge
                                ? 'bg-amber-500 text-black border-amber-300'
                                : 'bg-[#1B1D28] border-white/15 text-zinc-300'
                            }`}
                          >
                            {amp.bridge ? 'BRIDGE' : 'STEREO'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 4: PHOTOREALISTIC SPEAKER CABINETS & STUDIO REFERENCE MONITORS */}
      <section className="rounded-xl border border-white/15 bg-[#0E0F15] overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 bg-[#12131B] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Speaker className="w-4 h-4 text-[#C8A96A]" />
            <div>
              <h3 className="text-sm font-bold text-white">
                FOH Line Array Speaker Rig, Dual 18&quot; Subwoofers &amp; Studio Reference Monitors
              </h3>
              <p className="text-[11px] text-zinc-400">
                Pilih karakter akustik speaker cabinet &amp; kontrol langsung Sub 18&quot;, Line Array Top, serta Studio Monitor.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'line_array_18', label: 'Dual 18" Line Array' },
                { id: 'studio_monitor_8', label: 'Studio Monitor 8"' },
                { id: 'stage_wedge_15', label: 'Stage Wedge 15"' },
                { id: 'guitar_4x12', label: '4×12 Band Stack' },
              ] as const
            ).map((cab) => (
              <button
                key={cab.id}
                type="button"
                onClick={() => updateLive({ speakerCabModel: cab.id })}
                className={`px-2.5 py-1.5 rounded text-xs font-mono font-bold border cursor-pointer ${
                  speakerCabModel === cab.id
                    ? 'bg-[#C8A96A] text-black border-[#E6CFA0]'
                    : 'bg-[#181A24] text-zinc-300 border-white/10'
                }`}
              >
                {cab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[440px_1fr]">
          <div className="relative bg-black border-b xl:border-b-0 xl:border-r border-white/10 min-h-[240px] overflow-hidden select-none">
            <img
              src={PA_SPEAKER_PHOTO}
              alt="Dual 18-inch PA Subwoofers, Line Array Tops and Studio Reference Monitors"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/55 to-transparent p-4 flex items-center justify-between">
              <div className="text-[11px] font-mono">
                <div className="text-[#E6CFA0] font-bold">
                  ACTIVE CAB: {speakerCabModel.replace(/_/g, ' ').toUpperCase()}
                </div>
                <div className="text-zinc-400 text-[10px]">
                  32Hz–20kHz · Max 138 dB SPL · Clean Phase Aligned
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <PeakMeterBar peak={ampPowerOn && speakerSubActive ? masterMeters.peakL : 0} height={34} width={7} />
                <PeakMeterBar peak={ampPowerOn && speakerTopActive ? masterMeters.peakR : 0} height={34} width={7} />
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 bg-[#0C0D12] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-center">
            <div className="bg-[#14151E] border border-white/10 rounded-lg p-3.5 flex flex-col items-center gap-2">
              <RotaryKnob
                label="Speaker Output"
                value={live.speakerCabLevelDb ?? 0}
                min={-24}
                max={6}
                step={0.5}
                defaultValue={0}
                bipolar
                unit="dB"
                accent="#C8A96A"
                size={52}
                onChange={(v) => updateLive({ speakerCabLevelDb: v })}
              />
              <span className="text-[10px] font-mono text-zinc-400">Master Speaker Trim</span>
            </div>

            {[
              {
                title: 'Dual 18" Subwoofer',
                spec: `28 – ${live.subFreq} Hz · 4400W`,
                active: speakerSubActive,
                level: bandEnergy(0, !speakerSubActive, live.subGainDb),
                toggle: () => updateLive({ speakerSubActive: !speakerSubActive }),
              },
              {
                title: 'Line Array Mid-Hi Top',
                spec: `${live.subFreq} Hz – 20 kHz · 3200W`,
                active: speakerTopActive,
                level: bandEnergy(4, !speakerTopActive, live.midGainDb),
                toggle: () => updateLive({ speakerTopActive: !speakerTopActive }),
              },
              {
                title: 'Studio Reference 8"',
                spec: 'Flat 38 Hz – 22 kHz Bi-Amp',
                active: speakerMonitorActive,
                level: bandEnergy(5, !speakerMonitorActive, 0),
                toggle: () => updateLive({ speakerMonitorActive: !speakerMonitorActive }),
              },
            ].map((spk) => (
              <div
                key={spk.title}
                className={`rounded-lg border p-3.5 space-y-2.5 ${
                  spk.active ? 'bg-[#14151E] border-white/10' : 'bg-[#111118] border-rose-500/30 opacity-65'
                }`}
              >
                <div>
                  <div className="text-xs font-bold text-white">{spk.title}</div>
                  <div className="text-[10px] font-mono text-zinc-400">{spk.spec}</div>
                </div>
                <LedLadderMeter value={ampPowerOn ? spk.level : 0} count={10} mode="signal" label={spk.active ? 'LIVE SPL' : 'MUTED'} />
                <button
                  type="button"
                  onClick={spk.toggle}
                  className={`w-full h-7 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                    spk.active
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/45'
                      : 'bg-rose-500/20 text-rose-300 border-rose-500/45'
                  }`}
                >
                  {spk.active ? 'SPEAKER: ACTIVE' : 'SPEAKER: MUTED'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 3: FOH STAGE & GENRE PRESETS */}
      <section className="studio-panel rounded-lg p-5">
        <h3 className="text-sm font-semibold text-white mb-3">FOH Stage &amp; Genre Presets</h3>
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

      {/* SECTION 4: DLMS CROSSOVER OUTPUTS + LIVE RTA */}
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
              <div className="h-1 rounded-full w-full" style={{ backgroundColor: b.color, opacity: b.mute ? 0.25 : 0.85 }} />
              <div className="flex items-center justify-around">
                <RotaryKnob label="DLMS Gain" value={b.gain} min={-18} max={12} defaultValue={0} bipolar unit="dB" accent={b.color} size={50} onChange={b.onGain} />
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
            <h3 className="text-sm font-semibold text-white">Live FOH Output EQ &amp; RTA</h3>
            <p className="text-xs text-zinc-400 mt-0.5">Langsung membentuk output PA &amp; monitor real-time.</p>
          </div>
          <SpectrumCanvas height={150} barCount={36} accent="#E59A34" />
          <div className="flex items-center justify-around py-2">
            <RotaryKnob label="FOH Low" value={live.outputEqLow} min={-12} max={12} defaultValue={0} bipolar unit="dB" size={48} onChange={(v) => updateLive({ outputEqLow: v })} />
            <RotaryKnob label="FOH Mid" value={live.outputEqMid} min={-12} max={12} defaultValue={0} bipolar unit="dB" size={48} onChange={(v) => updateLive({ outputEqMid: v })} />
            <RotaryKnob label="FOH High" value={live.outputEqHigh} min={-12} max={12} defaultValue={0} bipolar unit="dB" size={48} onChange={(v) => updateLive({ outputEqHigh: v })} />
          </div>
        </div>
      </div>
    </div>
  );
};
