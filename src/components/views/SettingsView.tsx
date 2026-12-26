import React, { useEffect, useState } from 'react';
import { Save, Download, Upload, ShieldCheck, Activity, FileCode, Headphones, RefreshCw, Volume2 } from 'lucide-react';
import type { DawProject, StudioSettings } from '../../types/daw';
import { audioEngine } from '../../audio/engine';
import { BpaLogoMark } from '../BpaLogo';

interface SettingsViewProps {
  project: DawProject;
  settings: StudioSettings;
  sampleRate: number;
  latencyMs: number;
  dropoutCount: number;
  onUpdateSettings: (patch: Partial<StudioSettings>) => void;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
  onSaveProject: () => void;
  onExportProjectJson: () => void;
  onImportProjectFile: () => void;
}

const ACCENTS = [
  { name: 'Champagne Gold', hex: '#C8A96A' },
  { name: 'Electric Blue', hex: '#388BFF' },
  { name: 'Titanium Silver', hex: '#B8BDC7' },
  { name: 'Studio Amber', hex: '#E59A34' },
];

const CMAKE_BLUEPRINT = `cmake_minimum_required(VERSION 3.22)
project(BPA_PROFESSIONAL_DAW_STUDIO VERSION 2.4.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Fetch or add JUCE 7/8 submodule for native Windows ASIO/WASAPI/VST3 hosting
add_subdirectory(extern/JUCE)

juce_add_gui_app(BPA_PROFESSIONAL_DAW_STUDIO
    COMPANY_NAME "BANGTO PRO AUDIO"
    PRODUCT_NAME "BPA PROFESSIONAL DAW STUDIO SIGNATURE ULTIMATE EDITION"
    VERSION "2.4.0"
    PLUGIN_MANUFACTURER_CODE BpaA
    PLUGIN_CODE BpaD
)

target_sources(BPA_PROFESSIONAL_DAW_STUDIO PRIVATE
    Source/Main.cpp
    Source/Core/AudioEngine.cpp
    Source/Mixer/MixingConsole.cpp
    Source/Arranger/MultitrackTimeline.cpp
    Source/DSP/SignatureEQ.cpp
    Source/DSP/DynamicsProcessor.cpp
    Source/DSP/ConvolutionReverb.cpp
    Source/Hosting/VST3HostManager.cpp
    Source/LiveSound/CrossoverProcessor.cpp
    Source/DJ/DualDeckEngine.cpp
    Source/UI/MainComponent.cpp
)

target_compile_definitions(BPA_PROFESSIONAL_DAW_STUDIO PUBLIC
    JUCE_ASIO=1
    JUCE_WASAPI=1
    JUCE_PLUGINHOST_VST3=1
    JUCE_WEB_BROWSER=1
)

target_link_libraries(BPA_PROFESSIONAL_DAW_STUDIO PRIVATE
    juce::juce_audio_utils
    juce::juce_audio_processors
    juce::juce_dsp
    juce::juce_gui_extra
)
`;

