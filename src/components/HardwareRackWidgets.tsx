import React, { useRef } from 'react';

export type ChassisFinish =
  | 'obsidian'
  | 'charcoal'
  | 'silver'
  | 'cobalt'
  | 'teal'
  | 'bronze'
  | 'gunmetal';

export type KnobCapColor =
  | 'black'
  | 'red'
  | 'blue'
  | 'green'
  | 'purple'
  | 'cream'
  | 'silver'
  | 'cyan'
  | 'gold';

const CHASSIS_STYLES: Record<ChassisFinish, React.CSSProperties> = {
  obsidian: {
    background:
      'repeating-linear-gradient(0deg, rgba(255,255,255,0.015) 0px, rgba(255,255,255,0.015) 1px, transparent 1px, transparent 3px), linear-gradient(180deg, #25262c 0%, #15161b 16%, #111216 84%, #0b0c0f 100%)',
    borderColor: '#3a3d46',
  },
  charcoal: {
    background:
      'repeating-linear-gradient(0deg, rgba(255,255,255,0.02) 0px, rgba(255,255,255,0.02) 1px, transparent 1px, transparent 2px), linear-gradient(180deg, #32363e 0%, #202329 20%, #1a1d22 85%, #121418 100%)',
    borderColor: '#484e5a',
  },
  gunmetal: {
    background:
      'repeating-linear-gradient(0deg, rgba(255,255,255,0.018) 0px, rgba(255,255,255,0.018) 1px, transparent 1px, transparent 2px), linear-gradient(180deg, #3c424c 0%, #252a31 20%, #1e2228 85%, #15181d 100%)',
    borderColor: '#565e6d',
  },
  silver: {
    background:
      'repeating-linear-gradient(0deg, rgba(0,0,0,0.03) 0px, rgba(0,0,0,0.03) 1px, rgba(255,255,255,0.04) 1px, rgba(255,255,255,0.04) 2px), linear-gradient(180deg, #dcdfe3 0%, #c8ccd2 18%, #bfc4cb 82%, #9da3ac 100%)',
    borderColor: '#e9ecef',
  },
  cobalt: {
    background:
      'repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 2px), linear-gradient(180deg, #1b439b 0%, #122d72 22%, #0e2460 80%, #091844 100%)',
    borderColor: '#3967c7',
  },
  teal: {
    background:
      'repeating-linear-gradient(0deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 1px, transparent 1px, transparent 2px), linear-gradient(180deg, #1b6588 0%, #124864 25%, #0e384f 80%, #092637 100%)',
    borderColor: '#3585ad',
  },
  bronze: {
    background:
      'repeating-linear-gradient(0deg, rgba(255,255,255,0.018) 0px, rgba(255,255,255,0.018) 1px, transparent 1px, transparent 2px), linear-gradient(180deg, #5c4b39 0%, #3d3124 22%, #2f261c 82%, #211a13 100%)',
    borderColor: '#7a654f',
  },
};

export const RackScrew: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    aria-hidden="true"
    className={`inline-block w-3.5 h-3.5 rounded-full shrink-0 relative ${className}`}
    style={{
      background: 'radial-gradient(circle at 35% 30%, #f0f2f5 0%, #a5acb6 48%, #484e57 100%)',
      boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.7), 0 1px 2px rgba(0,0,0,0.85), 0 0 0 1.5px rgba(0,0,0,0.65)',
    }}
  >
    <span
      className="absolute inset-0 m-auto w-2 h-[1.5px] bg-[#2a2d33] rotate-12 rounded-full"
      style={{ boxShadow: '0 0.5px 0 rgba(255,255,255,0.4)' }}
    />
    <span
      className="absolute inset-0 m-auto h-2 w-[1.5px] bg-[#2a2d33] rotate-12 rounded-full"
      style={{ boxShadow: '0.5px 0 0 rgba(255,255,255,0.35)' }}
    />
  </span>
);

interface RackChassisProps {
  finish: ChassisFinish;
  heightClass?: string;
  children: React.ReactNode;
  bypassed?: boolean;
  className?: string;
}

