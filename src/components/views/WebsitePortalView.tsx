import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Heart,
  Laptop,
  Play,
  QrCode,
  Settings2,
  Smartphone,
  Upload,
} from 'lucide-react';
import type { ViewId } from '../../types/daw';

import HERO_STUDIO_IMG from '../../assets/images/bpa_studio_hero_1798238996564.jpg';
import DIGITAL_MIXER_IMG from '../../assets/images/digital_mixer_console_1798255633118.jpg';
import DLMS_RACK_IMG from '../../assets/images/dlms_rack_unit_1798255629789.jpg';
import TUBE_PREAMP_IMG from '../../assets/images/tube_preamp_rack_1798257105790.jpg';
import GUITAR_STUDIO_IMG from '../../assets/images/electric_acoustic_guitar_1798257103319.jpg';
import GUITAR_AMP_IMG from '../../assets/images/guitar_amp_stack_1798257104848.jpg';
import PA_SPEAKERS_IMG from '../../assets/images/pa_line_array_speakers_1798257106294.jpg';
import MASTERING_IMG from '../../assets/images/bpa_mastering_suite_1798238995431.jpg';

const STORAGE_SUPPORT_QR_KEY = 'bpa_portal_support_qr_config_v1';
const PUBLIC_WEB_APP_URL = 'https://ais-pre-pei5wsv2vnv3ktdnwgnazw-228567500791.asia-east1.run.app';

interface SupportQrConfig {
  label: string;
  recipient: string;
  supportUrl: string;
  customQrisImage: string | null;
}

const DEFAULT_SUPPORT_CONFIG: SupportQrConfig = {
  label: 'Support Pengembangan BPA Pro Audio',
  recipient: 'BANGTO PRO AUDIO · Official Developer Fund',
  supportUrl: 'https://saweria.co/bangtoproaudio',
  customQrisImage: null,
};

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface WebsitePortalViewProps {
  onLaunchDaw: (targetView?: ViewId) => void;
  isAudioPlaying: boolean;
  onToggleAudioPreview: () => void;
}

