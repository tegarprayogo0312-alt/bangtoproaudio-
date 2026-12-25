import React, { useEffect, useRef, useState } from 'react';
import { audioEngine } from '../audio/engine';

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  step?: number;
  size?: number;
  accent?: string;
  unit?: string;
  bipolar?: boolean;
  onChange: (value: number) => void;
  formatValue?: (value: number) => string;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  defaultValue,
  step = 0.1,
  size = 44,
  accent = '#C8A96A',
  unit = '',
  bipolar = false,
  onChange,
  formatValue,
}) => {
  const dragStartRef = useRef<{ y: number; val: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const clamped = Math.max(min, Math.min(max, value));
  const norm = (clamped - min) / Math.max(0.0001, max - min);
  const startAngle = -135;
  const endAngle = 135;
  const angle = startAngle + norm * (endAngle - startAngle);

  const r = size / 2 - 4;
  const cx = size / 2;
  const cy = size / 2;

  const polar = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  const arcPath = (a0: number, a1: number) => {
    const p0 = polar(a0);
    const p1 = polar(a1);
    const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
    const sweep = a1 >= a0 ? 1 : 0;
    return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${r} ${r} 0 ${large} ${sweep} ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStartRef.current = { y: e.clientY, val: clamped };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStartRef.current) return;
    const dy = dragStartRef.current.y - e.clientY;
    const range = max - min;
    const next = dragStartRef.current.val + (dy / 140) * range;
    const snapped = Math.round(next / step) * step;
    onChange(Math.max(min, Math.min(max, Number(snapped.toFixed(3)))));
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
    setDragging(false);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const dir = e.deltaY < 0 ? 1 : -1;
    const fine = e.shiftKey ? 0.25 : 1;
    const next = clamped + dir * step * (max - min > 100 ? 4 : 2) * fine;
    onChange(Math.max(min, Math.min(max, Number(next.toFixed(3)))));
  };

  const handleDoubleClick = () => {
    onChange(defaultValue !== undefined ? defaultValue : bipolar ? (min + max) / 2 : min);
  };

  const display = formatValue
    ? formatValue(clamped)
    : `${clamped >= 0 && bipolar ? '+' : ''}${Math.abs(max - min) >= 50 ? Math.round(clamped) : clamped.toFixed(1)}${unit}`;

  const zeroAngle = bipolar ? 0 : startAngle;

  return (
    <div className="flex flex-col items-center select-none gap-1">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={clamped}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') onChange(Math.min(max, clamped + step));
          if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') onChange(Math.max(min, clamped - step));
        }}
        className="relative cursor-ns-resize rounded-full focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C8A96A]"
        style={{ width: size, height: size }}
        title={`${label}: ${display} (Drag vertically, wheel to adjust, double-click to reset)`}
      >
        <svg width={size} height={size}>
          <path d={arcPath(startAngle, endAngle)} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="2.8" strokeLinecap="round" />
          <path d={arcPath(zeroAngle, angle)} fill="none" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
          <circle
            cx={cx}
            cy={cy}
            r={size / 2 - 9}
            fill={dragging ? '#25252F' : '#18181F'}
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1"
          />
        </svg>
        <div
          className="absolute left-1/2 top-1/2 origin-center pointer-events-none"
          style={{
            width: 2,
            height: size / 2 - 9,
            transform: `translate(-50%, -100%) rotate(${angle}deg)`,
            transformOrigin: '50% 100%',
          }}
        >
          <div className="w-[2px] h-[7px] rounded-full bg-white mt-[2px]" />
        </div>
      </div>
      <span className="text-[10px] font-medium text-zinc-400 leading-none truncate max-w-[64px]">{label}</span>
      <span className="text-[10px] font-mono tabular-nums text-zinc-200 leading-none">{display}</span>
    </div>
  );
};

interface ChannelFaderProps {
  valueDb: number;
  minDb?: number;
  maxDb?: number;
  height?: number;
  onChange: (db: number) => void;
  label?: string;
}

