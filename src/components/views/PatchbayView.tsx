import React, { useMemo, useState } from 'react';
import { Cable, RotateCcw, Zap, Volume2, Unplug } from 'lucide-react';
import type { ChannelDSP, DawProject, MasterDSP, Track } from '../../types/daw';
import { audioEngine } from '../../audio/engine';
import { RackScrew } from '../HardwareRackWidgets';

interface PatchbayViewProps {
  project: DawProject;
  selectedTrackId: string | null;
  onSelectTrack: (id: string) => void;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
}

interface JackDef {
  id: string;
  label: string;
  sub: string;
  kind: 'xlr' | 'trs' | 'rca';
  row: 'source' | 'insert' | 'output';
  color: string;
  dspEffect?: string;
}

interface PatchCable {
  id: string;
  from: string;
  to: string;
  color: string;
}

const CABLE_COLORS = ['#E5C158', '#388BFF', '#EF4444', '#22C55E', '#A855F7', '#F97316', '#06B6D4'];

const SOURCE_JACKS: JackDef[] = [
  { id: 'src-mic', label: 'MIC / VOCAL 1', sub: 'XLR IN · +48V', kind: 'xlr', row: 'source', color: '#E5C158' },
  { id: 'src-usb', label: 'USB AUDIO 1-2', sub: 'SOUNDCARD', kind: 'trs', row: 'source', color: '#388BFF' },
  { id: 'src-mix', label: 'STEREO MIX', sub: 'YT / LOOPBACK', kind: 'trs', row: 'source', color: '#F97316' },
  { id: 'src-kbd', label: 'KEY / ELECTONE', sub: 'TRS LINE IN', kind: 'trs', row: 'source', color: '#22C55E' },
  { id: 'src-dja', label: 'DJ DECK A', sub: 'RCA L/R', kind: 'rca', row: 'source', color: '#06B6D4' },
  { id: 'src-djb', label: 'DJ DECK B', sub: 'RCA L/R', kind: 'rca', row: 'source', color: '#A855F7' },
];

const INSERT_JACKS: JackDef[] = [
  { id: 'ins-160a', label: '160A COMP', sub: 'VCA INSERT', kind: 'trs', row: 'insert', color: '#EF4444', dspEffect: 'comp' },
  { id: 'ins-c2', label: 'C2 BLUE EQ', sub: '4-BAND PARAM', kind: 'trs', row: 'insert', color: '#388BFF', dspEffect: 'eq' },
  { id: 'ins-la12', label: 'LA-12 TUBE', sub: 'SATURATOR', kind: 'trs', row: 'insert', color: '#A855F7', dspEffect: 'sat' },
  { id: 'ins-dn360', label: 'DN-360 31-BD', sub: 'MASTER EQ', kind: 'xlr', row: 'insert', color: '#E5C158', dspEffect: 'eq31' },
  { id: 'ins-mcomp', label: 'CL-1B BUS', sub: 'MASTER COMP', kind: 'trs', row: 'insert', color: '#06B6D4', dspEffect: 'mcomp' },
  { id: 'ins-pcm', label: 'PCM-41 FX', sub: 'HALL & ECHO', kind: 'trs', row: 'insert', color: '#22C55E', dspEffect: 'fx' },
];

const OUTPUT_JACKS: JackDef[] = [
  { id: 'out-foh', label: 'MAIN FOH L/R', sub: 'XLR BAL OUT', kind: 'xlr', row: 'output', color: '#E5C158' },
  { id: 'out-sub', label: 'SUBWOOFER', sub: 'XLR AUX LOW', kind: 'xlr', row: 'output', color: '#EF4444' },
  { id: 'out-mon', label: 'STAGE WEDGE', sub: 'TRS MONITOR', kind: 'trs', row: 'output', color: '#22C55E' },
  { id: 'out-hp', label: 'HEADPHONES', sub: '6.35mm CUE', kind: 'trs', row: 'output', color: '#388BFF' },
  { id: 'out-rec', label: 'RECORD BUS', sub: 'MASTER TAPE', kind: 'rca', row: 'output', color: '#A855F7' },
  { id: 'out-lim', label: 'FIN-96K LIMIT', sub: 'TRUE PEAK', kind: 'xlr', row: 'output', color: '#F97316' },
];