export const RackChassis: React.FC<RackChassisProps> = ({
  finish,
  heightClass = 'min-h-[118px]',
  children,
  bypassed = false,
  className = '',
}) => {
  const light = finish === 'silver';
  return (
    <div
      className={`relative w-full rounded-[3px] border-t border-b flex items-stretch overflow-hidden transition-opacity ${heightClass} ${
        bypassed ? 'opacity-70 saturate-50' : ''
      } ${className}`}
      style={{
        ...CHASSIS_STYLES[finish],
        boxShadow:
          'inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -2px 5px rgba(0,0,0,0.55), 0 6px 14px rgba(0,0,0,0.55)',
      }}
    >
      {/* Left Rack Ear */}
      <div
        className={`w-6 shrink-0 flex flex-col items-center justify-between py-2.5 border-r ${
          light ? 'border-black/20 bg-black/[0.06]' : 'border-black/50 bg-black/25'
        }`}
      >
        <RackScrew />
        <RackScrew />
      </div>

      {/* Main Faceplate Area */}
      <div className="flex-1 min-w-0 px-3 py-2 flex flex-col justify-center">{children}</div>

      {/* Right Rack Ear */}
      <div
        className={`w-6 shrink-0 flex flex-col items-center justify-between py-2.5 border-l ${
          light ? 'border-black/20 bg-black/[0.06]' : 'border-black/50 bg-black/25'
        }`}
      >
        <RackScrew />
        <RackScrew />
      </div>
    </div>
  );
};

const CAP_GRADIENTS: Record<KnobCapColor, { top: string; pointer: string }> = {
  black: { top: 'radial-gradient(circle at 32% 28%, #4b4f58 0%, #1c1e23 65%, #0c0d10 100%)', pointer: '#ffffff' },
  red: { top: 'radial-gradient(circle at 32% 28%, #f87171 0%, #b91c1c 65%, #5c0b0b 100%)', pointer: '#ffffff' },
  blue: { top: 'radial-gradient(circle at 32% 28%, #60a5fa 0%, #1d4ed8 65%, #0f2461 100%)', pointer: '#ffffff' },
  cyan: { top: 'radial-gradient(circle at 32% 28%, #67e8f9 0%, #0891b2 65%, #0c4152 100%)', pointer: '#ffffff' },
  green: { top: 'radial-gradient(circle at 32% 28%, #4ade80 0%, #15803d 65%, #093d1c 100%)', pointer: '#ffffff' },
  purple: { top: 'radial-gradient(circle at 32% 28%, #d8b4fe 0%, #7e22ce 65%, #3b0764 100%)', pointer: '#ffffff' },
  cream: { top: 'radial-gradient(circle at 32% 28%, #fffdf5 0%, #d6cfb8 68%, #8f8872 100%)', pointer: '#18181b' },
  silver: { top: 'radial-gradient(circle at 32% 28%, #f4f6f8 0%, #a6aeb9 62%, #59606b 100%)', pointer: '#111216' },
  gold: { top: 'radial-gradient(circle at 32% 28%, #f7e3b3 0%, #c8a96a 62%, #725827 100%)', pointer: '#111216' },
};

interface HardwareKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  capColor?: KnobCapColor;
  size?: number;
  lightPanel?: boolean;
  unit?: string;
  formatValue?: (v: number) => string;
  onChange: (v: number) => void;
}