export const ChannelFader: React.FC<ChannelFaderProps> = ({
  valueDb,
  minDb = -60,
  maxDb = 6,
  height = 148,
  onChange,
  label,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const clamped = Math.max(minDb, Math.min(maxDb, valueDb));
  // Non-linear perceptual mapping gives fine control around 0 dB
  const dbToNorm = (db: number) => {
    if (db <= minDb) return 0;
    const lin = (db - minDb) / (maxDb - minDb);
    return Math.pow(lin, 1.8);
  };
  const normToDb = (n: number) => {
    const c = Math.max(0, Math.min(1, n));
    return minDb + Math.pow(c, 1 / 1.8) * (maxDb - minDb);
  };

  const posPercent = dbToNorm(clamped) * 100;

  const updateFromClientY = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const n = 1 - (clientY - rect.top) / rect.height;
    const db = normToDb(n);
    onChange(Number(db.toFixed(1)));
  };

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      {label && <span className="text-[10px] text-zinc-400">{label}</span>}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label || 'Fader'}
        aria-valuemin={minDb}
        aria-valuemax={maxDb}
        aria-valuenow={clamped}
        onPointerDown={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          draggingRef.current = true;
          updateFromClientY(e.clientY);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          updateFromClientY(e.clientY);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onDoubleClick={() => onChange(0)}
        style={{ height }}
        className="relative w-7 flex items-center justify-center cursor-ns-resize focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C8A96A]"
        title="Drag to adjust level, double-click to reset to 0 dB"
      >
        {/* Rail */}
        <div className="absolute w-[3px] h-full rounded-full bg-[#070709] border border-white/10" />
        {/* 0dB tick mark */}
        <div
          className="absolute w-5 h-[1px] bg-[#C8A96A]/65 pointer-events-none"
          style={{ bottom: `${dbToNorm(0) * 100}%` }}
        />
        {/* Active glow fill */}
        <div
          className="absolute w-[3px] bottom-0 rounded-full bg-[#C8A96A]/60 pointer-events-none"
          style={{ height: `${posPercent}%` }}
        />
        {/* Metallic fader cap */}
        <div
          className="absolute w-6 h-8 -translate-y-1/2 rounded-[3px] border border-black/80 shadow-[0_3px_10px_rgba(0,0,0,0.8)] pointer-events-none flex flex-col items-center justify-center"
          style={{
            top: `${100 - posPercent}%`,
            background: 'linear-gradient(180deg, #E2E2E8 0%, #8F8F9C 48%, #52525C 52%, #CFCFD8 100%)',
          }}
        >
          <div className="w-full h-[2px] bg-[#09090B]" />
        </div>
      </div>
      <span className="text-[10px] font-mono tabular-nums text-zinc-200">
        {clamped <= -59 ? '-inf' : `${clamped > 0 ? '+' : ''}${clamped.toFixed(1)}`}
      </span>
    </div>
  );
};

interface PeakMeterBarProps {
  peak: number; // 0..1.3 linear
  rms?: number;
  hold?: number;
  height?: number;
  width?: number;
}

export const PeakMeterBar: React.FC<PeakMeterBarProps> = ({
  peak,
  rms = 0,
  hold = 0,
  height = 140,
  width = 8,
}) => {
  const toPercent = (lin: number) => {
    if (lin <= 0.001) return 0;
    const db = 20 * Math.log10(lin);
    return Math.max(0, Math.min(100, ((db + 54) / 57) * 100));
  };

  const pPct = toPercent(peak);
  const rPct = toPercent(rms);
  const hPct = toPercent(hold);

  return (
    <div
      className="relative rounded-[2px] bg-[#070709] border border-white/[0.06] overflow-hidden shrink-0"
      style={{ height, width }}
    >
      {/* Gradient bar mask */}
      <div
        className="absolute bottom-0 left-0 right-0 transition-[height] duration-75"
        style={{
          height: `${pPct}%`,
          background: 'linear-gradient(to top, #1E9E63 0%, #34C77B 56%, #E59A34 80%, #EF4444 96%)',
        }}
      />
      {rms > 0 && (
        <div
          className="absolute bottom-0 left-0 right-0 bg-white/25 pointer-events-none"
          style={{ height: `${rPct}%` }}
        />
      )}
      {hold > 0.01 && (
        <div
          className="absolute left-0 right-0 h-[2px] bg-white/90 pointer-events-none"
          style={{ bottom: `${Math.min(98, hPct)}%` }}
        />
      )}
    </div>
  );
};

interface SpectrumCanvasProps {
  height?: number;
  barCount?: number;
  accent?: string;
}

