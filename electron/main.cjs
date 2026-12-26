const { app, BrowserWindow, ipcMain, session, desktopCapturer } = require('electron');
const path = require('path');

let mainWindow = null;
let youtubeWindow = null;

function extractYouTubeVideos(html) {
  const markerMatch = html.match(/var ytInitialData\s*=\s*(\{.+?\});<\/script>/s);
  if (!markerMatch) return [];
  let data;
  try {
    data = JSON.parse(markerMatch[1]);
  } catch {
    return [];
  }

  const results = [];
  const seen = new Set();

  const walk = (node) => {
    if (!node || typeof node !== 'object' || results.length >= 12) return;
    if (node.videoRenderer && node.videoRenderer.videoId) {
      const v = node.videoRenderer;
      const id = String(v.videoId);
      if (/^[a-zA-Z0-9_-]{11}$/.test(id) && !seen.has(id)) {
        seen.add(id);
        const title =
          v.title?.runs?.map((r) => r.text).join('') ||
          v.title?.simpleText ||
          'YouTube Video';
        const channel =
          v.ownerText?.runs?.map((r) => r.text).join('') ||
          v.longBylineText?.runs?.map((r) => r.text).join('') ||
          'YouTube';
        const duration = v.lengthText?.simpleText || '';
        const views = v.shortViewCountText?.simpleText || '';
        results.push({
          videoId: id,
          title,
          channel,
          duration,
          views,
          thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
        });
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
    } else {
      for (const key of Object.keys(node)) {
        walk(node[key]);
      }
    }
  };

  walk(data);
  return results;
}

async function searchYouTubeDirect(query) {
  const clean = String(query || '').trim();
  if (!clean) return [];
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(clean)}&hl=id&gl=ID`;
  const resp = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
    },
  });
  if (!resp.ok) {
    throw new Error(`YouTube HTTP ${resp.status}`);
  }
  const html = await resp.text();
  return extractYouTubeVideos(html);
}

function openYouTubeCompanionWindow(targetUrl) {
  let safeUrl = 'https://www.youtube.com';
  if (typeof targetUrl === 'string' && targetUrl.startsWith('https://www.youtube.com')) {
    safeUrl = targetUrl;
  }

  if (youtubeWindow && !youtubeWindow.isDestroyed()) {
    youtubeWindow.loadURL(safeUrl);
    youtubeWindow.show();
    youtubeWindow.focus();
    return true;
  }

  youtubeWindow = new BrowserWindow({
    width: 1024,
    height: 680,
    minWidth: 640,
    minHeight: 420,
    title: 'BPA YouTube Reference Browser — BANGTO PRO AUDIO',
    backgroundColor: '#09090B',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  youtubeWindow.loadURL(safeUrl);
  youtubeWindow.on('closed', () => {
    youtubeWindow = null;
  });
  return true;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'BPA Professional DAW Studio — Signature Ultimate Edition',
    backgroundColor: '#09090B',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Allow microphone & media permissions for live recording studio inside Electron
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allowed = ['media', 'audioCapture', 'midi', 'midiSysex', 'display-capture'];
    callback(allowed.includes(permission));
  });
  if (typeof session.defaultSession.setPermissionCheckHandler === 'function') {
    session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
      const allowed = ['media', 'audioCapture', 'midi', 'midiSysex', 'display-capture'];
      return allowed.includes(permission);
    });
  }

  // Enable 1-click Windows loopback system/YouTube audio capture (no Stereo Mix or VB-Cable needed)
  if (typeof session.defaultSession.setDisplayMediaRequestHandler === 'function') {
    session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
      try {
        const sources = await desktopCapturer.getSources({ types: ['screen'] });
        if (sources && sources.length > 0) {
          callback({ video: sources[0], audio: 'loopback' });
        } else {
          callback({});
        }
      } catch {
        callback({});
      }
    });
  }

  // Ensure YouTube embeds receive a valid Referer header when running inside file:// Electron
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['*://*.youtube-nocookie.com/*', '*://*.youtube.com/*'] },
    (details, callback) => {
      const headers = { ...details.requestHeaders };
      if (!headers.Referer && !headers.referer) {
        headers.Referer = 'https://www.youtube.com/';
      }
      callback({ requestHeaders: headers });
    },
  );

  const devUrl = process.env.ELECTRON_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('bpa:youtube-search', async (_evt, query) => {
  try {
    const items = await searchYouTubeDirect(query);
    return { items };
  } catch (err) {
    return { items: [], error: err instanceof Error ? err.message : 'Gagal mencari di YouTube.' };
  }
});

ipcMain.handle('bpa:open-youtube-window', (_evt, urlOrQuery) => {
  if (typeof urlOrQuery === 'string' && urlOrQuery.startsWith('https://www.youtube.com')) {
    return openYouTubeCompanionWindow(urlOrQuery);
  }
  const q = String(urlOrQuery || '').trim();
  const target = q
    ? `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`
    : 'https://www.youtube.com';
  return openYouTubeCompanionWindow(target);
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
