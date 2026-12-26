import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Home,
  AudioWaveform,
  Sliders,
  Cpu,
  Mic,
  Disc3,
  Radio,
  Piano,
  Headphones,
  Film,
  Sparkles,
  Settings,
  Play,
  Pause,
  Square,
  SkipBack,
  Repeat,
  Save,
  Volume2,
  Gauge,
  Check,
  Menu,
  X,
  Search,
  Cable,
  Globe,
} from 'lucide-react';
import type {
  DawProject,
  MeterLevels,
  RecordingTake,
  SampleId,
  StudioSettings,
  TrackMeterLevel,
  ViewId,
} from './types/daw';
import { audioEngine } from './audio/engine';
import { createFactoryProject } from './audio/presets';
import { BpaLogoMark, SplashScreen } from './components/BpaLogo';
import { PeakMeterBar } from './components/StudioControls';
import { DashboardView } from './components/views/DashboardView';
import { ArrangerView } from './components/views/ArrangerView';
import { MixerView } from './components/views/MixerView';
import { PluginsView } from './components/views/PluginsView';
import { PatchbayView } from './components/views/PatchbayView';
import { RecordingView } from './components/views/RecordingView';
import { MasteringView } from './components/views/MasteringView';
import { LiveSoundView } from './components/views/LiveSoundView';
import { DjWorkstationView } from './components/views/DjWorkstationView';
import { MidiStudioView } from './components/views/MidiStudioView';
import { LibraryView } from './components/views/LibraryView';
import { MediaSuiteView } from './components/views/MediaSuiteView';
import { AiAssistantView } from './components/views/AiAssistantView';
import { SettingsView } from './components/views/SettingsView';
import { WebsitePortalView } from './components/views/WebsitePortalView';

const STORAGE_CURRENT_KEY = 'bpa_daw_current_session_v1';
const STORAGE_RECENT_KEY = 'bpa_daw_recent_sessions_v1';
const STORAGE_SETTINGS_KEY = 'bpa_daw_settings_v1';

const DEFAULT_SETTINGS: StudioSettings = {
  accentHex: '#C8A96A',
  accentName: 'Champagne Gold',
  latencyMode: 'balanced',
  bufferSizeHint: 256,
  uiScale: 1,
  autosaveEnabled: true,
  metronomeEnabled: false,
  metronomeVolume: 0.25,
  countInBars: 1,
  defaultBitDepth: '24-bit',
  operatorName: 'Studio Engineer',
  showTooltips: true,
  clarityMode: 'studio',
};

const EMPTY_MASTER_METERS: MeterLevels = {
  peakL: 0,
  peakR: 0,
  rmsL: 0,
  rmsR: 0,
  lufsApprox: -60,
  truePeakDb: -60,
  correlation: 1,
  clipCount: 0,
  spectrumBands: Array(8).fill(-60),
  compReductionDb: 0,
};

interface RecentEntry {
  id: string;
  name: string;
  genre: string;
  bpm: number;
  updatedAt: string;
  trackCount: number;
  data: DawProject;
}

const NAV_ITEMS: { id: ViewId; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <Home className="w-4 h-4" /> },
  { id: 'arranger', label: 'Arranger', icon: <AudioWaveform className="w-4 h-4" /> },
  { id: 'mixer', label: 'Mixer', icon: <Sliders className="w-4 h-4" /> },
  { id: 'plugins', label: 'DSP Rack', icon: <Cpu className="w-4 h-4" /> },
  { id: 'patchbay', label: 'Patchbay', icon: <Cable className="w-4 h-4" /> },
  { id: 'recording', label: 'Recording', icon: <Mic className="w-4 h-4" /> },
  { id: 'mastering', label: 'Mastering', icon: <Gauge className="w-4 h-4" /> },
  { id: 'live', label: 'Live Sound', icon: <Radio className="w-4 h-4" /> },
  { id: 'dj', label: 'DJ Decks', icon: <Disc3 className="w-4 h-4" /> },
  { id: 'midi', label: 'MIDI Studio', icon: <Piano className="w-4 h-4" /> },
  { id: 'library', label: 'Samples', icon: <Headphones className="w-4 h-4" /> },
  { id: 'media', label: 'Media', icon: <Film className="w-4 h-4" /> },
  { id: 'ai', label: 'AI Engineer', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
];

