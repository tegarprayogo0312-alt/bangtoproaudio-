import React from 'react';
import type { ChannelDSP, DawProject, MasterDSP, MeterLevels, Track, TrackMeterLevel } from '../../types/daw';
import { audioEngine } from '../../audio/engine';
import {
  HardwareKnob,
  JewelButton,
  LedLadderMeter,
  RackChassis,
  RackGraphicFader,
} from '../HardwareRackWidgets';
import { EQ31_FREQUENCIES } from '../../audio/sampleSynth';

interface FlightCaseRackProps {
  project: DawProject;
  track: Track;
  masterMeters: MeterLevels;
  trackMeters: Record<string, TrackMeterLevel>;
  onUpdateDsp: (patch: Partial<ChannelDSP>) => void;
  onUpdateMaster: (patch: Partial<MasterDSP>) => void;
}

/**
 * 1-to-1 layout matching Photo 1: 8-unit Aluminum Flight-Case Live & Mastering Rack
 * 1. Power Conditioner (PL-PLUS)
 * 2. Mastering Processor (FINALIZER 96K)
 * 3. Quad Comp/Limiter (DN 504 - Brushed White/Silver, 4 identical bays)
 * 4. Dual Compressor (C2 - Cobalt Electric Blue, Cyan knobs)
 * 5. Dual Purple-Knob Limiter (LA-12 - Obsidian w/ twin horizontal meters & 4 purple knobs)
 * 6. Compressor/Limiter (160A - Matte Black, Red/Blue/Green knobs)
 * 7. Compressor/Limiter (160A - Vintage Bronze/Brown, Red/Blue/Green knobs)
 * 8. Dual 31-Band Graphic Equalizer (DN 360 - Brushed Silver 3U, dual full rows A & B)
 */
