const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('aide', { act: (a, v) => ipcRenderer.send('aide:do', a, v), on: (f) => ipcRenderer.on('aide', (_e, s) => f(s)) });
