import React, { useEffect, useState } from 'react';
import { Mic, Square, Play, Plus, Headphones, AlertCircle, Trash2, RefreshCw } from 'lucide-react';
import type { DawProject, RecordingTake } from '../../types/daw';
import { audioEngine } from '../../audio/engine';
import { PeakMeterBar, RotaryKnob } from '../StudioControls';

interface RecordingViewProps {
  project: DawProject;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
  onAddTakeToArranger: (take: RecordingTake, trackId: string) => void;
}

export const RecordingView: React.FC<RecordingViewProps> = ({
  project,
  onAddTakeToArranger,
}) => {
  const [micActive, setMicActive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [monitorOn, setMonitorOn] = useState(false);
  const [inputGainDb, setInputGainDb] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [bitDepth, setBitDepth] = useState<'16-bit' | '24-bit' | '32-bit float'>('24-bit');
  const [countInBars, setCountInBars] = useState(1);
  const [countInLeft, setCountInLeft] = useState<number | null>(null);
  const [targetTrackId, setTargetTrackId] = useState(project.tracks[0]?.id || '');
  const [takes, setTakes] = useState<RecordingTake[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inputDevices, setInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('default');
  const [rawStudioMode, setRawStudioMode] = useState<boolean>(true);

  const scanInputs = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      setInputDevices(list.filter((d) => d.kind === 'audioinput'));
    } catch {
      // ignore permission errors before arming
    }
  };

  useEffect(() => {
    void scanInputs();
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (micActive) setMicLevel(audioEngine.getMicLevel());
      else setMicLevel(0);
    }, 50);
    return () => {
      window.clearInterval(id);
    };
  }, [micActive]);

  const toggleMic = async () => {
    setErrorMsg(null);
    if (micActive) {
      if (recording) {
        await stopRec();
      }
      audioEngine.stopMicInput();
      setMicActive(false);
      return;
    }
    try {
      await audioEngine.startMicInput(monitorOn, inputGainDb, selectedDeviceId, rawStudioMode);
      setMicActive(true);
      void scanInputs();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to access microphone. Check browser permissions.');
    }
  };

  const handleMonitorToggle = () => {
    const next = !monitorOn;
    setMonitorOn(next);
    audioEngine.updateMicControls(next, inputGainDb);
  };

  const handleGainChange = (db: number) => {
    setInputGainDb(db);
    audioEngine.updateMicControls(monitorOn, db);
  };

  const startRec = async () => {
    setErrorMsg(null);
    if (!micActive) {
      try {
        await audioEngine.startMicInput(monitorOn, inputGainDb, selectedDeviceId, rawStudioMode);
        setMicActive(true);
        void scanInputs();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Microphone permission required for recording.');
        return;
      }
    }

    if (countInBars > 0) {
      const beatMs = (60 / Math.max(40, project.bpm)) * 1000;
      const totalBeats = countInBars * 4;
      for (let b = 0; b < totalBeats; b++) {
        setCountInLeft(totalBeats - b);
        audioEngine.playMetronomeClick(b % 4 === 0);
        await new Promise((r) => setTimeout(r, beatMs));
      }
      setCountInLeft(null);
    }

    try {
      audioEngine.beginRecording();
      setRecording(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start recording.');
    }
  };

  const stopRec = async () => {
    if (!recording) return;
    setRecording(false);
    try {
      const res = await audioEngine.stopRecording();
      const take: RecordingTake = {
        id: `take-${Date.now()}`,
        name: `Take ${takes.length + 1} (${bitDepth})`,
        durationSec: res.durationSec,
        createdAt: new Date().toISOString(),
        sampleRate: res.sampleRate,
        bitDepth,
        customBufferKey: res.key,
        peaks: res.peaks,
        selectedForComp: true,
      };
      setTakes((prev) => [take, ...prev]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error decoding recorded take.');
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 bg-[#0A0A0D] studio-view-enter">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#C8A96A]">
            <Mic className="w-3.5 h-3.5" /> Live Input Capture, Monitoring & Take Comping
          </div>
          <h2 className="font-[Plus_Jakarta_Sans] text-2xl font-bold text-white mt-0.5">Advanced Recording Studio</h2>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={bitDepth}
            onChange={(e) => setBitDepth(e.target.value as '16-bit' | '24-bit' | '32-bit float')}
            className="h-9 px-3 text-xs rounded-md bg-[#181820] border border-white/10 text-white"
          >
            <option value="16-bit">16-bit WAV</option>
            <option value="24-bit">24-bit WAV</option>
            <option value="32-bit float">32-bit float WAV</option>
          </select>
          <select
            value={countInBars}
            onChange={(e) => setCountInBars(Number(e.target.value))}
            className="h-9 px-3 text-xs rounded-md bg-[#181820] border border-white/10 text-white"
          >
            <option value={0}>No Count-In</option>
            <option value={1}>1 Bar Count-In</option>
            <option value={2}>2 Bars Count-In</option>
          </select>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-rose-500/12 border border-rose-500/35 text-xs text-rose-200">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Recording Control Deck */}
      <section className="studio-panel rounded-xl p-6 grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
        <div className="space-y-3.5">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] text-zinc-400">Input Soundcard / Mic / Stereo Mix</label>
              <button
                type="button"
                onClick={scanInputs}
                className="text-[10px] text-[#C8A96A] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-2.5 h-2.5" /> Refresh
              </button>
            </div>
            <select
              value={selectedDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
              className="w-full h-9 px-3 text-xs rounded-md bg-[#17171F] border border-white/10 text-white"
            >
              <option value="default">Default System Microphone / Line</option>
              {inputDevices.map((d, i) => (
                <option key={d.deviceId || `in-${i}`} value={d.deviceId}>
                  {d.label || `Audio Input ${i + 1}`}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] text-zinc-400 block mb-1">Destination Arranger Track</label>
            <select
              value={targetTrackId}
              onChange={(e) => setTargetTrackId(e.target.value)}
              className="w-full h-9 px-3 text-xs rounded-md bg-[#17171F] border border-white/10 text-white"
            >
              {project.tracks.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={rawStudioMode}
              onChange={(e) => setRawStudioMode(e.target.checked)}
              className="accent-[#C8A96A]"
            />
            Raw Studio Clarity (Matikan Noise-Gate/AGC browser)
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={toggleMic}
              className={`h-9 px-4 text-xs font-semibold rounded-md border cursor-pointer ${
                micActive ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300' : 'bg-[#1A1A22] border-white/10 text-zinc-200'
              }`}
            >
              {micActive ? 'Mic Active' : 'Enable Microphone'}
            </button>
            <button
              type="button"
              onClick={handleMonitorToggle}
              className={`h-9 px-4 text-xs font-medium rounded-md border flex items-center gap-1.5 cursor-pointer ${
                monitorOn ? 'bg-[#388BFF]/20 border-[#388BFF]/50 text-[#8EC0FF]' : 'bg-[#1A1A22] border-white/10 text-zinc-300'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" /> Direct Monitor
            </button>
          </div>
        </div>

        {/* Center Record Trigger */}
        <div className="flex flex-col items-center justify-center gap-3 py-2">
          {countInLeft !== null ? (
            <div className="w-20 h-20 rounded-full border-2 border-[#C8A96A] flex items-center justify-center text-3xl font-mono font-bold text-[#E6CFA0]">
              {countInLeft}
            </div>
          ) : (
            <button
              type="button"
              onClick={recording ? stopRec : startRec}
              className={`w-20 h-20 rounded-full border-2 flex items-center justify-center transition-transform cursor-pointer ${
                recording
                  ? 'bg-rose-600 border-rose-300 text-white scale-95'
                  : 'bg-[#1B1214] border-rose-500/60 hover:border-rose-400 text-rose-400'
              }`}
              title={recording ? 'Stop Recording' : 'Start Recording'}
            >
              {recording ? <Square className="w-7 h-7 fill-current" /> : <Mic className="w-7 h-7" />}
            </button>
          )}
          <div className="text-xs font-medium text-zinc-300">
            {countInLeft !== null ? 'Count-In...' : recording ? 'Recording Live Input...' : 'Ready to Record'}
          </div>
        </div>

        {/* Input Gain & Meter */}
        <div className="flex items-center justify-center gap-6">
          <RotaryKnob
            label="Input Gain"
            value={inputGainDb}
            min={-18}
            max={18}
            defaultValue={0}
            bipolar
            unit="dB"
            size={62}
            onChange={handleGainChange}
          />
          <div className="flex flex-col items-center gap-1.5">
            <span className="text-[10px] text-zinc-400">Input Meter</span>
            <PeakMeterBar peak={micLevel} height={110} width={18} />
            <span className="text-[10px] font-mono tabular-nums text-zinc-300">
              {micLevel > 0.001 ? `${(20 * Math.log10(micLevel)).toFixed(1)} dB` : '-inf'}
            </span>
          </div>
        </div>
      </section>

      {/* Recorded Takes & Comping Lane */}
      <section className="studio-panel rounded-lg p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-white">Recorded Takes & Comping Lanes ({takes.length})</h3>
          <span className="text-xs text-zinc-400">Select takes to audition or commit directly to the Arranger timeline.</span>
        </div>
        {takes.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-500">
            No takes recorded in this session yet. Click the record button above to capture vocals or instruments from your microphone.
          </div>
        ) : (
          <div className="space-y-3">
            {takes.map((take) => (
              <div key={take.id} className="p-3.5 rounded-md bg-[#14141B] border border-white/[0.06] flex flex-wrap items-center gap-4">
                <div className="min-w-[160px]">
                  <div className="text-xs font-semibold text-white">{take.name}</div>
                  <div className="text-[10px] text-zinc-400 font-mono tabular-nums mt-0.5">
                    {take.durationSec.toFixed(2)}s · {(take.sampleRate / 1000).toFixed(1)} kHz
                  </div>
                </div>
                <div className="flex-1 h-10 bg-[#09090D] rounded px-1 flex items-center gap-[2px] min-w-[180px]">
                  {take.peaks.slice(0, 64).map((pk, idx) => (
                    <div
                      key={idx}
                      className="flex-1 bg-[#C8A96A] rounded-[1px]"
                      style={{ height: `${Math.max(10, pk * 90)}%` }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => audioEngine.playCustomBuffer(take.customBufferKey, 0.9)}
                    className="h-8 px-3 text-xs rounded bg-[#1E1E27] border border-white/10 text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3" /> Play
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddTakeToArranger(take, targetTrackId || project.tracks[0]?.id)}
                    className="h-8 px-3 text-xs font-medium rounded accent-btn flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Send to Track
                  </button>
                  <button
                    type="button"
                    onClick={() => setTakes((prev) => prev.filter((t) => t.id !== take.id))}
                    className="h-8 w-8 flex items-center justify-center rounded bg-[#1E1E27] border border-white/10 text-zinc-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
