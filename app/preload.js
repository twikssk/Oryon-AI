const { contextBridge, ipcRenderer } = require('electron');
const call = (c) => (...a) => ipcRenderer.invoke(c, ...a);
contextBridge.exposeInMainWorld('api', {
  init: call('init'), pics: call('pics'), plugin: call('plugin'), connect: call('connect'), discord: call('discord'), annonces: call('annonces'), onAnnonces: (f) => ipcRenderer.on('annonces', () => f()), onDiscord: (f) => ipcRenderer.on('discord', (_e, p) => f(p)), projects: call('projects'), pc: call('pc'), cours: call('cours'), comprendre: call('comprendre'), trade: call('trade'), onTrade: (f) => ipcRenderer.on('trade', (_e, p) => f(p)), oryon1: call('oryon1'), essai: call('essai'), soin: call('soin'), examen: call('examen'), nuit: call('nuit'), onNuit: (f) => ipcRenderer.on('nuit', (_e, p) => f(p)), onExamen: (f) => ipcRenderer.on('examen', (_e, p) => f(p)), garage: call('garage'), onGarage: (f) => ipcRenderer.on('garage', (_e, p) => f(p)), chat: call('chat'), models: call('models'),
  saveChats: call('saveChats'), saveSettings: call('saveSettings'), retry: call('retry'),
  freeGpu: call('freeGpu'), openLog: call('openLog'), openPersona: call('openPersona'),
  voice: (m) => ipcRenderer.send('voice', m),
  onVoice: (f) => ipcRenderer.on('voice', (_e, m) => f(m)),
  onPull: (f) => ipcRenderer.on('pull', (_e, p) => f(p)),
  installVoices: call('installVoices'),
  onVoices: (f) => ipcRenderer.on('voices', (_e, s) => f(s)),
  code: call('code'), memory: call('memory'),
  update: call('update'), texture: call('texture'), places: call('places'), lieu: call('lieu'), photo: call('photo'), objects: call('objects'), images: call('images'), plan: call('plan'), apparition: call('apparition'), music: call('music'), onMusic: (f) => ipcRenderer.on('music', (_e, s) => f(s)), onImages: (f) => ipcRenderer.on('images', (_e, s) => f(s)),
  onUpdate: (f) => ipcRenderer.on('update', (_e, s) => f(s)),
  warm: (m) => ipcRenderer.send('warm', m),
  stop: (id) => ipcRenderer.send('stop', id),
  onChat: (f) => ipcRenderer.on('chat', (_e, m) => f(m)),
  onStatus: (f) => ipcRenderer.on('status', (_e, s) => f(s)),
});