export const SpectrumCanvas: React.FC<SpectrumCanvasProps> = ({
  height = 160,
  barCount = 48,
  accent = '#C8A96A',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(height * dpr)) {
          canvas.width = Math.max(100, Math.floor(rect.width * dpr));
          canvas.height = Math.floor(height * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const w = rect.width;
          const h = height;
          ctx.fillStyle = '#08080B';
          ctx.fillRect(0, 0, w, h);

          // Grid lines
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 1;
          for (let g = 1; g < 4; g++) {
            const y = (h / 4) * g;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
          }

          const freq = audioEngine.getSpectrumData();
          const gap = 2;
          const bw = Math.max(2, (w - gap * (barCount - 1)) / barCount);

          for (let i = 0; i < barCount; i++) {
            // Logarithmic frequency bin distribution
            const startRatio = Math.pow(i / barCount, 2.05);
            const endRatio = Math.pow((i + 1) / barCount, 2.05);
            const b0 = Math.floor(startRatio * (freq.length - 1));
            const b1 = Math.max(b0 + 1, Math.floor(endRatio * (freq.length - 1)));
            let sum = 0;
            for (let b = b0; b < b1 && b < freq.length; b++) sum += freq[b];
            const val = sum / Math.max(1, b1 - b0) / 255;
            const barH = Math.max(2, val * (h - 18));
            const x = i * (bw + gap);
            const y = h - 14 - barH;

            const grad = ctx.createLinearGradient(0, y, 0, h - 14);
            grad.addColorStop(0, val > 0.85 ? '#EF4444' : val > 0.65 ? '#E59A34' : '#388BFF');
            grad.addColorStop(1, accent);
            ctx.fillStyle = grad;
            ctx.fillRect(x, y, bw, barH);
          }

          // Frequency labels
          ctx.fillStyle = 'rgba(255,255,255,0.38)';
          ctx.font = '10px "JetBrains Mono", monospace';
          const marks = [
            { x: 0.04, t: '30' },
            { x: 0.2, t: '100' },
            { x: 0.38, t: '500' },
            { x: 0.56, t: '1k' },
            { x: 0.76, t: '5k' },
            { x: 0.92, t: '16k' },
          ];
          for (const m of marks) {
            ctx.fillText(m.t, w * m.x, h - 3);
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [height, barCount, accent]);

  return <canvas ref={canvasRef} style={{ height }} className="w-full rounded-md border border-white/[0.06] block" />;
};

interface PhaseScopeCanvasProps {
  height?: number;
}

export const PhaseScopeCanvas: React.FC<PhaseScopeCanvasProps> = ({ height = 160 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(height * dpr)) {
          canvas.width = Math.max(100, Math.floor(rect.width * dpr));
          canvas.height = Math.floor(height * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const w = rect.width;
          const h = height;
          const cx = w / 2;
          const cy = h / 2;
          const rad = Math.min(w, h) * 0.44;

          ctx.fillStyle = '#08080B';
          ctx.fillRect(0, 0, w, h);

          // Crosshair axes
          ctx.strokeStyle = 'rgba(255,255,255,0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx, 8);
          ctx.lineTo(cx, h - 8);
          ctx.moveTo(8, cy);
          ctx.lineTo(w - 8, cy);
          ctx.moveTo(cx - rad, cy - rad);
          ctx.lineTo(cx + rad, cy + rad);
          ctx.moveTo(cx + rad, cy - rad);
          ctx.lineTo(cx - rad, cy + rad);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(200,169,106,0.22)';
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.stroke();

          const { l, r } = audioEngine.getStereoTimeData();
          ctx.strokeStyle = 'rgba(56, 139, 255, 0.78)';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          const step = Math.max(1, Math.floor(l.length / 256));
          for (let i = 0; i < l.length; i += step) {
            const x = (r[i] - l[i]) * 0.72 * rad + cx;
            const y = cy - (r[i] + l[i]) * 0.72 * rad;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();

          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillText('M', cx - 3, 14);
          ctx.fillText('L', 8, cy - 4);
          ctx.fillText('R', w - 14, cy - 4);
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [height]);

  return <canvas ref={canvasRef} style={{ height }} className="w-full rounded-md border border-white/[0.06] block" />;
};

interface EqCurveProps {
  lowGain: number;
  mid1Freq: number;
  mid1Gain: number;
  mid2Freq: number;
  mid2Gain: number;
  highGain: number;
  hpfFreq: number;
  lpfFreq: number;
  height?: number;
}

export const EqCurveCanvas: React.FC<EqCurveProps> = ({
  lowGain,
  mid1Freq,
  mid1Gain,
  mid2Freq,
  mid2Gain,
  highGain,
  hpfFreq,
  lpfFreq,
  height = 148,
}) => {
  const minLog = Math.log10(20);
  const maxLog = Math.log10(20000);
  const w = 520;
  const h = height;

  const freqToX = (f: number) => ((Math.log10(f) - minLog) / (maxLog - minLog)) * w;
  const dbToY = (db: number) => h / 2 - (db / 16) * (h / 2 - 12);

  const pts: string[] = [];
  const samples = 96;
  for (let i = 0; i <= samples; i++) {
    const f = Math.pow(10, minLog + (i / samples) * (maxLog - minLog));
    let db = 0;
    // Low shelf ~100Hz
    db += lowGain / (1 + Math.pow(f / 110, 2));
    // High shelf ~7kHz
    db += highGain / (1 + Math.pow(7000 / f, 2));
    // Parametric Mid 1
    const d1 = Math.log2(f / Math.max(40, mid1Freq));
    db += mid1Gain * Math.exp(-d1 * d1 * 2.4);
    // Parametric Mid 2
    const d2 = Math.log2(f / Math.max(200, mid2Freq));
    db += mid2Gain * Math.exp(-d2 * d2 * 2.6);
    // HPF / LPF rolloff
    if (f < hpfFreq) {
      db -= Math.min(18, Math.pow(Math.log2(hpfFreq / f), 1.6) * 8);
    }
    if (f > lpfFreq) {
      db -= Math.min(18, Math.pow(Math.log2(f / lpfFreq), 1.6) * 8);
    }
    db = Math.max(-15, Math.min(15, db));
    pts.push(`${i === 0 ? 'M' : 'L'} ${freqToX(f).toFixed(1)} ${dbToY(db).toFixed(1)}`);
  }

  const linePath = pts.join(' ');
  const fillPath = `${linePath} L ${w} ${h} L 0 ${h} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full rounded-md border border-white/[0.06] bg-[#08080B]" style={{ height }}>
      <defs>
        <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C8A96A" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#C8A96A" stopOpacity="0.0" />
        </linearGradient>
      </defs>
      {[50, 100, 250, 500, 1000, 2500, 5000, 10000].map((f) => (
        <g key={f}>
          <line x1={freqToX(f)} y1={0} x2={freqToX(f)} y2={h} stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
          <text x={freqToX(f) + 3} y={h - 5} fill="rgba(255,255,255,0.32)" fontSize="9" fontFamily="JetBrains Mono">
            {f >= 1000 ? `${f / 1000}k` : f}
          </text>
        </g>
      ))}
      <line x1={0} y1={h / 2} x2={w} y2={h / 2} stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
      <line x1={0} y1={dbToY(6)} x2={w} y2={dbToY(6)} stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
      <line x1={0} y1={dbToY(-6)} x2={w} y2={dbToY(-6)} stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
      <path d={fillPath} fill="url(#eqFill)" />
      <path d={linePath} fill="none" stroke="#C8A96A" strokeWidth="2" />
      <circle cx={freqToX(100)} cy={dbToY(lowGain)} r="4" fill="#C8A96A" />
      <circle cx={freqToX(mid1Freq)} cy={dbToY(mid1Gain)} r="4" fill="#388BFF" />
      <circle cx={freqToX(mid2Freq)} cy={dbToY(mid2Gain)} r="4" fill="#E59A34" />
      <circle cx={freqToX(8000)} cy={dbToY(highGain)} r="4" fill="#C8A96A" />
    </svg>
  );
};

interface OscilloscopeCanvasProps {
  height?: number;
}

export const OscilloscopeCanvas: React.FC<OscilloscopeCanvasProps> = ({ height = 140 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(height * dpr)) {
          canvas.width = Math.max(100, Math.floor(rect.width * dpr));
          canvas.height = Math.floor(height * dpr);
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const w = rect.width;
          const h = height;
          ctx.fillStyle = '#08080B';
          ctx.fillRect(0, 0, w, h);

          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
          ctx.stroke();

          const { l, r } = audioEngine.getStereoTimeData();
          const drawTrace = (buf: Float32Array, color: string) => {
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            const step = Math.max(1, Math.floor(buf.length / 256));
            let x = 0;
            const dx = w / Math.ceil(buf.length / step);
            for (let i = 0; i < buf.length; i += step) {
              const y = h / 2 - Math.max(-1, Math.min(1, buf[i])) * (h * 0.44);
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
              x += dx;
            }
            ctx.stroke();
          };
          drawTrace(r, 'rgba(56, 139, 255, 0.72)');
          drawTrace(l, 'rgba(200, 169, 106, 0.9)');

          ctx.fillStyle = 'rgba(255,255,255,0.4)';
          ctx.font = '10px "JetBrains Mono", monospace';
          ctx.fillText('L (Gold) · R (Blue)', 8, 14);
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [height]);

  return <canvas ref={canvasRef} style={{ height }} className="w-full rounded-md border border-white/[0.06] block" />;
};