const DEFAULT_CABLES: PatchCable[] = [
  { id: 'cb-1', from: 'src-mic', to: 'ins-160a', color: '#EF4444' },
  { id: 'cb-2', from: 'src-usb', to: 'ins-c2', color: '#388BFF' },
  { id: 'cb-3', from: 'src-mix', to: 'ins-la12', color: '#A855F7' },
  { id: 'cb-4', from: 'ins-160a', to: 'out-foh', color: '#E5C158' },
  { id: 'cb-5', from: 'ins-dn360', to: 'out-sub', color: '#F97316' },
  { id: 'cb-6', from: 'ins-pcm', to: 'out-mon', color: '#22C55E' },
];

const PRESET_PATCHES: { name: string; cables: PatchCable[] }[] = [
  { name: 'Live Dangdut FOH', cables: DEFAULT_CABLES },
  {
    name: 'Studio Mixing',
    cables: [
      { id: 'sm-1', from: 'src-mic', to: 'ins-160a', color: '#EF4444' },
      { id: 'sm-2', from: 'src-kbd', to: 'ins-c2', color: '#388BFF' },
      { id: 'sm-3', from: 'src-usb', to: 'ins-pcm', color: '#22C55E' },
      { id: 'sm-4', from: 'ins-160a', to: 'out-hp', color: '#E5C158' },
      { id: 'sm-5', from: 'ins-mcomp', to: 'out-foh', color: '#06B6D4' },
      { id: 'sm-6', from: 'ins-la12', to: 'out-rec', color: '#A855F7' },
    ],
  },
  {
    name: 'Mastering Chain',
    cables: [
      { id: 'ms-1', from: 'src-usb', to: 'ins-dn360', color: '#E5C158' },
      { id: 'ms-2', from: 'src-mix', to: 'ins-mcomp', color: '#06B6D4' },
      { id: 'ms-3', from: 'ins-dn360', to: 'out-lim', color: '#F97316' },
      { id: 'ms-4', from: 'ins-mcomp', to: 'out-foh', color: '#22C55E' },
      { id: 'ms-5', from: 'ins-la12', to: 'out-rec', color: '#A855F7' },
    ],
  },
];

// Normalized SVG coordinate positions (viewBox 1000 x 430)
const rowXs = [95, 257, 419, 581, 743, 905];
const ROW_Y = { source: 78, insert: 215, output: 352 };

const JACK_POS: Record<string, { x: number; y: number }> = {};
SOURCE_JACKS.forEach((j, i) => { JACK_POS[j.id] = { x: rowXs[i], y: ROW_Y.source }; });
INSERT_JACKS.forEach((j, i) => { JACK_POS[j.id] = { x: rowXs[i], y: ROW_Y.insert }; });
OUTPUT_JACKS.forEach((j, i) => { JACK_POS[j.id] = { x: rowXs[i], y: ROW_Y.output }; });

const ALL_JACKS = [...SOURCE_JACKS, ...INSERT_JACKS, ...OUTPUT_JACKS];

