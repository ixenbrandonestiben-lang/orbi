const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bubbleAPI', {
  loadBubbles: () => ipcRenderer.invoke('bubbles:load'),
  saveBubbles: (bubbles) => ipcRenderer.invoke('bubbles:save', bubbles),
  loadSettings: () => ipcRenderer.invoke('settings:load'),
  updateSettings: (partial) => ipcRenderer.invoke('settings:update', partial),
  onSettingsChanged: (cb) => {
    ipcRenderer.on('settings:changed', (_event, settings) => cb(settings));
  },
  updateHitRegions: (regions) => ipcRenderer.send('overlay:update-hit-regions', regions),
  setInteractiveLock: (locked) => ipcRenderer.send('overlay:set-interactive-lock', locked),
  quitApp: () => ipcRenderer.send('app:quit')
});
