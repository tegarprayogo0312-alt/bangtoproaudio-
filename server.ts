import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { collectDirectoryEntries, createZipBuffer, type ZipEntry } from './serverZip.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use((_req, res, next) => {
  res.setHeader(
    'Permissions-Policy',
    'display-capture=*, microphone=*, autoplay=*, speaker-selection=*',
  );
  next();
});

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'BPA Professional DAW Studio Server' });
});

app.get('/api/youtube-search', async (req, res) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!query) {
      res.json({ items: [] });
      return;
    }
    const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=id&gl=ID`;
    const resp = await fetch(ytUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
      },
    });
    if (!resp.ok) {
      res.status(502).json({ items: [], error: `YouTube HTTP ${resp.status}` });
      return;
    }
    const html = await resp.text();
    const match = html.match(/var ytInitialData\s*=\s*(\{.+?\});<\/script>/s);
    if (!match) {
      res.json({ items: [] });
      return;
    }
    const data = JSON.parse(match[1]);
    const items: Array<{
      videoId: string;
      title: string;
      channel: string;
      duration: string;
      views: string;
      thumbnail: string;
    }> = [];
    const seen = new Set<string>();

    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object' || items.length >= 12) return;
      if (Array.isArray(node)) {
        for (const el of node) walk(el);
        return;
      }
      const rec = node as Record<string, any>;
      if (rec.videoRenderer && rec.videoRenderer.videoId) {
        const v = rec.videoRenderer;
        const id = String(v.videoId);
        if (/^[a-zA-Z0-9_-]{11}$/.test(id) && !seen.has(id)) {
          seen.add(id);
          items.push({
            videoId: id,
            title:
              v.title?.runs?.map((r: { text: string }) => r.text).join('') ||
              v.title?.simpleText ||
              'YouTube Video',
            channel:
              v.ownerText?.runs?.map((r: { text: string }) => r.text).join('') ||
              v.longBylineText?.runs?.map((r: { text: string }) => r.text).join('') ||
              'YouTube',
            duration: v.lengthText?.simpleText || '',
            views: v.shortViewCountText?.simpleText || '',
            thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
          });
        }
        return;
      }
      for (const k of Object.keys(rec)) walk(rec[k]);
    };

    walk(data);
    res.json({ items });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal mencari video YouTube.';
    res.status(500).json({ items: [], error: message });
  }
});

app.get('/api/download-windows-package', (_req, res) => {
  try {
    const rootDir = __dirname;
    const distDir = path.join(rootDir, 'dist');
    if (!fs.existsSync(path.join(distDir, 'index.html'))) {
      res.status(503).json({
        error: 'Desktop bundle belum siap di server. Jalankan npm run build:desktop terlebih dahulu.',
      });
      return;
    }

    const prefix = 'BPA_Professional_DAW_Studio_v2.4.0';
    const entries: ZipEntry[] = [
      ...collectDirectoryEntries(distDir, `${prefix}/dist`),
      ...collectDirectoryEntries(path.join(rootDir, 'launcher'), prefix),
      ...collectDirectoryEntries(path.join(rootDir, 'electron'), `${prefix}/electron`),
      ...collectDirectoryEntries(path.join(rootDir, 'docs'), `${prefix}/docs`),
      ...collectDirectoryEntries(path.join(rootDir, 'resources'), `${prefix}/resources`),
    ];

    for (const singleFile of ['electron-builder.json', 'BUILD_EXE.bat', 'package.json']) {
      const fullPath = path.join(rootDir, singleFile);
      if (fs.existsSync(fullPath)) {
        entries.push({
          zipPath: `${prefix}/${singleFile}`,
          data: fs.readFileSync(fullPath),
        });
      }
    }

    const zipBuf = createZipBuffer(entries);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="BPA_PROFESSIONAL_DAW_STUDIO_WINDOWS_v2.4.0.zip"');
    res.setHeader('Content-Length', String(zipBuf.length));
    res.send(zipBuf);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Gagal membuat paket ZIP Windows.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai-engineer', async (req, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured. Add your API key in Settings > Secrets to enable the AI Audio Engineering Assistant.',
      });
      return;
    }

    const { prompt, mode, telemetry, projectContext } = req.body ?? {};
    const safeMode = typeof mode === 'string' ? mode : 'analyze';
    const telemetryBlock = JSON.stringify(telemetry ?? {}, null, 2);
    const contextBlock = JSON.stringify(projectContext ?? {}, null, 2);

    const systemInstruction = `You are a Principal Mastering & Mixing Audio Engineer embedded inside BPA Professional DAW Studio Signature Ultimate Edition by BANGTO PRO AUDIO.
