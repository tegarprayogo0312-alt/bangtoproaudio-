import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Lock,
  Radio,
  RotateCcw,
  Save,
  Shield,
  Sliders,
  Unlock,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import type { LiveSoundDSP, MeterLevels } from '../../types/daw';
import { DEFAULT_LIVE_SOUND_DSP, LIVE_SOUND_PRESETS } from '../../audio/presets';
import { audioEngine } from '../../audio/engine';
import { RotaryKnob } from '../StudioControls';
import DLMS_PHOTO from '../../assets/images/dlms_rack_unit_1798255629789.jpg';

type DlmsPage = 'X-OVER' | 'PEQ' | 'DELAY' | 'LIMITER' | 'MATRIX' | 'PRESET' | 'SYSTEM';

interface SavedUserPreset {
  slot: number; // 1..4
  name: string;
  savedAt: string;
  config: Partial<LiveSoundDSP>;
}

interface InteractiveDlmsUnitProps {
  live: LiveSoundDSP;
  masterMeters: MeterLevels;
  onUpdateLive: (patch: Partial<LiveSoundDSP>) => void;
  onApplyPreset: (name: string) => void;
}

const USER_PRESETS_KEY = 'bpa_dlms_user_presets_v1';

const DLMS_PAGES: { id: DlmsPage; label: string; short: string }[] = [
  { id: 'X-OVER', label: '1. X-OVER', short: 'X-OVER' },
  { id: 'PEQ', label: '2. PEQ 6-BAND', short: 'PEQ 6B' },
  { id: 'DELAY', label: '3. DELAY / PHASE', short: 'DELAY' },
  { id: 'LIMITER', label: '4. LIMITER', short: 'LIMIT' },
  { id: 'MATRIX', label: '5. MATRIX 4×6', short: 'MATRIX' },
  { id: 'PRESET', label: '6. PRESET / SAVE', short: 'PRESET' },
  { id: 'SYSTEM', label: '7. SYSTEM / RTA', short: 'SYS/RTA' },
];

const SLOPES: ('LR-24' | 'BW-24' | 'LR-12' | 'BES-18')[] = ['LR-24', 'BW-24', 'LR-12', 'BES-18'];
const MODES: ('2-way' | '3-way' | '4-way')[] = ['2-way', '3-way', '4-way'];
const INPUT_LABELS = ['IN A (Main L)', 'IN B (Main R)', 'IN C (Sub Aux)', 'IN D (Stage Mon)'];
const OUTPUT_SHORT = ['OUT1 SUB', 'OUT2 LOW', 'OUT3 MID', 'OUT4 HI', 'OUT5 FILL', 'OUT6 MON'];