export const FlightCaseRack: React.FC<FlightCaseRackProps> = ({
  project,
  track,
  masterMeters,
  trackMeters,
  onUpdateDsp,
  onUpdateMaster,
}) => {
  const d = track.dsp;
  const m = project.master;
  const trMeter = trackMeters[track.id] || { peak: 0, rms: 0, hold: 0, clipped: false };
  const liveTrackGrDb = Math.max(0, Math.abs(audioEngine.getTrackGainReduction(track.id)));
  const liveMasterGrDb = Math.max(0, Math.abs(masterMeters.compReductionDb || 0));

  const vuTrackNorm = Math.min(1, Math.max(0, trMeter.rms * 1.45));
  const grTrackNorm = Math.min(1, liveTrackGrDb / 18);
  const grMasterNorm = Math.min(1, liveMasterGrDb / 16);
  const powerOn = !m.bypassMastering;

  return (
    <div
      className="max-w-[1220px] mx-auto rounded-[6px] p-2 sm:p-2.5 border-[4px]"
      style={{
        background: 'linear-gradient(90deg, #b8bcc4 0%, #868b94 4px, #121317 10px, #121317 calc(100% - 10px), #868b94 calc(100% - 4px), #b8bcc4 100%)',
        borderColor: '#cfd3da',
        boxShadow: 'inset 0 0 0 2px #262930, 0 24px 60px rgba(0,0,0,0.9)',
      }}
    >
      <div className="flex flex-col gap-[2px]">
        {/* UNIT 1: FUR-PLUS Power Conditioner */}
        <RackChassis finish="obsidian" heightClass="min-h-[60px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {/* Lights Rocker */}
              <div className="flex flex-col items-center">
                <span className="text-[6px] text-zinc-400">ON</span>
                <button
                  type="button"
                  onClick={() => onUpdateMaster({ bypassMastering: !m.bypassMastering })}
                  className="w-5 h-7 rounded-[2px] bg-[#141519] border border-zinc-600 flex items-center justify-center cursor-pointer"
                  title="Lights / Bypass Toggle"
                >
                  <span className={`w-3 h-4 rounded-[1px] ${powerOn ? 'bg-zinc-300' : 'bg-zinc-700'}`} />
                </button>
                <span className="text-[6px] text-zinc-400">LIGHTS</span>
              </div>

              {/* Teal Dimmer */}
              <HardwareKnob
                label="Dimmer"
                value={m.stereoWidth}
                min={0.5}
                max={1.6}
                step={0.05}
                defaultValue={1}
                capColor="cyan"
                size={24}
                onChange={(v) => onUpdateMaster({ stereoWidth: v })}
              />

              <div className="pl-1">
                <div className="font-[Plus_Jakarta_Sans] text-sm font-black italic tracking-tight text-sky-400 leading-none">
                  BPA PL-PLUS
                </div>
                <div className="text-[7px] uppercase tracking-[0.12em] text-zinc-300 mt-0.5">
                  Power Conditioner & Light Module
                </div>
              </div>
            </div>

            {/* Pull Lamp Pod + Voltage Ladder + Pull Lamp Pod */}
            <div className="hidden md:flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-gradient-to-b from-[#33363e] to-[#0e0f12] border border-black shadow-[0_3px_6px_rgba(0,0,0,0.85)]" title="Rack Light Tube L" />
              <div className="flex flex-col items-center gap-0.5">
                <div className="w-full flex justify-between text-[7px] font-mono text-zinc-300 px-1">
                  <span>90</span><span>100</span><span>110</span><span>120</span>
                </div>
                <LedLadderMeter value={powerOn ? 0.65 : 0} count={20} mode="voltage" />
                <span className="text-[6.5px] tracking-[0.15em] text-zinc-400 uppercase">Line Voltage</span>
              </div>
              <div className="w-9 h-9 rounded-full bg-gradient-to-b from-[#33363e] to-[#0e0f12] border border-black shadow-[0_3px_6px_rgba(0,0,0,0.85)]" title="Rack Light Tube R" />
            </div>

            {/* Glowing Red Switched Outlets Rocker */}
            <div className="flex flex-col items-center">
              <span className="text-[6px] text-zinc-400">ON</span>
              <button
                type="button"
                onClick={() => onUpdateMaster({ bypassMastering: !m.bypassMastering })}
                className="w-8 h-7 rounded-[2px] border-2 border-[#0c0d10] cursor-pointer"
                style={{
                  background: powerOn
                    ? 'linear-gradient(180deg, #ff5f5f 0%, #c81e1e 60%, #7f1d1d 100%)'
                    : 'linear-gradient(180deg, #4b1d1d 0%, #260d0d 100%)',
                  boxShadow: powerOn ? '0 0 12px rgba(239,68,68,0.85)' : undefined,
                }}
                title="Switched Outlets Master Power"
              />
              <span className="text-[6px] tracking-wider text-zinc-400 mt-0.5">OUTLETS</span>
            </div>
          </div>
        </RackChassis>

        {/* UNIT 2: FINALIZER 96K Mastering Processor */}
        <RackChassis finish="gunmetal" heightClass="min-h-[72px]" bypassed={m.bypassMastering}>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-[110px]">
              <div className="text-[11px] font-black tracking-tight text-zinc-100 leading-none">
                bpa<span className="text-sky-300 font-normal">·electronic</span>
              </div>
              <div className="text-[10px] font-bold italic text-zinc-200 mt-0.5">Finalizer 96K</div>
            </div>

            {/* Backlit Sage LCD */}
            <div
              className="h-[46px] min-w-[180px] flex-1 max-w-[260px] px-2.5 py-1 rounded-[2px] border-2 border-[#101216] font-mono flex flex-col justify-between shadow-inner"
              style={{
                background: 'linear-gradient(180deg, #a8baa8 0%, #8ea28f 100%)',
                boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.4)',
              }}
            >
              <div className="flex justify-between text-[8.5px] font-bold text-[#152417]">
                <span>LUFS {masterMeters.lufsApprox.toFixed(1)}</span>
                <span>TP {masterMeters.truePeakDb > -59 ? masterMeters.truePeakDb.toFixed(1) : '-inf'}</span>
              </div>
              <div className="flex justify-between text-[7.5px] font-bold text-[#213624]">
                <span>GR -{liveMasterGrDb.toFixed(1)}dB</span>
                <span>{audioEngine.getSampleRate() / 1000}kHz · 24bit</span>
              </div>
            </div>

            {/* Horizontal Dual Output & GR Bars */}
            <div className="hidden lg:flex flex-col gap-1">
              <LedLadderMeter value={masterMeters.peakL} count={18} mode="signal" label="OUTPUT L/R" />
              <LedLadderMeter value={grMasterNorm} count={18} mode="gr" label="GAIN REDUCTION" />
            </div>

            {/* Rectangular Control Pushbutton Matrix */}
            <div className="hidden sm:grid grid-cols-3 gap-1">
              {[
                { label: 'MAIN', active: !m.bypassMastering, fn: () => onUpdateMaster({ bypassMastering: !m.bypassMastering }) },
                { label: 'COMP', active: m.compEnabled, fn: () => onUpdateMaster({ compEnabled: !m.compEnabled }) },
                { label: 'EQ31', active: m.eq31Enabled, fn: () => onUpdateMaster({ eq31Enabled: !m.eq31Enabled }) },
                { label: 'LIMIT', active: m.limiterEnabled, fn: () => onUpdateMaster({ limiterEnabled: !m.limiterEnabled }) },
                { label: 'FLAT', active: false, fn: () => onUpdateMaster({ eq31Gains: Array(31).fill(0) }) },
                { label: 'WIDE', active: m.stereoWidth > 1.05, fn: () => onUpdateMaster({ stereoWidth: m.stereoWidth > 1.05 ? 1 : 1.35 }) },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={b.fn}
                  className={`px-1.5 py-0.5 text-[7px] font-bold rounded-[1px] border cursor-pointer ${
                    b.active
                      ? 'bg-emerald-400/90 text-black border-emerald-200'
                      : 'bg-[#464b56] text-zinc-100 border-[#68707e] hover:bg-[#585f6d]'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            {/* Right Weighted Adjust Encoder */}
            <HardwareKnob
              label="Adjust"
              value={m.masterGainDb}
              min={-24}
              max={6}
              step={0.5}
              defaultValue={0}
              capColor="black"
              size={40}
              unit="dB"
              onChange={(v) => onUpdateMaster({ masterGainDb: v })}
            />
          </div>
        </RackChassis>

        {/* UNIT 3: DN 504 Quad Comp/Limiter (Brushed WHITE/SILVER with 4 identical channels!) */}
        <RackChassis finish="silver" heightClass="min-h-[80px]" bypassed={!d.compEnabled}>
          <div className="flex items-stretch gap-2 overflow-x-auto">
            <div className="w-[74px] shrink-0 flex flex-col justify-center pr-1.5 border-r border-black/20">
              <div className="text-[9px] font-black tracking-wider text-zinc-900 leading-tight">
                BPA TEKNIK
              </div>
              <div className="text-[7px] font-bold text-zinc-700 mt-0.5">DN 504 QUAD</div>
            </div>

            {[1, 2, 3, 4].map((ch) => (
              <div
                key={ch}
                className="flex-1 min-w-[215px] px-1.5 py-1 border border-rose-700/45 bg-white/25 rounded-[2px] flex flex-col gap-0.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[7px] font-black text-rose-800">COMP {ch}</span>
                  <LedLadderMeter
                    value={ch === 1 ? grTrackNorm : ch === 2 ? grMasterNorm : Math.min(1, trMeter.peak * (0.4 + ch * 0.1))}
                    count={8}
                    mode="gr"
                  />
                </div>
                <div className="flex items-center justify-between gap-0.5">
                  <HardwareKnob
                    label="Thresh"
                    value={ch === 2 ? m.compThresholdDb : d.compThreshold}
                    min={-40}
                    max={0}
                    step={0.5}
                    defaultValue={-18}
                    capColor="black"
                    size={24}
                    lightPanel
                    onChange={(v) => (ch === 2 ? onUpdateMaster({ compThresholdDb: v }) : onUpdateDsp({ compThreshold: v, compEnabled: true }))}
                  />
                  <HardwareKnob
                    label="Ratio"
                    value={ch === 2 ? m.compRatio : d.compRatio}
                    min={1}
                    max={20}
                    step={0.5}
                    defaultValue={3}
                    capColor="black"
                    size={24}
                    lightPanel
                    onChange={(v) => (ch === 2 ? onUpdateMaster({ compRatio: v }) : onUpdateDsp({ compRatio: v, compEnabled: true }))}
                  />
                  <HardwareKnob
                    label="Atk"
                    value={(ch === 2 ? m.compAttack : d.compAttack) * 1000}
                    min={1}
                    max={200}
                    step={1}
                    defaultValue={12}
                    capColor="black"
                    size={24}
                    lightPanel
                    onChange={(v) => (ch === 2 ? onUpdateMaster({ compAttack: v / 1000 }) : onUpdateDsp({ compAttack: v / 1000 }))}
                  />
                  <HardwareKnob
                    label="Rel"
                    value={(ch === 2 ? m.compRelease : d.compRelease) * 1000}
                    min={20}
                    max={1000}
                    step={10}
                    defaultValue={140}
                    capColor="black"
                    size={24}
                    lightPanel
                    onChange={(v) => (ch === 2 ? onUpdateMaster({ compRelease: v / 1000 }) : onUpdateDsp({ compRelease: v / 1000 }))}
                  />
                  <HardwareKnob
                    label="Gain"
                    value={ch === 2 ? m.masterGainDb : d.inputGainDb}
                    min={-18}
                    max={18}
                    step={0.5}
                    defaultValue={0}
                    capColor="black"
                    size={24}
                    lightPanel
                    onChange={(v) => (ch === 2 ? onUpdateMaster({ masterGainDb: v }) : onUpdateDsp({ inputGainDb: v }))}
                  />
                </div>
              </div>
            ))}
          </div>
        </RackChassis>

        {/* UNIT 4: C2 Cobalt Electric Blue Dual Compressor & Parametric EQ */}
        <RackChassis finish="cobalt" heightClass="min-h-[82px]" bypassed={d.eqBypass}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-[82px]">
              <div className="text-sm font-black italic text-cyan-300 leading-none">bpa C2</div>
              <div className="text-[7px] uppercase text-blue-200 mt-0.5">Dual Comp / EQ</div>
            </div>

            {/* CH A: Channel EQ Low/Mid */}
            <div className="flex items-center gap-2 pr-2 border-r border-cyan-300/25">
              <span className="text-[7px] font-black text-cyan-200 uppercase -rotate-90">CH A</span>
              <HardwareKnob label="HPF" value={d.hpfFreq} min={20} max={400} step={5} defaultValue={30} capColor="cyan" size={30} unit="Hz" onChange={(v) => onUpdateDsp({ hpfFreq: v })} />
              <HardwareKnob label="Low" value={d.eqLowGain} min={-12} max={12} step={0.5} defaultValue={0} capColor="cyan" size={30} unit="dB" onChange={(v) => onUpdateDsp({ eqLowGain: v })} />
              <HardwareKnob label="Mid1 Hz" value={d.eqMid1Freq} min={200} max={2000} step={20} defaultValue={450} capColor="cyan" size={28} onChange={(v) => onUpdateDsp({ eqMid1Freq: v })} />
              <HardwareKnob label="Mid1" value={d.eqMid1Gain} min={-12} max={12} step={0.5} defaultValue={0} capColor="cyan" size={30} unit="dB" onChange={(v) => onUpdateDsp({ eqMid1Gain: v })} />
              <LedLadderMeter value={vuTrackNorm} count={6} orientation="vertical" mode="gr" />
            </div>

            <JewelButton label="LINK" active={!d.eqBypass} color="blue" onClick={() => onUpdateDsp({ eqBypass: !d.eqBypass })} />

            {/* CH B: Channel EQ Mid2/High */}
            <div className="flex items-center gap-2 pl-2 border-l border-cyan-300/25">
              <LedLadderMeter value={grMasterNorm} count={6} orientation="vertical" mode="gr" />
              <HardwareKnob label="Mid2 Hz" value={d.eqMid2Freq} min={1200} max={8000} step={50} defaultValue={2800} capColor="cyan" size={28} onChange={(v) => onUpdateDsp({ eqMid2Freq: v })} />
              <HardwareKnob label="Mid2" value={d.eqMid2Gain} min={-12} max={12} step={0.5} defaultValue={0} capColor="cyan" size={30} unit="dB" onChange={(v) => onUpdateDsp({ eqMid2Gain: v })} />
              <HardwareKnob label="High" value={d.eqHighGain} min={-12} max={12} step={0.5} defaultValue={0} capColor="cyan" size={30} unit="dB" onChange={(v) => onUpdateDsp({ eqHighGain: v })} />
              <HardwareKnob label="LPF" value={d.lpfFreq} min={1200} max={20000} step={200} defaultValue={19500} capColor="cyan" size={30} formatValue={(v) => `${(v / 1000).toFixed(1)}k`} onChange={(v) => onUpdateDsp({ lpfFreq: v })} />
              <span className="text-[7px] font-black text-cyan-200 uppercase rotate-90">CH B</span>
            </div>
          </div>
        </RackChassis>

        {/* UNIT 5: LA-12 Dual Purple-Knob Compressor/Saturator */}
        <RackChassis finish="obsidian" heightClass="min-h-[82px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Left Bay */}
            <div className="flex items-center gap-2.5 flex-1 min-w-[260px]">
              <HardwareKnob
                label="Drive"
                value={d.satDrive}
                min={0}
                max={1}
                step={0.02}
                defaultValue={0.08}
                capColor="purple"
                size={34}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateDsp({ satDrive: v })}
              />
              <div className="flex flex-col gap-1 flex-1 max-w-[160px]">
                <LedLadderMeter value={grTrackNorm} count={12} mode="gr" label="GAIN REDUCTION dB" />
                <LedLadderMeter value={vuTrackNorm} count={12} mode="signal" label="SIGNAL LEVEL dB" />
              </div>
              <HardwareKnob
                label="Rev Send"
                value={d.sendReverb}
                min={0}
                max={1}
                step={0.02}
                defaultValue={0.16}
                capColor="purple"
                size={34}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateDsp({ sendReverb: v })}
              />
            </div>

            {/* Center Glowing White Power Jewel */}
            <div className="flex flex-col items-center px-2">
              <span className="w-5 h-5 rounded-full bg-gradient-to-b from-white to-amber-100 border-2 border-zinc-600 shadow-[0_0_14px_rgba(255,245,210,0.85)]" />
              <span className="text-[7px] font-mono text-zinc-400 mt-0.5">POWER</span>
            </div>

            {/* Right Bay */}
            <div className="flex items-center gap-2.5 flex-1 min-w-[260px] justify-end">
              <HardwareKnob
                label="Tape Drv"
                value={m.saturationDrive}
                min={0}
                max={1}
                step={0.02}
                defaultValue={0.12}
                capColor="purple"
                size={34}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateMaster({ saturationDrive: v })}
              />
              <div className="flex flex-col gap-1 flex-1 max-w-[160px]">
                <LedLadderMeter value={grMasterNorm} count={12} mode="gr" label="GAIN REDUCTION dB" />
                <LedLadderMeter value={masterMeters.peakR} count={12} mode="signal" label="SIGNAL LEVEL dB" />
              </div>
              <HardwareKnob
                label="Delay Mix"
                value={m.delayMix}
                min={0}
                max={1}
                step={0.02}
                defaultValue={0.16}
                capColor="purple"
                size={34}
                formatValue={(v) => `${Math.round(v * 100)}%`}
                onChange={(v) => onUpdateMaster({ delayMix: v })}
              />
            </div>

            <div className="text-right min-w-[54px] hidden sm:block">
              <div className="text-xs font-black text-zinc-200 leading-none">LA-12</div>
              <div className="text-[6.5px] uppercase text-zinc-500 mt-0.5">Dual Leveler</div>
            </div>
          </div>
        </RackChassis>

        {/* UNIT 6: 160A Matte Black Compressor/Limiter (Red/Blue/Green knobs) */}
        <RackChassis finish="obsidian" heightClass="min-h-[76px]" bypassed={!d.compEnabled}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-[82px]">
              <div className="text-xl font-black tracking-tighter text-zinc-100 leading-none">bpa</div>
              <div className="text-xs font-mono font-bold text-zinc-300 leading-none">160A</div>
            </div>
            <JewelButton label="BYPASS" active={!d.compEnabled} color="amber" onClick={() => onUpdateDsp({ compEnabled: !d.compEnabled })} />
            <div className="flex items-center gap-4 sm:gap-6">
              <HardwareKnob label="Threshold" value={d.compThreshold} min={-40} max={0} step={0.5} defaultValue={-18} capColor="red" size={38} unit="dB" onChange={(v) => onUpdateDsp({ compThreshold: v, compEnabled: true })} />
              <HardwareKnob label="Ratio" value={d.compRatio} min={1} max={20} step={0.5} defaultValue={3} capColor="blue" size={38} unit=":1" onChange={(v) => onUpdateDsp({ compRatio: v, compEnabled: true })} />
              <HardwareKnob label="Make-Up" value={d.compMakeupDb ?? 0} min={-12} max={12} step={0.5} defaultValue={0} capColor="green" size={38} unit="dB" onChange={(v) => onUpdateDsp({ compMakeupDb: v, compEnabled: true })} />
            </div>
            <div className="flex flex-col gap-1 items-end">
              <LedLadderMeter value={vuTrackNorm} count={16} mode="signal" label="LEVEL · COMPRESSOR / LIMITER" />
              <LedLadderMeter value={grTrackNorm} count={16} mode="gr" label={`GAIN REDUCTION -${liveTrackGrDb.toFixed(1)}dB`} />
            </div>
          </div>
        </RackChassis>

        {/* UNIT 7: 160A Vintage Bronze/Brown Anodized Compressor/Limiter */}
        <RackChassis finish="bronze" heightClass="min-h-[76px]" bypassed={!m.compEnabled}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-[82px]">
              <span className="inline-block px-1 py-0.5 mb-0.5 rounded-[1px] bg-yellow-300 text-black text-[6.5px] font-black">
                MASTER BUS
              </span>
              <div className="text-xl font-black tracking-tighter text-amber-50 leading-none">bpa</div>
              <div className="text-xs font-mono font-bold text-amber-200/80 leading-none">160A</div>
            </div>
            <JewelButton label="BUS ON" active={m.compEnabled} color="red" onClick={() => onUpdateMaster({ compEnabled: !m.compEnabled })} />
            <div className="flex items-center gap-4 sm:gap-6">
              <HardwareKnob label="Threshold" value={m.compThresholdDb} min={-40} max={0} step={0.5} defaultValue={-16} capColor="red" size={38} unit="dB" onChange={(v) => onUpdateMaster({ compThresholdDb: v, compEnabled: true })} />
              <HardwareKnob label="Ratio" value={m.compRatio} min={1} max={20} step={0.5} defaultValue={2.5} capColor="blue" size={38} unit=":1" onChange={(v) => onUpdateMaster({ compRatio: v, compEnabled: true })} />
              <HardwareKnob label="Ceiling" value={m.limiterCeilingDb} min={-6} max={0} step={0.1} defaultValue={-1.0} capColor="green" size={38} unit="dB" onChange={(v) => onUpdateMaster({ limiterCeilingDb: v })} />
            </div>
            <div className="flex flex-col gap-1 items-end">
              <LedLadderMeter value={masterMeters.peakL} count={16} mode="signal" label="BUS LEVEL · COMPRESSOR / LIMITER" />
              <LedLadderMeter value={grMasterNorm} count={16} mode="gr" label={`GAIN REDUCTION -${liveMasterGrDb.toFixed(1)}dB`} />
            </div>
          </div>
        </RackChassis>

        {/* UNIT 8: DN 360 Tall Brushed Silver DUAL INDEPENDENT 31-Band Graphic Equalizer (Channel A Left ≠ Channel B Right) */}
        <RackChassis finish="silver" heightClass="min-h-[270px]" bypassed={!m.eq31Enabled}>
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-black/20">
              <div className="flex items-center gap-3">
                <span className="text-xs font-black tracking-[0.14em] text-zinc-900">
                  BPA TEKNIK
                </span>
                <span className="text-[9px] font-mono font-bold text-zinc-700">
                  DN 360 GRAPHIC EQUALISER · DUAL INDEPENDENT (CH A LEFT / CH B RIGHT)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateMaster({ eq31Linked: !m.eq31Linked })}
                  className={`px-2 py-0.5 rounded-[2px] text-[8.5px] font-bold border cursor-pointer ${
                    m.eq31Linked
                      ? 'bg-blue-600 text-white border-blue-800'
                      : 'bg-emerald-700 text-white border-emerald-900'
                  }`}
                >
                  {m.eq31Linked ? 'LINKED A+B' : 'PISAH A ≠ B'}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateMaster({ eq31Gains: Array(31).fill(0), eq31LevelA: 0 })}
                  className="px-2 py-0.5 rounded-[2px] text-[8.5px] font-bold bg-zinc-200 hover:bg-white text-zinc-800 border border-zinc-500 cursor-pointer"
                >
                  FLAT A
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateMaster({ eq31GainsB: Array(31).fill(0), eq31LevelB: 0 })}
                  className="px-2 py-0.5 rounded-[2px] text-[8.5px] font-bold bg-zinc-200 hover:bg-white text-zinc-800 border border-zinc-500 cursor-pointer"
                >
                  FLAT B
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateMaster({ eq31Enabled: !m.eq31Enabled })}
                  className={`px-2 py-0.5 rounded-[2px] text-[8.5px] font-bold border cursor-pointer ${
                    m.eq31Enabled
                      ? 'bg-red-600 text-white border-red-800 shadow-[0_0_8px_rgba(220,38,38,0.5)]'
                      : 'bg-zinc-400 text-zinc-900 border-zinc-600'
                  }`}
                >
                  {m.eq31Enabled ? 'IN / ACTIVE' : 'BYPASS'}
                </button>
              </div>
            </div>

            {(['A', 'B'] as const).map((bank) => {
              const gainsB = m.eq31GainsB && m.eq31GainsB.length === 31 ? m.eq31GainsB : Array(31).fill(0);
              const activeArr = bank === 'A' ? m.eq31Gains : (m.eq31Linked ? m.eq31Gains : gainsB);
              return (
                <div key={bank} className="flex items-center gap-2 border border-black/15 rounded-[2px] px-2 py-1.5 bg-white/15">
                  <div className="w-6 shrink-0 text-center">
                    <div className="text-xs font-black text-zinc-900 leading-none">{bank}</div>
                    <div className="text-[7px] font-mono font-bold text-zinc-600">{bank === 'A' ? 'L' : 'R'}</div>
                  </div>
                  <div className="flex-1 overflow-x-auto">
                    <div className="flex items-end gap-[2px] min-w-[710px]">
                      {EQ31_FREQUENCIES.map((freq, idx) => {
                        const label = freq >= 1000 ? `${(freq / 1000).toFixed(freq >= 10000 ? 0 : 1)}k` : `${freq}`;
                        return (
                          <RackGraphicFader
                            key={`${bank}-${freq}`}
                            freqLabel={label}
                            value={activeArr[idx] ?? 0}
                            onChange={(v) => {
                              if (m.eq31Linked) {
                                const next = [...m.eq31Gains];
                                next[idx] = v;
                                onUpdateMaster({ eq31Gains: next, eq31GainsB: [...next], eq31Enabled: true });
                              } else if (bank === 'A') {
                                const nextA = [...m.eq31Gains];
                                nextA[idx] = v;
                                onUpdateMaster({ eq31Gains: nextA, eq31Enabled: true });
                              } else {
                                const nextB = [...gainsB];
                                nextB[idx] = v;
                                onUpdateMaster({ eq31GainsB: nextB, eq31Enabled: true });
                              }
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                  <div className="w-[74px] shrink-0 pl-2 border-l border-black/20 flex flex-col items-center gap-1">
                    <HardwareKnob
                      label={bank === 'A' ? 'Out A (L)' : 'Out B (R)'}
                      value={bank === 'A' ? (m.eq31LevelA ?? 0) : (m.eq31Linked ? (m.eq31LevelA ?? 0) : (m.eq31LevelB ?? 0))}
                      min={-12}
                      max={12}
                      step={0.5}
                      defaultValue={0}
                      capColor="blue"
                      size={30}
                      lightPanel
                      unit="dB"
                      onChange={(v) => {
                        if (m.eq31Linked) {
                          onUpdateMaster({ eq31LevelA: v, eq31LevelB: v, eq31Enabled: true });
                        } else if (bank === 'A') {
                          onUpdateMaster({ eq31LevelA: v, eq31Enabled: true });
                        } else {
                          onUpdateMaster({ eq31LevelB: v, eq31Enabled: true });
                        }
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </RackChassis>
      </div>
    </div>
  );
};