You specialize in global & Indonesian studio audio production: Electric & Acoustic Guitar, Tube Guitar Amps, Vacuum Tube Preamps, Acoustic Drums, Concert Grand Piano, FOH Live Sound Line Array & DLMS, Pop, Rock, Jazz, Funk, DJ Club, and Broadcast Mastering.
Analyze the provided REAL measured audio telemetry from the Web Audio Engine and project context. Give concise, practical, mathematically sound engineering advice. Never invent fake measurements that contradict the telemetry.
Respond in the same language the user writes in (Bahasa Indonesia if prompted in Indonesian, English otherwise).`;

    if (safeMode === 'analyze') {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: `Perform a complete mix & mastering diagnosis using this live engine telemetry and session context.
User note: ${typeof prompt === 'string' && prompt.trim() ? prompt.trim() : 'Analyze current mix balance, loudness, dynamics, spectrum, and stereo image.'}

Project context:
${contextBlock}

Live audio telemetry (measured from Web Audio API analyser nodes):
${telemetryBlock}

Return structured JSON recommendations that the user can inspect and optionally apply directly to the Master Bus DSP.`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'string',
                description: 'Concise overall engineering assessment (2-3 sentences).',
              },
              targetLoudness: {
                type: 'string',
                description: 'Recommended LUFS & True Peak target for the selected genre.',
              },
              detectedIssues: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    category: { type: 'string', description: 'e.g. Spectrum, Dynamics, Loudness, Clipping, Stereo, Noise' },
                    severity: { type: 'string', description: 'info, caution, or critical' },
                    finding: { type: 'string' },
                    advice: { type: 'string' },
                  },
                  required: ['category', 'severity', 'finding', 'advice'],
                },
              },
              suggestedMasterDsp: {
                type: 'object',
                properties: {
                  lowGainDb: { type: 'number', description: 'Master Low Shelf EQ gain (-6 to +6 dB)' },
                  midGainDb: { type: 'number', description: 'Master Mid Peak EQ gain (-6 to +6 dB)' },
                  highGainDb: { type: 'number', description: 'Master High Shelf EQ gain (-6 to +6 dB)' },
                  compThresholdDb: { type: 'number', description: 'Master Compressor threshold (-30 to 0 dB)' },
                  compRatio: { type: 'number', description: 'Master Compressor ratio (1.5 to 8)' },
                  saturationDrive: { type: 'number', description: 'Subtle analog tape warmth (0 to 0.5)' },
                  stereoWidth: { type: 'number', description: 'Stereo imager width (0.6 to 1.6, 1.0 = neutral)' },
                  limiterCeilingDb: { type: 'number', description: 'True peak ceiling (-3 to -0.1 dB)' },
                  rationale: { type: 'string', description: 'Why these DSP moves suit the measured signal.' },
                },
                required: [
                  'lowGainDb',
                  'midGainDb',
                  'highGainDb',
                  'compThresholdDb',
                  'compRatio',
                  'saturationDrive',
                  'stereoWidth',
                  'limiterCeilingDb',
                  'rationale',
                ],
              },
              quickActions: {
                type: 'array',
                items: { type: 'string' },
                description: '3 to 4 practical mixing/recording action steps.',
              },
            },
            required: ['summary', 'targetLoudness', 'detectedIssues', 'suggestedMasterDsp', 'quickActions'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Empty response from AI engineering model.' });
        return;
      }

      const parsed = JSON.parse(raw);
      res.json({ result: parsed });
      return;
    }

    // Free-form audio engineering chat mode
    const userMessage = typeof prompt === 'string' && prompt.trim() ? prompt.trim() : 'Give me quick mastering tips.';
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: `Context: ${contextBlock}\nTelemetry: ${telemetryBlock}\n\nQuestion from engineer: ${userMessage}`,
      store: false,
    });

    const text = interaction.output_text?.trim() ?? '';
    res.json({ reply: text });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected server error contacting AI service.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BPA Professional DAW Studio server running on http://localhost:${PORT}`);
  });
}

startServer();