export const HardwareKnob: React.FC<HardwareKnobProps> = ({
  label,
  value,
  min,
  max,
  step = 0.5,
  defaultValue,
  capColor = 'black',
  size = 42,
  lightPanel = false,
  unit = '',
  formatValue,
  onChange,
}) => {
  const dragRef = useRef<{ y: number; start: number } | null>(null);
  const ratio = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const deg = -135 + ratio * 270;
  const cap = CAP_GRADIENTS[capColor];

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { y: e.clientY, start: value };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dy = dragRef.current.y - e.clientY;
    const raw = dragRef.current.start + (dy / 140) * (max - min);
    const snapped = Math.round(raw / step) * step;
    onChange(Math.max(min, Math.min(max, Number(snapped.toFixed(4)))));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const dir = e.deltaY < 0 ? 1 : -1;
    const next = Math.max(min, Math.min(max, value + dir * step));
    onChange(Number(next.toFixed(4)));
  };

  const display = formatValue ? formatValue(value) : `${Number.isInteger(step) ? value.toFixed(0) : value.toFixed(1)}${unit}`;

  return (
    <div className="flex flex-col items-center select-none gap-0.5 min-w-[44px]">
      <span
        className={`text-[8.5px] font-bold tracking-[0.08em] uppercase leading-none ${
          lightPanel ? 'text-zinc-800' : 'text-zinc-200/85'
        }`}
      >
        {label}
      </span>

      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={() => {
          if (defaultValue !== undefined) onChange(defaultValue);
        }}
        className="relative flex items-center justify-center cursor-ns-resize touch-none"
        style={{ width: size + 14, height: size + 14 }}
        title={`${label}: ${display} (Drag vertikal / Scroll / Double-click reset)`}
      >
        {/* Outer Tick Ring */}
        <svg className="absolute inset-0 pointer-events-none" width={size + 14} height={size + 14} viewBox="0 0 60 60">
          {Array.from({ length: 11 }).map((_, i) => {
            const a = ((-135 + i * 27 - 90) * Math.PI) / 180;
            const r1 = 23.5;
            const r2 = i === 0 || i === 5 || i === 10 ? 28.5 : 26.8;
            const active = i / 10 <= ratio + 0.01;
            return (
              <line
                key={i}
                x1={30 + Math.cos(a) * r1}
                y1={30 + Math.sin(a) * r1}
                x2={30 + Math.cos(a) * r2}
                y2={30 + Math.sin(a) * r2}
                stroke={
                  lightPanel
                    ? active ? '#18181b' : 'rgba(0,0,0,0.32)'
                    : active ? '#f8fafc' : 'rgba(255,255,255,0.28)'
                }
                strokeWidth={i === 0 || i === 5 || i === 10 ? 1.5 : 1}
              />
            );
          })}
        </svg>

        {/* Outer Fluted Skirt */}
        <div
          className="rounded-full flex items-center justify-center"
          style={{
            width: size,
            height: size,
            background:
              'repeating-conic-gradient(#1f2127 0deg 8deg, #0d0e11 8deg 16deg)',
            boxShadow:
              '0 4px 8px rgba(0,0,0,0.75), 0 1px 2px rgba(0,0,0,0.9), inset 0 1px 1px rgba(255,255,255,0.2)',
            transform: `rotate(${deg}deg)`,
          }}
        >
          {/* Anodized Color Cap */}
          <div
            className="rounded-full relative flex items-start justify-center"
            style={{
              width: size - 8,
              height: size - 8,
              background: cap.top,
              boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.4), inset 0 -2px 3px rgba(0,0,0,0.55)',
            }}
          >
            <span
              className="mt-1 rounded-full"
              style={{
                width: 2.5,
                height: Math.max(8, size * 0.28),
                backgroundColor: cap.pointer,
                boxShadow: cap.pointer === '#ffffff' ? '0 0 3px rgba(255,255,255,0.85)' : undefined,
              }}
            />
          </div>
        </div>
      </div>

      <span
        className={`font-mono tabular-nums text-[8.5px] leading-none px-1 py-0.5 rounded-[2px] ${
          lightPanel ? 'bg-black/10 text-zinc-900 font-semibold' : 'bg-black/45 text-amber-200/95'
        }`}
      >
        {display}
      </span>
    </div>
  );
};

interface AnalogVuMeterProps {
  /** Normalized deflection 0..1 */
  level: number;
  label?: string;
  mode?: 'vu' | 'gr';
  width?: number;
  height?: number;
  tint?: 'amber' | 'cream' | 'green';
}

