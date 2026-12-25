import React from 'react';
import type { ChannelDSP, DawProject, MasterDSP, MeterLevels, ReverbPreset, Track, TrackMeterLevel } from '../../types/daw';
import { audioEngine } from '../../audio/engine';
import {
  AnalogVuMeter,
  HardwareKnob,
  JewelButton,
  LedLadderMeter,
  RackChassis,
} from '../HardwareRackWidgets';

interface WalnutStudioRackProps {
  project: DawProject;
  track: Track;
  masterMeters: MeterLevels;
  trackMeters: Record<string, TrackMeterLevel>;
  onUpdateDsp: (patch: Partial<ChannelDSP>) => void;
  onUpdateMaster: (patch: Partial<MasterDSP>) => void;
}

/**
 * 1-to-1 layout matching Photo 2: Two-Column Walnut Studio Wall Rack
 * LEFT COLUMN: Sta-Level, LA-2A, Tube-Tech CL-1B, Neve 33609, TG12413, Dual Pre,
 *              Green-Knob EQ, Dual Amber-VU Limiter, Silver 1176, 2x Blackface 1176LN,
 *              4x Distressor EL8 (cream knobs), Bottom LA-3A & 160 VU Pair
 * RIGHT COLUMN: Tape Meter Bridge, Dual Silver Preamps, Red-Knob Tube Strip, M-1 4ch Pre,
 *               Black Dual EQ, Dark Filter Rack, Silver Tube EQ, M7 Hall Reverb,
 *               PCM 42 & PCM 41 Delay/Echo, BX-5 Spring Reverb, H-949 Harmonizer,
 *               Olive FilterFactory, SansAmp PSA-1
 */
