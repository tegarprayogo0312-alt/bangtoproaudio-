import React, { useMemo, useRef, useState } from 'react';
import { Headphones, Play, Plus, Search, Star, Upload } from 'lucide-react';
import type { DawProject, SampleId } from '../../types/daw';
import { SAMPLE_CATALOG } from '../../audio/sampleSynth';
import { GENRE_PRESETS, LIVE_SOUND_PRESETS } from '../../audio/presets';
import { audioEngine } from '../../audio/engine';

interface LibraryViewProps {
  project: DawProject;
  onAddSampleToArranger: (sampleId: SampleId, name: string) => void;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
}

const CATEGORIES = ['All', 'Guitar', 'Drums', 'Keys', 'Bass', 'Synth', 'Strings', 'Vocal & FX'] as const;

export const LibraryView: React.FC<LibraryViewProps> = ({
  project,
  onAddSampleToArranger,
  onUpdateProject,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [favorites, setFavorites] = useState<string[]>(['guitar_clean', 'guitar_acoustic', 'kick', 'bass_slap']);
  const [customSamples, setCustomSamples] = useState<{ key: string; name: string; durationSec: number }[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SAMPLE_CATALOG.filter((s) => {
      if (category !== 'All' && s.category !== category) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
    });
  }, [search, category]);

  const toggleFav = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleImportSample = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await audioEngine.decodeAndRegisterFile(file);
    setCustomSamples((prev) => [{ key: res.key, name: file.name, durationSec: res.durationSec }, ...prev]);
    e.target.value = '';
  };

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 bg-[#0A0A0D] studio-view-enter">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#C8A96A]">
            <Headphones className="w-3.5 h-3.5" /> Built-In Audio Samples & Genre Preset Bank
          </div>
          <h2 className="font-[Plus_Jakarta_Sans] text-2xl font-bold text-white mt-0.5">Signature Sample Library & Presets</h2>
        </div>

        <div className="flex items-center gap-2">
          <input ref={fileRef} type="file" accept="audio/*" onChange={handleImportSample} className="hidden" />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="h-9 px-3.5 text-xs font-semibold rounded-md accent-btn flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Import Custom Sample
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#121218] border border-white/[0.06]">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                category === cat ? 'bg-[#C8A96A] text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search guitar, bass, snare, kick..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 w-64 pl-9 pr-3 text-xs rounded-md bg-[#14141B] border border-white/10 text-white focus:outline-none focus:border-[#C8A96A]"
          />
        </div>
      </div>

      {/* Sample Browser Grid */}
      <section className="studio-panel rounded-lg overflow-hidden">
        <div className="divide-y divide-white/[0.06]">
          {filtered.map((s) => {
            const isFav = favorites.includes(s.id);
            return (
              <div key={s.id} className="px-4 py-3 flex flex-wrap items-center gap-4 hover:bg-white/[0.025] transition-colors">
                <button
                  type="button"
                  onClick={() => audioEngine.playSample(s.id, 0.9)}
                  className="w-8 h-8 rounded-md bg-[#1D1D26] hover:bg-[#C8A96A] hover:text-black text-zinc-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  title="Preview Sample"
                >
                  <Play className="w-3.5 h-3.5" />
                </button>
                <div className="w-1.5 h-8 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                <div className="flex-1 min-w-[200px]">
                  <div className="text-sm font-semibold text-white">{s.name}</div>
                  <div className="text-xs text-zinc-400">
                    {s.category} {s.key ? `· Key ${s.key}` : ''} · {s.description}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleFav(s.id)}
                    className={`p-1.5 rounded cursor-pointer ${isFav ? 'text-[#C8A96A]' : 'text-zinc-600 hover:text-zinc-300'}`}
                    title="Favorite"
                  >
                    <Star className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddSampleToArranger(s.id, s.name)}
                    className="h-8 px-3 text-xs font-medium rounded-md bg-[#1C1C25] hover:bg-[#252532] border border-white/10 text-zinc-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add to Track
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {customSamples.length > 0 && (
        <section className="studio-panel rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">User Imported Audio Samples</h3>
          <div className="divide-y divide-white/[0.06]">
            {customSamples.map((cs) => (
              <div key={cs.key} className="py-2.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => audioEngine.playCustomBuffer(cs.key, 0.9)}
                    className="w-8 h-8 rounded-md bg-[#1E1E28] hover:bg-[#388BFF] text-white flex items-center justify-center cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                  <div>
                    <div className="text-xs font-semibold text-white">{cs.name}</div>
                    <div className="text-[11px] font-mono text-zinc-400">{cs.durationSec.toFixed(2)}s</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Preset Center */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="studio-panel rounded-lg p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Factory Mastering & Mix Presets</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {GENRE_PRESETS.map((gp) => (
              <button
                key={gp.genre}
                type="button"
                onClick={() => onUpdateProject((p) => ({ ...p, genre: gp.genre, master: { ...p.master, ...gp.master } }), true)}
                className={`p-2.5 rounded border text-left text-xs cursor-pointer ${
                  project.genre === gp.genre ? 'bg-[#1F1C15] border-[#C8A96A]/60 text-white' : 'bg-[#14141B] border-white/[0.06] text-zinc-300'
                }`}
              >
                <div className="font-semibold">{gp.genre}</div>
                <div className="text-[10px] font-mono text-[#C8A96A] mt-0.5">{gp.targetLufs}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="studio-panel rounded-lg p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Live Sound System Presets</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {LIVE_SOUND_PRESETS.map((lp) => (
              <button
                key={lp.name}
                type="button"
                onClick={() => onUpdateProject((p) => ({ ...p, liveSound: { ...p.liveSound, ...lp.config, fohPreset: lp.name } }), true)}
                className={`p-2.5 rounded border text-left text-xs cursor-pointer ${
                  project.liveSound.fohPreset === lp.name ? 'bg-[#16202C] border-[#388BFF]/60 text-white' : 'bg-[#14141B] border-white/[0.06] text-zinc-300'
                }`}
              >
                <div className="font-semibold truncate">{lp.name}</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">{lp.config.crossoverMode?.toUpperCase()}</div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