const triggerTextDownload = (filename: string, content: string, mime = 'text/plain;charset=utf-8') => {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const WebsitePortalView: React.FC<WebsitePortalViewProps> = ({
  onLaunchDaw,
  isAudioPlaying,
  onToggleAudioPreview,
}) => {
  const [supportConfig, setSupportConfig] = useState<SupportQrConfig>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SUPPORT_QR_KEY);
      return saved ? { ...DEFAULT_SUPPORT_CONFIG, ...JSON.parse(saved) } : DEFAULT_SUPPORT_CONFIG;
    } catch {
      return DEFAULT_SUPPORT_CONFIG;
    }
  });

  const [supportQrDataUrl, setSupportQrDataUrl] = useState<string>('');
  const [webQrDataUrl, setWebQrDataUrl] = useState<string>('');
  const [showQrEditor, setShowQrEditor] = useState(false);
  const [draftUrl, setDraftUrl] = useState(supportConfig.supportUrl);
  const [draftRecipient, setDraftRecipient] = useState(supportConfig.recipient);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);
  const [activeSpecTab, setActiveSpecTab] = useState<'studio' | 'foh' | 'system'>('studio');

  const qrisInputRef = useRef<HTMLInputElement>(null);

  const liveAppUrl =
    typeof window !== 'undefined' && window.location.origin && !window.location.origin.includes('localhost')
      ? window.location.origin
      : PUBLIC_WEB_APP_URL;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SUPPORT_QR_KEY, JSON.stringify(supportConfig));
    } catch {
      // ignore storage quota errors
    }
  }, [supportConfig]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(supportConfig.supportUrl || DEFAULT_SUPPORT_CONFIG.supportUrl, {
      width: 360,
      margin: 2,
      color: { dark: '#0B0B0F', light: '#FFFFFF' },
      errorCorrectionLevel: 'H',
    })
      .then((url) => {
        if (active) setSupportQrDataUrl(url);
      })
      .catch(() => {
        if (active) setSupportQrDataUrl('');
      });

    QRCode.toDataURL(liveAppUrl, {
      width: 360,
      margin: 2,
      color: { dark: '#0B0B0F', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setWebQrDataUrl(url);
      })
      .catch(() => {
        if (active) setWebQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [supportConfig.supportUrl, liveAppUrl]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const copyToClipboard = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
    } catch {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
    }
  };

  const handleInstallWebApp = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallFeedback(
        choice.outcome === 'accepted'
          ? 'Aplikasi Web BPA Studio berhasil dipasang ke perangkat Anda.'
          : 'Pemasangan dibatalkan. Anda tetap bisa membuka studio langsung dari browser.',
      );
      setInstallPrompt(null);
      return;
    }
    setInstallFeedback(
      'Di Chrome/Edge PC: klik ikon Install di bilah alamat kanan atas. Di Android/iPhone: buka menu browser lalu pilih "Tambahkan ke Layar Utama".',
    );
  };

  const handleDownloadWindowsLauncher = () => {
    const batContent = [
      '@echo off',
      'title BPA Professional DAW Studio - BANGTO PRO AUDIO',
      `set APP_URL=${liveAppUrl}`,
      'echo Membuka BPA Professional DAW Studio dalam mode Desktop App...',
      'where msedge >nul 2>nul && (start "" msedge --app="%APP_URL%" --start-maximized & exit)',
      'where chrome >nul 2>nul && (start "" chrome --app="%APP_URL%" --start-maximized & exit)',
      'start "" "%APP_URL%"',
      'exit',
    ].join('\r\n');
    triggerTextDownload('BPA-DAW-Studio-Windows-Launcher.bat', batContent, 'application/octet-stream');
  };

  const handleDownloadAndroidShortcut = () => {
    const htmlContent = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>BPA Professional DAW Studio — BANGTO PRO AUDIO</title>
  <meta http-equiv="refresh" content="0;url=${liveAppUrl}" />
  <style>
    body{margin:0;background:#09090B;color:#F5F5F7;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center;padding:24px;}
    a{display:inline-block;margin-top:16px;padding:12px 24px;background:#C8A96A;color:#09090B;text-decoration:none;border-radius:8px;font-weight:700;}
  </style>
</head>
<body>
  <div>
    <h1>BPA Professional DAW Studio</h1>
    <p>Mengarahkan ke Studio Web Resmi BANGTO PRO AUDIO...</p>
    <a href="${liveAppUrl}">Buka BPA DAW Studio</a>
  </div>
</body>
</html>`;
    triggerTextDownload('BPA-DAW-Studio-QuickLaunch.html', htmlContent, 'text/html;charset=utf-8');
  };

  const handleDownloadManual = () => {
    const manual = `======================================================================
BPA PROFESSIONAL DAW STUDIO — SIGNATURE ULTIMATE EDITION v2.4.0
BANGTO PRO AUDIO · PANDUAN RESMI & SPESIFIKASI PRODUK
======================================================================

1. AKSES WEB STUDIO RESMI
   URL: ${liveAppUrl}
   Berjalan langsung di Google Chrome, Microsoft Edge, dan Safari tanpa instalasi berat.

2. DAFTAR MODUL & HARDWARE INTERAKTIF
   - BPA AURA-X 32D Digital Mixing Console:
     Layar touchscreen interaktif, 4-Band Parametric EQ + RTA, Compressor + GR Meter,
     Aux Sends (Reverb/Delay/Chorus), Motorized Fader independen per channel, Scene Memory.
   - Interactive DLMS DSP 408 & FOH Power Rack:
     6-Channel Output Management (Sub/Low/Mid/High), Crossover Linkwitz-Riley / Butterworth,
     Parametric EQ, Delay Alignment (ms/meter), RMS Limiter, Matrix Routing, 4-Ch Power Amp.
   - TUBE MASTER 800 Class-A Vacuum Tube Preamp & PA Line Array:
     Dual-channel preamp tabung 12AX7, 48V Phantom, -20dB Pad, 80Hz HPF, Phase Invert,
     serta Speaker Voicing Dual 18" Sub, Line Array Tops, dan Studio Reference Monitor 8".
   - Studio Gitar, Velocity-50 Tube Guitar Amp + Kabinet 4x12, Drum Akustik & Grand Piano:
     Gitar Elektrik Strat, Akustik Dreadnought, Overdrive Lead, Slap Bass, Drum Akustik 8-pad,
     Concert Grand Piano, serta Step Sequencer 16-langkah.
   - DSP Rack 1-per-1 (VST Suite), Patchbay Kabel & Mastering Broadcast:
     Vocal FX (De-Esser, Exciter, Doubler, Warmth), Reverb, Stereo Delay, Multiband Limiter,
     LUFS & True Peak Metering, dan ekspor WAV 24-bit.

3. BUILD DESKTOP WINDOWS (.EXE) & ANDROID (.APK) DARI SOURCE REPOSITORY
   - Windows Installer (.exe): npm install && npm run pack:exe
   - Android Project (.apk):   npm install && npm run cap:android

4. SUPPORT PENGEMBANGAN
   Link Dukungan: ${supportConfig.supportUrl}
   Terima kasih telah mendukung pengembangan BPA Professional DAW Studio!
`;
    triggerTextDownload('BPA-DAW-Studio-Panduan-Lengkap.txt', manual);
  };

  const handleUploadQris = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSupportConfig((prev) => ({ ...prev, customQrisImage: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveSupportSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUrl = draftUrl.trim() || DEFAULT_SUPPORT_CONFIG.supportUrl;
    const cleanedRecipient = draftRecipient.trim() || DEFAULT_SUPPORT_CONFIG.recipient;
    setSupportConfig((prev) => ({
      ...prev,
      supportUrl: cleanedUrl,
      recipient: cleanedRecipient,
    }));
    setShowQrEditor(false);
  };

  const downloadDataUrl = (dataUrl: string, filename: string) => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F2F2F5] overflow-y-auto selection:bg-[#C8A96A] selection:text-[#09090B]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-40 h-16 border-b border-white/[0.08] bg-[#09090B]/90 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#beranda"
            className="font-[Plus_Jakarta_Sans] text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            BANGTO PRO AUDIO
          </a>

          {/* Zone 2: 5 Single-Line Navigation Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-400">
            <a href="#hardware" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Hardware & Fitur
            </a>
            <a href="#arsitektur" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Arsitektur Audio
            </a>
            <a href="#download" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Download
            </a>
            <a href="#support-qr" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              QR Support
            </a>
            <a href="#panduan" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Panduan
            </a>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onLaunchDaw('arranger')}
              className="h-10 px-5 rounded-lg bg-[#C8A96A] hover:bg-[#D7BA7F] text-[#09090B] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-2"
            >
              Buka Web DAW
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section id="beranda" className="relative border-b border-white/[0.08]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              <div className="text-xs sm:text-sm text-[#C8A96A] font-medium tracking-wide flex flex-wrap items-center gap-2">
                <span>BPA Professional DAW Studio</span>
                <span aria-hidden="true">·</span>
                <span>Signature Ultimate Edition 2.4</span>
                <span aria-hidden="true">·</span>
                <span>Web, Windows & Android</span>
              </div>

              <h1
                className="mt-4 font-[Plus_Jakarta_Sans] font-bold tracking-tight text-white leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4.1vw, 3.65rem)', textWrap: 'balance' }}
              >
                Workstation Audio & Rack Hardware Profesional Langsung di Web Anda.
              </h1>

              <p className="mt-5 text-[15px] sm:text-base text-zinc-300 leading-relaxed max-w-[62ch]">
                Dirancang khusus oleh BANGTO PRO AUDIO untuk musisi, sound engineer FOH, dan produser rekaman. Dilengkapi Digital Mixer Touchscreen, DLMS DSP 408 layar asli, Class-A Tube Preamp, Gitar & Tube Amp 4×12, Drum Akustik, Grand Piano, hingga Mastering Broadcast yang semuanya bekerja secara real-time di browser maupun desktop.
              </p>

              {/* Single Dominant Primary CTA + Secondary Text Links */}
              <div className="mt-8 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => onLaunchDaw('arranger')}
                  className="h-12 px-7 rounded-lg bg-[#C8A96A] hover:bg-[#D7BA7F] text-[#09090B] text-sm font-bold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-2.5"
                >
                  Masuk ke Live DAW Studio
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onToggleAudioPreview}
                  className="h-12 px-5 rounded-lg border border-white/15 hover:border-[#C8A96A]/60 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-2"
                >
                  <Play className="w-4 h-4 text-[#C8A96A]" />
                  {isAudioPlaying ? 'Hentikan Audio Demo' : 'Dengarkan Audio Engine'}
                </button>
              </div>

              {/* Direct Quick Jump Links to Key Studio Workspaces */}
              <div className="mt-8 pt-6 border-t border-white/[0.08]">
                <div className="text-xs text-zinc-400 mb-3">Akses cepat langsung ke modul studio:</div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
                  {(
                    [
                      ['mixer', 'Digital Mixer 32D'],
                      ['live', 'DLMS & Live Sound'],
                      ['midi', 'Gitar & Tube Amp'],
                      ['plugins', 'VST DSP Rack'],
                      ['mastering', 'Mastering Suite'],
                      ['dj', 'DJ Workstation'],
                    ] as [ViewId, string][]
                  ).map(([view, label]) => (
                    <button
                      key={view}
                      type="button"
                      onClick={() => onLaunchDaw(view)}
                      className="text-zinc-300 hover:text-[#E6CFA0] underline-offset-4 hover:underline transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Full-Height Studio Hero Image */}
            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] sm:min-h-[380px] rounded-xl overflow-hidden border border-white/[0.1] bg-[#121217]">
                <img
                  src={HERO_STUDIO_IMG}
                  alt="BPA Professional DAW Studio Control Room"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/90 via-[#09090B]/25 to-transparent" />
                <div className="absolute bottom-0 inset-x-0 p-6">
                  <div className="text-xs text-[#E6CFA0] font-mono">
                    32-Bit Float Web Audio Engine · Real Hardware DSP
                  </div>
                  <div className="mt-1 text-base sm:text-lg font-semibold text-white">
                    Produksi Musik, Mixing FOH Lapangan & Broadcast dalam Satu Platform
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Factual Specification Strip */}
          <div className="mt-12 pt-8 border-t border-white/[0.08] grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            <div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white">48 kHz</div>
              <div className="mt-1 text-sm text-zinc-400">Pemrosesan audio 32-bit floating-point dengan proteksi anti-clip</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white">14 Modul</div>
              <div className="mt-1 text-sm text-zinc-400">Arranger, Digital Mixer, DLMS, Preamp Tabung, Gitar Amp, hingga Mastering</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white">0 Detik</div>
              <div className="mt-1 text-sm text-zinc-400">Langsung jalan di browser PC & HP tanpa instalasi plugin tambahan</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-white">Multi-OS</div>
              <div className="mt-1 text-sm text-zinc-400">Tersedia untuk Web App, Launcher Windows Desktop, dan Android Touch</div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 01: HARDWARE & MODUL SHOWCASE (Asymmetric Bento Grid) */}
      <section id="hardware" className="border-b border-white/[0.08] py-16 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="max-w-2xl">
            <div className="text-sm text-[#C8A96A] font-medium">01. Perangkat & Modul Studio Lengkap</div>
            <h2
              className="mt-2 font-[Plus_Jakarta_Sans] text-2xl sm:text-4xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Foto Perangkat Asli yang Setiap Layar, Knob, dan Fadernya Hidup
            </h2>
            <p className="mt-3 text-[15px] text-zinc-400 leading-relaxed">
              Bukan sekadar gambar hiasan. Setiap unit perangkat keras di bawah ini terhubung langsung ke mesin DSP audio secara real-time, dengan permukaan klik transparan bebas efek sentuh dan fader independen per saluran.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Marquee Card 1 (col-span-2): Digital Mixing Console */}
            <article className="lg:col-span-2 rounded-xl border border-white/[0.08] bg-[#111116] overflow-hidden flex flex-col">
              <div className="aspect-[16/9] w-full overflow-hidden bg-black">
                <img
                  src={DIGITAL_MIXER_IMG}
                  alt="BPA AURA-X 32D Interactive Digital Mixing Console"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-zinc-400">
                    Mixing Console · 4-Band Parametric EQ · Motorized Faders
                  </div>
                  <h3 className="mt-2 font-[Plus_Jakarta_Sans] text-xl font-bold text-white">
                    BPA AURA-X 32D Interactive Digital Mixer
                  </h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Layar touchscreen asli yang menampilkan kurva EQ 4-band + RTA spectrum langsung di tengah meja console. Geser fader motorized langsung di foto, tekan Mute/Solo per channel, simpan Scene Memory, dan atur VCA Group tanpa fader saling menarik.
                  </p>
                </div>
                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => onLaunchDaw('mixer')}
                    className="text-sm font-semibold text-[#E6CFA0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    Buka Digital Mixer <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>

            {/* Card 2 (col-span-1): Interactive DLMS DSP 408 */}
            <article className="rounded-xl border border-white/[0.08] bg-[#111116] overflow-hidden flex flex-col">
              <div className="aspect-[16/10] w-full overflow-hidden bg-black">
                <img
                  src={DLMS_RACK_IMG}
                  alt="Interactive DLMS DSP 408 Speaker Management"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-zinc-400">
                    FOH Management · Crossover · Delay · Limiter
                  </div>
                  <h3 className="mt-2 font-[Plus_Jakarta_Sans] text-xl font-bold text-white">
                    DLMS DSP 408 Layar LCD Asli
                  </h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Manajemen speaker 6-channel (Sub, Low, Mid, High) langsung dari layar LCD biru di panel depan. Lengkap dengan Crossover Linkwitz-Riley/Butterworth, Parametric EQ, Delay Alignment (ms & meter), RMS Limiter, Pink Noise, dan Matrix Routing.
                  </p>
                </div>
                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => onLaunchDaw('live')}
                    className="text-sm font-semibold text-[#E6CFA0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    Buka Rack DLMS & FOH <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>

            {/* Card 3: Electric/Acoustic Guitar & Tube Amp 4x12 */}
            <article className="rounded-xl border border-white/[0.08] bg-[#111116] overflow-hidden flex flex-col">
              <div className="grid grid-cols-2 aspect-[16/10] w-full overflow-hidden bg-black">
                <img
                  src={GUITAR_STUDIO_IMG}
                  alt="Electric and Acoustic Guitar Studio"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
                <img
                  src={GUITAR_AMP_IMG}
                  alt="Velocity 50 Vacuum Tube Guitar Amplifier and 4x12 Cabinet"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-zinc-400">
                    Instrumen Live · Gitar · Drum Akustik · Grand Piano
                  </div>
                  <h3 className="mt-2 font-[Plus_Jakarta_Sans] text-xl font-bold text-white">
                    Gitar Elektrik/Akustik & Tube Amp 4×12
                  </h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Petik senar atau mainkan 10 chord instan (Strat Clean, Dreadnought Acoustic, Overdrive Lead, Slap Bass) melalui amplifier tabung Velocity 50 + kabinet 4×12 lengkap dengan Gain, Bass, Mid, Treble, Presence, dan Spring Reverb.
                  </p>
                </div>
                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => onLaunchDaw('midi')}
                    className="text-sm font-semibold text-[#E6CFA0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    Mainkan Studio Instrumen <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>

            {/* Card 4: Class-A Tube Preamp & PA Line Array Speakers */}
            <article className="rounded-xl border border-white/[0.08] bg-[#111116] overflow-hidden flex flex-col">
              <div className="grid grid-cols-2 aspect-[16/10] w-full overflow-hidden bg-black">
                <img
                  src={TUBE_PREAMP_IMG}
                  alt="TUBE MASTER 800 Class-A Vacuum Tube Preamp"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
                <img
                  src={PA_SPEAKERS_IMG}
                  alt="FOH PA Line Array Dual 18 Subwoofer and Studio Monitors"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-zinc-400">
                    Preamp Tabung · 4-Ch Power Amp · PA Line Array
                  </div>
                  <h3 className="mt-2 font-[Plus_Jakarta_Sans] text-xl font-bold text-white">
                    Tube Master 800 Preamp & Sistem Speaker PA
                  </h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Kehangatan harmonik tabung 12AX7 lengkap dengan 48V Phantom Power, -20dB Pad, 80Hz HPF, dan Phase Invert. Dipadukan dengan voicing Dual 18&quot; Subwoofers, Line Array Tops, Stage Monitor, dan Studio Reference Monitor 8&quot;.
                  </p>
                </div>
                <div className="mt-5">
                  <button
                    type="button"
                    onClick={() => onLaunchDaw('live')}
                    className="text-sm font-semibold text-[#E6CFA0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    Buka Preamp & Speaker Rig <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>

            {/* Card 5: 1-by-1 VST Rack, Patchbay & Broadcast Mastering */}
            <article className="rounded-xl border border-white/[0.08] bg-[#111116] overflow-hidden flex flex-col">
              <div className="aspect-[16/10] w-full overflow-hidden bg-black">
                <img
                  src={MASTERING_IMG}
                  alt="BPA Mastering Suite and 1-by-1 VST DSP Rack"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-zinc-400">
                    VST Rack 1-per-1 · Patchbay Kabel · Broadcast Mastering
                  </div>
                  <h3 className="mt-2 font-[Plus_Jakarta_Sans] text-xl font-bold text-white">
                    Efek Vokal VST, Patchbay & Mastering WAV
                  </h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Rack efek VST terpisah satu per satu (Vocal De-Esser, Exciter, Doubler, Plate/Hall Reverb, Stereo Delay, EQ 4-band, Compressor), routing kabel fisik Patchbay untuk soundcard eksternal, serta LUFS Limiter & ekspor WAV 24-bit.
                  </p>
                </div>
                <div className="mt-5 flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onLaunchDaw('plugins')}
                    className="text-sm font-semibold text-[#E6CFA0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    Buka VST Rack <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchDaw('mastering')}
                    className="text-sm font-medium text-zinc-300 hover:text-white cursor-pointer"
                  >
                    Mastering
                  </button>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* SECTION 02: ARSITEKTUR AUDIO & PENJELASAN LENGKAP */}
      <section id="arsitektur" className="border-b border-white/[0.08] py-16 lg:py-24 bg-[#0C0C10]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="text-sm text-[#C8A96A] font-medium">02. Arsitektur & Spesifikasi Teknis</div>
              <h2
                className="mt-2 font-[Plus_Jakarta_Sans] text-2xl sm:text-4xl font-bold tracking-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                Dirancang untuk Kejernihan Suara, Stabilitas Live, dan Produksi Siap Jual
              </h2>
            </div>

            {/* Interactive Segmented Tab Control */}
            <div className="inline-flex p-1 rounded-lg bg-[#15151D] border border-white/[0.08] self-start">
              {(
                [
                  ['studio', 'Produksi Studio'],
                  ['foh', 'Live Sound & FOH'],
                  ['system', 'Sistem & Hardware'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveSpecTab(key)}
                  className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    activeSpecTab === key
                      ? 'bg-[#C8A96A] text-[#09090B]'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-8">
            {activeSpecTab === 'studio' && (
              <>
                <div className="pt-6 border-t border-white/[0.1]">
                  <h3 className="text-lg font-semibold text-white">Kejernihan Master Bus Anti-Sember</h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Seluruh jalur sinyal menggunakan gain-staging terkalibrasi dengan True-Peak Limiter dan soft-clipper halus. Fader tiap track, kompresor, dan EQ bekerja independen 100% sehingga dinamika instrumen tetap padat dan jernih meski dipakai pada volume panggung maupun headphone studio.
                  </p>
                </div>
                <div className="pt-6 border-t border-white/[0.1]">
                  <h3 className="text-lg font-semibold text-white">Multitrack Arranger & Ekspor Master WAV</h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Susun klip audio, rekam vokal atau gitar langsung dari soundcard/mikrofon, atur tempo BPM dan loop region, lalu ekspor hasil akhir ke file WAV 24-bit atau simpan proyek penuh (.bpa.json) agar dapat dilanjutkan kapan saja.
                  </p>
                </div>
                <div className="pt-6 border-t border-white/[0.1]">
                  <h3 className="text-lg font-semibold text-white">Efek Vokal & Instrumen Lengkap 1-per-1</h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Dilengkapi modul DSP terpisah untuk setiap kebutuhan vokal dan instrumen: Noise Gate, De-Esser 6.5 kHz, Vocal Air Exciter, Stereo ADT Doubler, Chest Warmth, Vintage Plate & Grand Hall Reverb, Stereo Delay, hingga Analog Tube Saturation.
                  </p>
                </div>
                <div className="pt-6 border-t border-white/[0.1]">
                  <h3 className="text-lg font-semibold text-white">Audio Tetap Hidup Saat Berpindah Menu</h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Baik saat memutar multitrack DAW, DJ Decks, maupun media YouTube / audio capture untuk live streaming, audio tetap berjalan mulus tanpa terputus ketika Anda berpindah antar Mixer, DLMS, Patchbay, atau Mastering.
                  </p>
                </div>
              </>
            )}

            {activeSpecTab === 'foh' && (
              <>
                <div className="pt-6 border-t border-white/[0.1]">
                  <h3 className="text-lg font-semibold text-white">DLMS 6-Channel & Alignment Presisi</h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Pisahkan frekuensi Sub, Low, Mid, dan High menggunakan kurva crossover Linkwitz-Riley atau Butterworth hingga 48 dB/oktaf. Atur time alignment dalam milidetik maupun jarak meter agar fasa subwoofer dan line array menyatu sempurna.
                  </p>
                </div>
                <div className="pt-6 border-t border-white/[0.1]">
                  <h3 className="text-lg font-semibold text-white">4-Channel Power Amp & Proteksi Speaker</h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Dilengkapi rak 4-channel Power Amplifier dengan indikator clip, mode Stereo/Bridge/Parallel, kontrol attenuator terpisah, dan RMS Limiter untuk menjaga driver speaker PA tetap aman sepanjang acara live.
                  </p>
                </div>
                <div className="pt-6 border-t border-white/[0.1]">
                  <h3 className="text-lg font-semibold text-white">Preamp Tabung Class-A untuk FOH & Studio</h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Unit TUBE MASTER 800 memberikan dorongan preamp yang hangat dan bertenaga untuk mikrofon vokal, kick/snare, maupun instrumen akustik, lengkap dengan tombol 48V Phantom, Pad -20 dB, HPF 80 Hz, dan pembalik fasa 180°.
                  </p>
                </div>
                <div className="pt-6 border-t border-white/[0.1]">
                  <h3 className="text-lg font-semibold text-white">Siap Live Streaming & Broadcast</h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Routing fleksibel melalui Patchbay memudahkan integrasi dengan soundcard USB, OBS Studio, atau perangkat live streaming lainnya dengan monitoring LUFS dan korelasi stereo real-time.
                  </p>
                </div>
              </>
            )}

            {activeSpecTab === 'system' && (
              <>
                <div className="pt-6 border-t border-white/[0.1]">
                  <h3 className="text-lg font-semibold text-white">Dukungan Soundcard & USB Audio Interface</h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Kompatibel langsung dengan audio interface USB (Focusrite, Behringer, Steinberg, Audient, Mixer USB) melalui Web Audio Input/Output routing serta dukungan perangkat MIDI controller eksternal.
                  </p>
                </div>
                <div className="pt-6 border-t border-white/[0.1]">
                  <h3 className="text-lg font-semibold text-white">Antarmuka Transparan Tanpa Efek Sentuh</h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Seluruh tombol interaktif pada foto hardware dan panel kontrol dirancang bebas kilatan sentuh browser (zero tap-highlight), membuat pengoperasian di layar sentuh tablet, HP, maupun monitor PC terasa realistis seperti unit fisik.
                  </p>
                </div>
                <div className="pt-6 border-t border-white/[0.1]">
                  <h3 className="text-lg font-semibold text-white">Autosave & Session Recovery Lokal</h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Setiap pengaturan Mixer, DLMS, Preamp, dan proyek Arranger tersimpan otomatis secara lokal di perangkat Anda, disertai fitur Undo/Redo bertingkat dan ekspor/impor file sesi.
                  </p>
                </div>
                <div className="pt-6 border-t border-white/[0.1]">
                  <h3 className="text-lg font-semibold text-white">Arsitektur Multi-Platform (Web, Electron, Capacitor)</h3>
                  <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                    Basis kode tunggal mendukung akses Web Browser instan, paket Windows Desktop Installer (.exe via Electron), dan paket Android Tablet/Mobile (.apk via Capacitor).
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 03: PUSAT DOWNLOAD RESMI */}
      <section id="download" className="border-b border-white/[0.08] py-16 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="max-w-2xl">
            <div className="text-sm text-[#C8A96A] font-medium">03. Pusat Download & Akses Aplikasi</div>
            <h2
              className="mt-2 font-[Plus_Jakarta_Sans] text-2xl sm:text-4xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Pilih Cara Menjalankan BPA Professional DAW Studio
            </h2>
            <p className="mt-3 text-[15px] text-zinc-400 leading-relaxed">
              Jalankan langsung dari web secara instan tanpa instalasi, pasang sebagai aplikasi desktop/mobile, atau unduh paket launcher dan panduan resmi untuk Windows dan Android.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Download Card 1: Web Studio / PWA */}
            <div className="rounded-xl border border-[#C8A96A]/40 bg-[#131210] p-6 flex flex-col justify-between">
              <div>
                <Globe className="w-6 h-6 text-[#C8A96A]" />
                <div className="mt-4 text-xs text-[#E6CFA0]">Direkomendasikan · Akses Instan</div>
                <h3 className="mt-1 font-[Plus_Jakarta_Sans] text-lg font-bold text-white">
                  Web DAW Studio
                </h3>
                <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                  Versi paling lengkap dan selalu terbaru. Berjalan langsung di Chrome, Edge, dan Safari dengan seluruh fitur audio 32-bit aktif seketika.
                </p>
              </div>
              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={() => onLaunchDaw('arranger')}
                  className="w-full h-10 px-4 rounded-lg bg-[#C8A96A] hover:bg-[#D7BA7F] text-[#09090B] text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  Buka Sekarang <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleInstallWebApp}
                  className="w-full h-10 px-4 rounded-lg border border-white/15 hover:border-white/30 text-zinc-200 text-xs font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5" /> Pasang ke Layar Utama (PWA)
                </button>
              </div>
            </div>

            {/* Download Card 2: Windows Desktop */}
            <div className="rounded-xl border border-white/[0.08] bg-[#111116] p-6 flex flex-col justify-between">
              <div>
                <Laptop className="w-6 h-6 text-zinc-200" />
                <div className="mt-4 text-xs text-zinc-400">Windows 10 / 11 · 64-Bit</div>
                <h3 className="mt-1 font-[Plus_Jakarta_Sans] text-lg font-bold text-white">
                  Windows Desktop App
                </h3>
                <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                  Unduh Desktop App Launcher untuk membuka BPA DAW dalam jendela aplikasi layar penuh bebas bilah browser, cocok untuk FOH & studio PC.
                </p>
              </div>
              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={handleDownloadWindowsLauncher}
                  className="w-full h-10 px-4 rounded-lg bg-white text-[#09090B] hover:bg-zinc-200 text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" /> Unduh Launcher (.bat)
                </button>
                <div className="text-[11px] font-mono text-zinc-400 text-center">
                  Build offline .exe: npm run pack:exe
                </div>
              </div>
            </div>

            {/* Download Card 3: Android Mobile & Tablet */}
            <div className="rounded-xl border border-white/[0.08] bg-[#111116] p-6 flex flex-col justify-between">
              <div>
                <Smartphone className="w-6 h-6 text-zinc-200" />
                <div className="mt-4 text-xs text-zinc-400">Android 10+ · Tablet & HP</div>
                <h3 className="mt-1 font-[Plus_Jakarta_Sans] text-lg font-bold text-white">
                  Android Touch Edition
                </h3>
                <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                  Kontrol mixer, DLMS, dan instrumen dari layar sentuh tanpa efek highlight. Unduh shortcut cepat atau scan QR akses mobile di bawah.
                </p>
              </div>
              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={handleDownloadAndroidShortcut}
                  className="w-full h-10 px-4 rounded-lg bg-[#1D1D25] hover:bg-[#272732] border border-white/10 text-white text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" /> Unduh Quick Launch (.html)
                </button>
                <a
                  href="#support-qr"
                  className="w-full h-9 px-3 rounded-lg text-zinc-300 hover:text-white text-xs font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <QrCode className="w-3.5 h-3.5" /> Scan QR Akses HP
                </a>
              </div>
            </div>

            {/* Download Card 4: Panduan & Dokumentasi */}
            <div id="panduan" className="rounded-xl border border-white/[0.08] bg-[#111116] p-6 flex flex-col justify-between">
              <div>
                <FileText className="w-6 h-6 text-zinc-200" />
                <div className="mt-4 text-xs text-zinc-400">Bahasa Indonesia · v2.4.0</div>
                <h3 className="mt-1 font-[Plus_Jakarta_Sans] text-lg font-bold text-white">
                  Buku Panduan & Specs
                </h3>
                <p className="mt-2 text-sm text-zinc-300 leading-relaxed">
                  Berisi panduan lengkap penggunaan Digital Mixer, setting DLMS lapangan, routing soundcard Patchbay, serta perintah build Windows & Android.
                </p>
              </div>
              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  onClick={handleDownloadManual}
                  className="w-full h-10 px-4 rounded-lg bg-[#1D1D25] hover:bg-[#272732] border border-white/10 text-white text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" /> Unduh Panduan (.txt)
                </button>
                <button
                  type="button"
                  onClick={() => copyToClipboard('weburl', liveAppUrl)}
                  className="w-full h-9 px-3 rounded-lg text-zinc-300 hover:text-white text-xs font-medium cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  {copiedKey === 'weburl' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Link Web Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Salin Link Web Resmi
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {installFeedback && (
            <div className="mt-6 p-4 rounded-lg border border-[#C8A96A]/35 bg-[#15130E] text-sm text-[#F2E2BE]">
              {installFeedback}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 04: KODE QR SUPPORT PENGEMBANGAN & QR AKSES WEB MOBILE */}
      <section id="support-qr" className="border-b border-white/[0.08] py-16 lg:py-24 bg-[#0C0C10]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="max-w-2xl">
            <div className="text-sm text-[#C8A96A] font-medium">04. Dukungan Pengembangan & Akses QR</div>
            <h2
              className="mt-2 font-[Plus_Jakarta_Sans] text-2xl sm:text-4xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Dukung Pengembangan BPA Professional DAW Studio
            </h2>
            <p className="mt-3 text-[15px] text-zinc-400 leading-relaxed">
              Setiap dukungan Anda membantu pemeliharaan server web, riset mesin audio DSP berkualitas tinggi, penambahan hardware studio baru, dan pembaruan berkala bagi komunitas audio Indonesia.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
            {/* LEFT CARD: QR SUPPORT PENGEMBANGAN */}
            <div className="rounded-xl border border-[#C8A96A]/35 bg-[#121216] p-6 sm:p-8 flex flex-col justify-between">
              <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-start">
                {/* Crisp White Scannable QR Box */}
                <div className="shrink-0 w-48 sm:w-52 bg-white rounded-xl p-3 shadow-lg flex flex-col items-center">
                  {supportConfig.customQrisImage ? (
                    <img
                      src={supportConfig.customQrisImage}
                      alt="QRIS Support Pengembangan BANGTO PRO AUDIO"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-square object-contain rounded"
                    />
                  ) : supportQrDataUrl ? (
                    <img
                      src={supportQrDataUrl}
                      alt="Kode QR Support Pengembangan BPA Studio"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-square object-contain"
                    />
                  ) : (
                    <div className="w-full aspect-square flex items-center justify-center text-xs text-zinc-500">
                      Memuat QR...
                    </div>
                  )}
                  <div className="mt-2 text-[11px] font-bold tracking-wide text-[#09090B] uppercase text-center">
                    {supportConfig.customQrisImage ? 'QRIS SUPPORT RESMI' : 'SCAN SUPPORT DEV'}
                  </div>
                </div>

                {/* Explanation & Actions */}
                <div className="flex-1 min-w-0 text-center sm:text-left">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E6CFA0]">
                    <Heart className="w-3.5 h-3.5" /> Support Pengembangan
                  </div>
                  <h3 className="mt-1.5 font-[Plus_Jakarta_Sans] text-xl font-bold text-white">
                    {supportConfig.label}
                  </h3>
                  <p className="mt-1 text-xs font-mono text-zinc-400 break-all">
                    {supportConfig.recipient}
                  </p>
                  <p className="mt-3 text-sm text-zinc-300 leading-relaxed">
                    Scan kode QR menggunakan kamera HP, aplikasi e-wallet, atau mobile banking untuk mengirimkan dukungan pengembangan fitur audio, plugin DSP baru, dan update rutin.
                  </p>

                  <div className="mt-5 flex flex-wrap justify-center sm:justify-start gap-2.5">
                    <a
                      href={supportConfig.supportUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-10 px-4 rounded-lg bg-[#C8A96A] hover:bg-[#D7BA7F] text-[#09090B] text-xs font-bold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      Buka Link Support <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => copyToClipboard('support', supportConfig.supportUrl)}
                      className="h-10 px-3.5 rounded-lg border border-white/15 hover:border-white/30 text-zinc-200 text-xs font-medium cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {copiedKey === 'support' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" /> Tersalin
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Salin Link
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadDataUrl(
                          supportConfig.customQrisImage || supportQrDataUrl,
                          'BPA-Support-Pengembangan-QR.png',
                        )
                      }
                      className="h-10 px-3.5 rounded-lg border border-white/15 hover:border-white/30 text-zinc-200 text-xs font-medium cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" /> Simpan QR
                    </button>
                  </div>
                </div>
              </div>

              {/* Owner Customizer for Real QRIS / Support Link */}
              <div className="mt-6 pt-5 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setShowQrEditor((v) => !v)}
                  className="text-xs font-medium text-zinc-400 hover:text-[#E6CFA0] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  {showQrEditor ? 'Tutup Pengaturan QRIS / Link Developer' : 'Ganti dengan QRIS Asli atau Link Saweria/Trakteer Anda'}
                </button>

                {showQrEditor && (
                  <form onSubmit={handleSaveSupportSettings} className="mt-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">Nama Penerima / Brand</label>
                        <input
                          type="text"
                          value={draftRecipient}
                          onChange={(e) => setDraftRecipient(e.target.value)}
                          placeholder="BANGTO PRO AUDIO"
                          className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C8A96A]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">URL Support (Saweria / Trakteer / PayPal / WA)</label>
                        <input
                          type="url"
                          value={draftUrl}
                          onChange={(e) => setDraftUrl(e.target.value)}
                          placeholder="https://saweria.co/username"
                          className="w-full h-9 px-3 rounded-lg bg-[#09090B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C8A96A]"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="submit"
                        className="h-9 px-4 rounded-lg bg-[#C8A96A] text-[#09090B] text-xs font-semibold cursor-pointer"
                      >
                        Simpan & Perbarui QR
                      </button>
                      <button
                        type="button"
                        onClick={() => qrisInputRef.current?.click()}
                        className="h-9 px-3.5 rounded-lg border border-white/15 text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" /> Upload Foto QRIS Asli
                      </button>
                      {supportConfig.customQrisImage && (
                        <button
                          type="button"
                          onClick={() => setSupportConfig((prev) => ({ ...prev, customQrisImage: null }))}
                          className="h-9 px-3 rounded-lg text-rose-400 text-xs font-medium cursor-pointer"
                        >
                          Hapus Foto QRIS
                        </button>
                      )}
                      <input
                        ref={qrisInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleUploadQris}
                        className="hidden"
                      />
                    </div>
                  </form>
                )}
              </div>
            </div>

            {/* RIGHT CARD: QR AKSES WEB DAW DI HP / TABLET */}
            <div className="rounded-xl border border-white/[0.08] bg-[#121216] p-6 sm:p-8 flex flex-col justify-between">
              <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-start">
                <div className="shrink-0 w-48 sm:w-52 bg-white rounded-xl p-3 shadow-lg flex flex-col items-center">
                  {webQrDataUrl ? (
                    <img
                      src={webQrDataUrl}
                      alt="Kode QR Buka Web BPA Professional DAW Studio"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-square object-contain"
                    />
                  ) : (
                    <div className="w-full aspect-square flex items-center justify-center text-xs text-zinc-500">
                      Memuat QR...
                    </div>
                  )}
                  <div className="mt-2 text-[11px] font-bold tracking-wide text-[#09090B] uppercase text-center">
                    SCAN BUKA WEB DAW
                  </div>
                </div>

                <div className="flex-1 min-w-0 text-center sm:text-left">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                    <QrCode className="w-3.5 h-3.5 text-[#C8A96A]" /> Akses Cepat Multi-Perangkat
                  </div>
                  <h3 className="mt-1.5 font-[Plus_Jakarta_Sans] text-xl font-bold text-white">
                    Buka Studio di HP, Tablet, atau Laptop Lain
                  </h3>
                  <p className="mt-3 text-sm text-zinc-300 leading-relaxed">
                    Scan kode QR ini untuk langsung membuka alamat web resmi BPA Professional DAW Studio di perangkat lain—praktis untuk kontrol DLMS, mixer digital, atau panggung live sound.
                  </p>
                  <div className="mt-3 p-2.5 rounded-lg bg-[#0A0A0E] border border-white/[0.07] font-mono text-[11px] text-zinc-300 break-all">
                    {liveAppUrl}
                  </div>

                  <div className="mt-5 flex flex-wrap justify-center sm:justify-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => copyToClipboard('qrweb', liveAppUrl)}
                      className="h-10 px-4 rounded-lg bg-white text-[#09090B] hover:bg-zinc-200 text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {copiedKey === 'qrweb' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" /> Alamat Web Tersalin
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Salin Link Web
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadDataUrl(webQrDataUrl, 'BPA-Web-DAW-QR.png')}
                      className="h-10 px-3.5 rounded-lg border border-white/15 hover:border-white/30 text-zinc-200 text-xs font-medium cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" /> Simpan QR Web
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
                <span>Siap dijalankan langsung di Chrome, Edge, dan Safari</span>
                <button
                  type="button"
                  onClick={() => onLaunchDaw('arranger')}
                  className="text-[#E6CFA0] hover:text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  Masuk ke DAW Sekarang <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* QUIET EDITORIAL FOOTER */}
      <footer className="py-10 bg-[#09090B]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <div className="font-[Plus_Jakarta_Sans] text-sm font-bold text-white">BANGTO PRO AUDIO</div>
            <div className="mt-1 text-xs text-zinc-500">
              © 2026 BANGTO PRO AUDIO · BPA Professional DAW Studio Signature Ultimate Edition
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-zinc-400">
            <a href="#hardware" className="hover:text-white transition-colors">
              Hardware
            </a>
            <a href="#arsitektur" className="hover:text-white transition-colors">
              Arsitektur
            </a>
            <a href="#download" className="hover:text-white transition-colors">
              Download
            </a>
            <a href="#support-qr" className="hover:text-white transition-colors">
              Support QR
            </a>
            <button
              type="button"
              onClick={() => onLaunchDaw('arranger')}
              className="text-[#E6CFA0] hover:text-white font-semibold cursor-pointer"
            >
              Buka Web DAW
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