export default function App() {
  const [appMode, setAppMode] = useState<'website' | 'daw'>('website');
  const [showSplash, setShowSplash] = useState(false);
  const [activeView, setActiveView] = useState<ViewId>('arranger');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [ytNowPlaying, setYtNowPlaying] = useState<{ title: string | null; active: boolean }>({ title: null, active: false });

  const [settings, setSettings] = useState<StudioSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SETTINGS_KEY);
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [project, setProject] = useState<DawProject>(() => createFactoryProject('dangdut'));
  const [recoveryProject, setRecoveryProject] = useState<DawProject | null>(null);
  const [recentSessions, setRecentSessions] = useState<RecentEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_RECENT_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [undoStack, setUndoStack] = useState<DawProject[]>([]);
  const [redoStack, setRedoStack] = useState<DawProject[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(project.tracks[0]?.id || null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadBar, setPlayheadBar] = useState(0);
  const [masterMeters, setMasterMeters] = useState<MeterLevels>(EMPTY_MASTER_METERS);
  const [trackMeters, setTrackMeters] = useState<Record<string, TrackMeterLevel>>({});
  const [toast, setToast] = useState<string | null>(null);

  const projectRef = useRef(project);
  projectRef.current = project;
  const importInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  }, []);

  // Auto-dismiss splash screen softly
  useEffect(() => {
    const t = window.setTimeout(() => setShowSplash(false), 1400);
    return () => window.clearTimeout(t);
  }, []);

  // Check for autosaved session on load
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CURRENT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as DawProject;
        if (parsed && Array.isArray(parsed.tracks) && parsed.tracks.length > 0) {
          setRecoveryProject(parsed);
        }
      }
    } catch {
      // ignore corrupted autosave
    }
  }, []);

  // Apply dynamic accent theme color
  useEffect(() => {
    document.documentElement.style.setProperty('--accent-primary', settings.accentHex);
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore quota
    }
  }, [settings]);

  // Sync audio engine DSP whenever project changes
  useEffect(() => {
    audioEngine.syncProjectGraph(project);
    audioEngine.setMetronome(settings.metronomeEnabled, settings.metronomeVolume);
    audioEngine.setClarityMode(settings.clarityMode || 'studio');
  }, [project, settings.metronomeEnabled, settings.metronomeVolume, settings.clarityMode]);

  // Autosave to localStorage
  useEffect(() => {
    if (!settings.autosaveEnabled) return;
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_CURRENT_KEY, JSON.stringify(project));
      } catch {
        // ignore quota errors
      }
    }, 900);
    return () => window.clearTimeout(t);
  }, [project, settings.autosaveEnabled]);

  // Real-time meter polling loop (~25fps for crisp hardware feel without bogging CPU)
  useEffect(() => {
    const id = window.setInterval(() => {
      setMasterMeters(audioEngine.getMasterMeters());
      setTrackMeters(audioEngine.getTrackMeters());
    }, 45);
    return () => window.clearInterval(id);
  }, []);

  const updateProject = useCallback((updater: (prev: DawProject) => DawProject, pushUndo = false) => {
    setProject((prev) => {
      const next = updater(prev);
      if (pushUndo) {
        setUndoStack((u) => [...u.slice(-24), prev]);
        setRedoStack([]);
      }
      return { ...next, updatedAt: new Date().toISOString() };
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1];
      setRedoStack((r) => [...r, projectRef.current]);
      setProject(previous);
      return u.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setUndoStack((u) => [...u, projectRef.current]);
      setProject(next);
      return r.slice(0, -1);
    });
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      audioEngine.stopTransport();
      setIsPlaying(false);
    } else {
      const latencyMap = {
        'low-latency': 'interactive',
        balanced: 'balanced',
        'high-performance': 'playback',
        'large-session': 'playback',
      } as const;
      audioEngine.ensureContext(latencyMap[settings.latencyMode]);
      audioEngine.startTransport(
        projectRef.current,
        (_step, barPos) => {
          setPlayheadBar(barPos);
        },
        playheadBar,
      );
      setIsPlaying(true);
    }
  }, [isPlaying, playheadBar, settings.latencyMode]);

  const stopTransport = useCallback(() => {
    audioEngine.stopTransport();
    audioEngine.seekBar(0);
    setIsPlaying(false);
    setPlayheadBar(0);
  }, []);

  const handleSeekBar = useCallback((bar: number) => {
    audioEngine.seekBar(bar);
    setPlayheadBar(bar);
  }, []);

  // Classic DAW Keyboard Shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowPalette((v) => !v);
        setPaletteQuery('');
        return;
      }
      if (e.key === 'Escape') {
        setShowPalette(false);
        setShowShortcuts(false);
        setOpenMenu(null);
        return;
      }
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveSession();
        return;
      }
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (mod && ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y')) {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key.toLowerCase() === 'r' && !mod) {
        stopTransport();
      } else if (e.key.toLowerCase() === 'l' && !mod) {
        updateProject((p) => ({ ...p, loopEnabled: !p.loopEnabled }), false);
      } else if (e.key.toLowerCase() === 'm' && !mod && selectedTrackId) {
        updateProject((p) => ({
          ...p,
          tracks: p.tracks.map((t) => (t.id === selectedTrackId ? { ...t, dsp: { ...t.dsp, mute: !t.dsp.mute } } : t)),
        }), false);
      } else if (e.key.toLowerCase() === 's' && !mod && selectedTrackId) {
        updateProject((p) => ({
          ...p,
          tracks: p.tracks.map((t) => (t.id === selectedTrackId ? { ...t, dsp: { ...t.dsp, solo: !t.dsp.solo } } : t)),
        }), false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay, stopTransport, handleUndo, handleRedo, updateProject, selectedTrackId]);

  const saveSession = () => {
    try {
      const entry: RecentEntry = {
        id: project.id,
        name: project.name,
        genre: project.genre,
        bpm: project.bpm,
        updatedAt: new Date().toISOString(),
        trackCount: project.tracks.length,
        data: project,
      };
      const updated = [entry, ...recentSessions.filter((r) => r.id !== project.id)].slice(0, 10);
      setRecentSessions(updated);
      localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(updated));
      localStorage.setItem(STORAGE_CURRENT_KEY, JSON.stringify(project));
      showToast(`Saved "${project.name}" to local studio storage`);
    } catch {
      showToast('Unable to save session (storage quota exceeded)');
    }
  };

  const exportProjectJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.bpa.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported project JSON file');
  };

  const handleImportProjectJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as DawProject;
      if (!parsed.tracks || !parsed.master) throw new Error('Invalid BPA project file');
      stopTransport();
      setProject(parsed);
      setSelectedTrackId(parsed.tracks[0]?.id || null);
      setActiveView('arranger');
      showToast(`Imported "${parsed.name}"`);
    } catch {
      showToast('Invalid project file. Select a .bpa.json export.');
    } finally {
      e.target.value = '';
    }
  };

  const handleNewTemplate = (tpl: 'dangdut' | 'campursari' | 'pop' | 'edm' | 'podcast' | 'blank') => {
    stopTransport();
    const created = createFactoryProject(tpl);
    setProject(created);
    setUndoStack([]);
    setRedoStack([]);
    setSelectedTrackId(created.tracks[0]?.id || null);
    setActiveView('arranger');
    showToast(`Loaded "${created.name}" template`);
  };

  const handleOpenRecent = (id: string) => {
    const found = recentSessions.find((r) => r.id === id);
    if (!found) return;
    stopTransport();
    setProject(found.data);
    setSelectedTrackId(found.data.tracks[0]?.id || null);
    setActiveView('arranger');
    showToast(`Opened "${found.name}"`);
  };

  const handleAddSampleToArranger = (sampleId: SampleId, name: string) => {
    const targetId = selectedTrackId || project.tracks[0]?.id;
    if (!targetId) return;
    updateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) =>
          t.id === targetId
            ? {
                ...t,
                clips: [
                  ...t.clips,
                  {
                    id: `cl-lib-${Date.now()}`,
                    name,
                    sampleId,
                    startBar: Math.floor(playheadBar),
                    lengthBars: 2,
                    gainDb: 0,
                    fadeInSec: 0,
                    fadeOutSec: 0.05,
                    pitchSemitones: 0,
                    pattern: [0.9, 0, 0, 0, 0.78, 0, 0, 0, 0.9, 0, 0, 0, 0.82, 0, 0.65, 0],
                  },
                ],
              }
            : t,
        ),
      }),
      true,
    );
    showToast(`Added "${name}" to track`);
  };

  const handleAddTakeToArranger = (take: RecordingTake, trackId: string) => {
    const barSec = (60 / Math.max(40, project.bpm)) * 4;
    const lengthBars = Math.max(1, Math.ceil(take.durationSec / barSec));
    updateProject(
      (p) => ({
        ...p,
        tracks: p.tracks.map((t) =>
          t.id === trackId
            ? {
                ...t,
                clips: [
                  ...t.clips,
                  {
                    id: `cl-take-${Date.now()}`,
                    name: take.name,
                    customAudioKey: take.customBufferKey,
                    startBar: Math.floor(playheadBar),
                    lengthBars,
                    gainDb: 0,
                    fadeInSec: 0.02,
                    fadeOutSec: 0.04,
                    pitchSemitones: 0,
                  },
                ],
              }
            : t,
        ),
      }),
      true,
    );
    setActiveView('arranger');
    showToast(`Committed "${take.name}" to Arranger`);
  };

  const openTrackPlugins = (trackId: string) => {
    setSelectedTrackId(trackId);
    setActiveView('plugins');
  };

  // Format musical bar.beat.16th & time
  const total16ths = Math.floor(playheadBar * 16);
  const barDisplay = Math.floor(total16ths / 16) + 1;
  const beatDisplay = Math.floor((total16ths % 16) / 4) + 1;
  const sixteenthDisplay = (total16ths % 4) + 1;
  const elapsedSec = playheadBar * ((60 / Math.max(40, project.bpm)) * 4);
  const mins = Math.floor(elapsedSec / 60);
  const secs = Math.floor(elapsedSec % 60);
  const ms = Math.floor((elapsedSec % 1) * 100);

  const closeMenus = () => setOpenMenu(null);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#09090B] text-[#E8E8ED] overflow-hidden" onClick={closeMenus}>
      {appMode === 'website' && (
        <div className="fixed inset-0 z-50 bg-[#09090B] overflow-y-auto">
          <WebsitePortalView
            onLaunchDaw={(targetView) => {
              if (targetView) setActiveView(targetView);
              setAppMode('daw');
            }}
            isAudioPlaying={isPlaying}
            onToggleAudioPreview={togglePlay}
          />
        </div>
      )}
      {showSplash && appMode === 'daw' && <SplashScreen onDismiss={() => setShowSplash(false)} />}
      <input ref={importInputRef} type="file" accept=".json" onChange={handleImportProjectJson} className="hidden" />

      {/* Classic Desktop DAW Menu Bar */}
      <div className="h-7 shrink-0 px-3 bg-[#08080B] border-b border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-300 select-none z-40">
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {[
            {
              key: 'file',
              label: 'File',
              items: [
                { label: 'New Project (Dangdut)', action: () => handleNewTemplate('dangdut') },
                { label: 'New Empty Project', action: () => handleNewTemplate('blank') },
                { label: 'Open Project (.bpa.json)...', action: () => importInputRef.current?.click() },
                { label: 'Save Session (Ctrl+S)', action: saveSession },
                { label: 'Export Project JSON', action: exportProjectJson },
                { label: 'Export / Bounce WAV...', action: () => setActiveView('mastering') },
              ],
            },
            {
              key: 'edit',
              label: 'Edit',
              items: [
                { label: 'Undo (Ctrl+Z)', action: handleUndo },
                { label: 'Redo (Ctrl+Shift+Z)', action: handleRedo },
                { label: 'Reset Clip Indicators', action: () => { audioEngine.resetClipCounter(); showToast('Clip indicators reset'); } },
              ],
            },
            {
              key: 'track',
              label: 'Track',
              items: [
                { label: 'Go to Arranger', action: () => setActiveView('arranger') },
                { label: 'Mute Selected (M)', action: () => selectedTrackId && updateProject((p) => ({ ...p, tracks: p.tracks.map((t) => t.id === selectedTrackId ? { ...t, dsp: { ...t.dsp, mute: !t.dsp.mute } } : t) }), false) },
                { label: 'Solo Selected (S)', action: () => selectedTrackId && updateProject((p) => ({ ...p, tracks: p.tracks.map((t) => t.id === selectedTrackId ? { ...t, dsp: { ...t.dsp, solo: !t.dsp.solo } } : t) }), false) },
                { label: 'Toggle Loop (L)', action: () => updateProject((p) => ({ ...p, loopEnabled: !p.loopEnabled }), false) },
              ],
            },
            {
              key: 'view',
              label: 'View',
              items: NAV_ITEMS.slice(0, 9).map((n) => ({ label: n.label, action: () => setActiveView(n.id) })),
            },
            {
              key: 'help',
              label: 'Help',
              items: [
                { label: 'Keyboard Shortcuts', action: () => setShowShortcuts(true) },
                { label: 'Build EXE / APK & Settings', action: () => setActiveView('settings') },
                { label: 'Home Dashboard', action: () => setActiveView('dashboard') },
              ],
            },
          ].map((menu) => (
            <div key={menu.key} className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === menu.key ? null : menu.key))}
                className={`px-2 py-0.5 rounded hover:bg-white/10 cursor-pointer ${openMenu === menu.key ? 'bg-white/10 text-white' : ''}`}
              >
                {menu.label}
              </button>
              {openMenu === menu.key && (
                <div className="absolute left-0 top-full mt-0.5 w-52 rounded-md bg-[#16161D] border border-white/15 shadow-2xl py-1 z-50">
                  {menu.items.map((it) => (
                    <button
                      key={it.label}
                      type="button"
                      onClick={() => {
                        it.action();
                        setOpenMenu(null);
                      }}
                      className="w-full px-3 py-1.5 text-left text-[11px] text-zinc-200 hover:bg-[#C8A96A] hover:text-black transition-colors cursor-pointer"
                    >
                      {it.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setAppMode('website');
            }}
            className="flex items-center gap-1.5 h-5 px-2 rounded bg-[#181612] border border-[#C8A96A]/40 text-[10px] text-[#E6CFA0] hover:text-white cursor-pointer"
          >
            <Globe className="w-2.5 h-2.5" />
            <span>Web Portal · Download & QR</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowPalette(true);
              setPaletteQuery('');
            }}
            className="hidden sm:flex items-center gap-1.5 h-5 px-2 rounded bg-[#14141C] border border-white/10 text-[10px] text-zinc-400 hover:text-white hover:border-[#C8A96A]/40 cursor-pointer"
          >
            <Search className="w-2.5 h-2.5" />
            <span>Quick Command</span>
            <kbd className="font-mono text-[9px] text-[#E6CFA0]">Ctrl+K</kbd>
          </button>
          <div className="hidden md:block text-[10px] font-mono text-zinc-500 truncate">
            {project.name} · BANGTO PRO AUDIO
          </div>
        </div>
      </div>

      {/* Top Transport & Brand Header */}
      <header className="h-14 shrink-0 px-3 md:px-4 border-b border-white/[0.08] bg-[#0D0D12] flex items-center justify-between gap-4 z-30">
        {/* Zone 1: Brand + Mobile Menu */}
        <div className="flex items-center gap-3 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((o) => !o)}
            className="lg:hidden p-1.5 rounded bg-[#181820] text-zinc-300 cursor-pointer"
            aria-label="Toggle Menu"
          >
            {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setActiveView('dashboard')}
            className="flex items-center gap-2.5 text-left cursor-pointer whitespace-nowrap shrink-0"
          >
            <BpaLogoMark size={28} />
            <span className="font-[Plus_Jakarta_Sans] text-sm font-bold tracking-tight text-white">
              BPA Studio
            </span>
          </button>
        </div>

        {/* Zone 2: Center Unified Hardware Transport */}
        <div className="flex items-center gap-2 md:gap-3 bg-[#14141A] border border-white/[0.08] rounded-lg px-2.5 py-1.5">
          <button
            type="button"
            onClick={stopTransport}
            title="Return to Bar 1"
            className="w-7 h-7 flex items-center justify-center rounded text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={stopTransport}
            title="Stop"
            className="w-7 h-7 flex items-center justify-center rounded text-zinc-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            title="Play / Pause (Space)"
            className={`w-8 h-7 flex items-center justify-center rounded font-semibold transition-colors cursor-pointer ${
              isPlaying ? 'bg-[#388BFF] text-white' : 'accent-btn'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          </button>
          <button
            type="button"
            onClick={() => updateProject((p) => ({ ...p, loopEnabled: !p.loopEnabled }), false)}
            title="Toggle Loop Region"
            className={`w-7 h-7 hidden sm:flex items-center justify-center rounded cursor-pointer ${
              project.loopEnabled ? 'text-[#8EC0FF] bg-[#388BFF]/20' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>

          <div className="hidden sm:block w-[1px] h-5 bg-white/10" />

          {/* Tabular Position LCD */}
          <div className="hidden sm:flex items-center gap-3 px-2 font-mono tabular-nums">
            <div>
              <div className="text-[12px] font-semibold text-white leading-none">
                {String(barDisplay).padStart(2, '0')}.{beatDisplay}.{sixteenthDisplay}
              </div>
              <div className="text-[9px] text-zinc-500 leading-none mt-0.5">
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}.{String(ms).padStart(2, '0')}
              </div>
            </div>
            <label className="flex items-center gap-1 text-[11px] text-zinc-400">
              <input
                type="number"
                min={40}
                max={240}
                value={project.bpm}
                onChange={(e) => updateProject((p) => ({ ...p, bpm: Math.max(40, Math.min(240, Number(e.target.value) || 120)) }), false)}
                className="w-11 bg-[#0C0C10] border border-white/10 rounded px-1 py-0.5 text-center text-white text-xs focus:outline-none focus:border-[#C8A96A]"
              />
              <span className="text-[10px]">BPM</span>
            </label>
          </div>

          <button
            type="button"
            onClick={() => setSettings((s) => ({ ...s, metronomeEnabled: !s.metronomeEnabled }))}
            title="Toggle Metronome Click"
            className={`hidden md:flex h-7 px-2 items-center gap-1 text-[10px] font-medium rounded cursor-pointer ${
              settings.metronomeEnabled ? 'bg-[#C8A96A]/25 text-[#E6CFA0]' : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <Volume2 className="w-3 h-3" /> Click
          </button>
        </div>

        {/* Zone 3: Master Meter + Save Action */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden md:flex items-center gap-1.5" title="Master Output L/R Peak Meter">
            <PeakMeterBar peak={masterMeters.peakL} rms={masterMeters.rmsL} height={26} width={5} />
            <PeakMeterBar peak={masterMeters.peakR} rms={masterMeters.rmsR} height={26} width={5} />
            <span className="text-[10px] font-mono tabular-nums text-zinc-400 w-12 text-right">
              {masterMeters.truePeakDb > -59 ? `${masterMeters.truePeakDb.toFixed(1)}dB` : '-inf'}
            </span>
          </div>
          <button
            type="button"
            onClick={saveSession}
            className="h-8 px-3.5 text-xs font-semibold rounded-md accent-btn flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            Save
          </button>
        </div>
      </header>

      {/* Main Studio Shell: Left Navigation Rail + Active Module Viewport */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Sidebar Rail */}
        <aside
          className={`${
            mobileNavOpen ? 'fixed inset-y-14 left-0 z-40 flex' : 'hidden lg:flex'
          } w-[184px] shrink-0 flex-col border-r border-white/[0.07] bg-[#0C0C10] py-3 px-2 overflow-y-auto`}
        >
          <nav className="space-y-0.5 flex-1">
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full px-3 py-2 rounded-md flex items-center gap-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#1D1B16] text-white border border-[#C8A96A]/40'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <span style={{ color: active ? settings.accentHex : undefined }}>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-4 pt-3 border-t border-white/[0.06] px-2 space-y-2">
            <button
              type="button"
              onClick={() => {
                setAppMode('website');
                setMobileNavOpen(false);
              }}
              className="w-full px-2.5 py-2 rounded-md bg-[#181612] border border-[#C8A96A]/35 text-[#E6CFA0] hover:text-white text-[11px] font-medium flex items-center gap-2 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>Web Portal & QR</span>
            </button>
            <div className="text-[10px] text-zinc-500 leading-snug">
              <div className="font-semibold text-zinc-300">BANGTO PRO AUDIO</div>
              <div className="mt-0.5">Signature Edition v2.4</div>
            </div>
          </div>
        </aside>

        {/* Active Module Viewport */}
        <main className="flex-1 min-w-0 h-full overflow-hidden bg-[#09090B]">
          {activeView === 'dashboard' && (
            <DashboardView
              project={project}
              recentProjects={recentSessions.map(({ id, name, genre, bpm, updatedAt, trackCount }) => ({
                id,
                name,
                genre,
                bpm,
                updatedAt,
                trackCount,
              }))}
              sampleRate={audioEngine.getSampleRate()}
              latencyMs={audioEngine.getLatencyMs()}
              contextState={audioEngine.getContextState()}
              onNavigate={setActiveView}
              onNewTemplate={handleNewTemplate}
              onOpenRecent={handleOpenRecent}
              onTogglePlay={togglePlay}
              isPlaying={isPlaying}
              onImportProjectFile={() => importInputRef.current?.click()}
              recoveryAvailable={Boolean(recoveryProject)}
              onRecoverSession={() => {
                if (recoveryProject) {
                  setProject(recoveryProject);
                  setSelectedTrackId(recoveryProject.tracks[0]?.id || null);
                  setRecoveryProject(null);
                  setActiveView('arranger');
                  showToast('Recovered previous autosaved session');
                }
              }}
            />
          )}

          {activeView === 'arranger' && (
            <ArrangerView
              project={project}
              playheadBar={playheadBar}
              isPlaying={isPlaying}
              trackMeters={trackMeters}
              selectedTrackId={selectedTrackId}
              onSelectTrack={setSelectedTrackId}
              onUpdateProject={updateProject}
              onSeekBar={handleSeekBar}
              onUndo={handleUndo}
              onRedo={handleRedo}
              canUndo={undoStack.length > 0}
              canRedo={redoStack.length > 0}
              onOpenTrackPlugins={openTrackPlugins}
            />
          )}

          {activeView === 'mixer' && (
            <MixerView
              project={project}
              trackMeters={trackMeters}
              masterMeters={masterMeters}
              onUpdateProject={updateProject}
              onOpenTrackPlugins={openTrackPlugins}
            />
          )}

          {activeView === 'plugins' && (
            <PluginsView
              project={project}
              selectedTrackId={selectedTrackId}
              masterMeters={masterMeters}
              trackMeters={trackMeters}
              onSelectTrack={setSelectedTrackId}
              onUpdateProject={updateProject}
            />
          )}

          {activeView === 'patchbay' && (
            <PatchbayView
              project={project}
              selectedTrackId={selectedTrackId}
              onSelectTrack={setSelectedTrackId}
              onUpdateProject={updateProject}
            />
          )}

          {activeView === 'recording' && (
            <RecordingView
              project={project}
              onUpdateProject={updateProject}
              onAddTakeToArranger={handleAddTakeToArranger}
            />
          )}

          {activeView === 'mastering' && (
            <MasteringView
              project={project}
              masterMeters={masterMeters}
              onUpdateProject={updateProject}
            />
          )}

          {activeView === 'live' && (
            <LiveSoundView
              project={project}
              masterMeters={masterMeters}
              onUpdateProject={updateProject}
            />
          )}

          {/* Keep DJ Decks persistently mounted so audio, loops, and waveforms never stop when changing menus */}
          <div className={activeView === 'dj' ? 'h-full' : 'hidden'}>
            <DjWorkstationView />
          </div>

          {activeView === 'midi' && (
            <MidiStudioView project={project} onUpdateProject={updateProject} />
          )}

          {activeView === 'library' && (
            <LibraryView
              project={project}
              onAddSampleToArranger={handleAddSampleToArranger}
              onUpdateProject={updateProject}
            />
          )}

          {/* Keep Media & YouTube persistently mounted so playback stays alive across ALL menus */}
          <div className={activeView === 'media' ? 'h-full' : 'hidden'}>
            <MediaSuiteView
              project={project}
              masterMeters={masterMeters}
              onUpdateProject={updateProject}
              onNowPlayingChange={setYtNowPlaying}
            />
          </div>

          {activeView === 'ai' && (
            <AiAssistantView
              project={project}
              masterMeters={masterMeters}
              onUpdateProject={updateProject}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              project={project}
              settings={settings}
              sampleRate={audioEngine.getSampleRate()}
              latencyMs={audioEngine.getLatencyMs()}
              dropoutCount={audioEngine.getDropoutCount()}
              onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
              onUpdateProject={updateProject}
              onSaveProject={saveSession}
              onExportProjectJson={exportProjectJson}
              onImportProjectFile={() => importInputRef.current?.click()}
            />
          )}
        </main>
      </div>

      {/* Keyboard Shortcuts Dialog */}
      {showShortcuts && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setShowShortcuts(false)}
        >
          <div
            className="w-full max-w-md rounded-xl studio-panel p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">DAW Keyboard Shortcuts</h3>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-white/[0.06] text-xs">
              {[
                ['Space', 'Play / Pause transport'],
                ['R', 'Stop & Return to Bar 1'],
                ['L', 'Toggle Loop Region'],
                ['M', 'Mute selected track'],
                ['S', 'Solo selected track'],
                ['Ctrl / Cmd + K', 'Open Command Palette'],
                ['Ctrl / Cmd + S', 'Save session locally'],
                ['Ctrl / Cmd + Z', 'Undo last edit'],
                ['Ctrl / Cmd + Shift + Z', 'Redo edit'],
              ].map(([k, v]) => (
                <div key={k} className="py-2 flex items-center justify-between">
                  <span className="text-zinc-300">{v}</span>
                  <kbd className="px-2 py-0.5 rounded bg-[#0C0C10] border border-white/15 font-mono text-[10px] text-[#E6CFA0]">{k}</kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Ctrl+K Command Palette */}
      {showPalette && (() => {
        const commands: { id: string; group: string; label: string; hint?: string; action: () => void }[] = [
          ...NAV_ITEMS.map((item) => ({
            id: `nav-${item.id}`,
            group: 'Views',
            label: `Go to ${item.label}`,
            action: () => setActiveView(item.id),
          })),
          { id: 'act-play', group: 'Transport', label: isPlaying ? 'Pause Playback' : 'Start Playback', hint: 'Space', action: togglePlay },
          { id: 'act-stop', group: 'Transport', label: 'Stop & Return to Bar 1', hint: 'R', action: stopTransport },
          { id: 'act-loop', group: 'Transport', label: project.loopEnabled ? 'Disable Loop Region' : 'Enable Loop Region', hint: 'L', action: () => updateProject((p) => ({ ...p, loopEnabled: !p.loopEnabled }), false) },
          { id: 'act-metro', group: 'Transport', label: settings.metronomeEnabled ? 'Disable Metronome Click' : 'Enable Metronome Click', action: () => setSettings((s) => ({ ...s, metronomeEnabled: !s.metronomeEnabled })) },
          { id: 'act-save', group: 'Session', label: 'Save Session Locally', hint: 'Ctrl+S', action: saveSession },
          { id: 'act-export-json', group: 'Session', label: 'Export Project JSON (.bpa.json)', action: exportProjectJson },
          { id: 'act-import-json', group: 'Session', label: 'Open Project JSON...', action: () => importInputRef.current?.click() },
          { id: 'act-undo', group: 'Edit', label: 'Undo Last Edit', hint: 'Ctrl+Z', action: handleUndo },
          { id: 'act-redo', group: 'Edit', label: 'Redo Edit', hint: 'Ctrl+Shift+Z', action: handleRedo },
          { id: 'act-clip-reset', group: 'Mixer', label: 'Reset Master Clip Indicators', action: () => { audioEngine.resetClipCounter(); showToast('Clip indicators reset'); } },
          { id: 'act-shortcuts', group: 'Help', label: 'Show Keyboard Shortcuts', action: () => setShowShortcuts(true) },
          ...(['dangdut', 'campursari', 'pop', 'edm', 'podcast', 'blank'] as const).map((tpl) => ({
            id: `tpl-${tpl}`,
            group: 'Templates',
            label: `New Project Template: ${tpl.toUpperCase()}`,
            action: () => handleNewTemplate(tpl),
          })),
        ];
        const q = paletteQuery.trim().toLowerCase();
        const filtered = q
          ? commands.filter((c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q))
          : commands;

        return (
          <div
            className="fixed inset-0 z-50 bg-black/70 flex items-start justify-center pt-20 p-4"
            onClick={() => setShowPalette(false)}
          >
            <div
              className="w-full max-w-lg rounded-xl studio-panel overflow-hidden shadow-2xl border border-[#C8A96A]/30"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex items-center gap-2.5 bg-[#101016]">
                <Search className="w-4 h-4 text-[#C8A96A] shrink-0" />
                <input
                  autoFocus
                  type="text"
                  value={paletteQuery}
                  onChange={(e) => setPaletteQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && filtered[0]) {
                      filtered[0].action();
                      setShowPalette(false);
                    }
                  }}
                  placeholder="Jump to module, run command, or load template..."
                  className="flex-1 bg-transparent text-sm text-white placeholder-zinc-500 focus:outline-none"
                />
                <kbd className="px-1.5 py-0.5 rounded bg-[#0A0A0E] border border-white/15 font-mono text-[10px] text-zinc-400">Esc</kbd>
              </div>
              <div className="max-h-80 overflow-y-auto py-1 divide-y divide-white/[0.04]">
                {filtered.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-zinc-500">No matching commands found.</div>
                ) : (
                  filtered.map((cmd) => (
                    <button
                      key={cmd.id}
                      type="button"
                      onClick={() => {
                        cmd.action();
                        setShowPalette(false);
                      }}
                      className="w-full px-3.5 py-2 flex items-center justify-between text-left hover:bg-[#C8A96A]/15 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-400 shrink-0 w-16 text-center">
                          {cmd.group}
                        </span>
                        <span className="text-xs text-zinc-100 truncate">{cmd.label}</span>
                      </div>
                      {cmd.hint && (
                        <kbd className="px-1.5 py-0.5 rounded bg-[#0C0C10] border border-white/10 font-mono text-[9px] text-[#E6CFA0] shrink-0">
                          {cmd.hint}
                        </kbd>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Persistent Floating YouTube Now-Playing Bar when navigating other menus */}
      {ytNowPlaying.active && activeView !== 'media' && (
        <div className="fixed bottom-4 left-4 lg:left-[200px] z-40 px-3.5 py-2 rounded-lg bg-[#14141C]/95 border border-[#C8A96A]/45 shadow-2xl flex items-center gap-3 max-w-sm">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-[9px] font-mono uppercase tracking-wider text-[#C8A96A]">Playing in Background</div>
            <div className="text-[11px] font-medium text-white truncate">{ytNowPlaying.title || 'YouTube Audio'}</div>
          </div>
          <button
            type="button"
            onClick={() => setActiveView('media')}
            className="h-6 px-2 text-[10px] font-semibold rounded bg-[#C8A96A] text-black shrink-0 cursor-pointer"
          >
            Buka
          </button>
        </div>
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-[#17171E] border border-[#C8A96A]/45 text-xs font-medium text-white shadow-2xl flex items-center gap-2">
          <Check className="w-3.5 h-3.5 text-[#C8A96A]" />
          {toast}
        </div>
      )}
    </div>
  );
}
