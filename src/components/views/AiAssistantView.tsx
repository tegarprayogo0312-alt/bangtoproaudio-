import React, { useState } from 'react';
import { Sparkles, Send, Check, AlertTriangle, Loader2 } from 'lucide-react';
import type { AiAnalysisResult, DawProject, MeterLevels } from '../../types/daw';

interface AiAssistantViewProps {
  project: DawProject;
  masterMeters: MeterLevels;
  onUpdateProject: (updater: (prev: DawProject) => DawProject, pushUndo?: boolean) => void;
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  project,
  masterMeters,
  onUpdateProject,
}) => {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<AiAnalysisResult | null>(null);
  const [applied, setApplied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [chatLog, setChatLog] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const buildPayloadContext = () => ({
    projectName: project.name,
    genre: project.genre,
    bpm: project.bpm,
    trackCount: project.tracks.length,
    tracks: project.tracks.map((t) => ({
      name: t.name,
      type: t.type,
      volumeDb: t.dsp.volumeDb,
      pan: t.dsp.pan,
      mute: t.dsp.mute,
      eqLow: t.dsp.eqLowGain,
      eqHigh: t.dsp.eqHighGain,
    })),
    currentMaster: {
      lowGainDb: project.master.lowGainDb,
      midGainDb: project.master.midGainDb,
      highGainDb: project.master.highGainDb,
      compThresholdDb: project.master.compThresholdDb,
      compRatio: project.master.compRatio,
      saturationDrive: project.master.saturationDrive,
      stereoWidth: project.master.stereoWidth,
      limiterCeilingDb: project.master.limiterCeilingDb,
    },
  });

  const buildTelemetry = () => ({
    lufsApproxDb: Number(masterMeters.lufsApprox.toFixed(2)),
    truePeakDb: Number(masterMeters.truePeakDb.toFixed(2)),
    rmsL: Number(masterMeters.rmsL.toFixed(4)),
    rmsR: Number(masterMeters.rmsR.toFixed(4)),
    phaseCorrelation: Number(masterMeters.correlation.toFixed(3)),
    clipCount: masterMeters.clipCount,
    compGainReductionDb: Number(masterMeters.compReductionDb.toFixed(2)),
    spectrum8BandsDb: {
      sub_20_60Hz: masterMeters.spectrumBands[0],
      bass_60_140Hz: masterMeters.spectrumBands[1],
      lowMid_140_320Hz: masterMeters.spectrumBands[2],
      mid_320_750Hz: masterMeters.spectrumBands[3],
      upperMid_750_1600Hz: masterMeters.spectrumBands[4],
      presence_1_6_3_2kHz: masterMeters.spectrumBands[5],
      brilliance_3_2_7kHz: masterMeters.spectrumBands[6],
      air_7_16kHz: masterMeters.spectrumBands[7],
    },
  });

  const runAnalysis = async () => {
    setLoading(true);
    setErrorMsg(null);
    setApplied(false);
    try {
      const resp = await fetch('/api/ai-engineer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'analyze',
          prompt: prompt.trim() || `Analyze this ${project.genre} mix and recommend mastering DSP parameters.`,
          telemetry: buildTelemetry(),
          projectContext: buildPayloadContext(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Request failed with status ${resp.status}`);
      }
      setAnalysis(data.result as AiAnalysisResult);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI Engineering Assistant.');
    } finally {
      setLoading(false);
    }
  };

  const applySuggestedDsp = () => {
    if (!analysis) return;
    const s = analysis.suggestedMasterDsp;
    onUpdateProject(
      (p) => ({
        ...p,
        master: {
          ...p.master,
          lowGainDb: Math.max(-6, Math.min(6, Number(s.lowGainDb))),
          midGainDb: Math.max(-6, Math.min(6, Number(s.midGainDb))),
          highGainDb: Math.max(-6, Math.min(6, Number(s.highGainDb))),
          compThresholdDb: Math.max(-30, Math.min(0, Number(s.compThresholdDb))),
          compRatio: Math.max(1.5, Math.min(8, Number(s.compRatio))),
          saturationDrive: Math.max(0, Math.min(0.6, Number(s.saturationDrive))),
          stereoWidth: Math.max(0.6, Math.min(1.6, Number(s.stereoWidth))),
          limiterCeilingDb: Math.max(-3, Math.min(-0.1, Number(s.limiterCeilingDb))),
          compEnabled: true,
          limiterEnabled: true,
          bypassMastering: false,
        },
      }),
      true,
    );
    setApplied(true);
  };

  const sendChat = async () => {
    const q = chatInput.trim();
    if (!q || chatLoading) return;
    setChatLog((prev) => [...prev, { role: 'user', text: q }]);
    setChatInput('');
    setChatLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/ai-engineer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'chat',
          prompt: q,
          telemetry: buildTelemetry(),
          projectContext: buildPayloadContext(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || `Request failed with status ${resp.status}`);
      setChatLog((prev) => [...prev, { role: 'assistant', text: data.reply || 'No response received.' }]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error contacting AI assistant.');
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6 bg-[#0A0A0D] studio-view-enter">
      <div>
        <div className="flex items-center gap-2 text-xs text-[#C8A96A]">
          <Sparkles className="w-3.5 h-3.5" /> Real-Time Spectrum & Mix Engineering Intelligence
        </div>
        <h2 className="font-[Plus_Jakarta_Sans] text-2xl font-bold text-white mt-0.5">AI Audio Engineering Assistant</h2>
        <p className="text-xs text-zinc-400 mt-1">
          Inspects live measured audio telemetry from the master bus analyser and proposes EQ, compression, stereo width, and loudness moves for your review and approval.
        </p>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-rose-500/12 border border-rose-500/35 text-xs text-rose-200">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Telemetry Snapshot & Analysis Trigger */}
      <section className="studio-panel rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded bg-[#0C0C11] border border-white/[0.05]">
            <div className="text-zinc-500">Measured Loudness</div>
            <div className="font-mono tabular-nums text-white font-semibold mt-0.5">
              {masterMeters.lufsApprox > -59 ? `${masterMeters.lufsApprox.toFixed(1)} LUFS` : 'Idle'}
            </div>
          </div>
          <div className="p-3 rounded bg-[#0C0C11] border border-white/[0.05]">
            <div className="text-zinc-500">True Peak</div>
            <div className="font-mono tabular-nums text-white font-semibold mt-0.5">
              {masterMeters.truePeakDb > -59 ? `${masterMeters.truePeakDb.toFixed(1)} dBTP` : 'Idle'}
            </div>
          </div>
          <div className="p-3 rounded bg-[#0C0C11] border border-white/[0.05]">
            <div className="text-zinc-500">Phase Correlation</div>
            <div className="font-mono tabular-nums text-white font-semibold mt-0.5">{masterMeters.correlation.toFixed(2)}</div>
          </div>
          <div className="p-3 rounded bg-[#0C0C11] border border-white/[0.05]">
            <div className="text-zinc-500">Clips Detected</div>
            <div className="font-mono tabular-nums text-white font-semibold mt-0.5">{masterMeters.clipCount}</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <input
            type="text"
            placeholder="Optional focus (e.g., 'Make electric guitar & drums punchier for live PA' or 'Check vocal clarity')..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="flex-1 min-w-[260px] h-10 px-3.5 text-xs rounded-md bg-[#0E0E13] border border-white/10 text-white focus:outline-none focus:border-[#C8A96A]"
          />
          <button
            type="button"
            disabled={loading}
            onClick={runAnalysis}
            className="h-10 px-5 text-xs font-semibold rounded-md accent-btn flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Analyzing Mix...' : 'Analyze Current Mix'}
          </button>
        </div>
      </section>

      {/* Structured Recommendation Report */}
      {analysis && (
        <section className="studio-panel rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/[0.07]">
            <div className="max-w-2xl">
              <div className="text-xs font-medium text-[#C8A96A]">Target Loudness: {analysis.targetLoudness}</div>
              <h3 className="text-base font-semibold text-white mt-1">Engineering Diagnosis</h3>
              <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed">{analysis.summary}</p>
            </div>
            <button
              type="button"
              onClick={applySuggestedDsp}
              className={`h-9 px-4 text-xs font-semibold rounded-md flex items-center gap-1.5 cursor-pointer ${
                applied ? 'bg-emerald-500/20 border border-emerald-500/45 text-emerald-300' : 'accent-btn'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              {applied ? 'Applied to Master Bus' : 'Approve & Apply Master DSP'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 text-center text-xs">
            {[
              { k: 'Low EQ', v: `${analysis.suggestedMasterDsp.lowGainDb.toFixed(1)} dB` },
              { k: 'Mid EQ', v: `${analysis.suggestedMasterDsp.midGainDb.toFixed(1)} dB` },
              { k: 'High EQ', v: `${analysis.suggestedMasterDsp.highGainDb.toFixed(1)} dB` },
              { k: 'Comp Thr', v: `${analysis.suggestedMasterDsp.compThresholdDb.toFixed(0)} dB` },
              { k: 'Ratio', v: `${analysis.suggestedMasterDsp.compRatio.toFixed(1)}:1` },
              { k: 'Tape Sat', v: `${Math.round(analysis.suggestedMasterDsp.saturationDrive * 100)}%` },
              { k: 'Width', v: `${Math.round(analysis.suggestedMasterDsp.stereoWidth * 100)}%` },
              { k: 'Ceiling', v: `${analysis.suggestedMasterDsp.limiterCeilingDb.toFixed(1)} dB` },
            ].map((item) => (
              <div key={item.k} className="p-2.5 rounded bg-[#14141B] border border-white/[0.06]">
                <div className="text-[10px] text-zinc-400">{item.k}</div>
                <div className="font-mono tabular-nums font-semibold text-white mt-0.5">{item.v}</div>
              </div>
            ))}
          </div>

          <p className="text-xs text-zinc-400 italic">{analysis.suggestedMasterDsp.rationale}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-white">Detected Findings</div>
              {analysis.detectedIssues.map((iss, idx) => (
                <div key={idx} className="p-3 rounded-md bg-[#121218] border border-white/[0.06] text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-100">{iss.category}</span>
                    <span
                      className={`text-[10px] font-mono uppercase ${
                        iss.severity === 'critical' ? 'text-rose-400' : iss.severity === 'caution' ? 'text-amber-400' : 'text-[#8EC0FF]'
                      }`}
                    >
                      {iss.severity}
                    </span>
                  </div>
                  <div className="text-zinc-300">{iss.finding}</div>
                  <div className="text-zinc-400">{iss.advice}</div>
                </div>
              ))}
            </div>
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-white">Recommended Mix Actions</div>
              <ul className="space-y-2 text-xs text-zinc-300">
                {analysis.quickActions.map((act, idx) => (
                  <li key={idx} className="p-3 rounded-md bg-[#121218] border border-white/[0.06]">
                    {idx + 1}. {act}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Interactive Engineering Consultation Chat */}
      <section className="studio-panel rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white">Ask the Audio Engineer</h3>
        {chatLog.length > 0 && (
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {chatLog.map((msg, i) => (
              <div
                key={i}
                className={`p-3 rounded-lg text-xs leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-[#1D1C17] border border-[#C8A96A]/30 text-white ml-8'
                    : 'bg-[#13131A] border border-white/[0.06] text-zinc-200 mr-8'
                }`}
              >
                <div className="text-[10px] font-semibold mb-1 text-zinc-400">
                  {msg.role === 'user' ? 'Engineer' : 'BPA AI Audio Assistant'}
                </div>
                {msg.text}
              </div>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Ask about EQ frequencies, electric guitar amp tone, tube preamp, FOH crossover..."
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendChat()}
            className="flex-1 h-9 px-3 text-xs rounded-md bg-[#0E0E13] border border-white/10 text-white focus:outline-none focus:border-[#C8A96A]"
          />
          <button
            type="button"
            disabled={chatLoading}
            onClick={sendChat}
            className="h-9 px-4 text-xs font-semibold rounded-md bg-[#388BFF] text-white flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" /> Ask
          </button>
        </div>
      </section>
    </div>
  );
};
