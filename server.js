// server.ts
import "dotenv/config";
import express from "express";
import path2 from "path";
import fs2 from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

// serverZip.ts
import fs from "fs";
import path from "path";
import zlib from "zlib";
var CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = (c & 1) !== 0 ? 3988292384 ^ c >>> 1 : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let c = 4294967295;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 255] ^ c >>> 8;
  }
  return (c ^ 4294967295) >>> 0;
}
function collectDirectoryEntries(absDir, zipPrefix) {
  const results = [];
  if (!fs.existsSync(absDir)) return results;
  const walk = (dir) => {
    const items = fs.readdirSync(dir, { withFileTypes: true });
    for (const item of items) {
      const full = path.join(dir, item.name);
      if (item.isDirectory()) {
        walk(full);
      } else if (item.isFile()) {
        const rel = path.relative(absDir, full).split(path.sep).join("/");
        results.push({
          zipPath: zipPrefix ? `${zipPrefix}/${rel}` : rel,
          data: fs.readFileSync(full)
        });
      }
    }
  };
  walk(absDir);
  return results;
}
function createZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.zipPath.replace(/^\/+/, ""), "utf8");
    const uncompressed = entry.data;
    const crc = crc32(uncompressed);
    const compressed = zlib.deflateRawSync(uncompressed, { level: 6 });
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(67324752, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(2048, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(21537, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);
    localParts.push(localHeader, nameBuf, compressed);
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(33639248, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(2048, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(21537, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }
  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(101010256, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
var app = express();
app.use(express.json({ limit: "2mb" }));
var PORT = Number(process.env.PORT) || 3e3;
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  });
}
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "BPA Professional DAW Studio Server" });
});
app.get("/api/download-windows-package", (_req, res) => {
  try {
    const rootDir = __dirname;
    const distDir = path2.join(rootDir, "dist");
    if (!fs2.existsSync(path2.join(distDir, "index.html"))) {
      res.status(503).json({
        error: "Desktop bundle belum siap di server. Jalankan npm run build:desktop terlebih dahulu."
      });
      return;
    }
    const prefix = "BPA_Professional_DAW_Studio_v2.4.0";
    const entries = [
      ...collectDirectoryEntries(distDir, `${prefix}/dist`),
      ...collectDirectoryEntries(path2.join(rootDir, "launcher"), prefix),
      ...collectDirectoryEntries(path2.join(rootDir, "electron"), `${prefix}/electron`),
      ...collectDirectoryEntries(path2.join(rootDir, "docs"), `${prefix}/docs`),
      ...collectDirectoryEntries(path2.join(rootDir, "resources"), `${prefix}/resources`)
    ];
    for (const singleFile of ["electron-builder.json", "BUILD_EXE.bat", "package.json"]) {
      const fullPath = path2.join(rootDir, singleFile);
      if (fs2.existsSync(fullPath)) {
        entries.push({
          zipPath: `${prefix}/${singleFile}`,
          data: fs2.readFileSync(fullPath)
        });
      }
    }
    const zipBuf = createZipBuffer(entries);
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="BPA_PROFESSIONAL_DAW_STUDIO_WINDOWS_v2.4.0.zip"');
    res.setHeader("Content-Length", String(zipBuf.length));
    res.send(zipBuf);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal membuat paket ZIP Windows.";
    res.status(500).json({ error: message });
  }
});
app.post("/api/ai-engineer", async (req, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_API_KEY is not configured. Add your API key in Settings > Secrets to enable the AI Audio Engineering Assistant."
      });
      return;
    }
    const { prompt, mode, telemetry, projectContext } = req.body ?? {};
    const safeMode = typeof mode === "string" ? mode : "analyze";
    const telemetryBlock = JSON.stringify(telemetry ?? {}, null, 2);
    const contextBlock = JSON.stringify(projectContext ?? {}, null, 2);
    const systemInstruction = `You are a Principal Mastering & Mixing Audio Engineer embedded inside BPA Professional DAW Studio Signature Ultimate Edition by BANGTO PRO AUDIO.
You specialize in global & Indonesian studio audio production: Electric & Acoustic Guitar, Tube Guitar Amps, Vacuum Tube Preamps, Acoustic Drums, Concert Grand Piano, FOH Live Sound Line Array & DLMS, Pop, Rock, Jazz, Funk, DJ Club, and Broadcast Mastering.
Analyze the provided REAL measured audio telemetry from the Web Audio Engine and project context. Give concise, practical, mathematically sound engineering advice. Never invent fake measurements that contradict the telemetry.
Respond in the same language the user writes in (Bahasa Indonesia if prompted in Indonesian, English otherwise).`;
    if (safeMode === "analyze") {
      const interaction2 = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: systemInstruction,
        input: `Perform a complete mix & mastering diagnosis using this live engine telemetry and session context.
User note: ${typeof prompt === "string" && prompt.trim() ? prompt.trim() : "Analyze current mix balance, loudness, dynamics, spectrum, and stereo image."}

Project context:
${contextBlock}

Live audio telemetry (measured from Web Audio API analyser nodes):
${telemetryBlock}

Return structured JSON recommendations that the user can inspect and optionally apply directly to the Master Bus DSP.`,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              summary: {
                type: "string",
                description: "Concise overall engineering assessment (2-3 sentences)."
              },
              targetLoudness: {
                type: "string",
                description: "Recommended LUFS & True Peak target for the selected genre."
              },
              detectedIssues: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    category: { type: "string", description: "e.g. Spectrum, Dynamics, Loudness, Clipping, Stereo, Noise" },
                    severity: { type: "string", description: "info, caution, or critical" },
                    finding: { type: "string" },
                    advice: { type: "string" }
                  },
                  required: ["category", "severity", "finding", "advice"]
                }
              },
              suggestedMasterDsp: {
                type: "object",
                properties: {
                  lowGainDb: { type: "number", description: "Master Low Shelf EQ gain (-6 to +6 dB)" },
                  midGainDb: { type: "number", description: "Master Mid Peak EQ gain (-6 to +6 dB)" },
                  highGainDb: { type: "number", description: "Master High Shelf EQ gain (-6 to +6 dB)" },
                  compThresholdDb: { type: "number", description: "Master Compressor threshold (-30 to 0 dB)" },
                  compRatio: { type: "number", description: "Master Compressor ratio (1.5 to 8)" },
                  saturationDrive: { type: "number", description: "Subtle analog tape warmth (0 to 0.5)" },
                  stereoWidth: { type: "number", description: "Stereo imager width (0.6 to 1.6, 1.0 = neutral)" },
                  limiterCeilingDb: { type: "number", description: "True peak ceiling (-3 to -0.1 dB)" },
                  rationale: { type: "string", description: "Why these DSP moves suit the measured signal." }
                },
                required: [
                  "lowGainDb",
                  "midGainDb",
                  "highGainDb",
                  "compThresholdDb",
                  "compRatio",
                  "saturationDrive",
                  "stereoWidth",
                  "limiterCeilingDb",
                  "rationale"
                ]
              },
              quickActions: {
                type: "array",
                items: { type: "string" },
                description: "3 to 4 practical mixing/recording action steps."
              }
            },
            required: ["summary", "targetLoudness", "detectedIssues", "suggestedMasterDsp", "quickActions"]
          }
        }
      });
      const raw = interaction2.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: "Empty response from AI engineering model." });
        return;
      }
      const parsed = JSON.parse(raw);
      res.json({ result: parsed });
      return;
    }
    const userMessage = typeof prompt === "string" && prompt.trim() ? prompt.trim() : "Give me quick mastering tips.";
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: systemInstruction,
      input: `Context: ${contextBlock}
Telemetry: ${telemetryBlock}

Question from engineer: ${userMessage}`,
      store: false
    });
    const text = interaction.output_text?.trim() ?? "";
    res.json({ reply: text });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error contacting AI service.";
    res.status(500).json({ error: message });
  }
});
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path2.resolve(__dirname, "dist");
    if (fs2.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path2.join(distPath, "index.html"));
      });
    }
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BPA Professional DAW Studio server running on http://localhost:${PORT}`);
  });
}
startServer();