export const PatchbayView: React.FC<PatchbayViewProps> = ({
  project,
  selectedTrackId,
  onSelectTrack,
  onUpdateProject,
}) => {
  const [cables, setCables] = useState<PatchCable[]>(DEFAULT_CABLES);
  const [pendingJackId, setPendingJackId] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string>(CABLE_COLORS[0]);
  const [statusNote, setStatusNote] = useState<string>(
    'Klik salah satu soket XLR/TRS untuk mulai memasang kabel, lalu klik soket tujuan. Klik kabel untuk mencabut.',
  );

  const track: Track | undefined = project.tracks.find((t) => t.id === selectedTrackId) || project.tracks[0];

  const connectedJackSet = useMemo(() => {
    const s = new Set<string>();
    cables.forEach((c) => {
      s.add(c.from);
      s.add(c.to);
    });
    return s;
  }, [cables]);

  const applyRoutingToEngine = (nextCables: PatchCable[]) => {
    if (!track) return;
    const isConnected = (jackId: string) => nextCables.some((c) => c.from === jackId || c.to === jackId);

    const dspPatch: Partial<ChannelDSP> = {
      compEnabled: isConnected('ins-160a'),
      eqBypass: !isConnected('ins-c2'),
      satDrive: isConnected('ins-la12') ? Math.max(0.18, track.dsp.satDrive) : 0,
    };
    const masterPatch: Partial<MasterDSP> = {
      eq31Enabled: isConnected('ins-dn360'),
      compEnabled: isConnected('ins-mcomp'),
      limiterEnabled: isConnected('out-lim') || isConnected('out-foh'),
      reverbMix: isConnected('ins-pcm') ? Math.max(0.22, project.master.reverbMix) : 0,
      delayMix: isConnected('ins-pcm') ? Math.max(0.14, project.master.delayMix) : 0,
    };

    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) => (t.id === track.id ? { ...t, dsp: { ...t.dsp, ...dspPatch } } : t)),
        master: { ...p.master, ...masterPatch },
      }),
      false,
    );
  };

  const handleJackClick = (jack: JackDef) => {
    if (!pendingJackId) {
      setPendingJackId(jack.id);
      setStatusNote(`Kabel siap dari ${jack.label} — sekarang klik soket tujuan untuk menancapkan.`);
      return;
    }
    if (pendingJackId === jack.id) {
      setPendingJackId(null);
      setStatusNote('Pemasangan kabel dibatalkan.');
      return;
    }

    const fromJack = ALL_JACKS.find((j) => j.id === pendingJackId);
    if (!fromJack) {
      setPendingJackId(null);
      return;
    }

    // Prevent exact duplicate
    const exists = cables.some(
      (c) => (c.from === fromJack.id && c.to === jack.id) || (c.from === jack.id && c.to === fromJack.id),
    );
    if (exists) {
      setPendingJackId(null);
      setStatusNote(`Kabel antara ${fromJack.label} dan ${jack.label} sudah terpasang.`);
      return;
    }

    const nextCables = [
      ...cables,
      {
        id: `cb-${Date.now()}`,
        from: fromJack.id,
        to: jack.id,
        color: selectedColor,
      },
    ];
    setCables(nextCables);
    setPendingJackId(null);
    applyRoutingToEngine(nextCables);
    setStatusNote(`Terhubung: ${fromJack.label} → ${jack.label} (DSP audio diperbarui otomatis).`);
    audioEngine.playPanTest('C');
  };

  const unplugCable = (cableId: string) => {
    const found = cables.find((c) => c.id === cableId);
    const next = cables.filter((c) => c.id !== cableId);
    setCables(next);
    applyRoutingToEngine(next);
    if (found) {
      const j1 = ALL_JACKS.find((j) => j.id === found.from);
      const j2 = ALL_JACKS.find((j) => j.id === found.to);
      setStatusNote(`Kabel dicabut: ${j1?.label || found.from} × ${j2?.label || found.to}`);
    }
  };

  const loadPreset = (name: string, presetCables: PatchCable[]) => {
    setCables(presetCables);
    setPendingJackId(null);
    applyRoutingToEngine(presetCables);
    setStatusNote(`Preset kabel "${name}" terpasang & sinkron ke mesin DSP.`);
  };

  const clearAllCables = () => {
    setCables([]);
    setPendingJackId(null);
    applyRoutingToEngine([]);
    setStatusNote('Semua kabel dicabut (insert DSP di-bypass).');
  };

  const renderSocket = (j: JackDef, pos: { x: number; y: number }) => {
    const isPending = pendingJackId === j.id;
    const isPlugged = connectedJackSet.has(j.id);

    return (
      <g
        key={j.id}
        transform={`translate(${pos.x}, ${pos.y})`}
        onClick={() => handleJackClick(j)}
        className="cursor-pointer"
      >
        {/* Anodized mounting plate */}
        <rect
          x={-62}
          y={-36}
          width={124}
          height={72}
          rx={6}
          fill={isPending ? '#1d2638' : '#121318'}
          stroke={isPending ? '#388BFF' : isPlugged ? j.color : '#323642'}
          strokeWidth={isPending ? 2.5 : isPlugged ? 1.8 : 1}
        />

        {/* Label Plate */}
        <text x={0} y={-21} textAnchor="middle" fill="#f4f4f5" fontSize="9.5" fontWeight="800" letterSpacing="0.5">
          {j.label}
        </text>
        <text x={0} y={-11} textAnchor="middle" fill="#9ca3af" fontSize="7" fontFamily="monospace">
          {j.sub}
        </text>

        {/* Active LED */}
        <circle
          cx={48}
          cy={-24}
          r={3.2}
          fill={isPlugged ? '#22c55e' : '#2c2f38'}
          stroke="#000"
          strokeWidth={0.8}
        />

        {/* Authentic Socket Geometry: XLR / TRS / RCA */}
        {j.kind === 'xlr' && (
          <g transform="translate(0, 12)">
            <circle r={19} fill="url(#metalRing)" stroke="#050507" strokeWidth={2} />
            <circle r={14} fill="#0c0d10" stroke="#454a56" strokeWidth={1} />
            {/* 3 XLR pins */}
            <circle cx={-5.5} cy={-2} r={2.2} fill={isPlugged ? '#e5c158' : '#9ca3af'} />
            <circle cx={5.5} cy={-2} r={2.2} fill={isPlugged ? '#e5c158' : '#9ca3af'} />
            <circle cx={0} cy={6} r={2.2} fill={isPlugged ? '#e5c158' : '#9ca3af'} />
            {/* Latch tab */}
            <rect x={-4} y={-22} width={8} height={5} rx={1} fill="#b9bec8" stroke="#111" strokeWidth={0.6} />
          </g>
        )}

        {j.kind === 'trs' && (
          <g transform="translate(0, 12)">
            {/* Hex nut */}
            <polygon points="0,-19 16,-9 16,9 0,19 -16,9 -16,-9" fill="url(#metalRing)" stroke="#090a0d" strokeWidth={1.6} />
            <circle r={11} fill="#050507" stroke="#646b78" strokeWidth={1.4} />
            <circle r={6.5} fill="#000" />
            {isPlugged && <circle r={8} fill={j.color} stroke="#111" strokeWidth={1.5} opacity={0.92} />}
          </g>
        )}

        {j.kind === 'rca' && (
          <g transform="translate(0, 12)">
            <circle cx={-12} r={11} fill="url(#metalRing)" stroke="#050507" strokeWidth={1.5} />
            <circle cx={-12} r={7} fill="#dc2626" />
            <circle cx={-12} r={2.8} fill="#050507" />
            <circle cx={12} r={11} fill="url(#metalRing)" stroke="#050507" strokeWidth={1.5} />
            <circle cx={12} r={7} fill="#f4f4f5" />
            <circle cx={12} r={2.8} fill="#050507" />
          </g>
        )}
      </g>
    );
  };

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#08080B] studio-view-enter">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#C8A96A]">
            <Cable className="w-3.5 h-3.5" /> Interactive Rear-Panel XLR / TRS / RCA Studio Routing
          </div>
          <h2 className="font-[Plus_Jakarta_Sans] text-2xl font-bold text-white mt-0.5">
            Cable Patchbay & Signal Routing
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {track && (
            <select
              value={track.id}
              onChange={(e) => onSelectTrack(e.target.value)}
              className="h-8 px-2.5 rounded-md bg-[#16161F] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C8A96A]"
            >
              {project.tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  Channel: {t.name}
                </option>
              ))}
            </select>
          )}
          {PRESET_PATCHES.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => loadPreset(p.name, p.cables)}
              className="h-8 px-2.5 text-[11px] font-medium rounded-md bg-[#181821] hover:bg-[#232330] border border-white/10 text-zinc-200 cursor-pointer"
            >
              {p.name}
            </button>
          ))}
          <button
            type="button"
            onClick={clearAllCables}
            className="h-8 px-2.5 text-[11px] font-medium rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 flex items-center gap-1 cursor-pointer"
          >
            <Unplug className="w-3.5 h-3.5" /> Cabut Semua
          </button>
        </div>
      </div>

      {/* Cable Color Picker & Speaker Test Controls */}
      <div className="studio-panel rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="text-zinc-400 font-medium">Warna Kabel:</span>
          <div className="flex items-center gap-1.5">
            {CABLE_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setSelectedColor(hex)}
                aria-label={`Warna kabel ${hex}`}
                className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${
                  selectedColor === hex ? 'border-white scale-115 shadow' : 'border-black/60'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <span className="text-[11px] text-amber-200/90 pl-2">{statusNote}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-zinc-400 mr-1 flex items-center gap-1">
            <Volume2 className="w-3.5 h-3.5 text-[#C8A96A]" /> Cek Kabel:
          </span>
          {(['L', 'C', 'R'] as const).map((side) => (
            <button
              key={side}
              type="button"
              onClick={() => audioEngine.playPanTest(side)}
              className="h-7 px-2.5 text-[11px] font-mono font-bold rounded bg-[#1A1A23] hover:bg-[#C8A96A] hover:text-black border border-white/10 text-zinc-200 cursor-pointer"
            >
              {side === 'L' ? 'KIRI (L)' : side === 'R' ? 'KANAN (R)' : 'TENGAH'}
            </button>
          ))}
        </div>
      </div>

      {/* Photorealistic 19-Inch Rear Panel Chassis */}
      <div
        className="rounded-lg border-[3px] p-2 sm:p-3 overflow-x-auto"
        style={{
          background:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.014) 0px, rgba(255,255,255,0.014) 1px, transparent 1px, transparent 3px), linear-gradient(180deg, #1d1f25 0%, #101116 100%)',
          borderColor: '#484d59',
          boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.8), 0 18px 40px rgba(0,0,0,0.75)',
        }}
      >
        <div className="flex items-center justify-between px-2 pb-2 text-[10px] font-mono text-zinc-400 border-b border-white/10 mb-2">
          <div className="flex items-center gap-2">
            <RackScrew />
            <span className="font-bold text-zinc-200 tracking-wider">BPA PB-18 · PRO STUDIO REAR PATCHBAY</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-emerald-400 flex items-center gap-1">
              <Zap className="w-3 h-3" /> {cables.length} KABEL TERPASANG
            </span>
            <RackScrew />
          </div>
        </div>

        <svg viewBox="0 0 1000 475" className="w-full min-w-[780px] h-auto select-none">
          <defs>
            <linearGradient id="metalRing" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d4d8e0" />
              <stop offset="50%" stopColor="#7a808d" />
              <stop offset="100%" stopColor="#2e3138" />
            </linearGradient>
            <filter id="cableShadow" x="-10%" y="-10%" width="120%" height="140%">
              <feDropShadow dx="0" dy="5" stdDeviation="3.5" floodColor="#000" floodOpacity="0.85" />
            </filter>
          </defs>

          {/* Row Labels */}
          <text x="16" y="28" fill="#C8A96A" fontSize="10" fontWeight="800" letterSpacing="2">
            ROW 1 · HARDWARE INPUTS (SOUNDCARD / MIC / DJ / LOOPBACK)
          </text>
          <text x="16" y="165" fill="#8EC0FF" fontSize="10" fontWeight="800" letterSpacing="2">
            ROW 2 · OUTBOARD DSP RACK INSERTS (REAL-TIME AUDIO PROCESSING)
          </text>
          <text x="16" y="302" fill="#22c55e" fontSize="10" fontWeight="800" letterSpacing="2">
            ROW 3 · STUDIO OUTPUTS (FOH / SUBWOOFER / MONITOR / HEADPHONE)
          </text>

          {/* Sockets */}
          {SOURCE_JACKS.map((j) => renderSocket(j, JACK_POS[j.id]))}
          {INSERT_JACKS.map((j) => renderSocket(j, JACK_POS[j.id]))}
          {OUTPUT_JACKS.map((j) => renderSocket(j, JACK_POS[j.id]))}

          {/* Hanging Braided Patch Cables (rendered over sockets!) */}
          {cables.map((cb, idx) => {
            const p1 = JACK_POS[cb.from];
            const p2 = JACK_POS[cb.to];
            if (!p1 || !p2) return null;
            const x1 = p1.x;
            const y1 = p1.y + 12;
            const x2 = p2.x;
            const y2 = p2.y + 12;
            const dist = Math.hypot(x2 - x1, y2 - y1);
            const sag = Math.min(115, 32 + dist * 0.14 + (idx % 3) * 14);
            const cx1 = x1 + (x2 - x1) * 0.25;
            const cx2 = x1 + (x2 - x1) * 0.75;
            const cy = Math.max(y1, y2) + sag;
            const dPath = `M ${x1} ${y1} C ${cx1} ${cy}, ${cx2} ${cy}, ${x2} ${y2}`;

            return (
              <g
                key={cb.id}
                onClick={() => unplugCable(cb.id)}
                className="cursor-pointer group"
                filter="url(#cableShadow)"
              >
                <title>Klik untuk mencabut kabel ({cb.from} → {cb.to})</title>
                {/* Thick outer jacket */}
                <path d={dPath} fill="none" stroke="#090a0d" strokeWidth={8.5} strokeLinecap="round" />
                {/* Main color braided sleeve */}
                <path d={dPath} fill="none" stroke={cb.color} strokeWidth={5.5} strokeLinecap="round" />
                {/* Specular highlight strand */}
                <path d={dPath} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={1.3} strokeDasharray="6 6" />
                {/* Plug boots */}
                <circle cx={x1} cy={y1} r={7.5} fill="#18191e" stroke={cb.color} strokeWidth={2.5} />
                <circle cx={x2} cy={y2} r={7.5} fill="#18191e" stroke={cb.color} strokeWidth={2.5} />
              </g>
            );
          })}
        </svg>

        <div className="flex items-center justify-between px-2 pt-2 text-[10px] font-mono text-zinc-500 border-t border-white/10 mt-2">
          <RackScrew />
          <span>Tip: Mencabut/memasang kabel di baris INSERT langsung mengaktifkan atau mem-bypass unit di DSP Rack secara real-time.</span>
          <RackScrew />
        </div>
      </div>

      {/* Live Connected Cables Table */}
      <div className="studio-panel rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Daftar Kabel Aktif ({cables.length})
          </h3>
          <button
            type="button"
            onClick={() => loadPreset('Live Dangdut FOH', DEFAULT_CABLES)}
            className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Reset Default
          </button>
        </div>
        {cables.length === 0 ? (
          <div className="text-xs text-zinc-500 py-2">Belum ada kabel terpasang. Klik soket di atas atau pilih preset kabel.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {cables.map((c) => {
              const j1 = ALL_JACKS.find((j) => j.id === c.from);
              const j2 = ALL_JACKS.find((j) => j.id === c.to);
              return (
                <div
                  key={c.id}
                  className="px-3 py-2 rounded-md bg-[#111117] border border-white/[0.06] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                    <span className="truncate text-zinc-200 font-mono text-[11px]">
                      {j1?.label || c.from} → {j2?.label || c.to}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => unplugCable(c.id)}
                    className="text-[10px] text-rose-400 hover:text-rose-300 shrink-0 cursor-pointer"
                  >
                    Cabut
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
