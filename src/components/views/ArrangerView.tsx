import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Copy,
  Upload,
  Scissors,
  Undo2,
  Redo2,
  Repeat,
  ZoomIn,
  ZoomOut,
  Volume2,
  VolumeX,
  Sliders,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { AudioClip, ChannelDSP, DawProject, SampleId, Track, TrackMeterLevel, TrackType } from '../../types/daw';
import { audioEngine } from '../../audio/engine';
import { ChannelFader, EqCurveCanvas, PeakMeterBar, RotaryKnob } from '../StudioControls';
import { DEFAULT_CHANNEL_DSP } from '../../audio/presets';

interface ArrangerViewProps {
  project: DawProject;
  playheadBar: number;
  isPlaying: boolean;
  trackMeters: Record<string, TrackMeterLevel>;
  selectedTrackId: string | null;
  onSelectTrack: (id: string) => void;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
  onSeekBar: (bar: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onOpenTrackPlugins: (trackId: string) => void;
}

type DockTab = 'mixer' | 'eq' | 'sequencer' | 'clip' | 'hidden';

const TRACK_COLORS = ['#E06C4D', '#C8A96A', '#E59A34', '#36B37E', '#388BFF', '#9D7CE8', '#D66B9C', '#5A8DEE'];

export const ArrangerView: React.FC<ArrangerViewProps> = ({
  project,
  playheadBar,
  trackMeters,
  selectedTrackId,
  onSelectTrack,
  onUpdateProject,
  onSeekBar,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onOpenTrackPlugins,
}) => {
  const [zoomPxPerBar, setZoomPxPerBar] = useState(112);
  const [selectedClipRef, setSelectedClipRef] = useState<{ trackId: string; clipId: string } | null>(null);
  const [newTrackType, setNewTrackType] = useState<TrackType>('audio');
  const [dockTab, setDockTab] = useState<DockTab>('mixer');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedTrack = project.tracks.find((t) => t.id === selectedTrackId) || project.tracks[0];
  const selectedClip: { track: Track; clip: AudioClip } | null = useMemo(() => {
    if (!selectedClipRef) return null;
    const t = project.tracks.find((tr) => tr.id === selectedClipRef.trackId);
    const c = t?.clips.find((cl) => cl.id === selectedClipRef.clipId);
    return t && c ? { track: t, clip: c } : null;
  }, [selectedClipRef, project.tracks]);

  const timelineWidth = project.totalBars * zoomPxPerBar;

  const updateTrackDsp = (trackId: string, patch: Partial<ChannelDSP>) => {
    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, dsp: { ...t.dsp, ...patch } } : t)),
      }),
      false,
    );
  };

  const toggleAutomation = (trackId: string) => {
    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) => {
          if (t.id !== trackId) return t;
          const nextEnabled = !t.automationEnabled;
          const existing = t.automationPoints && t.automationPoints.length > 0 ? t.automationPoints : undefined;
          return {
            ...t,
            automationEnabled: nextEnabled,
            automationPoints:
              existing || [
                { id: `ap-start-${Date.now()}`, bar: 0, value: 1 },
                { id: `ap-end-${Date.now() + 1}`, bar: p.totalBars, value: 1 },
              ],
          };
        }),
      }),
      true,
    );
  };

  const upsertAutomationPoint = (trackId: string, bar: number, value: number) => {
    const clampedBar = Math.max(0, Math.min(project.totalBars, Math.round(bar * 4) / 4));
    const clampedVal = Math.max(0, Math.min(1.25, Math.round(value * 100) / 100));
    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) => {
          if (t.id !== trackId) return t;
          const pts = [...(t.automationPoints || [])];
          const nearIdx = pts.findIndex((pt) => Math.abs(pt.bar - clampedBar) < 0.22);
          if (nearIdx >= 0) {
            pts[nearIdx] = { ...pts[nearIdx], value: clampedVal };
          } else {
            pts.push({ id: `ap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, bar: clampedBar, value: clampedVal });
          }
          pts.sort((a, b) => a.bar - b.bar);
          return { ...t, automationPoints: pts };
        }),
      }),
      true,
    );
  };

  const removeAutomationPoint = (trackId: string, pointId: string) => {
    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) => {
          if (t.id !== trackId) return t;
          const remaining = (t.automationPoints || []).filter((pt) => pt.id !== pointId);
          return {
            ...t,
            automationPoints:
              remaining.length > 0
                ? remaining
                : [
                    { id: `ap-start-${Date.now()}`, bar: 0, value: 1 },
                    { id: `ap-end-${Date.now() + 1}`, bar: p.totalBars, value: 1 },
                  ],
          };
        }),
      }),
      true,
    );
  };

  const resetAutomation = (trackId: string) => {
    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) =>
          t.id === trackId
            ? {
                ...t,
                automationPoints: [
                  { id: `ap-start-${Date.now()}`, bar: 0, value: 1 },
                  { id: `ap-end-${Date.now() + 1}`, bar: p.totalBars, value: 1 },
                ],
              }
            : t,
        ),
      }),
      true,
    );
  };

  const addTrack = () => {
    const idx = project.tracks.length + 1;
    const id = `trk-${Date.now()}`;
    const newTrack: Track = {
      id,
      name: `${newTrackType === 'vocal' ? 'Vocal' : newTrackType === 'midi' ? 'MIDI' : newTrackType === 'instrument' ? 'Synth' : 'Audio'} ${idx}`,
      type: newTrackType,
      color: TRACK_COLORS[idx % TRACK_COLORS.length],
      instrument: newTrackType === 'instrument' || newTrackType === 'midi' ? 'electric_piano' : undefined,
      routing: 'master',
      dsp: { ...DEFAULT_CHANNEL_DSP },
      clips: [],
    };
    onUpdateProject((p) => ({ ...p, tracks: [...p.tracks, newTrack] }), true);
    onSelectTrack(id);
  };

  const deleteTrack = (trackId: string) => {
    if (project.tracks.length <= 1) return;
    onUpdateProject((p) => ({ ...p, tracks: p.tracks.filter((t) => t.id !== trackId) }), true);
  };

  const addSampleClipToTrack = (trackId: string, sampleId: SampleId = 'ketipung_dut') => {
    const startBar = Math.min(project.totalBars - 2, Math.floor(playheadBar));
    const clipId = `cl-${Date.now()}`;
    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) =>
          t.id === trackId
            ? {
                ...t,
                clips: [
                  ...t.clips,
                  {
                    id: clipId,
                    name: sampleId.replace('_', ' ').toUpperCase(),
                    sampleId,
                    startBar,
                    lengthBars: 2,
                    gainDb: 0,
                    fadeInSec: 0,
                    fadeOutSec: 0.05,
                    pitchSemitones: 0,
                    pattern: [1, 0, 0, 0, 0.85, 0, 0.65, 0, 1, 0, 0, 0, 0.85, 0, 0.75, 0],
                  },
                ],
              }
            : t,
        ),
      }),
      true,
    );
    setSelectedClipRef({ trackId, clipId });
  };

  const handleImportAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await audioEngine.decodeAndRegisterFile(file);
      const barSec = (60 / Math.max(40, project.bpm)) * 4;
      const lengthBars = Math.max(1, Math.min(project.totalBars, Math.ceil(res.durationSec / barSec)));
      const targetId = selectedTrackId || project.tracks[0]?.id;
      if (!targetId) return;
      const clipId = `cl-file-${Date.now()}`;
      onUpdateProject(
        (p) => ({
          ...p,
          tracks: p.tracks.map((t) =>
            t.id === targetId
              ? {
                  ...t,
                  clips: [
                    ...t.clips,
                    {
                      id: clipId,
                      name: file.name.replace(/\.[^.]+$/, ''),
                      customAudioKey: res.key,
                      startBar: Math.floor(playheadBar),
                      lengthBars,
                      gainDb: 0,
                      fadeInSec: 0.02,
                      fadeOutSec: 0.05,
                      pitchSemitones: 0,
                    },
                  ],
                }
              : t,
          ),
        }),
        true,
      );
      setSelectedClipRef({ trackId: targetId, clipId });
    } catch (err) {
      console.error('Audio import failed:', err);
    } finally {
      e.target.value = '';
    }
  };

  const duplicateSelectedClip = () => {
    if (!selectedClip) return;
    const { track, clip } = selectedClip;
    const nextStart = Math.min(project.totalBars - 1, clip.startBar + clip.lengthBars);
    const copyId = `cl-${Date.now()}`;
    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) =>
          t.id === track.id
            ? { ...t, clips: [...t.clips, { ...clip, id: copyId, name: `${clip.name} Copy`, startBar: nextStart }] }
            : t,
        ),
      }),
      true,
    );
    setSelectedClipRef({ trackId: track.id, clipId: copyId });
  };

  const splitSelectedClip = () => {
    if (!selectedClip) return;
    const { track, clip } = selectedClip;
    if (clip.lengthBars < 2) return;
    const half = clip.lengthBars / 2;
    const secondId = `cl-sp-${Date.now()}`;
    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) =>
          t.id === track.id
            ? {
                ...t,
                clips: t.clips.flatMap((c) =>
                  c.id === clip.id
                    ? [
                        { ...c, lengthBars: half },
                        { ...c, id: secondId, startBar: c.startBar + half, lengthBars: half, name: `${c.name} B` },
                      ]
                    : [c],
                ),
              }
            : t,
        ),
      }),
      true,
    );
  };

  const deleteSelectedClip = () => {
    if (!selectedClip) return;
    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) =>
          t.id === selectedClip.track.id ? { ...t, clips: t.clips.filter((c) => c.id !== selectedClip.clip.id) } : t,
        ),
      }),
      true,
    );
    setSelectedClipRef(null);
  };

  const updateSelectedClip = (patch: Partial<AudioClip>) => {
    if (!selectedClip) return;
    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) =>
          t.id === selectedClip.track.id
            ? { ...t, clips: t.clips.map((c) => (c.id === selectedClip.clip.id ? { ...c, ...patch } : c)) }
            : t,
        ),
      }),
      false,
    );
  };

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const bar = Math.max(0, Math.min(project.totalBars, Math.floor((x / zoomPxPerBar) * 4) / 4));
    onSeekBar(bar);
  };

  const toggleSeqStep = (trackId: string, clipId: string, stepIdx: number) => {
    onUpdateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) =>
          t.id === trackId
            ? {
                ...t,
                clips: t.clips.map((c) =>
                  c.id === clipId && c.pattern
                    ? { ...c, pattern: c.pattern.map((v, i) => (i === stepIdx ? (v > 0 ? 0 : 0.88) : v)) }
                    : c,
                ),
              }
            : t,
        ),
      }),
      false,
    );
  };

  return (
    <div className="h-full flex flex-col studio-view-enter">
      {/* Classic DAW Arranger Toolbar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-white/[0.07] bg-[#101015]">
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={newTrackType}
            onChange={(e) => setNewTrackType(e.target.value as TrackType)}
            className="h-7 px-2 text-xs bg-[#1A1A22] border border-white/10 rounded text-zinc-200 focus:outline-none focus:border-[#C8A96A]"
          >
            <option value="audio">Audio</option>
            <option value="vocal">Vocal</option>
            <option value="instrument">Instrument</option>
            <option value="midi">MIDI</option>
            <option value="bus">Bus</option>
          </select>
          <button
            type="button"
            onClick={addTrack}
            className="h-7 px-2.5 text-xs font-medium rounded accent-btn flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Track
          </button>
          <input ref={fileInputRef} type="file" accept="audio/*" onChange={handleImportAudioFile} className="hidden" />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-7 px-2.5 text-xs font-medium rounded bg-[#1A1A22] hover:bg-[#24242E] border border-white/10 text-zinc-200 flex items-center gap-1 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Import
          </button>

          <div className="w-[1px] h-4 bg-white/10 mx-1" />

          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z)"
            className="h-7 px-2 rounded bg-[#1A1A22] border border-white/10 text-zinc-300 disabled:opacity-35 hover:text-white cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Shift+Z)"
            className="h-7 px-2 rounded bg-[#1A1A22] border border-white/10 text-zinc-300 disabled:opacity-35 hover:text-white cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={!selectedClip}
            onClick={splitSelectedClip}
            className="h-7 px-2 text-xs rounded bg-[#1A1A22] border border-white/10 text-zinc-200 disabled:opacity-35 hover:bg-[#24242E] flex items-center gap-1 cursor-pointer"
          >
            <Scissors className="w-3 h-3" /> Split
          </button>
          <button
            type="button"
            disabled={!selectedClip}
            onClick={duplicateSelectedClip}
            className="h-7 px-2 text-xs rounded bg-[#1A1A22] border border-white/10 text-zinc-200 disabled:opacity-35 hover:bg-[#24242E] flex items-center gap-1 cursor-pointer"
          >
            <Copy className="w-3 h-3" /> Dup
          </button>
          <button
            type="button"
            disabled={!selectedClip}
            onClick={deleteSelectedClip}
            className="h-7 px-2 text-xs rounded bg-[#1A1A22] border border-white/10 text-rose-400 disabled:opacity-35 hover:bg-rose-500/15 flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="hidden md:inline text-[11px] text-zinc-400 mr-1">
            {project.name} · <span className="font-mono text-zinc-300">{project.tracks.length} trk</span>
          </span>
          <button
            type="button"
            onClick={() => onUpdateProject((p) => ({ ...p, loopEnabled: !p.loopEnabled }), false)}
            className={`h-7 px-2 text-xs font-medium rounded border flex items-center gap-1 cursor-pointer ${
              project.loopEnabled
                ? 'bg-[#388BFF]/20 border-[#388BFF]/50 text-[#8EC0FF]'
                : 'bg-[#1A1A22] border-white/10 text-zinc-400'
            }`}
          >
            <Repeat className="w-3 h-3" /> {project.loopStartBar + 1}–{project.loopEndBar}
          </button>
          <button
            type="button"
            onClick={() => onUpdateProject((p) => ({ ...p, totalBars: Math.min(64, p.totalBars + 4) }), true)}
            className="h-7 px-2 text-xs rounded bg-[#1A1A22] border border-white/10 text-zinc-300 hover:text-white cursor-pointer"
          >
            +4 Bars
          </button>
          <button
            type="button"
            onClick={() => setZoomPxPerBar((z) => Math.max(64, z - 20))}
            className="h-7 w-7 flex items-center justify-center rounded bg-[#1A1A22] border border-white/10 text-zinc-300 hover:text-white cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomPxPerBar((z) => Math.min(200, z + 20))}
            className="h-7 w-7 flex items-center justify-center rounded bg-[#1A1A22] border border-white/10 text-zinc-300 hover:text-white cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Upper Split: Track Headers + Timeline */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Track Header Column */}
        <div className="w-[248px] shrink-0 border-r border-white/[0.07] bg-[#0E0E13] flex flex-col">
          <div className="h-10 shrink-0 border-b border-white/[0.07] px-3 flex items-center justify-between text-[10px] font-medium text-zinc-400">
            <span>Tracks ({project.tracks.length}/128)</span>
            <span className="font-mono tabular-nums">{project.timeSignature[0]}/{project.timeSignature[1]} · {project.bpm}</span>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
            {project.tracks.map((track) => {
              const meter = trackMeters[track.id] || { peak: 0, rms: 0, hold: 0, clipped: false };
              const isSelected = selectedTrackId === track.id;
              return (
                <div key={track.id} className={isSelected ? 'bg-[#1B1B24]' : 'hover:bg-[#14141B]'}>
                  <div
                    onClick={() => onSelectTrack(track.id)}
                    className="h-[70px] px-2.5 py-1.5 flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <div className="w-1 h-11 rounded-full shrink-0" style={{ backgroundColor: track.color }} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-white truncate">{track.name}</span>
                        <span className="text-[9px] text-zinc-500 uppercase">{track.type}</span>
                      </div>
                      <div className="mt-1 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); updateTrackDsp(track.id, { mute: !track.dsp.mute }); }}
                          className={`w-5 h-4 text-[9px] font-bold rounded cursor-pointer ${
                            track.dsp.mute ? 'bg-amber-500 text-black' : 'bg-[#23232C] text-zinc-400 hover:text-white'
                          }`}
                        >
                          M
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); updateTrackDsp(track.id, { solo: !track.dsp.solo }); }}
                          className={`w-5 h-4 text-[9px] font-bold rounded cursor-pointer ${
                            track.dsp.solo ? 'bg-[#388BFF] text-white' : 'bg-[#23232C] text-zinc-400 hover:text-white'
                          }`}
                        >
                          S
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); onOpenTrackPlugins(track.id); }}
                          title="Open Channel Plugins & EQ"
                          className="h-4 px-1.5 text-[9px] rounded bg-[#23232C] text-zinc-300 hover:text-[#C8A96A] flex items-center gap-0.5 cursor-pointer"
                        >
                          <Sliders className="w-2.5 h-2.5" /> FX
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); addSampleClipToTrack(track.id, track.clips[0]?.sampleId || 'ketipung_dut'); }}
                          title="Add Clip at Playhead"
                          className="h-4 px-1.5 text-[9px] rounded bg-[#23232C] text-zinc-300 hover:text-white cursor-pointer"
                        >
                          +Clip
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); toggleAutomation(track.id); }}
                          title="Toggle Volume Automation Lane"
                          className={`h-4 px-1.5 text-[9px] font-medium rounded cursor-pointer ${
                            track.automationEnabled
                              ? 'bg-[#388BFF]/25 text-[#8EC0FF] border border-[#388BFF]/50'
                              : 'bg-[#23232C] text-zinc-400 hover:text-white'
                          }`}
                        >
                          Auto
                        </button>
                        {project.tracks.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); deleteTrack(track.id); }}
                            className="ml-auto text-zinc-600 hover:text-rose-400 cursor-pointer"
                            title="Delete Track"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5">
                        {track.dsp.mute ? <VolumeX className="w-3 h-3 text-amber-400 shrink-0" /> : <Volume2 className="w-3 h-3 text-zinc-500 shrink-0" />}
                        <input
                          type="range"
                          min={-48}
                          max={6}
                          step={0.5}
                          value={track.dsp.volumeDb}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => updateTrackDsp(track.id, { volumeDb: Number(e.target.value) })}
                          className="studio-slider flex-1"
                        />
                        <span className="text-[9px] font-mono tabular-nums text-zinc-300 w-8 text-right">
                          {track.dsp.volumeDb.toFixed(0)}dB
                        </span>
                      </div>
                    </div>
                    <PeakMeterBar peak={meter.peak} rms={meter.rms} hold={meter.hold} height={48} width={6} />
                  </div>
                  {track.automationEnabled && (
                    <div className="h-[46px] px-3 border-t border-white/[0.05] bg-[#0B0B10] flex items-center justify-between text-[10px]">
                      <div className="flex flex-col leading-tight">
                        <span className="font-medium text-[#8EC0FF]">Volume Env</span>
                        <span className="text-[9px] text-zinc-500">Click lane · dbl-click rm</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); resetAutomation(track.id); }}
                        className="px-1.5 py-0.5 rounded text-[9px] bg-[#1D1D26] text-zinc-300 hover:text-white border border-white/10 cursor-pointer"
                      >
                        Reset
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Scrollable Multitrack Timeline */}
        <div className="flex-1 overflow-auto bg-[#0A0A0D] relative">
          <div style={{ width: timelineWidth, minWidth: '100%' }} className="relative">
            {/* Bar Ruler & Markers */}
            <div
              onClick={handleRulerClick}
              className="h-10 sticky top-0 z-20 border-b border-white/[0.08] bg-[#121217] cursor-pointer select-none"
            >
              {project.loopEnabled && (
                <div
                  className="absolute top-0 bottom-0 bg-[#388BFF]/15 border-x border-[#388BFF]/55 pointer-events-none"
                  style={{
                    left: project.loopStartBar * zoomPxPerBar,
                    width: Math.max(12, (project.loopEndBar - project.loopStartBar) * zoomPxPerBar),
                  }}
                />
              )}
              {Array.from({ length: project.totalBars }).map((_, barIdx) => (
                <div
                  key={barIdx}
                  className="absolute top-0 bottom-0 border-l border-white/10"
                  style={{ left: barIdx * zoomPxPerBar, width: zoomPxPerBar }}
                >
                  <span className="text-[10px] font-mono tabular-nums text-zinc-400 pl-1.5 pt-1 block">
                    {barIdx + 1}
                  </span>
                </div>
              ))}
              {project.markers.map((mk) => (
                <div
                  key={mk.id}
                  className="absolute top-1 px-1.5 py-0.5 rounded-[2px] text-[9px] font-semibold text-black pointer-events-none"
                  style={{ left: mk.bar * zoomPxPerBar + 20, backgroundColor: mk.color }}
                >
                  {mk.label}
                </div>
              ))}
            </div>

            {/* Track Lanes */}
            <div className="relative divide-y divide-white/[0.05]">
              <div className="absolute inset-0 pointer-events-none">
                {Array.from({ length: project.totalBars }).map((_, i) => (
                  <div
                    key={i}
                    className="absolute top-0 bottom-0 border-l border-white/[0.04]"
                    style={{ left: i * zoomPxPerBar }}
                  />
                ))}
              </div>

              {project.tracks.map((track) => {
                const autoPts = [...(track.automationPoints || [])].sort((a, b) => a.bar - b.bar);
                const laneH = 46;
                const valToY = (v: number) => Math.max(4, Math.min(laneH - 4, laneH - (v / 1.25) * (laneH - 8) - 4));
                const polyPoints =
                  autoPts.length > 0
                    ? autoPts.map((pt) => `${pt.bar * zoomPxPerBar},${valToY(pt.value)}`).join(' ')
                    : `0,${valToY(1)} ${timelineWidth},${valToY(1)}`;

                return (
                  <div key={track.id}>
                    <div
                      className="h-[70px] relative"
                      onDoubleClick={() => addSampleClipToTrack(track.id, track.clips[0]?.sampleId || 'kick')}
                    >
                      {track.clips.map((clip) => {
                        const isClipSelected = selectedClipRef?.clipId === clip.id;
                        const left = clip.startBar * zoomPxPerBar;
                        const width = Math.max(24, clip.lengthBars * zoomPxPerBar - 2);
                        const barsCount = clip.pattern ? Math.min(64, Math.floor(clip.lengthBars * 16)) : 0;

                        return (
                          <div
                            key={clip.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectTrack(track.id);
                              setSelectedClipRef({ trackId: track.id, clipId: clip.id });
                            }}
                            className={`absolute top-1.5 bottom-1.5 rounded-md overflow-hidden cursor-pointer select-none transition-shadow ${
                              isClipSelected ? 'ring-1 ring-[#E6CFA0] shadow-[0_0_0_1px_rgba(200,169,106,0.4)]' : 'hover:brightness-110'
                            }`}
                            style={{
                              left,
                              width,
                              background: `linear-gradient(180deg, ${track.color}38 0%, ${track.color}1C 100%)`,
                              border: `1px solid ${track.color}66`,
                            }}
                          >
                            <div className="h-4 px-2 flex items-center justify-between text-[10px] font-medium text-white/95 bg-black/25">
                              <span className="truncate">{clip.name}</span>
                              {clip.pitchSemitones !== 0 && (
                                <span className="font-mono text-[9px] text-amber-200 ml-1 shrink-0">
                                  {clip.pitchSemitones > 0 ? '+' : ''}{clip.pitchSemitones}st
                                </span>
                              )}
                            </div>
                            <div className="absolute inset-x-1 top-4 bottom-1 flex items-center gap-[2px] overflow-hidden">
                              {clip.pattern && barsCount > 0 ? (
                                Array.from({ length: barsCount }).map((_, idx) => {
                                  const vel = clip.pattern![idx % clip.pattern!.length];
                                  const hPct = vel > 0 ? Math.max(18, vel * 92) : 6;
                                  return (
                                    <div
                                      key={idx}
                                      className="flex-1 rounded-[1px]"
                                      style={{
                                        height: `${hPct}%`,
                                        backgroundColor: vel > 0 ? track.color : 'rgba(255,255,255,0.08)',
                                        opacity: vel > 0 ? 0.85 : 0.4,
                                      }}
                                    />
                                  );
                                })
                              ) : clip.notes && clip.notes.length > 0 ? (
                                clip.notes.map((n, idx) => (
                                  <div
                                    key={idx}
                                    className="absolute h-2 rounded-[1px]"
                                    style={{
                                      left: `${(n.step / 16) * 100}%`,
                                      width: '6%',
                                      bottom: `${Math.min(82, Math.max(8, ((n.midi - 48) / 36) * 80))}%`,
                                      backgroundColor: track.color,
                                    }}
                                  />
                                ))
                              ) : (
                                audioEngine.getCustomBufferPeaks(clip.customAudioKey || '', 48).map((pk, idx) => (
                                  <div
                                    key={idx}
                                    className="flex-1 rounded-[1px]"
                                    style={{
                                      height: `${Math.max(10, pk * 95)}%`,
                                      backgroundColor: track.color,
                                      opacity: 0.85,
                                    }}
                                  />
                                ))
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {track.automationEnabled && (
                      <div
                        className="h-[46px] relative border-t border-white/[0.05] bg-[#0B0B10]/90 cursor-crosshair select-none"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const x = e.clientX - rect.left;
                          const y = e.clientY - rect.top;
                          const bar = x / zoomPxPerBar;
                          const val = ((laneH - 4 - y) / (laneH - 8)) * 1.25;
                          upsertAutomationPoint(track.id, bar, val);
                        }}
                      >
                        {/* 0 dB Unity Reference Line */}
                        <div
                          className="absolute inset-x-0 border-t border-dashed border-white/15 pointer-events-none"
                          style={{ top: valToY(1) }}
                        />
                        <svg width={timelineWidth} height={laneH} className="absolute inset-0 pointer-events-none">
                          <polyline
                            fill="none"
                            stroke="#388BFF"
                            strokeWidth={1.75}
                            strokeLinejoin="round"
                            points={polyPoints}
                          />
                        </svg>
                        {autoPts.map((pt) => (
                          <button
                            key={pt.id}
                            type="button"
                            onClick={(e) => e.stopPropagation()}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              removeAutomationPoint(track.id, pt.id);
                            }}
                            title={`Bar ${(pt.bar + 1).toFixed(2)} · Gain ${Math.round(pt.value * 100)}% (Double-click to remove)`}
                            className="absolute w-2.5 h-2.5 -ml-[5px] -mt-[5px] rounded-full bg-[#E6CFA0] border border-[#0B0B10] shadow hover:scale-125 transition-transform cursor-pointer z-10"
                            style={{
                              left: pt.bar * zoomPxPerBar,
                              top: valToY(pt.value),
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Playhead Cursor */}
              <div
                className="absolute top-0 bottom-0 w-[2px] bg-[#E6CFA0] z-30 pointer-events-none shadow-[0_0_8px_rgba(200,169,106,0.75)]"
                style={{ left: playheadBar * zoomPxPerBar }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Classic Standard DAW Docked Lower Console Panel */}
      <div className="shrink-0 border-t border-white/[0.1] bg-[#0D0D12] flex flex-col">
        {/* Dock Tab Bar */}
        <div className="h-8 px-3 border-b border-white/[0.06] flex items-center justify-between bg-[#111117]">
          <div className="flex items-center gap-1">
            {([
              { id: 'mixer', label: 'Mixer Console' },
              { id: 'eq', label: `Channel EQ (${selectedTrack?.name || 'Track'})` },
              { id: 'sequencer', label: 'Quick Pattern' },
              { id: 'clip', label: 'Clip Editor' },
            ] as { id: DockTab; label: string }[]).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDockTab(t.id)}
                className={`h-6 px-2.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  dockTab === t.id ? 'bg-[#C8A96A] text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setDockTab((prev) => (prev === 'hidden' ? 'mixer' : 'hidden'))}
            className="text-zinc-400 hover:text-white flex items-center gap-1 text-[11px] cursor-pointer"
          >
            {dockTab === 'hidden' ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" /> Show Dock
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" /> Hide
              </>
            )}
          </button>
        </div>

        {/* Dock Body */}
        {dockTab === 'mixer' && (
          <div className="h-[196px] flex overflow-x-auto px-3 py-2 gap-2">
            {project.tracks.map((tr) => {
              const meter = trackMeters[tr.id] || { peak: 0, rms: 0, hold: 0, clipped: false };
              return (
                <div
                  key={tr.id}
                  onClick={() => onSelectTrack(tr.id)}
                  className={`w-[92px] shrink-0 rounded-md border px-2 py-1.5 flex flex-col justify-between cursor-pointer ${
                    selectedTrackId === tr.id ? 'bg-[#191922] border-[#C8A96A]/45' : 'bg-[#131319] border-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: tr.color }} />
                    <span className="text-[10px] font-semibold text-white truncate">{tr.name}</span>
                  </div>
                  <div className="flex items-center justify-center gap-2 my-1">
                    <ChannelFader
                      valueDb={tr.dsp.volumeDb}
                      height={104}
                      onChange={(db) => updateTrackDsp(tr.id, { volumeDb: db })}
                    />
                    <PeakMeterBar peak={meter.peak} rms={meter.rms} hold={meter.hold} height={100} width={7} />
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); updateTrackDsp(tr.id, { mute: !tr.dsp.mute }); }}
                      className={`flex-1 h-4 text-[9px] font-bold rounded cursor-pointer ${tr.dsp.mute ? 'bg-amber-500 text-black' : 'bg-[#21212A] text-zinc-400'}`}
                    >
                      M
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); updateTrackDsp(tr.id, { solo: !tr.dsp.solo }); }}
                      className={`flex-1 h-4 text-[9px] font-bold rounded cursor-pointer ${tr.dsp.solo ? 'bg-[#388BFF] text-white' : 'bg-[#21212A] text-zinc-400'}`}
                    >
                      S
                    </button>
                  </div>
                </div>
              );
            })}
            {/* Master dock strip */}
            <div className="w-[104px] shrink-0 rounded-md border border-[#C8A96A]/40 bg-[#1A1813] px-2 py-1.5 flex flex-col justify-between ml-auto">
              <div className="text-[10px] font-bold text-[#E6CFA0] text-center">MASTER</div>
              <div className="flex items-center justify-center my-1">
                <ChannelFader
                  valueDb={project.master.masterGainDb}
                  height={104}
                  onChange={(db) => onUpdateProject((p) => ({ ...p, master: { ...p.master, masterGainDb: db } }), false)}
                />
              </div>
              <div className="text-[9px] font-mono text-zinc-400 text-center">Main Out</div>
            </div>
          </div>
        )}

        {dockTab === 'eq' && selectedTrack && (
          <div className="h-[196px] px-4 py-3 flex items-center gap-5 overflow-x-auto">
            <div className="w-[360px] shrink-0">
              <EqCurveCanvas
                lowGain={selectedTrack.dsp.eqLowGain}
                mid1Freq={selectedTrack.dsp.eqMid1Freq}
                mid1Gain={selectedTrack.dsp.eqMid1Gain}
                mid2Freq={selectedTrack.dsp.eqMid2Freq}
                mid2Gain={selectedTrack.dsp.eqMid2Gain}
                highGain={selectedTrack.dsp.eqHighGain}
                hpfFreq={selectedTrack.dsp.hpfFreq}
                lpfFreq={selectedTrack.dsp.lpfFreq}
                height={158}
              />
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <RotaryKnob label="HPF" value={selectedTrack.dsp.hpfFreq} min={20} max={400} step={5} unit="Hz" size={48} onChange={(v) => updateTrackDsp(selectedTrack.id, { hpfFreq: v })} />
              <RotaryKnob label="Low" value={selectedTrack.dsp.eqLowGain} min={-12} max={12} bipolar unit="dB" size={48} onChange={(v) => updateTrackDsp(selectedTrack.id, { eqLowGain: v })} />
              <RotaryKnob label="Mid 1" value={selectedTrack.dsp.eqMid1Gain} min={-12} max={12} bipolar unit="dB" accent="#388BFF" size={48} onChange={(v) => updateTrackDsp(selectedTrack.id, { eqMid1Gain: v })} />
              <RotaryKnob label="Mid 2" value={selectedTrack.dsp.eqMid2Gain} min={-12} max={12} bipolar unit="dB" accent="#E59A34" size={48} onChange={(v) => updateTrackDsp(selectedTrack.id, { eqMid2Gain: v })} />
              <RotaryKnob label="High" value={selectedTrack.dsp.eqHighGain} min={-12} max={12} bipolar unit="dB" size={48} onChange={(v) => updateTrackDsp(selectedTrack.id, { eqHighGain: v })} />
              <RotaryKnob label="Pan" value={selectedTrack.dsp.pan} min={-1} max={1} step={0.05} bipolar size={48} formatValue={(v) => (Math.abs(v) < 0.05 ? 'C' : v < 0 ? `L${Math.round(-v * 100)}` : `R${Math.round(v * 100)}`)} onChange={(v) => updateTrackDsp(selectedTrack.id, { pan: v })} />
              <RotaryKnob label="Reverb" value={selectedTrack.dsp.sendReverb} min={0} max={1} step={0.02} accent="#388BFF" size={48} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateTrackDsp(selectedTrack.id, { sendReverb: v })} />
              <RotaryKnob label="Delay" value={selectedTrack.dsp.sendDelay} min={0} max={1} step={0.02} accent="#388BFF" size={48} formatValue={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateTrackDsp(selectedTrack.id, { sendDelay: v })} />
            </div>
          </div>
        )}

        {dockTab === 'sequencer' && (
          <div className="h-[196px] overflow-y-auto px-4 py-2.5 space-y-1.5">
            {project.tracks.filter((t) => t.clips.some((c) => c.pattern)).slice(0, 6).map((tr) => {
              const patClip = tr.clips.find((c) => c.pattern)!;
              return (
                <div key={tr.id} className="flex items-center gap-2 min-w-[680px]">
                  <span className="w-28 text-[11px] font-medium text-zinc-200 truncate">{tr.name}</span>
                  <div className="flex-1 grid grid-cols-16 gap-1">
                    {patClip.pattern!.map((vel, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleSeqStep(tr.id, patClip.id, idx)}
                        className="h-6 rounded-[2px] border cursor-pointer"
                        style={{
                          backgroundColor: vel > 0 ? tr.color : idx % 4 === 0 ? '#1C1C25' : '#13131A',
                          borderColor: vel > 0 ? tr.color : 'rgba(255,255,255,0.06)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {dockTab === 'clip' && (
          <div className="h-[120px] px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            {selectedClip ? (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: selectedClip.track.color }} />
                  <div>
                    <div className="font-semibold text-white truncate">{selectedClip.clip.name}</div>
                    <div className="text-[11px] text-zinc-400 font-mono tabular-nums">
                      Track: {selectedClip.track.name} · Bar {selectedClip.clip.startBar + 1} ({selectedClip.clip.lengthBars} bars)
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-5">
                  <label className="flex items-center gap-2 text-zinc-400">
                    <span>Start Bar</span>
                    <input
                      type="number"
                      min={0}
                      max={project.totalBars - 1}
                      step={0.5}
                      value={selectedClip.clip.startBar}
                      onChange={(e) => updateSelectedClip({ startBar: Math.max(0, Number(e.target.value)) })}
                      className="w-16 px-2 py-1 rounded bg-[#1A1A22] border border-white/10 font-mono tabular-nums text-white"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-zinc-400">
                    <span>Gain</span>
                    <input
                      type="range"
                      min={-24}
                      max={12}
                      step={0.5}
                      value={selectedClip.clip.gainDb}
                      onChange={(e) => updateSelectedClip({ gainDb: Number(e.target.value) })}
                      className="studio-slider w-24"
                    />
                    <span className="font-mono tabular-nums text-zinc-200 w-11">{selectedClip.clip.gainDb.toFixed(1)} dB</span>
                  </label>
                  <label className="flex items-center gap-2 text-zinc-400">
                    <span>Pitch</span>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={1}
                      value={selectedClip.clip.pitchSemitones}
                      onChange={(e) => updateSelectedClip({ pitchSemitones: Number(e.target.value) })}
                      className="studio-slider w-24"
                    />
                    <span className="font-mono tabular-nums text-zinc-200 w-9">
                      {selectedClip.clip.pitchSemitones > 0 ? '+' : ''}{selectedClip.clip.pitchSemitones}st
                    </span>
                  </label>
                </div>
              </>
            ) : (
              <div className="text-zinc-500">Click any audio or MIDI clip on the timeline to edit its start bar, gain, or pitch.</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
