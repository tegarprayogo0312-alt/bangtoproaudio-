import React from 'react';
import {
  AudioWaveform,
  Sliders,
  Disc3,
  Radio,
  Mic,
  Cpu,
  Piano,
  FolderOpen,
  Plus,
  Play,
  Sparkles,
  Headphones,
  ArrowUpRight,
  Cable,
  Tv,
} from 'lucide-react';
import type { DawProject, ViewId } from '../../types/daw';
import { SESSION_TEMPLATES } from '../../audio/presets';
import HERO_IMG from '../../assets/images/bpa_studio_hero_1798238996564.jpg';
import DLMS_PHOTO from '../../assets/images/dlms_rack_unit_1798255629789.jpg';
import MIXER_PHOTO from '../../assets/images/digital_mixer_console_1798255633118.jpg';
import GUITAR_PHOTO from '../../assets/images/electric_acoustic_guitar_1798257103319.jpg';
import TUBE_PREAMP_PHOTO from '../../assets/images/tube_preamp_rack_1798257105790.jpg';
import PA_SPEAKER_PHOTO from '../../assets/images/pa_line_array_speakers_1798257106294.jpg';
import DJ_IMG from '../../assets/images/bpa_dj_booth_1798238997748.jpg';

interface DashboardViewProps {
  project: DawProject;
  recentProjects: { id: string; name: string; genre: string; bpm: number; updatedAt: string; trackCount: number }[];
  sampleRate: number;
  latencyMs: number;
  contextState: string;
  onNavigate: (view: ViewId) => void;
  onNewTemplate: (template: 'dangdut' | 'campursari' | 'pop' | 'edm' | 'podcast' | 'blank') => void;
  onOpenRecent: (id: string) => void;
  onTogglePlay: () => void;
  isPlaying: boolean;
  onImportProjectFile: () => void;
  recoveryAvailable: boolean;
  onRecoverSession: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  project,
  recentProjects,
  sampleRate,
  latencyMs,
  contextState,
  onNavigate,
  onNewTemplate,
  onOpenRecent,
  onTogglePlay,
  isPlaying,
  onImportProjectFile,
  recoveryAvailable,
  onRecoverSession,
}) => {
  const studios: { id: ViewId; title: string; subtitle: string; icon: React.ReactNode; image?: string }[] = [
    { id: 'live', title: 'DLMS, Tube Preamp, Power Amps & Speakers', subtitle: 'DSP 408 LCD, Tube Master 800, 4-Amp Rack & Line Array PA', icon: <Radio className="w-4 h-4" />, image: DLMS_PHOTO },
    { id: 'midi', title: 'Electric & Acoustic Guitar, Tube Amp, Drum & Piano', subtitle: 'Strat Clean, Dreadnought, Velocity-50 4×12 Stack & Grand Piano', icon: <Piano className="w-4 h-4" />, image: GUITAR_PHOTO },
    { id: 'mixer', title: 'Digital Mixing Console', subtitle: 'AURA-X 32D Faders, Channel EQ, Vocal FX & Snapshots', icon: <Sliders className="w-4 h-4" />, image: MIXER_PHOTO },
    { id: 'plugins', title: 'Tube Preamp, Vocal FX & 14 VST Plugins', subtitle: 'Dual 31-Band EQ (A/B Pisah), De-Esser, ADT Doubler & Rack', icon: <Cpu className="w-4 h-4" />, image: TUBE_PREAMP_PHOTO },
    { id: 'mastering', title: 'PA Speakers & Mastering Suite', subtitle: 'Studio Reference Monitoring, Anti-Sember Limiter & WAV Export', icon: <AudioWaveform className="w-4 h-4" />, image: PA_SPEAKER_PHOTO },
    { id: 'dj', title: 'DJ Workstation', subtitle: 'Dual Decks, Hot Cues, Pitch Sync & Crossfader', icon: <Disc3 className="w-4 h-4" />, image: DJ_IMG },
  ];

  const quickTools: { id: ViewId; label: string; desc: string; icon: React.ReactNode }[] = [
    { id: 'arranger', label: 'Arranger Engine', desc: 'Multitrack timeline & waveforms', icon: <AudioWaveform className="w-4 h-4" /> },
    { id: 'mixer', label: 'Digital Mixer', desc: 'AURA-X 32D console & snapshots', icon: <Sliders className="w-4 h-4" /> },
    { id: 'live', label: 'DLMS, Preamp & Amps', desc: 'DSP 408, Tube Pre, 4 Amps & PA', icon: <Radio className="w-4 h-4" /> },
    { id: 'plugins', label: 'DSP & Vocal VSTs', desc: '14 VSTs, Vocal FX & Dual 31-Band', icon: <Cpu className="w-4 h-4" /> },
    { id: 'patchbay', label: 'Cable Patchbay', desc: 'XLR / TRS hardware routing matrix', icon: <Cable className="w-4 h-4" /> },
    { id: 'midi', label: 'Guitar, Drum & Piano', desc: 'Guitars, 4×12 Tube Amp & Drums', icon: <Piano className="w-4 h-4" /> },
    { id: 'media', label: 'Live Broadcast / YT', desc: 'Soundcard loopback & streaming', icon: <Tv className="w-4 h-4" /> },
    { id: 'recording', label: 'Recording Studio', desc: 'ASIO / Soundcard mic & comping', icon: <Mic className="w-4 h-4" /> },
    { id: 'library', label: 'Sample & Presets', desc: 'Guitar, Bass, Drums & Studio Kits', icon: <Headphones className="w-4 h-4" /> },
    { id: 'ai', label: 'AI Audio Engineer', desc: 'Live spectrum & mix guidance', icon: <Sparkles className="w-4 h-4" /> },
  ];

  return (
    <div className="h-full overflow-y-auto px-6 py-5 space-y-6 studio-view-enter">
      {/* Project recovery bar if autosave detected */}
      {recoveryAvailable && (
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-lg bg-[#C8A96A]/10 border border-[#C8A96A]/35">
          <div className="text-sm text-zinc-200">
            <span className="font-semibold text-[#E6CFA0]">Autosave session available.</span>{' '}
            Restore your previous studio configuration and track edits.
          </div>
          <button
            type="button"
            onClick={onRecoverSession}
            className="px-3.5 py-1.5 text-xs font-semibold rounded-md accent-btn transition-opacity cursor-pointer"
          >
            Recover Session
          </button>
        </div>
      )}

      {/* Hero Flagship Banner */}
      <section className="relative rounded-xl overflow-hidden border border-white/[0.08] min-h-[250px] flex items-end">
        <img
          src={HERO_IMG}
          alt="BPA Professional DAW Studio Control Room"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/75 to-[#09090B]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/90 via-transparent to-transparent" />

        <div className="relative z-10 w-full p-6 md:p-8 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.18em] text-[#C8A96A] uppercase">
              BANGTO PRO AUDIO · Signature Ultimate Edition
            </p>
            <h1 className="mt-2 font-[Plus_Jakarta_Sans] text-2xl md:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
              BPA Professional DAW Studio
            </h1>
            <p className="mt-2 text-sm text-zinc-300 max-w-xl leading-relaxed">
              Active session: <span className="text-white font-medium">{project.name}</span> · {project.genre} ·{' '}
              <span className="font-mono tabular-nums">{project.bpm} BPM</span> ·{' '}
              <span className="font-mono tabular-nums">{project.tracks.length} Tracks</span>
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('arranger')}
                className="px-4 py-2 text-xs font-semibold rounded-md accent-btn flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Open Arranger
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                className="px-4 py-2 text-xs font-medium rounded-md bg-white/10 hover:bg-white/15 border border-white/15 text-white flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                {isPlaying ? 'Pause Playback' : 'Audition Session'}
              </button>
              <button
                type="button"
                onClick={onImportProjectFile}
                className="px-4 py-2 text-xs font-medium rounded-md bg-[#14141A]/90 hover:bg-[#1C1C24] border border-white/12 text-zinc-200 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                Import Project (.json)
              </button>
            </div>
          </div>

          {/* Real Engine Readout Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-x-8 gap-y-3 bg-[#0C0C10]/80 backdrop-blur-md border border-white/10 rounded-lg px-5 py-4 shrink-0">
            <div>
              <div className="text-[11px] text-zinc-400">Sample Rate</div>
              <div className="text-sm font-mono tabular-nums font-medium text-white">{(sampleRate / 1000).toFixed(1)} kHz</div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Engine Latency</div>
              <div className="text-sm font-mono tabular-nums font-medium text-white">{latencyMs > 0 ? `${latencyMs.toFixed(1)} ms` : 'Standby'}</div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Active Tracks</div>
              <div className="text-sm font-mono tabular-nums font-medium text-white">{project.tracks.length} / 128</div>
            </div>
            <div>
              <div className="text-[11px] text-zinc-400">Audio Engine</div>
              <div className="text-sm font-medium text-[#C8A96A] capitalize">{contextState}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Production Environments */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {studios.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => onNavigate(st.id)}
            className="group relative h-44 rounded-lg overflow-hidden border border-white/[0.08] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C8A96A]"
          >
            <img
              src={st.image}
              alt={st.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/95 via-[#09090B]/45 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 flex items-end justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#C8A96A]">
                  {st.icon}
                  <span className="font-medium">Studio Module</span>
                </div>
                <h2 className="mt-1 font-[Plus_Jakarta_Sans] text-lg font-semibold text-white">{st.title}</h2>
                <p className="text-xs text-zinc-300 mt-0.5">{st.subtitle}</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-zinc-400 group-hover:text-white shrink-0" />
            </div>
          </button>
        ))}
      </section>

      {/* Two-Column Templates & Recent Sessions */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Session Templates */}
        <div className="xl:col-span-2 studio-panel rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-[Plus_Jakarta_Sans] text-base font-semibold text-white">New Project Templates</h2>
              <p className="text-xs text-zinc-400 mt-0.5">Start immediately with calibrated DSP routing, EQ, and rhythm patterns.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {SESSION_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onNewTemplate(tpl.id)}
                className="p-4 rounded-md bg-[#16161C] hover:bg-[#1E1E26] border border-white/[0.06] hover:border-[#C8A96A]/40 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white truncate">{tpl.title}</span>
                  <span className="text-[11px] font-mono tabular-nums text-[#C8A96A] shrink-0">{tpl.bpm}</span>
                </div>
                <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">{tpl.subtitle}</p>
                <div className="mt-3 text-[11px] text-zinc-500 font-mono tabular-nums">{tpl.tracks} tracks · 48 kHz</div>
              </button>
            ))}
          </div>
        </div>

        {/* Recent Sessions */}
        <div className="studio-panel rounded-lg p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="font-[Plus_Jakarta_Sans] text-base font-semibold text-white">Recent Sessions</h2>
            <p className="text-xs text-zinc-400 mt-0.5">Stored locally in your browser studio workspace.</p>
          </div>
          {recentProjects.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center text-xs text-zinc-500">
              No saved sessions yet. Save your active project from the top toolbar to see it here.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06] overflow-y-auto max-h-[260px]">
              {recentProjects.map((rp) => (
                <button
                  key={rp.id}
                  type="button"
                  onClick={() => onOpenRecent(rp.id)}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] px-2 rounded transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-zinc-100 truncate">{rp.name}</div>
                    <div className="text-xs text-zinc-400 mt-0.5">
                      {rp.genre} · <span className="font-mono tabular-nums">{rp.bpm} BPM</span> ·{' '}
                      <span className="font-mono tabular-nums">{rp.trackCount} tracks</span>
                    </div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Studio Modules Directory */}
      <section className="studio-panel rounded-lg p-5">
        <h2 className="font-[Plus_Jakarta_Sans] text-base font-semibold text-white mb-4">Workstation Modules (Fullset Suite)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {quickTools.map((qt) => (
            <button
              key={qt.id}
              type="button"
              onClick={() => onNavigate(qt.id)}
              className="p-3.5 rounded-md bg-[#14141A] hover:bg-[#1C1C25] border border-white/[0.06] hover:border-white/15 text-left transition-colors cursor-pointer flex flex-col gap-2"
            >
              <span className="text-[#C8A96A]">{qt.icon}</span>
              <div>
                <div className="text-xs font-semibold text-white">{qt.label}</div>
                <div className="text-[11px] text-zinc-400 mt-0.5 leading-snug">{qt.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
