const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bpaDesktop', {
  platform: process.platform,
  isElectron: true,
  appVersion: '2.4.0',
  searchYouTube: (query) => ipcRenderer.invoke('bpa:youtube-search', query),
  openYouTubeWindow: (urlOrQuery) => ipcRenderer.invoke('bpa:open-youtube-window', urlOrQuery),
});