export const WalnutStudioRack: React.FC<WalnutStudioRackProps> = ({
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

  const vuTrack = Math.min(1, Math.max(0, trMeter.rms * 1.45));
  const vuMasterL = Math.min(1, Math.max(0, masterMeters.rmsL * 1.5));
  const vuMasterR = Math.min(1, Math.max(0, masterMeters.rmsR * 1.5));
  const grTrack = Math.min(1, liveTrackGrDb / 18);
  const grMaster = Math.min(1, liveMasterGrDb / 16);

  const setReverb = (preset: ReverbPreset) => onUpdateMaster({ reverbPreset: preset });

  return (
    <div
      className="max-w-[1260px] mx-auto rounded-[6px] p-3.5 sm:p-5 border-[6px]"
      style={{
        background:
          'repeating-linear-gradient(90deg, rgba(255,210,160,0.03) 0px, rgba(0,0,0,0.05) 3px, rgba(255,190,120,0.02) 7px), linear-gradient(135deg, #6b3c1c 0%, #4e2a12 45%, #3d1f0d 100%)',
        borderColor: '#7d4a25',
        boxShadow: 'inset 0 2px 12px rgba(0,0,0,0.65), 0 24px 60px rgba(0,0,0,0.9)',
      }}
    >
      {/* Two-Column Wood Cabinet with Center Walnut Divider */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5 p-2 rounded-[3px] bg-[#140e0a] shadow-inner">
        {/* ================= LEFT COLUMN (13 Authentic Units) ================= */}
        <div className="flex flex-col gap-[2px]">
          {/* L1: STA-LEVEL Tube Compressor */}
          <RackChassis finish="charcoal" heightClass="min-h-[80px]">
            <div className="flex items-center justify-between gap-2">
              <HardwareKnob label="Input" value={d.inputGainDb} min={-18} max={18} step={0.5} defaultValue={0} capColor="black" size={34} unit="dB" onChange={(v) => onUpdateDsp({ inputGainDb: v })} />
              <div className="flex flex-col items-center">
                <AnalogVuMeter level={vuTrack} label="STA-LVL" mode="vu" width={92} height={52} tint="cream" />
                <span className="text-[6.5px] font-bold tracking-widest text-rose-400 mt-0.5">BPA STA-LEVEL</span>
              </div>
              <JewelButton label="ON" active={d.compEnabled} color="red" onClick={() => onUpdateDsp({ compEnabled: !d.compEnabled })} />
              <HardwareKnob label="Output" value={d.volumeDb} min={-24} max={6} step={0.5} defaultValue={0} capColor="black" size={34} unit="dB" onChange={(v) => onUpdateDsp({ volumeDb: v })} />
            </div>
          </RackChassis>

          {/* L2: Brushed Silver LA-2A Optical Leveler */}
          <RackChassis finish="silver" heightClass="min-h-[86px]" bypassed={!d.compEnabled}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-[66px]">
                <div className="text-[8px] font-black tracking-widest text-rose-700">TELE-BPA</div>
                <div className="text-[7px] text-zinc-700 font-bold">LA-2A OPTICAL</div>
              </div>
              <HardwareKnob label="Gain" value={d.volumeDb} min={-24} max={6} step={0.5} defaultValue={0} capColor="black" size={36} lightPanel unit="dB" onChange={(v) => onUpdateDsp({ volumeDb: v })} />
              <AnalogVuMeter level={grTrack} label="GR" mode="gr" width={96} height={54} tint="amber" />
              <HardwareKnob label="Peak Red" value={Math.abs(d.compThreshold)} min={0} max={40} step={0.5} defaultValue={18} capColor="black" size={36} lightPanel onChange={(v) => onUpdateDsp({ compThreshold: -v, compEnabled: true })} />
            </div>
          </RackChassis>

          {/* L3: Iconic Teal-Blue CL-1B Tube Compressor */}
          <RackChassis finish="teal" heightClass="min-h-[86px]" bypassed={!m.compEnabled}>
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-[62px]">
                <div className="text-[9px] font-black text-white">TUBE-BPA</div>
                <div className="text-[6.5px] text-sky-200 uppercase">CL-1B</div>
              </div>
              <div className="flex items-center gap-1.5">
                <HardwareKnob label="Thr" value={m.compThresholdDb} min={-40} max={0} step={0.5} defaultValue={-16} capColor="black" size={28} onChange={(v) => onUpdateMaster({ compThresholdDb: v, compEnabled: true })} />
                <HardwareKnob label="Rat" value={m.compRatio} min={1} max={20} step={0.5} defaultValue={2.5} capColor="black" size={28} onChange={(v) => onUpdateMaster({ compRatio: v, compEnabled: true })} />
                <HardwareKnob label="Atk" value={m.compAttack * 1000} min={1} max={120} step={1} defaultValue={20} capColor="black" size={28} onChange={(v) => onUpdateMaster({ compAttack: v / 1000 })} />
              </div>
              <AnalogVuMeter level={vuMasterL} label="VU" mode="vu" width={92} height={54} tint="amber" />
            </div>
          </RackChassis>

          {/* L4: Blue-Grey 33609 Stereo Bus Compressor */}
          <RackChassis finish="gunmetal" heightClass="min-h-[66px]">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <HardwareKnob label="Low" value={m.lowGainDb} min={-12} max={12} step={0.5} defaultValue={0} capColor="blue" size={26} onChange={(v) => onUpdateMaster({ lowGainDb: v })} />
                <HardwareKnob label="Mid" value={m.midGainDb} min={-12} max={12} step={0.5} defaultValue={0} capColor="blue" size={26} onChange={(v) => onUpdateMaster({ midGainDb: v })} />
                <HardwareKnob label="High" value={m.highGainDb} min={-12} max={12} step={0.5} defaultValue={0} capColor="blue" size={26} onChange={(v) => onUpdateMaster({ highGainDb: v })} />
              </div>
              <span className="text-[8px] font-black text-rose-400 tracking-wider">NV-33609</span>
              <div className="flex items-center gap-1">
                <AnalogVuMeter level={vuMasterL} label="L" mode="vu" width={54} height={38} tint="cream" />
                <AnalogVuMeter level={vuMasterR} label="R" mode="vu" width={54} height={38} tint="cream" />
              </div>
            </div>
          </RackChassis>

          {/* L5: TG-12413 Red-Knob Mastering Limiter */}
          <RackChassis finish="charcoal" heightClass="min-h-[64px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <AnalogVuMeter level={grMaster} label="GR L" mode="gr" width={54} height={36} tint="cream" />
                <AnalogVuMeter level={grTrack} label="GR R" mode="gr" width={54} height={36} tint="cream" />
              </div>
              <span className="text-[8px] font-mono font-bold text-amber-300">TG-12413</span>
              <div className="flex items-center gap-2">
                <HardwareKnob label="Hold" value={m.limiterCeilingDb} min={-6} max={0} step={0.1} defaultValue={-0.3} capColor="red" size={28} onChange={(v) => onUpdateMaster({ limiterCeilingDb: v })} />
                <HardwareKnob label="Out" value={m.masterGainDb} min={-24} max={6} step={0.5} defaultValue={0} capColor="red" size={28} onChange={(v) => onUpdateMaster({ masterGainDb: v })} />
              </div>
            </div>
          </RackChassis>

          {/* L6: Silver Teal-Knob Tube EQ */}
          <RackChassis finish="silver" heightClass="min-h-[68px]" bypassed={d.eqBypass}>
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[7.5px] font-black text-teal-900 leading-tight w-12">TUBE EQ</span>
              <HardwareKnob label="HPF" value={d.hpfFreq} min={20} max={400} step={5} defaultValue={30} capColor="cyan" size={26} lightPanel onChange={(v) => onUpdateDsp({ hpfFreq: v })} />
              <HardwareKnob label="Low" value={d.eqLowGain} min={-12} max={12} step={0.5} defaultValue={0} capColor="cyan" size={26} lightPanel onChange={(v) => onUpdateDsp({ eqLowGain: v })} />
              <HardwareKnob label="Mid1" value={d.eqMid1Gain} min={-12} max={12} step={0.5} defaultValue={0} capColor="cyan" size={26} lightPanel onChange={(v) => onUpdateDsp({ eqMid1Gain: v })} />
              <HardwareKnob label="Mid2" value={d.eqMid2Gain} min={-12} max={12} step={0.5} defaultValue={0} capColor="cyan" size={26} lightPanel onChange={(v) => onUpdateDsp({ eqMid2Gain: v })} />
              <HardwareKnob label="High" value={d.eqHighGain} min={-12} max={12} step={0.5} defaultValue={0} capColor="cyan" size={26} lightPanel onChange={(v) => onUpdateDsp({ eqHighGain: v })} />
            </div>
          </RackChassis>

          {/* L7: Twin Warm Orange VU Silver Compressor */}
          <RackChassis finish="silver" heightClass="min-h-[72px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <HardwareKnob label="Thr" value={d.compThreshold} min={-40} max={0} step={0.5} defaultValue={-18} capColor="black" size={26} lightPanel onChange={(v) => onUpdateDsp({ compThreshold: v })} />
                <HardwareKnob label="Rat" value={d.compRatio} min={1} max={20} step={0.5} defaultValue={3} capColor="black" size={26} lightPanel onChange={(v) => onUpdateDsp({ compRatio: v })} />
              </div>
              <div className="flex items-center gap-1.5">
                <AnalogVuMeter level={vuMasterL} label="CH 1" mode="vu" width={72} height={44} tint="amber" />
                <AnalogVuMeter level={vuMasterR} label="CH 2" mode="vu" width={72} height={44} tint="amber" />
              </div>
              <HardwareKnob label="Out" value={m.masterGainDb} min={-24} max={6} step={0.5} defaultValue={0} capColor="black" size={26} lightPanel onChange={(v) => onUpdateMaster({ masterGainDb: v })} />
            </div>
          </RackChassis>

          {/* L8: Silver 1176 Silverface Peak Limiter */}
          <RackChassis finish="silver" heightClass="min-h-[68px]">
            <div className="flex items-center justify-between gap-2">
              <HardwareKnob label="Input" value={d.inputGainDb} min={-18} max={18} step={0.5} defaultValue={0} capColor="black" size={30} lightPanel onChange={(v) => onUpdateDsp({ inputGainDb: v })} />
              <HardwareKnob label="Output" value={d.volumeDb} min={-24} max={6} step={0.5} defaultValue={0} capColor="black" size={30} lightPanel onChange={(v) => onUpdateDsp({ volumeDb: v })} />
              <span className="text-[8px] font-black text-sky-900">UA-76 REV A</span>
              <AnalogVuMeter level={grTrack} label="GR" mode="gr" width={80} height={44} tint="amber" />
            </div>
          </RackChassis>

          {/* L9 & L10: TWO Stacked Blackface 1176LN Peak Limiters */}
          {[1, 2].map((u) => (
            <RackChassis key={`1176-${u}`} finish="obsidian" heightClass="min-h-[68px]">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-[54px]">
                  <div className="text-[8px] font-black text-zinc-200">1176LN</div>
                  <div className="text-[6px] text-zinc-500">UNIT {u}</div>
                </div>
                <HardwareKnob
                  label="Input"
                  value={u === 1 ? d.inputGainDb : m.lowGainDb}
                  min={-18}
                  max={18}
                  step={0.5}
                  defaultValue={0}
                  capColor="black"
                  size={28}
                  onChange={(v) => (u === 1 ? onUpdateDsp({ inputGainDb: v }) : onUpdateMaster({ lowGainDb: v }))}
                />
                <HardwareKnob
                  label="Output"
                  value={u === 1 ? d.volumeDb : m.masterGainDb}
                  min={-24}
                  max={6}
                  step={0.5}
                  defaultValue={0}
                  capColor="black"
                  size={28}
                  onChange={(v) => (u === 1 ? onUpdateDsp({ volumeDb: v }) : onUpdateMaster({ masterGainDb: v }))}
                />
                <div className="hidden sm:flex gap-1">
                  {['4', '8', '12', '20'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => (u === 1 ? onUpdateDsp({ compRatio: Number(r), compEnabled: true }) : onUpdateMaster({ compRatio: Number(r), compEnabled: true }))}
                      className={`px-1 py-1 text-[7px] font-bold rounded-[1px] cursor-pointer ${
                        Math.round(u === 1 ? d.compRatio : m.compRatio) === Number(r)
                          ? 'bg-zinc-200 text-black'
                          : 'bg-[#2a2c34] text-zinc-300'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <AnalogVuMeter level={u === 1 ? grTrack : grMaster} label="VU" mode="gr" width={74} height={42} tint="amber" />
              </div>
            </RackChassis>
          ))}

          {/* L11–L14: FOUR Stacked Empirical Distressor EL8 Units (Iconic Cream Knobs!) */}
          {[1, 2, 3, 4].map((idx) => (
            <RackChassis key={`el8-${idx}`} finish="obsidian" heightClass="min-h-[54px]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-[110px]">
                  <span className="text-[8.5px] font-black italic text-zinc-100">Distressor</span>
                  <LedLadderMeter
                    value={idx % 2 === 1 ? grTrack : grMaster}
                    count={8}
                    mode="gr"
                  />
                </div>
                <div className="flex items-center gap-2.5 sm:gap-3.5">
                  <HardwareKnob label="Input" value={d.satDrive} min={0} max={1} step={0.02} defaultValue={0.08} capColor="cream" size={24} onChange={(v) => onUpdateDsp({ satDrive: v })} />
                  <HardwareKnob label="Attack" value={d.compAttack * 1000} min={1} max={200} step={1} defaultValue={12} capColor="cream" size={24} onChange={(v) => onUpdateDsp({ compAttack: v / 1000 })} />
                  <HardwareKnob label="Release" value={d.compRelease * 1000} min={20} max={1000} step={10} defaultValue={140} capColor="cream" size={24} onChange={(v) => onUpdateDsp({ compRelease: v / 1000 })} />
                  <HardwareKnob label="Output" value={d.inputGainDb} min={-18} max={18} step={0.5} defaultValue={0} capColor="cream" size={24} onChange={(v) => onUpdateDsp({ inputGainDb: v })} />
                </div>
              </div>
            </RackChassis>
          ))}

          {/* L15: Bottom Dual LA-3A & 160 VU Pair */}
          <RackChassis finish="obsidian" heightClass="min-h-[64px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <AnalogVuMeter level={vuMasterL} label="160 L" mode="vu" width={68} height={40} tint="amber" />
                <HardwareKnob label="Thr" value={m.compThresholdDb} min={-40} max={0} step={0.5} defaultValue={-16} capColor="cream" size={26} onChange={(v) => onUpdateMaster({ compThresholdDb: v })} />
              </div>
              <span className="text-[7px] font-bold text-amber-300">DUAL 160 VU</span>
              <div className="flex items-center gap-1.5">
                <HardwareKnob label="Gain" value={m.masterGainDb} min={-24} max={6} step={0.5} defaultValue={0} capColor="cream" size={26} onChange={(v) => onUpdateMaster({ masterGainDb: v })} />
                <AnalogVuMeter level={vuMasterR} label="160 R" mode="vu" width={68} height={40} tint="amber" />
              </div>
            </div>
          </RackChassis>
        </div>

        {/* ================= RIGHT COLUMN (12 Authentic Units) ================= */}
        <div className="flex flex-col gap-[2px]">
          {/* R1: Silver Tape Meter Bridge */}
          <RackChassis finish="silver" heightClass="min-h-[68px]">
            <div className="flex items-center justify-around gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[8px] font-black text-zinc-700">A</span>
                <AnalogVuMeter level={vuMasterL} label="TAPE L" mode="vu" width={88} height={44} tint="cream" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[8px] font-black text-zinc-700">B</span>
                <AnalogVuMeter level={vuMasterR} label="TAPE R" mode="vu" width={88} height={44} tint="cream" />
              </div>
            </div>
          </RackChassis>

          {/* R2: Silver Dual Mic Preamp Strip */}
          <RackChassis finish="silver" heightClass="min-h-[58px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[8px] font-bold text-zinc-800">DUAL PRE</span>
              <HardwareKnob label="Ch1" value={d.inputGainDb} min={-18} max={18} step={0.5} defaultValue={0} capColor="black" size={24} lightPanel onChange={(v) => onUpdateDsp({ inputGainDb: v })} />
              <HardwareKnob label="HPF" value={d.hpfFreq} min={20} max={400} step={5} defaultValue={30} capColor="black" size={24} lightPanel onChange={(v) => onUpdateDsp({ hpfFreq: v })} />
              <HardwareKnob label="Ch2" value={m.masterGainDb} min={-24} max={6} step={0.5} defaultValue={0} capColor="black" size={24} lightPanel onChange={(v) => onUpdateMaster({ masterGainDb: v })} />
              <HardwareKnob label="Width" value={m.stereoWidth} min={0} max={2} step={0.05} defaultValue={1} capColor="black" size={24} lightPanel onChange={(v) => onUpdateMaster({ stereoWidth: v })} />
            </div>
          </RackChassis>

          {/* R3: Red-Knob Tube Channel Strip */}
          <RackChassis finish="obsidian" heightClass="min-h-[60px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[8px] font-black text-rose-400">THERM-TUBE</span>
              <HardwareKnob label="Drive" value={d.satDrive} min={0} max={1} step={0.02} defaultValue={0.08} capColor="red" size={26} onChange={(v) => onUpdateDsp({ satDrive: v })} />
              <HardwareKnob label="Tape" value={m.saturationDrive} min={0} max={1} step={0.02} defaultValue={0.12} capColor="red" size={26} onChange={(v) => onUpdateMaster({ saturationDrive: v })} />
              <HardwareKnob label="Air" value={d.eqHighGain} min={-12} max={12} step={0.5} defaultValue={0} capColor="black" size={26} onChange={(v) => onUpdateDsp({ eqHighGain: v })} />
              <JewelButton label="TUBE" active={d.satDrive > 0.05} color="green" onClick={() => onUpdateDsp({ satDrive: d.satDrive > 0.05 ? 0 : 0.38 })} />
            </div>
          </RackChassis>

          {/* R4: M-1 4-Channel Studio Meter Preamp */}
          <RackChassis finish="charcoal" heightClass="min-h-[60px]">
            <div className="flex items-center justify-between gap-2">
              {['A', 'B', 'C', 'D'].map((ch, i) => (
                <div key={ch} className="flex items-center gap-1.5 flex-1 bg-black/30 rounded px-1.5 py-1 border border-white/10">
                  <span className="text-[8px] font-black text-amber-300">{ch}</span>
                  <LedLadderMeter value={Math.min(1, vuTrack * (0.65 + i * 0.12))} count={5} mode="signal" />
                </div>
              ))}
              <span className="text-[9px] font-mono font-bold text-zinc-200">M-1</span>
            </div>
          </RackChassis>

          {/* R5: Black Dual Parametric Mastering EQ */}
          <RackChassis finish="obsidian" heightClass="min-h-[68px]" bypassed={d.eqBypass}>
            <div className="flex items-center justify-between gap-1.5">
              <HardwareKnob label="Low" value={d.eqLowGain} min={-12} max={12} step={0.5} defaultValue={0} capColor="black" size={26} onChange={(v) => onUpdateDsp({ eqLowGain: v })} />
              <HardwareKnob label="Mid1 Hz" value={d.eqMid1Freq} min={200} max={2000} step={20} defaultValue={450} capColor="black" size={24} onChange={(v) => onUpdateDsp({ eqMid1Freq: v })} />
              <HardwareKnob label="Mid1" value={d.eqMid1Gain} min={-12} max={12} step={0.5} defaultValue={0} capColor="black" size={26} onChange={(v) => onUpdateDsp({ eqMid1Gain: v })} />
              <HardwareKnob label="Mid2 Hz" value={d.eqMid2Freq} min={1200} max={8000} step={50} defaultValue={2800} capColor="black" size={24} onChange={(v) => onUpdateDsp({ eqMid2Freq: v })} />
              <HardwareKnob label="Mid2" value={d.eqMid2Gain} min={-12} max={12} step={0.5} defaultValue={0} capColor="black" size={26} onChange={(v) => onUpdateDsp({ eqMid2Gain: v })} />
              <HardwareKnob label="High" value={d.eqHighGain} min={-12} max={12} step={0.5} defaultValue={0} capColor="black" size={26} onChange={(v) => onUpdateDsp({ eqHighGain: v })} />
            </div>
          </RackChassis>

          {/* R6: Dark Slate Filter / Pultec Unit */}
          <RackChassis finish="gunmetal" heightClass="min-h-[72px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[7.5px] font-bold uppercase text-zinc-300 w-12">FILTER</span>
              <HardwareKnob label="Low Cut" value={d.hpfFreq} min={20} max={400} step={5} defaultValue={30} capColor="black" size={32} unit="Hz" onChange={(v) => onUpdateDsp({ hpfFreq: v })} />
              <HardwareKnob label="Width" value={m.stereoWidth} min={0} max={2} step={0.05} defaultValue={1} capColor="black" size={32} onChange={(v) => onUpdateMaster({ stereoWidth: v })} />
              <HardwareKnob label="High Cut" value={d.lpfFreq} min={1200} max={20000} step={200} defaultValue={19500} capColor="black" size={32} formatValue={(v) => `${(v / 1000).toFixed(1)}k`} onChange={(v) => onUpdateDsp({ lpfFreq: v })} />
            </div>
          </RackChassis>

          {/* R7: Brushed Silver Dual Tube EQ */}
          <RackChassis finish="silver" heightClass="min-h-[60px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[7.5px] font-black text-zinc-800">DUAL EQ</span>
              <HardwareKnob label="M-Low" value={m.lowGainDb} min={-12} max={12} step={0.5} defaultValue={0} capColor="black" size={26} lightPanel onChange={(v) => onUpdateMaster({ lowGainDb: v })} />
              <HardwareKnob label="M-Mid" value={m.midGainDb} min={-12} max={12} step={0.5} defaultValue={0} capColor="black" size={26} lightPanel onChange={(v) => onUpdateMaster({ midGainDb: v })} />
              <HardwareKnob label="M-High" value={m.highGainDb} min={-12} max={12} step={0.5} defaultValue={0} capColor="black" size={26} lightPanel onChange={(v) => onUpdateMaster({ highGainDb: v })} />
              <JewelButton label="IN" active={!m.bypassMastering} color="red" lightPanel onClick={() => onUpdateMaster({ bypassMastering: !m.bypassMastering })} />
            </div>
          </RackChassis>

          {/* R8: M7 Digital Stereo Hall Reverb (Glowing RED LED display!) */}
          <RackChassis finish="obsidian" heightClass="min-h-[66px]">
            <div className="flex items-center justify-between gap-2">
              <div className="px-2.5 py-1.5 rounded-[2px] bg-[#160508] border border-red-900/60 font-mono text-[9.5px] font-bold text-rose-400 tracking-wider min-w-[145px] shadow-inner">
                M7 · {m.reverbPreset.replace('_', ' ').toUpperCase()}
              </div>
              <div className="flex flex-wrap gap-1">
                {(['grand_hall', 'studio_room', 'vintage_plate', 'concert_hall'] as ReverbPreset[]).map((rp) => (
                  <button
                    key={rp}
                    type="button"
                    onClick={() => setReverb(rp)}
                    className={`px-1.5 py-0.5 text-[7px] font-bold rounded-[2px] cursor-pointer ${
                      m.reverbPreset === rp ? 'bg-rose-500 text-white' : 'bg-[#262832] text-zinc-300'
                    }`}
                  >
                    {rp === 'grand_hall' ? 'HALL' : rp === 'studio_room' ? 'ROOM' : rp === 'vintage_plate' ? 'PLATE' : 'ARENA'}
                  </button>
                ))}
              </div>
              <HardwareKnob label="Mix" value={m.reverbMix} min={0} max={1} step={0.02} defaultValue={0.24} capColor="silver" size={28} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => onUpdateMaster({ reverbMix: v })} />
            </div>
          </RackChassis>

          {/* R9 & R10: PCM-42 & PCM-41 Iconic Blue Digital Delay Stack */}
          <RackChassis finish="cobalt" heightClass="min-h-[62px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] font-black text-white">PCM-42</span>
              <span className="px-2 py-0.5 bg-black/75 border border-cyan-400/40 font-mono text-[10px] font-bold text-red-500 rounded-[2px]">
                {Math.round(m.delayTimeMs)} ms
              </span>
              <HardwareKnob label="Time" value={m.delayTimeMs} min={40} max={1200} step={5} defaultValue={375} capColor="red" size={26} onChange={(v) => onUpdateMaster({ delayTimeMs: v })} />
              <HardwareKnob label="Fdbk" value={m.delayFeedback} min={0} max={0.85} step={0.02} defaultValue={0.34} capColor="blue" size={26} onChange={(v) => onUpdateMaster({ delayFeedback: v })} />
              <HardwareKnob label="Send" value={d.sendDelay} min={0} max={1} step={0.02} defaultValue={0.08} capColor="black" size={26} onChange={(v) => onUpdateDsp({ sendDelay: v })} />
            </div>
          </RackChassis>

          <RackChassis finish="obsidian" heightClass="min-h-[58px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] font-black text-sky-400">PCM-41</span>
              <HardwareKnob label="Rate" value={m.chorusRateHz} min={0.1} max={6} step={0.05} defaultValue={1.15} capColor="blue" size={24} unit="Hz" onChange={(v) => onUpdateMaster({ chorusRateHz: v })} />
              <HardwareKnob label="Depth" value={m.chorusDepth} min={0} max={1} step={0.02} defaultValue={0.3} capColor="red" size={24} onChange={(v) => onUpdateMaster({ chorusDepth: v })} />
              <HardwareKnob label="Send" value={d.sendChorus} min={0} max={1} step={0.02} defaultValue={0.04} capColor="silver" size={24} onChange={(v) => onUpdateDsp({ sendChorus: v })} />
              <HardwareKnob label="Return" value={m.chorusMix} min={0} max={1} step={0.02} defaultValue={0.12} capColor="silver" size={24} onChange={(v) => onUpdateMaster({ chorusMix: v })} />
            </div>
          </RackChassis>

          {/* R11: BX-5 Vintage Spring Reverb */}
          <RackChassis finish="obsidian" heightClass="min-h-[70px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="px-2 py-1 rounded bg-[#0c0d10] border border-white/15 font-mono text-[8px] text-zinc-300">
                  SPRING
                </div>
                <JewelButton label="BX-5" active={m.reverbPreset === 'spring'} color="amber" onClick={() => setReverb('spring')} />
              </div>
              <HardwareKnob label="Send" value={d.sendReverb} min={0} max={1} step={0.02} defaultValue={0.16} capColor="gold" size={26} onChange={(v) => onUpdateDsp({ sendReverb: v })} />
              <HardwareKnob label="Return" value={m.reverbMix} min={0} max={1} step={0.02} defaultValue={0.24} capColor="blue" size={26} onChange={(v) => onUpdateMaster({ reverbMix: v })} />
              <span className="text-sm font-black text-zinc-200 tracking-wider">BX 5</span>
            </div>
          </RackChassis>

          {/* R12: H-949 Harmonizer */}
          <RackChassis finish="charcoal" heightClass="min-h-[68px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[8px] font-black tracking-wider text-zinc-200">H-949</span>
              <HardwareKnob label="Chorus" value={m.chorusMix} min={0} max={1} step={0.02} defaultValue={0.12} capColor="black" size={26} onChange={(v) => onUpdateMaster({ chorusMix: v })} />
              <AnalogVuMeter level={vuTrack} label="MOD" mode="vu" width={72} height={42} tint="cream" />
              <HardwareKnob label="Delay" value={m.delayMix} min={0} max={1} step={0.02} defaultValue={0.16} capColor="black" size={26} onChange={(v) => onUpdateMaster({ delayMix: v })} />
            </div>
          </RackChassis>

          {/* R13: Retro Olive FilterFactory */}
          <RackChassis finish="teal" heightClass="min-h-[62px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[8px] font-black italic text-emerald-200">FILTER FX</span>
              <HardwareKnob label="HPF" value={d.hpfFreq} min={20} max={400} step={5} defaultValue={30} capColor="green" size={24} onChange={(v) => onUpdateDsp({ hpfFreq: v })} />
              <HardwareKnob label="LPF" value={d.lpfFreq} min={1200} max={20000} step={200} defaultValue={19500} capColor="green" size={24} formatValue={(v) => `${(v / 1000).toFixed(1)}k`} onChange={(v) => onUpdateDsp({ lpfFreq: v })} />
              <HardwareKnob label="Width" value={m.stereoWidth} min={0} max={2} step={0.05} defaultValue={1} capColor="cream" size={24} onChange={(v) => onUpdateMaster({ stereoWidth: v })} />
              <JewelButton label="ON" active={!d.eqBypass} color="red" onClick={() => onUpdateDsp({ eqBypass: !d.eqBypass })} />
            </div>
          </RackChassis>

          {/* R14: SansAmp PSA-1 Yellow Badge Analog Amp Simulator */}
          <RackChassis finish="silver" heightClass="min-h-[64px]">
            <div className="flex items-center justify-between gap-2">
              <HardwareKnob label="Pre" value={d.satDrive} min={0} max={1} step={0.02} defaultValue={0.08} capColor="black" size={24} lightPanel onChange={(v) => onUpdateDsp({ satDrive: v })} />
              <HardwareKnob label="Low" value={d.eqLowGain} min={-12} max={12} step={0.5} defaultValue={0} capColor="black" size={24} lightPanel onChange={(v) => onUpdateDsp({ eqLowGain: v })} />
              <HardwareKnob label="High" value={d.eqHighGain} min={-12} max={12} step={0.5} defaultValue={0} capColor="black" size={24} lightPanel onChange={(v) => onUpdateDsp({ eqHighGain: v })} />
              <HardwareKnob label="Tape" value={m.saturationDrive} min={0} max={1} step={0.02} defaultValue={0.12} capColor="black" size={24} lightPanel onChange={(v) => onUpdateMaster({ saturationDrive: v })} />
              <div className="px-2 py-1 rounded-[2px] bg-yellow-400 border border-black text-[9px] font-black italic text-black tracking-tight">
                BPA-AMP
              </div>
            </div>
          </RackChassis>
        </div>
      </div>
    </div>
  );
};
