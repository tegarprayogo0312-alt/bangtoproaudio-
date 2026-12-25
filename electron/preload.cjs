const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('bpaDesktop', {
  platform: process.platform,
  isElectron: true,
  appVersion: '2.4.0',
});
