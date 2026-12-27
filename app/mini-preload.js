const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('mini', { act: (a, v) => ipcRenderer.send('mini:do', a, v), onState: (f) => ipcRenderer.on('state', (_e, s) => f(s)) });