export const AnalogVuMeter: React.FC<AnalogVuMeterProps> = ({
  level,
  label = 'VU',
  mode = 'vu',
  width = 128,
  height = 70,
  tint = 'amber',
}) => {
  const clamped = Math.max(0, Math.min(1, level));
  // GR meter sweeps leftwards from 0 dB (right); VU sweeps rightwards from -20 dB (left)
  const angleDeg = mode === 'gr' ? 38 - clamped * 76 : -42 + clamped * 84;

  const bgGradient =
    tint === 'cream'
      ? 'radial-gradient(ellipse at 50% 90%, #fff8dc 0%, #f0dfb0 65%, #c9b072 100%)'
      : tint === 'green'
        ? 'radial-gradient(ellipse at 50% 90%, #e7ffd6 0%, #98cf84 65%, #487344 100%)'
        : 'radial-gradient(ellipse at 50% 92%, #ffe9ad 0%, #f5b942 52%, #b06f10 100%)';

  return (
    <div
      className="relative rounded-[4px] overflow-hidden shrink-0 select-none"
      style={{
        width,
        height,
        background: bgGradient,
        border: '3px solid #16171c',
        boxShadow:
          'inset 0 4px 10px rgba(0,0,0,0.42), inset 0 0 18px rgba(255,190,60,0.38), 0 1px 0 rgba(255,255,255,0.2)',
      }}
    >
      {/* Dial Scale SVG */}
      <svg width={width} height={height} viewBox="0 0 128 70" className="absolute inset-0">
        {/* Safe arc */}
        <path d="M 18 52 A 54 54 0 0 1 88 26" fill="none" stroke="#1f1b16" strokeWidth="1.8" />
        {/* Red overload arc */}
        <path d="M 88 26 A 54 54 0 0 1 110 42" fill="none" stroke="#c81e1e" strokeWidth="3.2" />

        {/* Scale Ticks */}
        {(mode === 'gr'
          ? ['-20', '-10', '-7', '-5', '-3', '-1', '0']
          : ['-20', '-10', '-7', '-5', '-3', '0', '+3']
        ).map((txt, idx, arr) => {
          const frac = idx / (arr.length - 1);
          const a = ((-128 + frac * 76) * Math.PI) / 180;
          const x1 = 64 + Math.cos(a) * 44;
          const y1 = 68 + Math.sin(a) * 44;
          const x2 = 64 + Math.cos(a) * 51;
          const y2 = 68 + Math.sin(a) * 51;
          const tx = 64 + Math.cos(a) * 37;
          const ty = 68 + Math.sin(a) * 37;
          const isHot = mode === 'vu' ? idx >= 5 : idx <= 1;
          return (
            <g key={txt}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={isHot ? '#b91c1c' : '#26201a'} strokeWidth="1.4" />
              <text
                x={tx}
                y={ty}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="6.5"
                fontWeight="700"
                fill={isHot ? '#b91c1c' : '#26201a'}
              >
                {txt}
              </text>
            </g>
          );
        })}

        <text x="64" y="45" textAnchor="middle" fontSize="8" fontWeight="800" fill="#2c2419" letterSpacing="1.2">
          {label}
        </text>

        {/* Moving Needle */}
        <g
          style={{
            transformOrigin: '64px 68px',
            transform: `rotate(${angleDeg}deg)`,
            transition: 'transform 55ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <line x1="64" y1="68" x2="64" y2="12" stroke="#18120e" strokeWidth="1.7" />
        </g>

        {/* Pivot Cap */}
        <circle cx="64" cy="68" r="10" fill="#1b1c20" />
      </svg>

      {/* Glass Glare Overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'linear-gradient(155deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.04) 38%, transparent 45%)',
        }}
      />
    </div>
  );
};

interface LedLadderMeterProps {
  /** Normalized 0..1 */
  value: number;
  count?: number;
  orientation?: 'horizontal' | 'vertical';
  mode?: 'signal' | 'gr' | 'voltage';
  label?: string;
}

export const LedLadderMeter: React.FC<LedLadderMeterProps> = ({
  value,
  count = 16,
  orientation = 'horizontal',
  mode = 'signal',
  label,
}) => {
  const activeCount = Math.round(Math.max(0, Math.min(1, value)) * count);

  const getColor = (idx: number, active: boolean) => {
    const frac = idx / Math.max(1, count - 1);
    if (mode === 'gr') {
      if (frac > 0.72) return active ? '#ff3b30' : '#3a1414';
      if (frac > 0.4) return active ? '#f59e0b' : '#35260e';
      return active ? '#facc15' : '#2f2b0d';
    }
    if (mode === 'voltage') {
      if (frac > 0.8 || frac < 0.15) return active ? '#ef4444' : '#381212';
      if (frac > 0.65 || frac < 0.3) return active ? '#f59e0b' : '#33240c';
      return active ? '#22c55e' : '#0f2b19';
    }
    if (frac > 0.82) return active ? '#ff3b30' : '#3a1313';
    if (frac > 0.58) return active ? '#facc15' : '#332d0e';
    return active ? '#22c55e' : '#102d1a';
  };

  return (
    <div className="flex flex-col gap-1">
      {label && <span className="text-[7.5px] font-bold tracking-[0.1em] uppercase text-zinc-400">{label}</span>}
      <div
        className={`p-1 rounded-[3px] bg-[#08090c] border border-black/80 shadow-inner flex ${
          orientation === 'horizontal' ? 'flex-row gap-[3px]' : 'flex-col-reverse gap-[2px]'
        }`}
      >
        {Array.from({ length: count }).map((_, i) => {
          const active = i < activeCount;
          const color = getColor(i, active);
          return (
            <span
              key={i}
              className={orientation === 'horizontal' ? 'w-2 h-2 rounded-full' : 'w-2.5 h-1.5 rounded-[1px]'}
              style={{
                backgroundColor: color,
                boxShadow: active ? `0 0 6px ${color}` : undefined,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

interface JewelButtonProps {
  label: string;
  active: boolean;
  color?: 'red' | 'green' | 'amber' | 'blue';
  onClick: () => void;
  lightPanel?: boolean;
}

export const JewelButton: React.FC<JewelButtonProps> = ({
  label,
  active,
  color = 'green',
  onClick,
  lightPanel = false,
}) => {
  const palette = {
    red: { on: '#ef4444', off: '#3a1616' },
    green: { on: '#22c55e', off: '#122e1b' },
    amber: { on: '#f59e0b', off: '#36270e' },
    blue: { on: '#3b82f6', off: '#132445' },
  }[color];

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1 cursor-pointer select-none group"
    >
      <span
        className="w-2.5 h-2.5 rounded-full border border-black/70 transition-all"
        style={{
          backgroundColor: active ? palette.on : palette.off,
          boxShadow: active ? `0 0 8px ${palette.on}, inset 0 1px 1px rgba(255,255,255,0.7)` : 'inset 0 1px 2px rgba(0,0,0,0.8)',
        }}
      />
      <span
        className={`px-1.5 py-0.5 rounded-[2px] text-[8px] font-bold tracking-[0.06em] uppercase border transition-colors ${
          active
            ? 'bg-zinc-100 text-zinc-950 border-white shadow-[0_1px_0_rgba(255,255,255,0.6)]'
            : lightPanel
              ? 'bg-zinc-300 text-zinc-800 border-zinc-500 group-hover:bg-zinc-200'
              : 'bg-[#262932] text-zinc-300 border-zinc-600 group-hover:bg-[#323642]'
        }`}
      >
        {label}
      </span>
    </button>
  );
};

interface RackGraphicFaderProps {
  freqLabel: string;
  value: number; // -12..+12
  onChange: (v: number) => void;
}

export const RackGraphicFader: React.FC<RackGraphicFaderProps> = ({ freqLabel, value, onChange }) => {
  const trackRef = useRef<HTMLDivElement>(null);

  const updateFromClientY = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const frac = 1 - Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const db = Math.round((-12 + frac * 24) * 2) / 2;
    onChange(db);
  };

  const thumbPct = 100 - ((value + 12) / 24) * 100;

  return (
    <div className="flex flex-col items-center gap-1 select-none min-w-[20px] flex-1">
      <div
        ref={trackRef}
        onPointerDown={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          updateFromClientY(e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons !== 1) return;
          updateFromClientY(e.clientY);
        }}
        onDoubleClick={() => onChange(0)}
        title={`${freqLabel} Hz: ${value > 0 ? `+${value}` : value} dB (Drag atau double-click 0 dB)`}
        className="relative w-3.5 h-[82px] flex items-center justify-center cursor-ns-resize touch-none"
      >
        {/* Center Zero Detent Line */}
        <div className="absolute inset-x-0 top-1/2 h-[1px] bg-black/45 pointer-events-none" />
        {/* Recessed Travel Slot */}
        <div
          className="w-[3px] h-full rounded-full pointer-events-none"
          style={{
            background: '#111214',
            boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.9), 1px 0 0 rgba(255,255,255,0.45)',
          }}
        />
        {/* Molded Black Slide Cap */}
        <div
          className="absolute left-0 right-0 h-3 -mt-1.5 rounded-[2px] pointer-events-none flex items-center justify-center"
          style={{
            top: `${thumbPct}%`,
            background: 'linear-gradient(180deg, #4b4f56 0%, #23252a 45%, #111215 55%, #31343a 100%)',
            boxShadow: '0 2px 4px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.28)',
          }}
        >
          <span className="w-full h-[1.5px] bg-white/85" />
        </div>
      </div>
      <span className="text-[7px] font-mono font-bold text-zinc-800 tracking-tight leading-none">{freqLabel}</span>
    </div>
  );
};
