import React, { useRef, useState } from 'react';
import { Film, Mic, Globe, Play, Upload, Radio } from 'lucide-react';
import type { DawProject, MeterLevels } from '../../types/daw';
import { audioEngine } from '../../audio/engine';
import { RotaryKnob } from '../StudioControls';

interface MediaSuiteViewProps {
  project: DawProject;
  masterMeters: MeterLevels;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
}

export const MediaSuiteView: React.FC<MediaSuiteViewProps> = ({
  project,
  masterMeters,
  onUpdateProject,
}) => {
  const [tab, setTab] = useState<'podcast' | 'video' | 'external'>('podcast');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoName, setVideoName] = useState<string | null>(null);
  const [ytInput, setYtInput] = useState('');
  const [ytEmbedId, setYtEmbedId] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleVideoImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(URL.createObjectURL(file));
    setVideoName(file.name);
    e.target.value = '';
  };

  const parseYouTubeId = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const match = trimmed.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  };

  const loadYouTube = () => {
    const id = parseYouTubeId(ytInput);
    if (id) setYtEmbedId(id);
  };

  const applyPodcastPreset = (target: '-16' | '-14') => {
    onUpdateProject(
      (p) => ({
        ...p,
        genre: 'Podcast',
        master: {
          ...p.master,
          lowGainDb: -0.5,
          midGainDb: 1.5,
          highGainDb: 1.3,
          compThresholdDb: target === '-14' ? -17 : -20,
          compRatio: 4.0,
          stereoWidth: 0.85,
          limiterCeilingDb: -1.0,
          bypassMastering: false,
        },
      }),
      true,
    );
  };

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 bg-[#0A0A0D] studio-view-enter">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#C8A96A]">
            <Film className="w-3.5 h-3.5" /> Broadcast, Video Sync & Authorized External Media
          </div>
          <h2 className="font-[Plus_Jakarta_Sans] text-2xl font-bold text-white mt-0.5">Media & Broadcast Suite</h2>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#121218] border border-white/[0.06]">
          <button
            type="button"
            onClick={() => setTab('podcast')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 cursor-pointer ${
              tab === 'podcast' ? 'bg-[#C8A96A] text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Mic className="w-3.5 h-3.5" /> Podcast
          </button>
          <button
            type="button"
            onClick={() => setTab('video')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 cursor-pointer ${
              tab === 'video' ? 'bg-[#C8A96A] text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Film className="w-3.5 h-3.5" /> Video Audio
          </button>
          <button
            type="button"
            onClick={() => setTab('external')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 cursor-pointer ${
              tab === 'external' ? 'bg-[#C8A96A] text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5" /> External Media
          </button>
        </div>
      </div>

      {/* PODCAST SUITE */}
      {tab === 'podcast' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="studio-panel rounded-lg p-5 space-y-5">
            <div>
              <h3 className="text-sm font-semibold text-white">Broadcast Voice Processing Chain</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Optimized speech clarity, gentle compression, and broadcast loudness target.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyPodcastPreset('-16')}
                className="h-9 px-3.5 text-xs font-semibold rounded-md bg-[#1B1B24] hover:bg-[#242430] border border-white/10 text-white cursor-pointer"
              >
                Apple / Podcast (-16 LUFS)
              </button>
              <button
                type="button"
                onClick={() => applyPodcastPreset('-14')}
                className="h-9 px-3.5 text-xs font-semibold rounded-md bg-[#1B1B24] hover:bg-[#242430] border border-white/10 text-white cursor-pointer"
              >
                YouTube / Streaming (-14 LUFS)
              </button>
            </div>
            <div className="grid grid-cols-4 gap-3 pt-2">
              <RotaryKnob label="Warmth" value={project.master.lowGainDb} min={-6} max={6} defaultValue={0} bipolar unit="dB" size={48} onChange={(v) => onUpdateProject((p) => ({ ...p, master: { ...p.master, lowGainDb: v } }), false)} />
              <RotaryKnob label="Voice Mid" value={project.master.midGainDb} min={-6} max={6} defaultValue={1.4} bipolar unit="dB" size={48} accent="#388BFF" onChange={(v) => onUpdateProject((p) => ({ ...p, master: { ...p.master, midGainDb: v } }), false)} />
              <RotaryKnob label="Air" value={project.master.highGainDb} min={-6} max={6} defaultValue={1.2} bipolar unit="dB" size={48} onChange={(v) => onUpdateProject((p) => ({ ...p, master: { ...p.master, highGainDb: v } }), false)} />
              <RotaryKnob label="Comp Thr" value={project.master.compThresholdDb} min={-32} max={0} defaultValue={-20} unit="dB" size={48} accent="#E59A34" onChange={(v) => onUpdateProject((p) => ({ ...p, master: { ...p.master, compThresholdDb: v } }), false)} />
            </div>
          </div>

          <div className="studio-panel rounded-lg p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Broadcast Soundboard & Loudness</h3>
              <p className="text-xs text-zinc-400 mt-0.5">Trigger intro/outro cues directly into the live master bus.</p>
            </div>
            <div className="p-4 rounded-md bg-[#09090D] border border-white/[0.06] flex items-center justify-between">
              <span className="text-xs text-zinc-400">Live Broadcast Meter</span>
              <span className="text-xl font-mono tabular-nums font-bold text-[#E6CFA0]">
                {masterMeters.lufsApprox > -59 ? `${masterMeters.lufsApprox.toFixed(1)} LUFS` : '--.- LUFS'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: 'Intro Pad Swell', sample: 'pad_c3' as const },
                { label: 'Transition Riser', sample: 'riser_fx' as const },
                { label: 'News Chime', sample: 'epiano_c4' as const },
                { label: 'Outro Strings', sample: 'strings_c4' as const },
              ].map((cue) => (
                <button
                  key={cue.label}
                  type="button"
                  onClick={() => audioEngine.playSample(cue.sample, 0.85)}
                  className="h-11 px-3 rounded-md bg-[#181821] hover:bg-[#22222E] border border-white/10 text-xs font-medium text-white flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-[#C8A96A]" /> {cue.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIDEO AUDIO PRODUCTION */}
      {tab === 'video' && (
        <div className="studio-panel rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Local Video Preview & Audio Sync</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Import a local MP4/WebM video file for scoring, dubbing, or voiceover synchronization.
              </p>
            </div>
            <div>
              <input ref={fileRef} type="file" accept="video/*" onChange={handleVideoImport} className="hidden" />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-9 px-3.5 text-xs font-semibold rounded-md accent-btn flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Import Video File
              </button>
            </div>
          </div>

          {videoUrl ? (
            <div className="space-y-2">
              <video ref={videoRef} src={videoUrl} controls className="w-full max-h-[420px] rounded-lg bg-black border border-white/10" />
              <div className="text-xs text-zinc-400">Loaded: <span className="text-white">{videoName}</span></div>
            </div>
          ) : (
            <div className="h-64 rounded-lg border border-dashed border-white/15 bg-[#09090D] flex flex-col items-center justify-center text-center px-6">
              <Film className="w-8 h-8 text-zinc-600 mb-3" />
              <div className="text-sm font-medium text-zinc-300">No video loaded yet</div>
              <p className="text-xs text-zinc-500 mt-1 max-w-md">
                Click "Import Video File" to preview your local video alongside the BPA audio workstation.
              </p>
            </div>
          )}
        </div>
      )}

      {/* EXTERNAL AUTHORIZED MEDIA */}
      {tab === 'external' && (
        <div className="studio-panel rounded-lg p-5 space-y-4">
          <div className="flex items-start gap-3">
            <Radio className="w-4 h-4 text-[#C8A96A] mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-white">Authorized Online Media & Official YouTube Player</h3>
              <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                Uses the official YouTube embed player only. Does not extract, download, or bypass DRM protections.
                For Windows loopback / Stereo Mix routing into the mixer console, enable your OS virtual cable or loopback input in the Recording Studio.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="Paste official YouTube URL or video ID..."
              value={ytInput}
              onChange={(e) => setYtInput(e.target.value)}
              className="flex-1 min-w-[240px] h-9 px-3 text-xs rounded-md bg-[#0E0E13] border border-white/10 text-white focus:outline-none focus:border-[#C8A96A]"
            />
            <button
              type="button"
              onClick={loadYouTube}
              className="h-9 px-4 text-xs font-semibold rounded-md accent-btn cursor-pointer"
            >
              Load Official Embed
            </button>
          </div>

          {ytEmbedId ? (
            <div className="aspect-video w-full max-w-3xl rounded-lg overflow-hidden border border-white/10 bg-black">
              <iframe
                title="Official YouTube Media Player"
                src={`https://www.youtube-nocookie.com/embed/${ytEmbedId}`}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="h-44 rounded-lg border border-white/[0.06] bg-[#09090D] flex items-center justify-center text-xs text-zinc-500">
              Enter an official YouTube link above to audition authorized reference media inside the studio.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