export const SettingsView: React.FC<SettingsViewProps> = ({
  project,
  settings,
  sampleRate,
  latencyMs,
  dropoutCount,
  onUpdateSettings,
  onUpdateProject,
  onSaveProject,
  onExportProjectJson,
  onImportProjectFile,
}) => {
  const [toneActive, setToneActive] = useState(false);
  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([]);
  const [audioOutputs, setAudioOutputs] = useState<MediaDeviceInfo[]>([]);
  const [selectedOutputId, setSelectedOutputId] = useState<string>(() => audioEngine.getOutputDeviceId());
  const [deviceStatus, setDeviceStatus] = useState<string>('');

  const scanAudioDevices = async (requestPerm = false) => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setDeviceStatus('API perangkat audio tidak tersedia di browser ini.');
      return;
    }
    try {
      if (requestPerm && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      }
      const list = await navigator.mediaDevices.enumerateDevices();
      const ins = list.filter((d) => d.kind === 'audioinput');
      const outs = list.filter((d) => d.kind === 'audiooutput');
      setAudioInputs(ins);
      setAudioOutputs(outs);
      setDeviceStatus(`Terdeteksi ${outs.length} output soundcard & ${ins.length} input mic/line.`);
    } catch {
      setDeviceStatus('Izinkan akses mikrofon untuk menampilkan nama lengkap soundcard USB / Stereo Mix.');
    }
  };

  useEffect(() => {
    scanAudioDevices(false);
  }, []);

  const handleOutputChange = async (deviceId: string) => {
    setSelectedOutputId(deviceId);
    const res = await audioEngine.setOutputDevice(deviceId);
    if (res.ok) {
      setDeviceStatus('Output soundcard berhasil dialihkan secara real-time!');
    } else {
      setDeviceStatus(res.error || 'Gagal mengganti output soundcard.');
    }
  };

  const toggleTone = () => {
    const next = !toneActive;
    setToneActive(next);
    audioEngine.toggleTestTone(next, 1000);
  };

  const downloadCMake = () => {
    const blob = new Blob([CMAKE_BLUEPRINT], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'CMakeLists.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 bg-[#0A0A0D] studio-view-enter">
      <div>
        <div className="text-xs text-[#C8A96A] font-medium">System Configuration, Project Management & Native Release Blueprint</div>
        <h2 className="font-[Plus_Jakarta_Sans] text-2xl font-bold text-white mt-0.5">Settings & Performance Center</h2>
      </div>

      {/* Project Management */}
      <section className="studio-panel rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-white">Project Management</h3>
            <p className="text-xs text-zinc-400 mt-0.5">Save locally, export portable project archives, or restore a previous `.json` session.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onSaveProject} className="h-8 px-3 text-xs font-semibold rounded-md accent-btn flex items-center gap-1.5 cursor-pointer">
              <Save className="w-3.5 h-3.5" /> Save Session
            </button>
            <button type="button" onClick={onExportProjectJson} className="h-8 px-3 text-xs rounded-md bg-[#1A1A22] border border-white/10 text-zinc-200 hover:text-white flex items-center gap-1.5 cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
            <button type="button" onClick={onImportProjectFile} className="h-8 px-3 text-xs rounded-md bg-[#1A1A22] border border-white/10 text-zinc-200 hover:text-white flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Import JSON
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <label className="space-y-1">
            <span className="text-[11px] text-zinc-400">Project Name</span>
            <input
              type="text"
              value={project.name}
              onChange={(e) => onUpdateProject((p) => ({ ...p, name: e.target.value }), false)}
              className="w-full h-9 px-3 text-xs rounded-md bg-[#14141B] border border-white/10 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-zinc-400">Tempo (BPM)</span>
            <input
              type="number"
              min={40}
              max={240}
              value={project.bpm}
              onChange={(e) => onUpdateProject((p) => ({ ...p, bpm: Math.max(40, Math.min(240, Number(e.target.value))) }), false)}
              className="w-full h-9 px-3 text-xs font-mono rounded-md bg-[#14141B] border border-white/10 text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-zinc-400">Preferred Render Sample Rate</span>
            <select
              value={project.sampleRatePref}
              onChange={(e) => onUpdateProject((p) => ({ ...p, sampleRatePref: Number(e.target.value) }), false)}
              className="w-full h-9 px-3 text-xs font-mono rounded-md bg-[#14141B] border border-white/10 text-white"
            >
              <option value={44100}>44.1 kHz</option>
              <option value={48000}>48.0 kHz</option>
              <option value={88200}>88.2 kHz</option>
              <option value={96000}>96.0 kHz</option>
            </select>
          </label>
        </div>
      </section>

      {/* Real Soundcard / Audio Interface Manager */}
      <section className="studio-panel rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Headphones className="w-4 h-4 text-[#C8A96A]" /> Soundcard & Audio Interface Manager
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Pilih output speaker / USB audio interface / headphone dan cek jalur kabel kiri–kanan secara langsung.
            </p>
          </div>
          <button
            type="button"
            onClick={() => scanAudioDevices(true)}
            className="h-8 px-3 text-xs font-semibold rounded-md bg-[#1A1A23] hover:bg-[#252534] border border-white/12 text-zinc-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#C8A96A]" /> Deteksi Soundcard
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5">
            <span className="text-[11px] font-medium text-zinc-300">Output Device (Speaker / USB Soundcard)</span>
            <select
              value={selectedOutputId}
              onChange={(e) => handleOutputChange(e.target.value)}
              className="w-full h-9 px-3 rounded-md bg-[#14141B] border border-white/12 text-white focus:outline-none focus:border-[#C8A96A]"
            >
              <option value="default">Default System Output</option>
              {audioOutputs.map((dev, i) => (
                <option key={dev.deviceId || `out-${i}`} value={dev.deviceId}>
                  {dev.label || `Audio Output ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-zinc-300">Input Device Terdeteksi (Mic / Line / Stereo Mix)</span>
            <div className="h-9 px-3 rounded-md bg-[#0E0E14] border border-white/10 flex items-center text-zinc-300 truncate">
              {audioInputs.length > 0
                ? `${audioInputs.length} perangkat aktif (pilih di menu Recording)`
                : 'Klik "Deteksi Soundcard" untuk membaca perangkat USB / Mic'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-zinc-400 flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5 text-[#C8A96A]" /> Cek Output:
            </span>
            <button
              type="button"
              onClick={() => audioEngine.playPanTest('L')}
              className="h-7 px-2.5 text-[11px] font-mono font-bold rounded bg-[#1A1A23] hover:bg-[#388BFF] text-zinc-200 hover:text-white border border-white/10 cursor-pointer"
            >
              KIRI (L)
            </button>
            <button
              type="button"
              onClick={() => audioEngine.playPanTest('C')}
              className="h-7 px-2.5 text-[11px] font-mono font-bold rounded bg-[#1A1A23] hover:bg-[#C8A96A] text-zinc-200 hover:text-black border border-white/10 cursor-pointer"
            >
              TENGAH
            </button>
            <button
              type="button"
              onClick={() => audioEngine.playPanTest('R')}
              className="h-7 px-2.5 text-[11px] font-mono font-bold rounded bg-[#1A1A23] hover:bg-[#388BFF] text-zinc-200 hover:text-white border border-white/10 cursor-pointer"
            >
              KANAN (R)
            </button>
            <button
              type="button"
              onClick={toggleTone}
              className={`h-7 px-2.5 text-[11px] font-mono font-bold rounded border cursor-pointer ${
                toneActive ? 'bg-amber-500 text-black border-amber-300' : 'bg-[#1A1A23] text-zinc-200 border-white/10 hover:text-white'
              }`}
            >
              {toneActive ? 'STOP 1kHz' : 'TONE 1kHz'}
            </button>
          </div>
          {deviceStatus && <span className="text-[11px] text-emerald-400">{deviceStatus}</span>}
        </div>

        <div className="pt-3 border-t border-white/[0.06] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-zinc-200">Audio Clarity Profile (Master Engine)</span>
            <span className="text-[10px] font-mono text-zinc-500">HPF Sub-Rumble · De-Mud · High-Air Shelf</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'studio', label: 'Studio Clarity', desc: 'Bersih, jernih & balance' },
                { id: 'vocal', label: 'Vocal Presence', desc: 'Vokal maju & tajam' },
                { id: 'live', label: 'Live FOH Punch', desc: 'Kencang, sub rapi' },
                { id: 'flat', label: 'Flat Reference', desc: 'Netral tanpa pewarnaan' },
              ] as const
            ).map((mode) => {
              const active = (settings.clarityMode || 'studio') === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ clarityMode: mode.id });
                    audioEngine.setClarityMode(mode.id);
                    setDeviceStatus(`Profil clarity aktif: ${mode.label}`);
                  }}
                  className={`p-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C8A96A]/18 border-[#C8A96A]/65 text-white'
                      : 'bg-[#121219] border-white/[0.07] text-zinc-300 hover:border-white/20'
                  }`}
                >
                  <div className="text-[11px] font-semibold">{mode.label}</div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">{mode.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Performance Center & Audio Engine */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="studio-panel rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Activity className="w-4 h-4 text-[#C8A96A]" /> Audio Engine & Performance
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded bg-[#0C0C11] border border-white/[0.05]">
              <div className="text-zinc-500">Live Sample Rate</div>
              <div className="font-mono tabular-nums text-white mt-0.5">{(sampleRate / 1000).toFixed(1)} kHz</div>
            </div>
            <div className="p-3 rounded bg-[#0C0C11] border border-white/[0.05]">
              <div className="text-zinc-500">Reported Latency</div>
              <div className="font-mono tabular-nums text-white mt-0.5">{latencyMs > 0 ? `${latencyMs.toFixed(1)} ms` : 'Standby'}</div>
            </div>
            <div className="p-3 rounded bg-[#0C0C11] border border-white/[0.05]">
              <div className="text-zinc-500">Scheduler Dropouts</div>
              <div className={`font-mono tabular-nums mt-0.5 ${dropoutCount > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>{dropoutCount}</div>
            </div>
            <div className="p-3 rounded bg-[#0C0C11] border border-white/[0.05]">
              <div className="text-zinc-500">Active Channels</div>
              <div className="font-mono tabular-nums text-white mt-0.5">{project.tracks.length} / 128</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autosaveEnabled}
                onChange={(e) => onUpdateSettings({ autosaveEnabled: e.target.checked })}
                className="accent-[#C8A96A]"
              />
              Enable Local Autosave & Recovery
            </label>
            <span className="text-[10px] font-mono text-zinc-500">4× Oversampled Master Saturation · 28 Hz HPF</span>
          </div>
        </section>

        {/* Visual Theme & Accent */}
        <section className="studio-panel rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white">Studio Theme & Accent Color</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {ACCENTS.map((ac) => (
              <button
                key={ac.hex}
                type="button"
                onClick={() => onUpdateSettings({ accentHex: ac.hex, accentName: ac.name })}
                className={`p-3 rounded-md border flex items-center gap-3 cursor-pointer ${
                  settings.accentHex === ac.hex ? 'bg-[#1C1C24] border-white/30 text-white' : 'bg-[#121218] border-white/[0.06] text-zinc-300'
                }`}
              >
                <span className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: ac.hex }} />
                <span className="text-xs font-medium">{ac.name}</span>
              </button>
            ))}
          </div>
          <label className="block pt-2 space-y-1.5">
            <span className="text-[11px] text-zinc-400">Performance Mode</span>
            <select
              value={settings.latencyMode}
              onChange={(e) => onUpdateSettings({ latencyMode: e.target.value as StudioSettings['latencyMode'] })}
              className="w-full h-9 px-3 text-xs rounded-md bg-[#14141B] border border-white/10 text-white"
            >
              <option value="low-latency">Low Latency (Live Monitoring / Tracking)</option>
              <option value="balanced">Balanced (Mixing & Arrangement)</option>
              <option value="high-performance">High Performance (Heavy DSP / Mastering)</option>
              <option value="large-session">Large Session (Up to 128 Tracks)</option>
            </select>
          </label>
        </section>
      </div>

      {/* EXE & APK Packaging Ready Center */}
      <section className="studio-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">Download Paket Desktop Windows & Build (.exe / .apk)</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Unduh paket desktop mandiri siap jalan (offline, tanpa install Node.js/Electron), atau kompilasi menjadi installer <strong>.exe</strong> & <strong>.apk</strong>.
            </p>
          </div>
          <a
            href="/api/download-windows-package"
            download="BPA_PROFESSIONAL_DAW_STUDIO_WINDOWS_v2.4.0.zip"
            className="h-9 px-4 text-xs font-bold rounded-md accent-btn flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Download Paket Windows (.ZIP)
          </a>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-md bg-[#0E0E13] border border-[#C8A96A]/35 space-y-1.5">
            <div className="font-semibold text-[#E6CFA0]">1. Langsung Jalan di Windows (Offline)</div>
            <p className="text-zinc-300 leading-relaxed">
              Ekstrak ZIP lalu double-click <span className="font-mono text-white">JALANKAN_BPA_DAW.bat</span> — aplikasi langsung terbuka dalam jendela Desktop Mandiri tanpa perlu Node.js. Jalankan <span className="font-mono text-zinc-200">BUAT_SHORTCUT_DESKTOP.ps1</span> untuk ikon Desktop.
            </p>
          </div>
          <div className="p-3.5 rounded-md bg-[#0E0E13] border border-white/[0.06] space-y-1.5">
            <div className="font-semibold text-[#8EC0FF]">2. Build Installer .EXE (1-Klik)</div>
            <p className="text-zinc-400 leading-relaxed">
              Di dalam ZIP tersedia <span className="font-mono text-zinc-200">BUILD_EXE.bat</span>, <span className="font-mono text-zinc-200">electron-builder.json</span>, & <span className="font-mono text-zinc-200">electron/main.cjs</span> untuk mencetak installer <strong>SETUP</strong> & <strong>PORTABLE .exe</strong> otomatis di Windows.
            </p>
          </div>
          <div className="p-3.5 rounded-md bg-[#0E0E13] border border-white/[0.06] space-y-1.5">
            <div className="font-semibold text-emerald-400">3. Cloud Build & Android (.APK)</div>
            <p className="text-zinc-400 leading-relaxed">
              Push ke GitHub untuk otomatis build <span className="font-mono text-zinc-200">.exe</span> & <span className="font-mono text-zinc-200">.apk</span> via <span className="font-mono text-zinc-200">.github/workflows/build-release.yml</span>, atau tekan ikon <strong>Install App</strong> di address bar Chrome/Edge.
            </p>
          </div>
        </div>
      </section>

      {/* About & Honest Engineering QA Report + Native Windows C++/JUCE Blueprint */}
      <section className="studio-panel rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <BpaLogoMark size={52} />
            <div>
              <h3 className="font-[Plus_Jakarta_Sans] text-lg font-bold text-white">BPA Professional DAW Studio</h3>
              <p className="text-xs text-[#C8A96A] font-medium">Signature Ultimate Edition · Version 2.4.0</p>
              <p className="text-xs text-zinc-400 mt-0.5">© 2026 BANGTO PRO AUDIO · Offline-Safe Local Project Storage</p>
            </div>
          </div>
          <button
            type="button"
            onClick={downloadCMake}
            className="h-9 px-4 text-xs font-semibold rounded-md bg-[#1A1A23] hover:bg-[#242432] border border-white/12 text-zinc-200 flex items-center gap-2 cursor-pointer"
          >
            <FileCode className="w-3.5 h-3.5 text-[#C8A96A]" /> Download C++/JUCE CMake Blueprint
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/[0.07] text-xs">
          <div className="space-y-2">
            <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Live & Verified in This Web Studio
            </div>
            <ul className="space-y-1 text-zinc-300 leading-relaxed">
              <li>• Unified real-time Web Audio API DSP engine with per-track channel strips</li>
              <li>• Multitrack arranger, digital mixer, snapshots, VCA trim, and undo/redo</li>
              <li>• Built-in Parametric EQ, 31-Band ISO EQ, Compressor, Convolver Reverb, Delay, Saturator, Chorus</li>
              <li>• Real Microphone recording, take comping, and OfflineAudioContext WAV bounce (16/24/32-bit float)</li>
              <li>• Dual-Deck DJ workstation, Live Sound crossover presets, MIDI Piano Roll & 16-Step Sequencer</li>
              <li>• Gemini AI Audio Engineering Assistant connected via server-side API route</li>
            </ul>
          </div>
          <div className="space-y-2">
            <div className="font-semibold text-amber-400">Requires Native Windows Desktop Build (C++ / JUCE)</div>
            <ul className="space-y-1 text-zinc-400 leading-relaxed">
              <li>• ASIO / WASAPI exclusive hardware driver routing & sub-2ms kernel buffers</li>
              <li>• Third-party compiled `.vst3` binary plugin hosting & crash isolation sandbox</li>
              <li>• Standalone `BPA_PROFESSIONAL_DAW_STUDIO.exe` & Windows installer `.exe` packaging</li>
              <li>• Use the downloadable CMake blueprint above as the native Windows JUCE build starter</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
};
