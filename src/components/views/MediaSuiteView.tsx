import React, { useEffect, useRef, useState } from 'react';
import { Film, Mic, Globe, Play, Upload, Radio, Search, ExternalLink, Loader2, Cable, Volume2, VolumeX, RotateCcw, RefreshCw, Circle, Square } from 'lucide-react';
import type { DawProject, MeterLevels } from '../../types/daw';
import { audioEngine } from '../../audio/engine';
import { PeakMeterBar, RotaryKnob } from '../StudioControls';

interface YouTubeSearchItem {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
}

interface BpaDesktopBridge {
  isElectron?: boolean;
  searchYouTube?: (query: string) => Promise<{ items: YouTubeSearchItem[]; error?: string }>;
  openYouTubeWindow?: (urlOrQuery?: string) => Promise<boolean>;
}

const QUICK_YT_TOPICS = [
  'Dangdut Koplo Full Album',
  'Campursari Live',
  'Electone Organ Tunggal',
  'Cek Sound Subwoofer Bass',
  'Karaoke Indonesia',
  'DJ Remix Full Bass',
];

interface MediaSuiteViewProps {
  project: DawProject;
  masterMeters: MeterLevels;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
  onNowPlayingChange?: (info: { title: string | null; active: boolean }) => void;
}

export const MediaSuiteView: React.FC<MediaSuiteViewProps> = ({
  project,
  masterMeters,
  onUpdateProject,
  onNowPlayingChange,
}) => {
  const [tab, setTab] = useState<'podcast' | 'video' | 'external'>('external');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoName, setVideoName] = useState<string | null>(null);

  const [ytSearchQuery, setYtSearchQuery] = useState('');
  const [ytResults, setYtResults] = useState<YouTubeSearchItem[]>([]);
  const [ytSearching, setYtSearching] = useState(false);
  const [ytSearchError, setYtSearchError] = useState<string | null>(null);

  const [ytInput, setYtInput] = useState('');
  const [ytEmbedId, setYtEmbedId] = useState<string | null>(null);
  const [ytEmbedTitle, setYtEmbedTitle] = useState<string | null>(null);

  // Live YouTube / Soundcard / Streaming Broadcast Capture -> EQ & DSP Rack
  const [captureMode, setCaptureMode] = useState<'tab' | 'device'>('tab');
  const [inputDevices, setInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedInputId, setSelectedInputId] = useState<string>('default');
  const [extActive, setExtActive] = useState(false);
  const [extLabel, setExtLabel] = useState('');
  const [extError, setExtError] = useState<string | null>(null);
  const [policyBlocked, setPolicyBlocked] = useState(false);
  const [extLevel, setExtLevel] = useState(0);
  const [extGainDb, setExtGainDb] = useState(0);
  const [extLowDb, setExtLowDb] = useState(0);
  const [extMidDb, setExtMidDb] = useState(0);
  const [extHighDb, setExtHighDb] = useState(0);
  const [extComp, setExtComp] = useState(true);
  const [extReverb, setExtReverb] = useState(0);
  const [extDucking, setExtDucking] = useState(false);
  const [extMonitor, setExtMonitor] = useState(true);
  const [broadcastRec, setBroadcastRec] = useState(false);
  const [broadcastNote, setBroadcastNote] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const desktopBridge = (typeof window !== 'undefined'
    ? (window as unknown as { bpaDesktop?: BpaDesktopBridge }).bpaDesktop
    : undefined);

  const isInsideIframe = typeof window !== 'undefined' && window.self !== window.top && !desktopBridge?.isElectron;

  const scanInputDevices = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      setInputDevices(list.filter((d) => d.kind === 'audioinput'));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void scanInputDevices();
    const id = window.setInterval(() => {
      const alive = audioEngine.isSystemAudioActive();
      setExtActive(alive);
      setExtLevel(alive ? audioEngine.getExternalAudioLevel() : 0);
    }, 60);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    audioEngine.updateExternalAudioDsp({
      gainDb: extGainDb,
      lowDb: extLowDb,
      midDb: extMidDb,
      highDb: extHighDb,
      compEnabled: extComp,
      reverbSend: extReverb,
      ducking: extDucking,
      monitor: extMonitor,
    });
  }, [extGainDb, extLowDb, extMidDb, extHighDb, extComp, extReverb, extDucking, extMonitor]);

  const toggleSystemAudio = async (forcedMode?: 'tab' | 'device') => {
    const modeToUse = forcedMode || captureMode;
    setExtError(null);
    setPolicyBlocked(false);

    if (extActive && !forcedMode) {
      audioEngine.stopSystemAudioCapture();
      setExtActive(false);
      setExtLabel('');
      return;
    }

    const commonOpts = {
      gainDb: extGainDb,
      lowDb: extLowDb,
      midDb: extMidDb,
      highDb: extHighDb,
      compEnabled: extComp,
      reverbSend: extReverb,
      ducking: extDucking,
      monitor: modeToUse === 'tab' && desktopBridge?.isElectron ? false : extMonitor,
    };

    if (modeToUse === 'device') {
      const res = await audioEngine.startExternalInputCapture(selectedInputId, commonOpts);
      if (res.ok) {
        setExtActive(true);
        setExtLabel(res.label);
        void scanInputDevices();
      } else {
        setExtError(res.error || 'Gagal membuka input soundcard / Stereo Mix / VB-Cable.');
      }
      return;
    }

    const res = await audioEngine.startSystemAudioCapture(commonOpts);
    if (res.ok) {
      if (desktopBridge?.isElectron) setExtMonitor(false);
      setExtActive(true);
      setExtLabel(res.label);
    } else {
      setPolicyBlocked(Boolean(res.policyBlocked));
      setExtError(res.error || 'Gagal menangkap audio YouTube / sistem.');
    }
  };

  const toggleBroadcastRecording = async () => {
    setBroadcastNote(null);
    if (!broadcastRec) {
      const started = audioEngine.startLiveBroadcastRecording();
      if (started) {
        setBroadcastRec(true);
        setBroadcastNote('Sedang merekam Master Live Broadcast (Audio + EQ + DSP)...');
      }
      return;
    }
    setBroadcastRec(false);
    const blob = await audioEngine.stopLiveBroadcastRecording();
    if (blob && blob.size > 0) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bpa-live-broadcast-${Date.now()}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      setBroadcastNote(`Rekaman Live Broadcast tersimpan (${(blob.size / (1024 * 1024)).toFixed(2)} MB).`);
    }
  };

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
    const match = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  };

  const loadYouTube = () => {
    const id = parseYouTubeId(ytInput);
    if (id) {
      setYtEmbedId(id);
      setYtEmbedTitle(null);
      onNowPlayingChange?.({ title: `YouTube Video (${id})`, active: true });
    }
  };

  const runYouTubeSearch = async (rawQuery?: string) => {
    const q = (rawQuery ?? ytSearchQuery).trim();
    if (!q) return;
    setYtSearchQuery(q);
    setYtSearching(true);
    setYtSearchError(null);

    try {
      if (desktopBridge?.searchYouTube) {
        const res = await desktopBridge.searchYouTube(q);
        setYtResults(res.items || []);
        if (res.error) setYtSearchError(res.error);
        else if (!res.items || res.items.length === 0) {
          setYtSearchError('Tidak ada hasil ditemukan. Coba kata kunci lain atau buka Jendela YouTube.');
        }
      } else {
        const resp = await fetch(`/api/youtube-search?q=${encodeURIComponent(q)}`);
        const data = await resp.json();
        if (!resp.ok) {
          setYtSearchError(data?.error || 'Pencarian YouTube gagal.');
          setYtResults([]);
        } else {
          setYtResults(Array.isArray(data?.items) ? data.items : []);
          if (!data?.items?.length) {
            setYtSearchError('Tidak ada hasil ditemukan. Coba kata kunci lain.');
          }
        }
      }
    } catch {
      setYtSearchError('Koneksi internet diperlukan untuk mencari video YouTube.');
      setYtResults([]);
    } finally {
      setYtSearching(false);
    }
  };

  const openFullYouTube = (urlOrQuery?: string) => {
    if (desktopBridge?.openYouTubeWindow) {
      desktopBridge.openYouTubeWindow(urlOrQuery || ytSearchQuery.trim() || undefined);
    }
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

  const externalYtHref = ytSearchQuery.trim()
    ? `https://www.youtube.com/results?search_query=${encodeURIComponent(ytSearchQuery.trim())}`
    : 'https://www.youtube.com';

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 bg-[#0A0A0D] studio-view-enter">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#C8A96A]">
            <Film className="w-3.5 h-3.5" /> Broadcast, Video Sync & YouTube Reference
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
            <Globe className="w-3.5 h-3.5" /> YouTube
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
                Click &quot;Import Video File&quot; to preview your local video alongside the BPA audio workstation.
              </p>
            </div>
          )}
        </div>
      )}

      {/* YOUTUBE PC CAPTURE & LIVE STREAMING BROADCAST */}
      {tab === 'external' && (
        <div className="studio-panel rounded-lg p-5 space-y-5">
          {/* Primary Workflow: Dedicated YouTube PC Capture + Live Streaming Broadcast */}
          <div className="rounded-lg bg-[#0E0E15] border border-[#C8A96A]/45 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <Radio className="w-4 h-4 text-[#C8A96A] mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-white">Capture Audio YouTube &amp; Live Streaming Broadcast</h3>
                  <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                    Masuk langsung ke <strong>EQ, Broadcast Compressor, Reverb, Ducking MC, EQ 31-Band &amp; DSP Rack</strong> — tetap hidup terus saat pindah menu lain.
                  </p>
                </div>
              </div>

              {/* Mode Switcher: Tab PC vs Soundcard/Streaming */}
              <div className="flex items-center bg-[#15151E] border border-white/10 rounded-md p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => { setCaptureMode('tab'); setExtError(null); setPolicyBlocked(false); }}
                  className={`h-7 px-3 text-[11px] font-semibold rounded cursor-pointer ${
                    captureMode === 'tab' ? 'bg-[#C8A96A] text-black' : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  Capture Tab / PC
                </button>
                <button
                  type="button"
                  onClick={() => { setCaptureMode('device'); setExtError(null); setPolicyBlocked(false); }}
                  className={`h-7 px-3 text-[11px] font-semibold rounded cursor-pointer ${
                    captureMode === 'device' ? 'bg-[#C8A96A] text-black' : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  Soundcard / Live Streaming
                </button>
              </div>
            </div>

            {captureMode === 'tab' ? (
              <>
                {/* Clean 2-Step PC Capture Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {desktopBridge?.openYouTubeWindow ? (
                    <button
                      type="button"
                      onClick={() => openFullYouTube()}
                      className="h-11 px-4 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4" /> 1. Buka YouTube PC
                    </button>
                  ) : (
                    <a
                      href={externalYtHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-11 px-4 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <ExternalLink className="w-4 h-4" /> 1. Buka YouTube di Tab Baru
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleSystemAudio()}
                    className={`h-11 px-4 rounded-md text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                      extActive
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'accent-btn'
                    }`}
                  >
                    <Cable className="w-4 h-4" />
                    {extActive ? '2. Putus Capture Audio' : '2. Capture Audio YouTube'}
                  </button>
                </div>

                {isInsideIframe && !extActive && (
                  <div className="p-3 rounded-md bg-sky-500/10 border border-sky-500/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-sky-200">
                    <span>
                      Anda sedang di pratinjau iframe. Untuk <strong>Capture Tab/Layar</strong>, buka di tab browser penuh atau pakai mode <strong>Soundcard / Live Streaming</strong>.
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={typeof window !== 'undefined' ? window.location.href : '/'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-7 px-3 rounded bg-sky-500 hover:bg-sky-400 text-black font-bold flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> Buka di Tab Penuh
                      </a>
                      <button
                        type="button"
                        onClick={() => { setCaptureMode('device'); setExtError(null); setPolicyBlocked(false); }}
                        className="h-7 px-3 rounded bg-[#1B1B26] hover:bg-[#262635] border border-white/15 text-white font-semibold cursor-pointer"
                      >
                        Pakai Mode Soundcard
                      </button>
                    </div>
                  </div>
                )}

                <div className="text-[11px] text-zinc-400 bg-[#09090E] border border-white/[0.06] rounded-md px-3 py-2 leading-relaxed">
                  {desktopBridge?.isElectron
                    ? 'Mode Windows (.exe): Klik (1) lalu putar lagu di jendela YouTube, kemudian klik (2). Audio sistem langsung tertangkap tanpa Stereo Mix.'
                    : 'Mode Chrome / Edge Tab Penuh: Klik (1) lalu putar YouTube, kemudian klik (2) → pilih tab YouTube → centang "Bagikan audio tab".'}
                </div>
              </>
            ) : (
              /* Mode B: Universal Soundcard / USB Mixer / OBS / Stereo Mix / VB-Cable for Live Streaming */
              <div className="space-y-3">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[230px] space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-zinc-300 font-medium">Pilih Input Soundcard / Mixer USB / Stereo Mix / VB-Cable</span>
                      <button
                        type="button"
                        onClick={scanInputDevices}
                        className="text-[#C8A96A] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" /> Refresh Perangkat
                      </button>
                    </div>
                    <select
                      value={selectedInputId}
                      onChange={(e) => setSelectedInputId(e.target.value)}
                      className="w-full h-10 px-3 text-xs rounded-md bg-[#14141C] border border-white/15 text-white focus:outline-none focus:border-[#C8A96A]"
                    >
                      <option value="default">Default System Soundcard / Mic / Line-In</option>
                      {inputDevices.map((d, i) => (
                        <option key={d.deviceId || `ext-in-${i}`} value={d.deviceId}>
                          {d.label || `Audio Input ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSystemAudio('device')}
                    className={`h-10 px-5 rounded-md text-xs font-bold flex items-center gap-2 cursor-pointer shrink-0 ${
                      extActive ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'accent-btn'
                    }`}
                  >
                    <Cable className="w-4 h-4" />
                    {extActive ? 'Putus Input Live' : 'Hubungkan Input Live'}
                  </button>
                </div>
                <div className="text-[11px] text-zinc-400 bg-[#09090E] border border-white/[0.06] rounded-md px-3 py-2 leading-relaxed">
                  Cocok untuk <strong>Live Streaming TikTok / YouTube / OBS / Mixer USB / Soundcard V8 / Focusrite / Behringer / Stereo Mix</strong> — berjalan mulus di semua browser &amp; Windows .exe tanpa terblokir iframe!
                </div>
              </div>
            )}

            {extError && (
              <div className="p-3 rounded bg-amber-500/12 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-200">
                <span>{extError}</span>
                {policyBlocked && (
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={typeof window !== 'undefined' ? window.location.href : '/'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-7 px-3 rounded bg-amber-400 text-black font-bold flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" /> Buka Tab Penuh
                    </a>
                    <button
                      type="button"
                      onClick={() => { setCaptureMode('device'); setExtError(null); setPolicyBlocked(false); }}
                      className="h-7 px-3 rounded bg-[#1B1B26] border border-white/15 text-white font-semibold cursor-pointer"
                    >
                      Mode Soundcard
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Live Broadcast Console Strip (Always controllable + Live VU Meter when active) */}
            <div className="pt-3 border-t border-white/[0.08] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <PeakMeterBar peak={extLevel} height={60} width={12} />
                  <div className="text-[11px]">
                    <div className={`font-semibold flex items-center gap-1.5 ${extActive ? 'text-emerald-400' : 'text-zinc-400'}`}>
                      <span className={`w-2 h-2 rounded-full ${extActive ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-600'}`} />
                      {extActive ? `LIVE: ${extLabel || 'Audio Capture'}` : 'Broadcast Strip Standby'}
                    </div>
                    <div className="font-mono text-zinc-400 mt-0.5">
                      Level: {extLevel > 0.001 ? `${(20 * Math.log10(extLevel)).toFixed(1)} dB` : '-inf'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3.5">
                  <RotaryKnob label="Gain" value={extGainDb} min={-18} max={12} defaultValue={0} bipolar unit="dB" size={44} onChange={setExtGainDb} />
                  <RotaryKnob label="Bass" value={extLowDb} min={-12} max={12} defaultValue={0} bipolar unit="dB" size={44} accent="#388BFF" onChange={setExtLowDb} />
                  <RotaryKnob label="Mid" value={extMidDb} min={-12} max={12} defaultValue={0} bipolar unit="dB" size={44} onChange={setExtMidDb} />
                  <RotaryKnob label="Treble" value={extHighDb} min={-12} max={12} defaultValue={0} bipolar unit="dB" size={44} accent="#E59A34" onChange={setExtHighDb} />
                  <RotaryKnob label="Reverb" value={extReverb} min={0} max={1} step={0.02} defaultValue={0} size={44} accent="#A855F7" formatValue={(v) => `${Math.round(v * 100)}%`} onChange={setExtReverb} />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExtComp((c) => !c)}
                    className={`h-8 px-2.5 text-[11px] font-semibold rounded border cursor-pointer ${
                      extComp ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300' : 'bg-[#181822] border-white/10 text-zinc-400'
                    }`}
                  >
                    Comp: {extComp ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setExtDucking((d) => !d)}
                    title="Turunkan musik -10 dB saat MC / host berbicara di live streaming"
                    className={`h-8 px-2.5 text-[11px] font-semibold rounded border cursor-pointer ${
                      extDucking ? 'bg-amber-500 text-black border-amber-300' : 'bg-[#181822] border-white/10 text-zinc-300 hover:text-white'
                    }`}
                  >
                    Duck -10dB
                  </button>
                  <button
                    type="button"
                    onClick={() => setExtMonitor((m) => !m)}
                    className={`h-8 px-2.5 text-[11px] font-semibold rounded border flex items-center gap-1 cursor-pointer ${
                      extMonitor
                        ? 'bg-[#388BFF]/20 border-[#388BFF]/55 text-[#8EC0FF]'
                        : 'bg-[#181822] border-white/10 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {extMonitor ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    Mon
                  </button>
                  <button
                    type="button"
                    onClick={toggleBroadcastRecording}
                    className={`h-8 px-3 text-[11px] font-bold rounded border flex items-center gap-1.5 cursor-pointer ${
                      broadcastRec
                        ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                        : 'bg-[#1B1214] border-rose-500/45 text-rose-300 hover:text-white'
                    }`}
                  >
                    {broadcastRec ? <Square className="w-3 h-3 fill-current" /> : <Circle className="w-3 h-3 fill-current" />}
                    {broadcastRec ? 'Stop Rec Live' : 'Rekam Siaran'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExtGainDb(0);
                      setExtLowDb(0);
                      setExtMidDb(0);
                      setExtHighDb(0);
                      setExtReverb(0);
                      setExtDucking(false);
                    }}
                    title="Reset Broadcast Strip"
                    className="h-8 w-8 flex items-center justify-center rounded bg-[#181822] border border-white/10 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {broadcastNote && (
                <div className="text-[11px] text-emerald-400 font-medium">{broadcastNote}</div>
              )}

              {/* 1-Click EQ Tone Presets for Live Streaming & YouTube */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono uppercase text-zinc-500 mr-1">Preset Siaran / EQ:</span>
                {[
                  { name: 'Flat', g: 0, l: 0, m: 0, h: 0, rv: 0 },
                  { name: 'Live Streaming Jernih', g: 1, l: 1.5, m: 2.5, h: 3, rv: 0.08 },
                  { name: 'Dangdut Sub Bass', g: 0, l: 5.5, m: -1, h: 2.5, rv: 0.14 },
                  { name: 'Karaoke Hall', g: 0.5, l: 2, m: 1.5, h: 3, rv: 0.34 },
                  { name: 'Live FOH Punch', g: 1, l: 4, m: -1.5, h: 4, rv: 0.1 },
                ].map((pr) => (
                  <button
                    key={pr.name}
                    type="button"
                    onClick={() => {
                      setExtGainDb(pr.g);
                      setExtLowDb(pr.l);
                      setExtMidDb(pr.m);
                      setExtHighDb(pr.h);
                      setExtReverb(pr.rv);
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium rounded bg-[#171721] hover:bg-[#C8A96A] hover:text-black border border-white/10 text-zinc-200 cursor-pointer"
                  >
                    {pr.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Optional In-App Quick Search */}
          <div className="pt-2 border-t border-white/[0.06] space-y-3">
            <div className="text-xs font-semibold text-zinc-300">Cari Lagu Cepat di Dalam Aplikasi (Opsional)</div>
          </div>

          {/* Direct In-App Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runYouTubeSearch();
            }}
            className="flex flex-wrap gap-2"
          >
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Ketik judul lagu, artis, atau musik (contoh: Dangdut Koplo, Cek Sound)..."
                value={ytSearchQuery}
                onChange={(e) => setYtSearchQuery(e.target.value)}
                className="w-full h-10 pl-9 pr-3 text-xs rounded-md bg-[#0E0E13] border border-white/15 text-white focus:outline-none focus:border-[#C8A96A]"
              />
            </div>
            <button
              type="submit"
              disabled={ytSearching}
              className="h-10 px-5 text-xs font-bold rounded-md accent-btn flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {ytSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              Cari Lagu
            </button>
          </form>

          {/* 1-Click Quick Genre Buttons */}
          <div className="flex flex-wrap gap-1.5">
            {QUICK_YT_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => runYouTubeSearch(topic)}
                className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-[#16161E] hover:bg-[#232330] border border-white/10 text-zinc-300 hover:text-white cursor-pointer"
              >
                {topic}
              </button>
            ))}
          </div>

          {/* Active Player */}
          {ytEmbedId && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#E6CFA0] truncate">
                  {ytEmbedTitle || 'Sedang diputar di YouTube Player Resmi'}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {desktopBridge?.openYouTubeWindow && (
                    <button
                      type="button"
                      onClick={() => openFullYouTube(`https://www.youtube.com/watch?v=${ytEmbedId}`)}
                      className="text-[11px] text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" /> Jendela Penuh
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setYtEmbedId(null);
                      setYtEmbedTitle(null);
                      onNowPlayingChange?.({ title: null, active: false });
                    }}
                    className="h-6 px-2 text-[10px] font-semibold rounded bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-200 cursor-pointer"
                  >
                    Stop / Tutup
                  </button>
                </div>
              </div>
              <div className="aspect-video w-full max-w-3xl rounded-lg overflow-hidden border border-white/15 bg-black">
                <iframe
                  key={ytEmbedId}
                  title="Official YouTube Media Player"
                  src={`https://www.youtube-nocookie.com/embed/${ytEmbedId}?autoplay=1&rel=0`}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          )}

          {/* Error Notice */}
          {ytSearchError && (
            <div className="p-3 rounded-md bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
              {ytSearchError}
            </div>
          )}

          {/* Search Results Video Grid */}
          {ytResults.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 pt-1">
              {ytResults.map((item) => {
                const isActive = ytEmbedId === item.videoId;
                return (
                  <button
                    key={item.videoId}
                    type="button"
                    onClick={() => {
                      setYtEmbedId(item.videoId);
                      setYtEmbedTitle(item.title);
                      onNowPlayingChange?.({ title: item.title, active: true });
                    }}
                    className={`group rounded-lg overflow-hidden border text-left transition-all cursor-pointer bg-[#121218] ${
                      isActive ? 'border-[#C8A96A] ring-1 ring-[#C8A96A]/50' : 'border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="relative aspect-video bg-black overflow-hidden">
                      <img
                        src={item.thumbnail}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      {item.duration && (
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 font-mono text-[10px] font-semibold text-white">
                          {item.duration}
                        </span>
                      )}
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center transition-colors">
                        <span className="w-9 h-9 rounded-full bg-[#C8A96A]/90 text-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </span>
                      </div>
                    </div>
                    <div className="p-2.5 space-y-1">
                      <div className="text-xs font-semibold text-white line-clamp-2 leading-snug">{item.title}</div>
                      <div className="text-[10px] text-zinc-400 truncate">
                        {item.channel}{item.views ? ` · ${item.views}` : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {!ytEmbedId && ytResults.length === 0 && !ytSearching && !ytSearchError && (
            <div className="h-36 rounded-lg border border-white/[0.06] bg-[#09090D] flex items-center justify-center text-xs text-zinc-500 text-center px-4">
              Ketik judul lagu di kotak pencarian di atas atau klik salah satu kategori cepat untuk langsung memutar tanpa salin link.
            </div>
          )}

          {/* Optional Manual Link Paste */}
          <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-zinc-500">Atau tempel link manual:</span>
            <input
              type="text"
              placeholder="URL YouTube / video ID (opsional)..."
              value={ytInput}
              onChange={(e) => setYtInput(e.target.value)}
              className="flex-1 min-w-[200px] h-8 px-2.5 text-[11px] rounded-md bg-[#0E0E13] border border-white/10 text-white focus:outline-none focus:border-[#C8A96A]"
            />
            <button
              type="button"
              onClick={loadYouTube}
              className="h-8 px-3 text-[11px] font-medium rounded-md bg-[#1D1D26] hover:bg-[#272734] border border-white/10 text-zinc-200 cursor-pointer"
            >
              Muat Link
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