function loadUserPresets(): SavedUserPreset[] {
  try {
    const raw = localStorage.getItem(USER_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUserPresets(list: SavedUserPreset[]) {
  try {
    localStorage.setItem(USER_PRESETS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function freqToLogX(freq: number, width: number): number {
  const minLog = Math.log10(20);
  const maxLog = Math.log10(20000);
  const ratio = (Math.log10(clamp(freq, 20, 20000)) - minLog) / (maxLog - minLog);
  return ratio * width;
}

export const InteractiveDlmsUnit: React.FC<InteractiveDlmsUnitProps> = ({
  live,
  masterMeters,
  onUpdateLive,
  onApplyPreset,
}) => {
  const unitPower = live.dlmsUnitPower ?? true;
  const panelLocked = live.dlmsPanelLocked ?? false;
  const filterSlope = live.dlmsFilterSlope ?? 'LR-24';
  const peqEnabled = live.dlmsPeqEnabled ?? true;
  const peqBands = live.dlmsPeqBands ?? DEFAULT_LIVE_SOUND_DSP.dlmsPeqBands!;
  const matrix = live.dlmsMatrix ?? DEFAULT_LIVE_SOUND_DSP.dlmsMatrix!;
  const limAttack = live.dlmsLimiterAttackMs ?? 4;
  const limRelease = live.dlmsLimiterReleaseMs ?? 140;
  const limRatio = live.dlmsLimiterRatio ?? 16;
  const phaseDeg = live.dlmsPhaseDeg ?? 0;
  const ampLimiterOn = live.ampLimiterOn ?? true;

  const [activePage, setActivePage] = useState<DlmsPage>('X-OVER');
  const [paramIdx, setParamIdx] = useState<number>(0);
  const [selectedPeqBand, setSelectedPeqBand] = useState<number>(0);
  const [selectedPresetIdx, setSelectedPresetIdx] = useState<number>(0);
  const [selectedUserSlot, setSelectedUserSlot] = useState<number>(1);
  const [userPresets, setUserPresets] = useState<SavedUserPreset[]>(() => loadUserPresets());
  const [encoderAngle, setEncoderAngle] = useState<number>(0);
  const [lcdNotice, setLcdNotice] = useState<string | null>(null);
  const [pinkNoiseOn, setPinkNoiseOn] = useState<boolean>(false);
  const [testToneOn, setTestToneOn] = useState<boolean>(false);
  const [limiterGrDb, setLimiterGrDb] = useState<number>(0);
  const [rtaBars, setRtaBars] = useState<number[]>(() => Array(16).fill(0.08));

  const dragRef = useRef<{ startY: number; accum: number; moved: boolean } | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const flashLcd = (msg: string) => {
    setLcdNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setLcdNotice(null), 1600);
  };

  // Cleanup test generators & timers on unmount
  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      audioEngine.togglePinkNoise(false);
      audioEngine.toggleTestTone(false);
    };
  }, []);

  // Poll live Limiter Gain Reduction & 16-band RTA when unit is powered ON
  useEffect(() => {
    if (!unitPower) {
      setLimiterGrDb(0);
      setRtaBars(Array(16).fill(0));
      return;
    }
    let rafId = 0;
    let lastTs = 0;
    const tick = (ts: number) => {
      if (ts - lastTs >= 65) {
        lastTs = ts;
        setLimiterGrDb(audioEngine.getLiveLimiterReduction());
        const spec = audioEngine.getSpectrumData();
        if (spec && spec.length >= 32) {
          const bars: number[] = [];
          for (let i = 0; i < 16; i++) {
            const startBin = Math.floor(Math.pow(i / 16, 1.8) * (spec.length * 0.72));
            const endBin = Math.max(startBin + 1, Math.floor(Math.pow((i + 1) / 16, 1.8) * (spec.length * 0.72)));
            let sum = 0;
            for (let b = startBin; b < endBin && b < spec.length; b++) sum += spec[b];
            const avg = sum / Math.max(1, endBin - startBin);
            bars.push(clamp(avg / 235, 0.04, 1));
          }
          setRtaBars(bars);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [unitPower]);

  // Turn off calibration signals automatically if unit power is switched OFF
  useEffect(() => {
    if (!unitPower) {
      if (pinkNoiseOn) {
        audioEngine.togglePinkNoise(false);
        setPinkNoiseOn(false);
      }
      if (testToneOn) {
        audioEngine.toggleTestTone(false);
        setTestToneOn(false);
      }
    }
  }, [unitPower, pinkNoiseOn, testToneOn]);

  const handleTogglePinkNoise = () => {
    if (!unitPower) return;
    if (!pinkNoiseOn && testToneOn) {
      audioEngine.toggleTestTone(false);
      setTestToneOn(false);
    }
    const next = !pinkNoiseOn;
    audioEngine.togglePinkNoise(next);
    setPinkNoiseOn(next);
    flashLcd(next ? 'PINK NOISE: ON (-14dB)' : 'PINK NOISE: OFF');
  };

  const handleToggleTestTone = () => {
    if (!unitPower) return;
    if (!testToneOn && pinkNoiseOn) {
      audioEngine.togglePinkNoise(false);
      setPinkNoiseOn(false);
    }
    const next = !testToneOn;
    audioEngine.toggleTestTone(next, 1000);
    setTestToneOn(next);
    flashLcd(next ? '1kHz SINE TONE: ON' : '1kHz SINE TONE: OFF');
  };

  const updatePeqBand = (index: number, patch: Partial<{ freq: number; gain: number; q: number }>) => {
    if (panelLocked) {
      flashLcd('PANEL LOCKED!');
      return;
    }
    const next = peqBands.map((b, i) => (i === index ? { ...b, ...patch } : b));
    onUpdateLive({ dlmsPeqBands: next });
  };

  const toggleMatrixCell = (inIdx: number, outIdx: number) => {
    if (panelLocked || !unitPower) {
      if (panelLocked) flashLcd('PANEL LOCKED!');
      return;
    }
    const next = matrix.map((row, r) =>
      r === inIdx ? row.map((val, c) => (c === outIdx ? !val : val)) : [...row],
    );
    onUpdateLive({ dlmsMatrix: next });
  };

  const handleSaveUserSlot = (slotNum = selectedUserSlot) => {
    if (!unitPower) return;
    const entry: SavedUserPreset = {
      slot: slotNum,
      name: `USER U${slotNum} (${live.crossoverMode.toUpperCase()} ${live.subFreq}Hz)`,
      savedAt: new Date().toLocaleTimeString(),
      config: {
        crossoverMode: live.crossoverMode,
        subFreq: live.subFreq,
        lowMidFreq: live.lowMidFreq,
        midHighFreq: live.midHighFreq,
        subGainDb: live.subGainDb,
        lowGainDb: live.lowGainDb,
        midGainDb: live.midGainDb,
        highGainDb: live.highGainDb,
        dlmsOut5GainDb: live.dlmsOut5GainDb ?? 0,
        dlmsOut6GainDb: live.dlmsOut6GainDb ?? -1.5,
        subDelayMs: live.subDelayMs,
        lowDelayMs: live.lowDelayMs,
        midDelayMs: live.midDelayMs,
        highDelayMs: live.highDelayMs,
        dlmsOut5DelayMs: live.dlmsOut5DelayMs ?? 0.8,
        dlmsOut6DelayMs: live.dlmsOut6DelayMs ?? 0,
        subPolarityInvert: live.subPolarityInvert,
        limiterThresholdDb: live.limiterThresholdDb,
        dlmsFilterSlope: filterSlope,
        dlmsPeqEnabled: peqEnabled,
        dlmsPeqBands: peqBands.map((b) => ({ ...b })),
        dlmsMatrix: matrix.map((r) => [...r]),
        dlmsLimiterAttackMs: limAttack,
        dlmsLimiterReleaseMs: limRelease,
        dlmsLimiterRatio: limRatio,
        dlmsPhaseDeg: phaseDeg,
      },
    };
    const next = [...userPresets.filter((u) => u.slot !== slotNum), entry].sort((a, b) => a.slot - b.slot);
    setUserPresets(next);
    saveUserPresets(next);
    flashLcd(`SAVED TO MEMORY U${slotNum}`);
  };

  const handleRecallUserSlot = (slotNum: number) => {
    if (!unitPower) return;
    const found = userPresets.find((u) => u.slot === slotNum);
    if (!found) {
      flashLcd(`SLOT U${slotNum} EMPTY`);
      return;
    }
    onUpdateLive({ ...found.config, fohPreset: found.name });
    flashLcd(`RECALLED U${slotNum}`);
  };

  const handleResetDlms = () => {
    if (panelLocked || !unitPower) return;
    onUpdateLive({
      crossoverMode: DEFAULT_LIVE_SOUND_DSP.crossoverMode,
      subFreq: DEFAULT_LIVE_SOUND_DSP.subFreq,
      lowMidFreq: DEFAULT_LIVE_SOUND_DSP.lowMidFreq,
      midHighFreq: DEFAULT_LIVE_SOUND_DSP.midHighFreq,
      dlmsFilterSlope: 'LR-24',
      dlmsPeqEnabled: true,
      dlmsPeqBands: DEFAULT_LIVE_SOUND_DSP.dlmsPeqBands!.map((b) => ({ ...b })),
      dlmsMatrix: DEFAULT_LIVE_SOUND_DSP.dlmsMatrix!.map((r) => [...r]),
      subDelayMs: 0,
      lowDelayMs: 0,
      midDelayMs: 0,
      highDelayMs: 0,
      dlmsOut5DelayMs: 0,
      dlmsOut6DelayMs: 0,
      subPolarityInvert: false,
      dlmsPhaseDeg: 0,
      limiterThresholdDb: -1.5,
      dlmsLimiterAttackMs: 4,
      dlmsLimiterReleaseMs: 140,
      dlmsLimiterRatio: 16,
    });
    flashLcd('DLMS FACTORY FLAT');
  };

  // Number of rotary-editable parameters on each page
  const pageParamCount: Record<DlmsPage, number> = {
    'X-OVER': 5,
    PEQ: 5,
    DELAY: 8,
    LIMITER: 5,
    MATRIX: 2,
    PRESET: 2,
    SYSTEM: 3,
  };

  const stepEncoderDelta = (delta: number) => {
    if (!unitPower) return;
    setEncoderAngle((prev) => prev + delta * 18);
    if (panelLocked && activePage !== 'SYSTEM') {
      flashLcd('PANEL LOCKED!');
      return;
    }

    const p = paramIdx % pageParamCount[activePage];
    if (activePage === 'X-OVER') {
      if (p === 0) onUpdateLive({ subFreq: clamp(live.subFreq + delta * 2, 45, 160) });
      else if (p === 1) onUpdateLive({ lowMidFreq: clamp(live.lowMidFreq + delta * 5, 150, 500) });
      else if (p === 2) onUpdateLive({ midHighFreq: clamp(live.midHighFreq + delta * 50, 1200, 5500) });
      else if (p === 3) {
        const idx = SLOPES.indexOf(filterSlope);
        onUpdateLive({ dlmsFilterSlope: SLOPES[(idx + (delta > 0 ? 1 : -1) + SLOPES.length) % SLOPES.length] });
      } else {
        const idx = MODES.indexOf(live.crossoverMode);
        onUpdateLive({ crossoverMode: MODES[(idx + (delta > 0 ? 1 : -1) + MODES.length) % MODES.length] });
      }
    } else if (activePage === 'PEQ') {
      const band = peqBands[selectedPeqBand] ?? peqBands[0];
      if (p === 0) setSelectedPeqBand((prev) => (prev + (delta > 0 ? 1 : -1) + 6) % 6);
      else if (p === 1) {
        const step = band.freq < 250 ? 5 : band.freq < 1500 ? 25 : 100;
        updatePeqBand(selectedPeqBand, { freq: clamp(Math.round(band.freq + delta * step), 25, 18000) });
      } else if (p === 2) {
        updatePeqBand(selectedPeqBand, { gain: clamp(Number((band.gain + delta * 0.5).toFixed(1)), -12, 12) });
      } else if (p === 3) {
        updatePeqBand(selectedPeqBand, { q: clamp(Number((band.q + delta * 0.2).toFixed(1)), 0.4, 8) });
      } else {
        onUpdateLive({ dlmsPeqEnabled: !peqEnabled });
      }
    } else if (activePage === 'DELAY') {
      if (p === 0) onUpdateLive({ subDelayMs: clamp(Number((live.subDelayMs + delta * 0.2).toFixed(1)), 0, 25) });
      else if (p === 1) onUpdateLive({ lowDelayMs: clamp(Number((live.lowDelayMs + delta * 0.2).toFixed(1)), 0, 25) });
      else if (p === 2) onUpdateLive({ midDelayMs: clamp(Number((live.midDelayMs + delta * 0.2).toFixed(1)), 0, 25) });
      else if (p === 3) onUpdateLive({ highDelayMs: clamp(Number((live.highDelayMs + delta * 0.2).toFixed(1)), 0, 25) });
      else if (p === 4) onUpdateLive({ dlmsOut5DelayMs: clamp(Number(((live.dlmsOut5DelayMs ?? 0.8) + delta * 0.2).toFixed(1)), 0, 25) });
      else if (p === 5) onUpdateLive({ dlmsOut6DelayMs: clamp(Number(((live.dlmsOut6DelayMs ?? 0) + delta * 0.2).toFixed(1)), 0, 25) });
      else if (p === 6) onUpdateLive({ subPolarityInvert: !live.subPolarityInvert });
      else onUpdateLive({ dlmsPhaseDeg: clamp(phaseDeg + delta * 5, 0, 180) });
    } else if (activePage === 'LIMITER') {
      if (p === 0) onUpdateLive({ limiterThresholdDb: clamp(Number((live.limiterThresholdDb + delta * 0.5).toFixed(1)), -18, 0) });
      else if (p === 1) onUpdateLive({ dlmsLimiterRatio: clamp(limRatio + delta * 2, 2, 20) });
      else if (p === 2) onUpdateLive({ dlmsLimiterAttackMs: clamp(limAttack + delta * 1, 1, 50) });
      else if (p === 3) onUpdateLive({ dlmsLimiterReleaseMs: clamp(limRelease + delta * 10, 20, 600) });
      else onUpdateLive({ ampLimiterOn: !ampLimiterOn });
    } else if (activePage === 'PRESET') {
      if (p === 0) {
        const nextIdx = (selectedPresetIdx + (delta > 0 ? 1 : -1) + LIVE_SOUND_PRESETS.length) % LIVE_SOUND_PRESETS.length;
        setSelectedPresetIdx(nextIdx);
      } else {
        setSelectedUserSlot((prev) => ((prev - 1 + (delta > 0 ? 1 : -1) + 4) % 4) + 1);
      }
    } else if (activePage === 'SYSTEM') {
      if (p === 0) handleTogglePinkNoise();
      else if (p === 1) handleToggleTestTone();
      else onUpdateLive({ dlmsPanelLocked: !panelLocked });
    }
  };

  const handleEncoderPush = () => {
    if (!unitPower) return;
    if (activePage === 'PRESET' && paramIdx % 2 === 0) {
      const target = LIVE_SOUND_PRESETS[selectedPresetIdx];
      if (target) {
        onApplyPreset(target.name);
        flashLcd(`LOADED: ${target.name.toUpperCase().slice(0, 14)}`);
      }
      return;
    }
    setParamIdx((prev) => (prev + 1) % pageParamCount[activePage]);
  };

  // Encoder pointer drag + click handler
  const onEncoderPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startY: e.clientY, accum: 0, moved: false };
  };

  const onEncoderPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dy = dragRef.current.startY - e.clientY;
    dragRef.current.startY = e.clientY;
    dragRef.current.accum += dy;
    if (Math.abs(dragRef.current.accum) >= 9) {
      dragRef.current.moved = true;
      const steps = Math.trunc(dragRef.current.accum / 9);
      dragRef.current.accum -= steps * 9;
      stepEncoderDelta(steps);
    }
  };

  const onEncoderPointerUp = () => {
    if (dragRef.current && !dragRef.current.moved) {
      handleEncoderPush();
    }
    dragRef.current = null;
  };

  // Compute live 6-output meter energies for the 6 hardware LED ladders
  const outChannels = useMemo(() => {
    const computeLevel = (specIdx: number, gainDb: number, muted: boolean) => {
      if (!unitPower || muted) return 0;
      const rawDb = masterMeters.spectrumBands[specIdx] ?? -60;
      const norm = clamp((rawDb + 55) / 50, 0, 1);
      const gainScale = clamp(Math.pow(10, gainDb / 20), 0.1, 1.35);
      return clamp(norm * gainScale, 0, 1);
    };
    return [
      {
        idx: 0,
        label: 'OUT 1 SUB',
        muted: live.subMute,
        gain: live.subGainDb,
        delay: live.subDelayMs,
        level: computeLevel(0, live.subGainDb, live.subMute),
        ledLeft: 70.5,
        muteLeft: 70.0,
        onToggleMute: () => onUpdateLive({ subMute: !live.subMute }),
      },
      {
        idx: 1,
        label: 'OUT 2 LOW',
        muted: live.lowMute,
        gain: live.lowGainDb,
        delay: live.lowDelayMs,
        level: computeLevel(2, live.lowGainDb, live.lowMute),
        ledLeft: 74.0,
        muteLeft: 73.4,
        onToggleMute: () => onUpdateLive({ lowMute: !live.lowMute }),
      },
      {
        idx: 2,
        label: 'OUT 3 MID',
        muted: live.midMute,
        gain: live.midGainDb,
        delay: live.midDelayMs,
        level: computeLevel(4, live.midGainDb, live.midMute),
        ledLeft: 77.4,
        muteLeft: 76.8,
        onToggleMute: () => onUpdateLive({ midMute: !live.midMute }),
      },
      {
        idx: 3,
        label: 'OUT 4 HI',
        muted: live.highMute,
        gain: live.highGainDb,
        delay: live.highDelayMs,
        level: computeLevel(6, live.highGainDb, live.highMute),
        ledLeft: 80.8,
        muteLeft: 80.3,
        onToggleMute: () => onUpdateLive({ highMute: !live.highMute }),
      },
      {
        idx: 4,
        label: 'OUT 5 FILL',
        muted: Boolean(live.dlmsOut5Mute),
        gain: live.dlmsOut5GainDb ?? 0,
        delay: live.dlmsOut5DelayMs ?? 0.8,
        level: computeLevel(3, live.dlmsOut5GainDb ?? 0, Boolean(live.dlmsOut5Mute)),
        ledLeft: 84.2,
        muteLeft: 83.7,
        onToggleMute: () => onUpdateLive({ dlmsOut5Mute: !live.dlmsOut5Mute }),
      },
      {
        idx: 5,
        label: 'OUT 6 MON',
        muted: Boolean(live.dlmsOut6Mute),
        gain: live.dlmsOut6GainDb ?? -1.5,
        delay: live.dlmsOut6DelayMs ?? 0,
        level: computeLevel(5, live.dlmsOut6GainDb ?? -1.5, Boolean(live.dlmsOut6Mute)),
        ledLeft: 87.6,
        muteLeft: 87.1,
        onToggleMute: () => onUpdateLive({ dlmsOut6Mute: !live.dlmsOut6Mute }),
      },
    ];
  }, [unitPower, live, masterMeters.spectrumBands, onUpdateLive]);

  // SVG Crossover Curve Paths for the Cyan LCD
  const xoverSvgPaths = useMemo(() => {
    const W = 220;
    const H = 48;
    const xSub = freqToLogX(live.subFreq, W);
    const xLow = freqToLogX(live.lowMidFreq, W);
    const xMid = freqToLogX(live.midHighFreq, W);
    const slopeRoll = filterSlope === 'LR-12' ? 18 : filterSlope === 'BES-18' ? 13 : 9;

    const subPath = `M 2 ${H - 3} L 12 10 L ${Math.max(16, xSub - slopeRoll)} 10 Q ${xSub} 10 ${Math.min(W - 2, xSub + slopeRoll)} ${H - 2}`;
    const lowPath = `M ${Math.max(4, xSub - slopeRoll)} ${H - 2} Q ${xSub} 10 ${xSub + slopeRoll} 10 L ${Math.max(xSub + slopeRoll + 4, xLow - slopeRoll)} 10 Q ${xLow} 10 ${Math.min(W - 2, xLow + slopeRoll)} ${H - 2}`;
    const midPath = `M ${Math.max(4, xLow - slopeRoll)} ${H - 2} Q ${xLow} 10 ${xLow + slopeRoll} 10 L ${Math.max(xLow + slopeRoll + 4, xMid - slopeRoll)} 10 Q ${xMid} 10 ${Math.min(W - 2, xMid + slopeRoll)} ${H - 2}`;
    const highPath = `M ${Math.max(4, xMid - slopeRoll)} ${H - 2} Q ${xMid} 10 ${xMid + slopeRoll} 10 L ${W - 6} 10 L ${W - 2} 14`;

    return { W, H, subPath, lowPath, midPath, highPath, xSub, xLow, xMid };
  }, [live.subFreq, live.lowMidFreq, live.midHighFreq, filterSlope]);

  // SVG Combined 6-Band PEQ Curve for the Cyan LCD
  const peqSvgPath = useMemo(() => {
    const W = 220;
    const H = 46;
    const midY = H / 2;
    const pts: string[] = [];
    for (let i = 0; i <= 44; i++) {
      const x = (i / 44) * W;
      const f = Math.pow(10, Math.log10(20) + (i / 44) * (Math.log10(20000) - Math.log10(20)));
      let totalDb = 0;
      if (peqEnabled) {
        for (const b of peqBands) {
          const octDiff = Math.log2(f / Math.max(20, b.freq));
          const bw = 1 / Math.max(0.4, b.q);
          totalDb += b.gain * Math.exp(-(octDiff * octDiff) / (2 * bw * bw));
        }
      }
      const y = clamp(midY - (totalDb / 14) * (H * 0.42), 3, H - 3);
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return { W, H, midY, d: pts.join(' ') };
  }, [peqBands, peqEnabled]);

  const cycleEditPages = () => {
    if (!unitPower) return;
    const editOrder: DlmsPage[] = ['X-OVER', 'PEQ', 'DELAY', 'LIMITER', 'MATRIX'];
    const idx = editOrder.indexOf(activePage);
    setActivePage(editOrder[(idx + 1) % editOrder.length]);
    setParamIdx(0);
  };

  const activePeq = peqBands[selectedPeqBand] ?? peqBands[0];
  const curParam = paramIdx % pageParamCount[activePage];

  return (
    <section className="rounded-xl overflow-hidden border border-white/15 bg-[#0C0D12] shadow-2xl">
      {/* Top Unit Title Strip */}
      <div className="px-4 sm:px-5 py-2.5 bg-[#12131B] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Radio className="w-4 h-4 text-cyan-400" />
          <div>
            <h2 className="text-sm font-bold text-white leading-tight">
              DLMS DSP 408 · Interactive Hardware Front Panel &amp; Cyan LCD
            </h2>
            <p className="text-[11px] text-zinc-400">
              Klik langsung layar LCD biru, tombol PRESET/EDIT/RECALL/SYSTEM/SAVE, putar knob Rotary Encoder, tombol MUTE 1–6, atau saklar Power AC.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onUpdateLive({ dlmsPanelLocked: !panelLocked })}
            className={`h-7 px-2.5 rounded text-[11px] font-mono font-bold border flex items-center gap-1.5 cursor-pointer ${
              panelLocked
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                : 'bg-[#191B26] border-white/15 text-zinc-300 hover:text-white'
            }`}
          >
            {panelLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
            {panelLocked ? 'LOCKED' : 'UNLOCKED'}
          </button>
          <button
            type="button"
            onClick={handleResetDlms}
            className="h-7 px-2.5 rounded text-[11px] font-mono bg-[#191B26] hover:bg-[#232635] border border-white/15 text-zinc-300 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Flat
          </button>
        </div>
      </div>

      {/* INTERACTIVE PHOTOREALISTIC DLMS HARDWARE UNIT (16:9 LOCKED OVERLAY) */}
      <div className="bg-[#050608] px-2 sm:px-4 py-3 flex justify-center">
        <div className="relative w-full max-w-[1120px] aspect-[16/9] select-none rounded-lg overflow-hidden border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
          {/* Base Authentic DLMS Hardware Photograph */}
          <img
            src={DLMS_PHOTO}
            alt="DLMS Digital Loudspeaker Management System DSP 408"
            draggable={false}
            className={`w-full h-full object-fill transition-all duration-300 ${
              unitPower ? 'brightness-100' : 'brightness-[0.42] contrast-95'
            }`}
          />

          {/* ================= 1. LIVE INTERACTIVE CYAN BACKLIT LCD SCREEN ================= */}
          <div
            style={{ left: '31.6%', top: '38.8%', width: '24.0%', height: '22.5%' }}
            className={`absolute rounded-[3px] overflow-hidden border transition-all duration-300 flex flex-col justify-between font-mono ${
              unitPower
                ? 'bg-gradient-to-b from-[#17d7ff] via-[#05bef0] to-[#0099cc] border-cyan-200/70 text-[#001b26] shadow-[0_0_18px_rgba(6,207,252,0.75),inset_0_0_12px_rgba(0,45,65,0.45)]'
                : 'bg-[#081217] border-zinc-800 text-zinc-700 shadow-inner'
            }`}
          >
            {!unitPower ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-[9px] sm:text-[11px] tracking-widest opacity-40">
                <span>DSP 408 STANDBY</span>
                <span className="text-[8px] mt-0.5">PRESS AC POWER</span>
              </div>
            ) : (
              <>
                {/* LCD Top Status Header */}
                <div className="px-1.5 py-[2px] bg-[#002432] text-[#3ae4ff] flex items-center justify-between text-[7px] sm:text-[9px] font-bold leading-none shrink-0">
                  <span className="truncate">
                    {activePage} · {live.crossoverMode.toUpperCase()}
                  </span>
                  <span className="flex items-center gap-1 shrink-0">
                    {pinkNoiseOn && <span className="bg-[#ff6a00] text-black px-0.5 rounded-[1px]">PNK</span>}
                    {testToneOn && <span className="bg-[#ffdf3a] text-black px-0.5 rounded-[1px]">1K</span>}
                    {panelLocked && <span>LCK</span>}
                    <span>{filterSlope}</span>
                  </span>
                </div>

                {/* LCD Main Dynamic Viewport */}
                <div className="flex-1 px-1.5 py-[2px] flex flex-col justify-between overflow-hidden relative">
                  {lcdNotice && (
                    <div className="absolute inset-0 z-20 bg-[#00222f]/95 text-[#49ebff] flex items-center justify-center text-[9px] sm:text-[11px] font-bold tracking-wide px-2 text-center">
                      {lcdNotice}
                    </div>
                  )}

                  {/* PAGE 1: X-OVER */}
                  {activePage === 'X-OVER' && (
                    <>
                      <svg
                        viewBox={`0 0 ${xoverSvgPaths.W} ${xoverSvgPaths.H}`}
                        className="w-full h-[54%] overflow-visible"
                        preserveAspectRatio="none"
                      >
                        <line x1="0" y1="10" x2={xoverSvgPaths.W} y2="10" stroke="#00394d" strokeWidth="0.6" strokeDasharray="2,2" />
                        <line x1="0" y1="28" x2={xoverSvgPaths.W} y2="28" stroke="#00394d" strokeWidth="0.5" strokeDasharray="2,2" />
                        <path d={xoverSvgPaths.subPath} fill="none" stroke="#001a24" strokeWidth={live.subMute ? '0.8' : '2.1'} strokeDasharray={live.subMute ? '2,2' : undefined} />
                        {live.crossoverMode !== '2-way' && (
                          <path d={xoverSvgPaths.lowPath} fill="none" stroke="#002b3a" strokeWidth={live.lowMute ? '0.8' : '1.9'} strokeDasharray={live.lowMute ? '2,2' : undefined} />
                        )}
                        {(live.crossoverMode === '3-way' || live.crossoverMode === '4-way') && (
                          <path d={xoverSvgPaths.midPath} fill="none" stroke="#003547" strokeWidth={live.midMute ? '0.8' : '1.9'} strokeDasharray={live.midMute ? '2,2' : undefined} />
                        )}
                        <path d={xoverSvgPaths.highPath} fill="none" stroke="#00151d" strokeWidth={live.highMute ? '0.8' : '2.1'} strokeDasharray={live.highMute ? '2,2' : undefined} />
                      </svg>
                      <div className="grid grid-cols-3 gap-0.5 text-[7px] sm:text-[8.5px] font-bold leading-tight">
                        <button
                          type="button"
                          onClick={() => setParamIdx(0)}
                          className={`px-0.5 rounded-[1px] text-left cursor-pointer ${curParam === 0 ? 'bg-[#002432] text-[#3be6ff]' : ''}`}
                        >
                          S:{live.subFreq}Hz
                        </button>
                        <button
                          type="button"
                          onClick={() => setParamIdx(1)}
                          className={`px-0.5 rounded-[1px] text-left cursor-pointer ${curParam === 1 ? 'bg-[#002432] text-[#3be6ff]' : ''}`}
                        >
                          L:{live.lowMidFreq}Hz
                        </button>
                        <button
                          type="button"
                          onClick={() => setParamIdx(2)}
                          className={`px-0.5 rounded-[1px] text-left cursor-pointer ${curParam === 2 ? 'bg-[#002432] text-[#3be6ff]' : ''}`}
                        >
                          H:{(live.midHighFreq / 1000).toFixed(1)}k
                        </button>
                      </div>
                    </>
                  )}

                  {/* PAGE 2: PEQ 6-BAND */}
                  {activePage === 'PEQ' && (
                    <>
                      <svg
                        viewBox={`0 0 ${peqSvgPath.W} ${peqSvgPath.H}`}
                        className="w-full h-[54%]"
                        preserveAspectRatio="none"
                      >
                        <line x1="0" y1={peqSvgPath.midY} x2={peqSvgPath.W} y2={peqSvgPath.midY} stroke="#00445c" strokeWidth="0.8" strokeDasharray="2,2" />
                        <path d={peqSvgPath.d} fill="none" stroke="#001a24" strokeWidth="2.1" />
                        {peqBands.map((b, i) => {
                          const cx = freqToLogX(b.freq, peqSvgPath.W);
                          const cy = clamp(peqSvgPath.midY - (b.gain / 14) * (peqSvgPath.H * 0.42), 3, peqSvgPath.H - 3);
                          return (
                            <circle
                              key={i}
                              cx={cx}
                              cy={cy}
                              r={i === selectedPeqBand ? 3.5 : 2}
                              fill={i === selectedPeqBand ? '#001620' : '#004860'}
                            />
                          );
                        })}
                      </svg>
                      <div className="flex items-center justify-between text-[7px] sm:text-[8.5px] font-bold leading-tight">
                        <button type="button" onClick={() => setParamIdx(0)} className={`px-0.5 rounded-[1px] cursor-pointer ${curParam === 0 ? 'bg-[#002432] text-[#3be6ff]' : ''}`}>
                          B{selectedPeqBand + 1}
                        </button>
                        <button type="button" onClick={() => setParamIdx(1)} className={`px-0.5 rounded-[1px] cursor-pointer ${curParam === 1 ? 'bg-[#002432] text-[#3be6ff]' : ''}`}>
                          {activePeq.freq >= 1000 ? `${(activePeq.freq / 1000).toFixed(1)}k` : `${activePeq.freq}Hz`}
                        </button>
                        <button type="button" onClick={() => setParamIdx(2)} className={`px-0.5 rounded-[1px] cursor-pointer ${curParam === 2 ? 'bg-[#002432] text-[#3be6ff]' : ''}`}>
                          {activePeq.gain >= 0 ? '+' : ''}{activePeq.gain.toFixed(1)}dB
                        </button>
                        <button type="button" onClick={() => setParamIdx(3)} className={`px-0.5 rounded-[1px] cursor-pointer ${curParam === 3 ? 'bg-[#002432] text-[#3be6ff]' : ''}`}>
                          Q:{activePeq.q.toFixed(1)}
                        </button>
                        <button type="button" onClick={() => onUpdateLive({ dlmsPeqEnabled: !peqEnabled })} className={`px-0.5 rounded-[1px] cursor-pointer ${peqEnabled ? 'bg-[#002432] text-[#3be6ff]' : 'opacity-50'}`}>
                          {peqEnabled ? 'ON' : 'BYP'}
                        </button>
                      </div>
                    </>
                  )}

                  {/* PAGE 3: DELAY & PHASE */}
                  {activePage === 'DELAY' && (
                    <div className="grid grid-cols-2 gap-x-1.5 gap-y-0.5 text-[7px] sm:text-[8.5px] font-bold leading-tight my-auto">
                      {outChannels.map((ch, idx) => (
                        <button
                          key={ch.idx}
                          type="button"
                          onClick={() => setParamIdx(idx)}
                          className={`flex items-center justify-between px-0.5 rounded-[1px] cursor-pointer ${
                            curParam === idx ? 'bg-[#002432] text-[#3be6ff]' : ''
                          }`}
                        >
                          <span>O{idx + 1}</span>
                          <span>{ch.delay.toFixed(1)}ms</span>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => onUpdateLive({ subPolarityInvert: !live.subPolarityInvert })}
                        className={`px-0.5 rounded-[1px] text-left cursor-pointer ${curParam === 6 ? 'bg-[#002432] text-[#3be6ff]' : ''}`}
                      >
                        POL:{live.subPolarityInvert ? '180°' : '0°'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setParamIdx(7)}
                        className={`px-0.5 rounded-[1px] text-right cursor-pointer ${curParam === 7 ? 'bg-[#002432] text-[#3be6ff]' : ''}`}
                      >
                        PH:{phaseDeg}°
                      </button>
                    </div>
                  )}

                  {/* PAGE 4: LIMITER / COMP */}
                  {activePage === 'LIMITER' && (
                    <div className="flex flex-col justify-between h-full py-0.5 text-[7px] sm:text-[8.5px] font-bold leading-tight">
                      <div className="grid grid-cols-2 gap-x-1.5 gap-y-0.5">
                        <button type="button" onClick={() => setParamIdx(0)} className={`text-left px-0.5 rounded-[1px] cursor-pointer ${curParam === 0 ? 'bg-[#002432] text-[#3be6ff]' : ''}`}>
                          THR:{live.limiterThresholdDb.toFixed(1)}dB
                        </button>
                        <button type="button" onClick={() => setParamIdx(1)} className={`text-right px-0.5 rounded-[1px] cursor-pointer ${curParam === 1 ? 'bg-[#002432] text-[#3be6ff]' : ''}`}>
                          RAT:{limRatio}:1
                        </button>
                        <button type="button" onClick={() => setParamIdx(2)} className={`text-left px-0.5 rounded-[1px] cursor-pointer ${curParam === 2 ? 'bg-[#002432] text-[#3be6ff]' : ''}`}>
                          ATK:{limAttack}ms
                        </button>
                        <button type="button" onClick={() => setParamIdx(3)} className={`text-right px-0.5 rounded-[1px] cursor-pointer ${curParam === 3 ? 'bg-[#002432] text-[#3be6ff]' : ''}`}>
                          REL:{limRelease}ms
                        </button>
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between text-[6.5px] sm:text-[8px]">
                          <span>GR METER</span>
                          <span>{limiterGrDb.toFixed(1)} dB</span>
                        </div>
                        <div className="w-full h-1.5 bg-[#003447] rounded-[1px] overflow-hidden">
                          <div
                            className="h-full bg-[#00141c] transition-all duration-75"
                            style={{ width: `${clamp((Math.abs(limiterGrDb) / 18) * 100, 0, 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* PAGE 5: MATRIX 4x6 */}
                  {activePage === 'MATRIX' && (
                    <div className="flex flex-col justify-center h-full text-[6.5px] sm:text-[8px] font-bold">
                      <div className="grid grid-cols-7 gap-0.5 text-center mb-0.5 opacity-80">
                        <span>IN</span>
                        <span>1</span>
                        <span>2</span>
                        <span>3</span>
                        <span>4</span>
                        <span>5</span>
                        <span>6</span>
                      </div>
                      {['A', 'B', 'C', 'D'].map((inChar, r) => (
                        <div key={inChar} className="grid grid-cols-7 gap-0.5 items-center text-center leading-none">
                          <span>{inChar}</span>
                          {[0, 1, 2, 3, 4, 5].map((c) => {
                            const on = Boolean(matrix[r]?.[c]);
                            return (
                              <button
                                key={c}
                                type="button"
                                onClick={() => toggleMatrixCell(r, c)}
                                className={`h-2.5 sm:h-3 rounded-[1px] cursor-pointer flex items-center justify-center ${
                                  on ? 'bg-[#00222f] text-[#45ecff]' : 'border border-[#003b50]/60 text-transparent'
                                }`}
                              >
                                ●
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* PAGE 6: PRESET / SAVE */}
                  {activePage === 'PRESET' && (
                    <div className="flex flex-col justify-between h-full py-0.5 text-[7px] sm:text-[8.5px] font-bold leading-tight">
                      <div className="truncate bg-[#002432] text-[#42eaff] px-1 py-0.5 rounded-[1px]">
                        ACT: {live.fohPreset}
                      </div>
                      <button
                        type="button"
                        onClick={() => setParamIdx(0)}
                        className={`text-left truncate px-0.5 rounded-[1px] cursor-pointer ${curParam === 0 ? 'bg-[#002432] text-[#42eaff]' : ''}`}
                      >
                        F{String(selectedPresetIdx + 1).padStart(2, '0')}: {LIVE_SOUND_PRESETS[selectedPresetIdx]?.name}
                      </button>
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setParamIdx(1)}
                          className={`px-0.5 rounded-[1px] cursor-pointer ${curParam === 1 ? 'bg-[#002432] text-[#42eaff]' : ''}`}
                        >
                          SLOT: U{selectedUserSlot}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveUserSlot(selectedUserSlot)}
                          className="px-1 bg-[#002432] text-[#42eaff] rounded-[1px] cursor-pointer"
                        >
                          SAVE
                        </button>
                      </div>
                    </div>
                  )}

                  {/* PAGE 7: SYSTEM / RTA */}
                  {activePage === 'SYSTEM' && (
                    <div className="flex flex-col justify-between h-full pt-0.5">
                      <div className="flex-1 flex items-end gap-[1.5px] pb-0.5">
                        {rtaBars.map((val, i) => (
                          <div key={i} className="flex-1 h-full flex items-end bg-[#003344]/20">
                            <div
                              className="w-full bg-[#001d28] transition-all duration-75"
                              style={{ height: `${Math.round(val * 100)}%` }}
                            />
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-[6.5px] sm:text-[8px] font-bold leading-none">
                        <button
                          type="button"
                          onClick={handleTogglePinkNoise}
                          className={`px-0.5 rounded-[1px] cursor-pointer ${pinkNoiseOn ? 'bg-[#002432] text-[#42eaff]' : ''}`}
                        >
                          PNK:{pinkNoiseOn ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleTestTone}
                          className={`px-0.5 rounded-[1px] cursor-pointer ${testToneOn ? 'bg-[#002432] text-[#42eaff]' : ''}`}
                        >
                          1K:{testToneOn ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateLive({ dlmsPanelLocked: !panelLocked })}
                          className={`px-0.5 rounded-[1px] cursor-pointer ${panelLocked ? 'bg-[#002432] text-[#42eaff]' : ''}`}
                        >
                          {panelLocked ? 'LCK:ON' : 'LCK:OF'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* LCD Bottom Micro Footer */}
                <div className="px-1.5 py-[1px] border-t border-[#003d52]/40 flex items-center justify-between text-[6px] sm:text-[7.5px] font-bold opacity-85 leading-none shrink-0">
                  <span>ENC:ADJ · PUSH:NEXT</span>
                  <span>48kHz/32b</span>
                </div>
              </>
            )}
          </div>

          {/* ================= 2. FACEPLATE LEFT COLUMN BUTTONS (100% TRANSPARENT HOTSPOTS) ================= */}
          <button
            type="button"
            title="PRESET Menu"
            onClick={() => {
              if (!unitPower) return;
              setActivePage('PRESET');
              setParamIdx(0);
            }}
            style={{ left: '25.2%', top: '40.3%', width: '2.3%', height: '3.8%' }}
            className="absolute bg-transparent cursor-pointer"
          />
          <button
            type="button"
            title="EDIT Menu (Cycle X-OVER / PEQ / DELAY / LIMITER / MATRIX)"
            onClick={cycleEditPages}
            style={{ left: '25.2%', top: '46.5%', width: '2.3%', height: '3.8%' }}
            className="absolute bg-transparent cursor-pointer"
          />
          <button
            type="button"
            title="RECALL Selected Preset"
            onClick={() => {
              if (!unitPower) return;
              if (activePage !== 'PRESET') {
                setActivePage('PRESET');
                setParamIdx(0);
              } else {
                const target = LIVE_SOUND_PRESETS[selectedPresetIdx];
                if (target) {
                  onApplyPreset(target.name);
                  flashLcd(`RECALLED: ${target.name.toUpperCase().slice(0, 13)}`);
                }
              }
            }}
            style={{ left: '25.2%', top: '52.5%', width: '2.3%', height: '3.8%' }}
            className="absolute bg-transparent cursor-pointer"
          />
          <button
            type="button"
            title="SYSTEM & Live RTA / Pink Noise"
            onClick={() => {
              if (!unitPower) return;
              setActivePage('SYSTEM');
              setParamIdx(0);
            }}
            style={{ left: '25.2%', top: '58.4%', width: '2.3%', height: '3.8%' }}
            className="absolute bg-transparent cursor-pointer"
          />

          {/* ================= 3. FAR-LEFT LOWER BUTTONS (100% TRANSPARENT HOTSPOTS) ================= */}
          <button
            type="button"
            title="Quick PRESET"
            onClick={() => unitPower && setActivePage('PRESET')}
            style={{ left: '11.7%', top: '57.5%', width: '2.2%', height: '3.8%' }}
            className="absolute bg-transparent cursor-pointer"
          />
          <button
            type="button"
            title="Step Parameter Cursor"
            onClick={() => unitPower && setParamIdx((p) => (p + 1) % pageParamCount[activePage])}
            style={{ left: '14.5%', top: '57.5%', width: '2.2%', height: '3.8%' }}
            className="absolute bg-transparent cursor-pointer"
          />
          <button
            type="button"
            title={`SAVE Current Setup to User Slot U${selectedUserSlot}`}
            onClick={() => handleSaveUserSlot(selectedUserSlot)}
            style={{ left: '17.3%', top: '57.5%', width: '2.2%', height: '3.8%' }}
            className="absolute bg-transparent cursor-pointer"
          />

          {/* ================= 4. SILVER ROTARY ENCODER (TRANSPARENT, ZERO TOUCH FLASH) ================= */}
          <div
            role="slider"
            tabIndex={0}
            aria-label="DLMS Rotary Encoder — Drag or Scroll to Adjust, Click to Step"
            aria-valuenow={encoderAngle}
            title="Putar (drag atas/bawah atau scroll mouse) untuk mengubah nilai LCD · Klik untuk pindah parameter"
            onPointerDown={onEncoderPointerDown}
            onPointerMove={onEncoderPointerMove}
            onPointerUp={onEncoderPointerUp}
            onWheel={(e) => {
              e.preventDefault();
              stepEncoderDelta(e.deltaY < 0 ? 1 : -1);
            }}
            style={{ left: '59.1%', top: '41.7%', width: '8.6%', height: '15.6%' }}
            className="absolute rounded-full bg-transparent cursor-ns-resize flex items-center justify-center"
          >
            <div
              className="w-full h-full rounded-full relative pointer-events-none"
              style={{ transform: `rotate(${encoderAngle}deg)` }}
            >
              <span className="absolute top-[12%] left-1/2 -translate-x-1/2 w-[3px] h-2 rounded-full bg-white/80" />
            </div>
          </div>

          {/* ================= 5. SIX LIVE VERTICAL LED METER LADDERS (OUT 1–6) ================= */}
          {outChannels.map((ch) => (
            <div
              key={`led-${ch.idx}`}
              style={{ left: `${ch.ledLeft}%`, top: '39.2%', width: '1.5%', height: '14.5%' }}
              className="absolute flex flex-col-reverse justify-between py-[1px] pointer-events-none"
            >
              {Array.from({ length: 8 }).map((_, seg) => {
                const thresh = (seg + 1) / 8;
                const lit = unitPower && !ch.muted && ch.level >= thresh * 0.85;
                const colorClass =
                  seg >= 7
                    ? 'bg-rose-500 shadow-[0_0_5px_#f43f5e]'
                    : seg >= 5
                    ? 'bg-amber-400 shadow-[0_0_4px_#fbbf24]'
                    : 'bg-emerald-400 shadow-[0_0_4px_#34d399]';
                return (
                  <div
                    key={seg}
                    className={`w-full h-[9%] rounded-[1px] transition-opacity duration-75 ${
                      lit ? colorClass : 'bg-transparent'
                    }`}
                  />
                );
              })}
            </div>
          ))}

          {/* ================= 6. SIX HARDWARE MUTE BUTTONS (TRANSPARENT + TINY HARDWARE RED LED) ================= */}
          {outChannels.map((ch) => (
            <button
              key={`mute-${ch.idx}`}
              type="button"
              title={`${ch.label}: ${ch.muted ? 'MUTED (Klik untuk Aktifkan)' : 'ACTIVE (Klik untuk Mute)'}`}
              onClick={ch.onToggleMute}
              style={{ left: `${ch.muteLeft}%`, top: '57.1%', width: '2.5%', height: '4.3%' }}
              className="absolute bg-transparent cursor-pointer flex items-center justify-center"
            >
              {unitPower && ch.muted && (
                <span className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_8px_#f43f5e] pointer-events-none" />
              )}
            </button>
          ))}

          {/* ================= 7. HARDWARE AC POWER SWITCH (100% TRANSPARENT HOTSPOT) ================= */}
          <button
            type="button"
            title={unitPower ? 'AC Power ON — Klik untuk Mematikan DLMS' : 'AC Power OFF — Klik untuk Menyalakan DLMS'}
            onClick={() => onUpdateLive({ dlmsUnitPower: !unitPower })}
            style={{ left: '85.4%', top: '70.3%', width: '3.6%', height: '7.4%' }}
            className="absolute bg-transparent cursor-pointer flex items-center justify-center"
          />
        </div>
      </div>

      {/* ================= SYNCHRONIZED TACTILE DLMS PARAMETER CONTROL DOCK ================= */}
      <div className="border-t border-white/10 bg-[#101118]">
        {/* 7-Page Selector Tab Bar */}
        <div className="px-4 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-[#141620]">
          <div className="flex flex-wrap items-center gap-1.5">
            {DLMS_PAGES.map((pg) => (
              <button
                key={pg.id}
                type="button"
                disabled={!unitPower}
                onClick={() => {
                  setActivePage(pg.id);
                  setParamIdx(0);
                }}
                className={`px-2.5 py-1.5 rounded text-[11px] font-mono font-bold transition-all cursor-pointer disabled:opacity-40 ${
                  activePage === pg.id && unitPower
                    ? 'bg-cyan-400 text-[#001a24] shadow-[0_0_12px_rgba(34,211,238,0.45)]'
                    : 'bg-[#1B1D29] text-zinc-300 hover:text-white border border-white/10'
                }`}
              >
                {pg.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!unitPower}
              onClick={handleTogglePinkNoise}
              className={`h-7 px-2.5 rounded text-[11px] font-mono font-bold border flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                pinkNoiseOn
                  ? 'bg-amber-500 text-black border-amber-300'
                  : 'bg-[#1B1D29] text-zinc-300 border-white/10 hover:text-white'
              }`}
            >
              <Waves className="w-3.5 h-3.5" /> Pink Noise
            </button>
            <button
              type="button"
              disabled={!unitPower}
              onClick={handleToggleTestTone}
              className={`h-7 px-2.5 rounded text-[11px] font-mono font-bold border flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                testToneOn
                  ? 'bg-cyan-400 text-black border-cyan-200'
                  : 'bg-[#1B1D29] text-zinc-300 border-white/10 hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5" /> 1kHz Tone
            </button>
          </div>
        </div>

        {/* Active Page Full Controls */}
        <div className={`p-4 sm:p-5 transition-opacity ${unitPower ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
          {/* DOCK PAGE 1: X-OVER */}
          {activePage === 'X-OVER' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-mono text-zinc-400 mr-1">MODE:</span>
                  {MODES.map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateLive({ crossoverMode: mode })}
                      className={`px-3 py-1 rounded text-xs font-mono font-bold cursor-pointer ${
                        live.crossoverMode === mode
                          ? 'bg-[#C8A96A] text-black'
                          : 'bg-[#1A1C26] text-zinc-300 border border-white/10 hover:text-white'
                      }`}
                    >
                      {mode.toUpperCase()}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-mono text-zinc-400 mr-1">FILTER SLOPE:</span>
                  {SLOPES.map((sl) => (
                    <button
                      key={sl}
                      type="button"
                      onClick={() => onUpdateLive({ dlmsFilterSlope: sl })}
                      className={`px-2.5 py-1 rounded text-xs font-mono font-bold cursor-pointer ${
                        filterSlope === sl
                          ? 'bg-cyan-400 text-black'
                          : 'bg-[#1A1C26] text-zinc-300 border border-white/10 hover:text-white'
                      }`}
                    >
                      {sl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 items-center">
                <RotaryKnob label="Sub X-Over" value={live.subFreq} min={45} max={160} step={1} defaultValue={85} unit="Hz" accent="#E06C4D" size={52} onChange={(v) => onUpdateLive({ subFreq: v })} />
                <RotaryKnob label="Low-Mid" value={live.lowMidFreq} min={150} max={500} step={5} defaultValue={250} unit="Hz" accent="#C8A96A" size={52} onChange={(v) => onUpdateLive({ lowMidFreq: v })} />
                <RotaryKnob label="Mid-High" value={live.midHighFreq} min={1200} max={5500} step={50} defaultValue={2600} unit="Hz" accent="#388BFF" size={52} onChange={(v) => onUpdateLive({ midHighFreq: v })} />
                <RotaryKnob label="OUT 5 Fill" value={live.dlmsOut5GainDb ?? 0} min={-18} max={12} step={0.5} defaultValue={0} bipolar unit="dB" accent="#A855F7" size={52} onChange={(v) => onUpdateLive({ dlmsOut5GainDb: v })} />
                <RotaryKnob label="OUT 6 Mon" value={live.dlmsOut6GainDb ?? -1.5} min={-18} max={12} step={0.5} defaultValue={-1.5} bipolar unit="dB" accent="#10B981" size={52} onChange={(v) => onUpdateLive({ dlmsOut6GainDb: v })} />
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateLive({ subPolarityInvert: !live.subPolarityInvert })}
                    className={`h-8 px-3 rounded text-xs font-mono font-bold border cursor-pointer ${
                      live.subPolarityInvert
                        ? 'bg-amber-500 text-black border-amber-300'
                        : 'bg-[#181A24] border-white/15 text-zinc-200'
                    }`}
                  >
                    Ø SUB: {live.subPolarityInvert ? '180° INV' : '0° NORM'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateLive({ ampLimiterOn: !ampLimiterOn })}
                    className={`h-8 px-3 rounded text-xs font-mono font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                      ampLimiterOn
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" /> PROTECT: {ampLimiterOn ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* DOCK PAGE 2: PEQ 6-BAND */}
          {activePage === 'PEQ' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {peqBands.map((b, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setSelectedPeqBand(i)}
                      className={`px-3 py-1.5 rounded text-xs font-mono font-bold border cursor-pointer ${
                        selectedPeqBand === i
                          ? 'bg-cyan-400 text-black border-cyan-200'
                          : 'bg-[#1A1C26] text-zinc-300 border-white/10 hover:text-white'
                      }`}
                    >
                      B{i + 1} · {b.freq >= 1000 ? `${(b.freq / 1000).toFixed(1)}k` : `${b.freq}Hz`} ({b.gain >= 0 ? '+' : ''}{b.gain.toFixed(1)}dB)
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateLive({ dlmsPeqEnabled: !peqEnabled })}
                  className={`h-8 px-3 rounded text-xs font-mono font-bold border flex items-center gap-1.5 cursor-pointer ${
                    peqEnabled
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                      : 'bg-zinc-800 border-white/15 text-zinc-400'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" /> 6-BAND PEQ: {peqEnabled ? 'ACTIVE' : 'BYPASS'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 items-center bg-[#141620] p-4 rounded-lg border border-white/10">
                <RotaryKnob
                  label={`Band ${selectedPeqBand + 1} Freq`}
                  value={activePeq.freq}
                  min={25}
                  max={18000}
                  step={activePeq.freq < 300 ? 5 : activePeq.freq < 2000 ? 20 : 100}
                  defaultValue={DEFAULT_LIVE_SOUND_DSP.dlmsPeqBands![selectedPeqBand]?.freq ?? 1000}
                  unit="Hz"
                  accent="#22D3EE"
                  size={56}
                  onChange={(v) => updatePeqBand(selectedPeqBand, { freq: Math.round(v) })}
                />
                <RotaryKnob
                  label={`Band ${selectedPeqBand + 1} Gain`}
                  value={activePeq.gain}
                  min={-12}
                  max={12}
                  step={0.1}
                  defaultValue={0}
                  bipolar
                  unit="dB"
                  accent="#C8A96A"
                  size={56}
                  onChange={(v) => updatePeqBand(selectedPeqBand, { gain: Number(v.toFixed(1)) })}
                />
                <RotaryKnob
                  label={`Band ${selectedPeqBand + 1} Q-Width`}
                  value={activePeq.q}
                  min={0.4}
                  max={8}
                  step={0.1}
                  defaultValue={1.4}
                  unit="Q"
                  accent="#388BFF"
                  size={56}
                  onChange={(v) => updatePeqBand(selectedPeqBand, { q: Number(v.toFixed(1)) })}
                />
              </div>
            </div>
          )}

          {/* DOCK PAGE 3: DELAY & PHASE */}
          {activePage === 'DELAY' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 items-center">
              {[
                { label: 'OUT 1 SUB', val: live.subDelayMs, set: (v: number) => onUpdateLive({ subDelayMs: v }), color: '#E06C4D' },
                { label: 'OUT 2 LOW', val: live.lowDelayMs, set: (v: number) => onUpdateLive({ lowDelayMs: v }), color: '#C8A96A' },
                { label: 'OUT 3 MID', val: live.midDelayMs, set: (v: number) => onUpdateLive({ midDelayMs: v }), color: '#388BFF' },
                { label: 'OUT 4 HI', val: live.highDelayMs, set: (v: number) => onUpdateLive({ highDelayMs: v }), color: '#36B37E' },
                { label: 'OUT 5 FILL', val: live.dlmsOut5DelayMs ?? 0.8, set: (v: number) => onUpdateLive({ dlmsOut5DelayMs: v }), color: '#A855F7' },
                { label: 'OUT 6 MON', val: live.dlmsOut6DelayMs ?? 0, set: (v: number) => onUpdateLive({ dlmsOut6DelayMs: v }), color: '#22D3EE' },
              ].map((d) => (
                <div key={d.label} className="bg-[#141620] border border-white/10 rounded-lg p-3 flex flex-col items-center gap-1">
                  <RotaryKnob label={d.label} value={d.val} min={0} max={25} step={0.1} defaultValue={0} unit="ms" accent={d.color} size={46} onChange={d.set} />
                  <span className="text-[10px] font-mono text-cyan-300">{(d.val * 0.343).toFixed(2)} m</span>
                </div>
              ))}
              <div className="bg-[#141620] border border-white/10 rounded-lg p-3 flex flex-col items-center gap-2">
                <RotaryKnob label="Fine Phase" value={phaseDeg} min={0} max={180} step={5} defaultValue={0} unit="°" accent="#F59E0B" size={46} onChange={(v) => onUpdateLive({ dlmsPhaseDeg: Math.round(v) })} />
                <button
                  type="button"
                  onClick={() => onUpdateLive({ subPolarityInvert: !live.subPolarityInvert })}
                  className={`w-full py-1 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                    live.subPolarityInvert ? 'bg-amber-500 text-black border-amber-300' : 'bg-[#1B1D29] text-zinc-300 border-white/10'
                  }`}
                >
                  Ø {live.subPolarityInvert ? '180° INV' : '0° NORM'}
                </button>
              </div>
            </div>
          )}

          {/* DOCK PAGE 4: LIMITER */}
          {activePage === 'LIMITER' && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 items-center">
              <RotaryKnob label="Threshold" value={live.limiterThresholdDb} min={-18} max={0} step={0.1} defaultValue={-1.5} unit="dB" accent="#EF4444" size={54} onChange={(v) => onUpdateLive({ limiterThresholdDb: v })} />
              <RotaryKnob label="Ratio" value={limRatio} min={2} max={20} step={1} defaultValue={16} unit=":1" accent="#F59E0B" size={54} onChange={(v) => onUpdateLive({ dlmsLimiterRatio: Math.round(v) })} />
              <RotaryKnob label="Attack" value={limAttack} min={1} max={50} step={1} defaultValue={4} unit="ms" accent="#22D3EE" size={54} onChange={(v) => onUpdateLive({ dlmsLimiterAttackMs: Math.round(v) })} />
              <RotaryKnob label="Release" value={limRelease} min={20} max={600} step={10} defaultValue={140} unit="ms" accent="#388BFF" size={54} onChange={(v) => onUpdateLive({ dlmsLimiterReleaseMs: Math.round(v) })} />
              <div className="bg-[#141620] border border-white/10 rounded-lg p-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-zinc-400">Live GR</span>
                  <span className="text-rose-400 font-bold">{limiterGrDb.toFixed(1)} dB</span>
                </div>
                <div className="w-full h-2.5 bg-black/60 rounded overflow-hidden border border-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-rose-500 transition-all duration-75"
                    style={{ width: `${clamp((Math.abs(limiterGrDb) / 18) * 100, 0, 100)}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateLive({ ampLimiterOn: !ampLimiterOn })}
                  className={`w-full h-8 rounded text-xs font-mono font-bold border cursor-pointer ${
                    ampLimiterOn
                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                      : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                  }`}
                >
                  SPEAKER GUARD: {ampLimiterOn ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}

          {/* DOCK PAGE 5: MATRIX 4x6 */}
          {activePage === 'MATRIX' && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono border-collapse">
                <thead>
                  <tr className="text-zinc-400 border-b border-white/10">
                    <th className="py-2 px-3 text-left">INPUT SOURCE</th>
                    {OUTPUT_SHORT.map((o, idx) => (
                      <th key={o} className="py-2 px-2 text-center">
                        <div>{o}</div>
                        <button
                          type="button"
                          onClick={outChannels[idx].onToggleMute}
                          className={`mt-1 px-1.5 py-0.5 rounded text-[9px] cursor-pointer ${
                            outChannels[idx].muted ? 'bg-rose-500/25 text-rose-300' : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {outChannels[idx].muted ? 'MUTED' : 'LIVE'}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {INPUT_LABELS.map((inName, r) => (
                    <tr key={inName} className="hover:bg-white/[0.02]">
                      <td className="py-2 px-3 font-semibold text-zinc-200 whitespace-nowrap">{inName}</td>
                      {[0, 1, 2, 3, 4, 5].map((c) => {
                        const routed = Boolean(matrix[r]?.[c]);
                        return (
                          <td key={c} className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => toggleMatrixCell(r, c)}
                              className={`w-14 h-7 rounded text-[10px] font-bold border transition-all cursor-pointer ${
                                routed
                                  ? 'bg-cyan-400 text-[#001a24] border-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.4)]'
                                  : 'bg-[#181A24] text-zinc-500 border-white/10 hover:text-zinc-200'
                              }`}
                            >
                              {routed ? 'ROUTED' : 'OFF'}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* DOCK PAGE 6: PRESET & USER MEMORY SLOTS */}
          {activePage === 'PRESET' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((slot) => {
                  const saved = userPresets.find((u) => u.slot === slot);
                  return (
                    <div
                      key={slot}
                      className={`p-3 rounded-lg border flex flex-col justify-between gap-2.5 ${
                        selectedUserSlot === slot
                          ? 'bg-[#161B26] border-cyan-400/60'
                          : 'bg-[#14151E] border-white/10'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono font-bold text-cyan-300">USER MEMORY U{slot}</span>
                          <span className="text-[10px] font-mono text-zinc-500">{saved ? saved.savedAt : 'Empty'}</span>
                        </div>
                        <div className="text-[11px] text-zinc-300 mt-1 truncate">
                          {saved ? saved.name : 'Siap menyimpan setting DLMS Anda'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedUserSlot(slot);
                            handleSaveUserSlot(slot);
                          }}
                          className="flex-1 h-7 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-[11px] font-mono font-bold flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Save className="w-3 h-3" /> Save U{slot}
                        </button>
                        <button
                          type="button"
                          disabled={!saved}
                          onClick={() => handleRecallUserSlot(slot)}
                          className="flex-1 h-7 rounded bg-[#1E202E] hover:bg-[#282B3D] disabled:opacity-35 border border-white/15 text-white text-[11px] font-mono font-bold cursor-pointer"
                        >
                          Recall
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono">
                Tip: Pilih preset FOH panggung di bagian bawah atau putar Silver Rotary Encoder di foto DLMS lalu klik (PUSH TO ENTER) untuk memuat preset instan.
              </div>
            </div>
          )}

          {/* DOCK PAGE 7: SYSTEM / RTA & CALIBRATION */}
          {activePage === 'SYSTEM' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              <div className="bg-[#141620] border border-white/10 rounded-lg p-3.5 space-y-2">
                <div className="text-xs font-bold text-white">RTA Calibration Generators</div>
                <p className="text-[11px] text-zinc-400">
                  Aktifkan Pink Noise atau 1kHz Sine langsung melalui sistem crossover &amp; PEQ DLMS untuk tuning speaker FOH.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleTogglePinkNoise}
                    className={`flex-1 h-8 rounded text-xs font-mono font-bold border cursor-pointer ${
                      pinkNoiseOn ? 'bg-amber-500 text-black border-amber-300' : 'bg-[#1C1F2D] text-zinc-200 border-white/15'
                    }`}
                  >
                    {pinkNoiseOn ? 'STOP PINK NOISE' : 'PLAY PINK NOISE'}
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleTestTone}
                    className={`flex-1 h-8 rounded text-xs font-mono font-bold border cursor-pointer ${
                      testToneOn ? 'bg-cyan-400 text-black border-cyan-200' : 'bg-[#1C1F2D] text-zinc-200 border-white/15'
                    }`}
                  >
                    {testToneOn ? 'STOP 1kHz' : 'PLAY 1kHz'}
                  </button>
                </div>
              </div>

              <div className="bg-[#141620] border border-white/10 rounded-lg p-3.5 space-y-2">
                <div className="text-xs font-bold text-white">6-Output Quick Mute Matrix</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {outChannels.map((ch) => (
                    <button
                      key={ch.idx}
                      type="button"
                      onClick={ch.onToggleMute}
                      className={`h-8 rounded text-[10px] font-mono font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                        ch.muted
                          ? 'bg-rose-500/25 border-rose-400/60 text-rose-200'
                          : 'bg-[#1C1F2D] border-white/15 text-emerald-300'
                      }`}
                    >
                      {ch.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                      O{ch.idx + 1}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-[#141620] border border-white/10 rounded-lg p-3.5 space-y-2 text-xs font-mono">
                <div className="flex justify-between text-zinc-300">
                  <span>DSP Engine:</span>
                  <span className="text-cyan-300">32-Bit Floating Point</span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Routing:</span>
                  <span className="text-emerald-300">4-IN × 6-OUT Matrix</span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Crossover Slope:</span>
                  <span className="text-amber-300">{filterSlope}</span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Active Preset:</span>
                  <span className="text-white truncate max-w-[140px]">{live.fohPreset}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
