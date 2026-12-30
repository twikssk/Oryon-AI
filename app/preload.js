const { contextBridge, ipcRenderer, webUtils } = require('electron');
const call = (c) => (...a) => ipcRenderer.invoke(c, ...a);
contextBridge.exposeInMainWorld('api', {
  init: call('init'), pics: call('pics'), plugin: call('plugin'), connect: call('connect'), discord: call('discord'), annonces: call('annonces'), onAnnonces: (f) => ipcRenderer.on('annonces', () => f()), onDiscord: (f) => ipcRenderer.on('discord', (_e, p) => f(p)), projects: call('projects'), pc: call('pc'), cours: call('cours'), comprendre: call('comprendre'), trade: call('trade'), onTrade: (f) => ipcRenderer.on('trade', (_e, p) => f(p)), oryon1: call('oryon1'), essai: call('essai'), soin: call('soin'), examen: call('examen'), nuit: call('nuit'), onNuit: (f) => ipcRenderer.on('nuit', (_e, p) => f(p)), onExamen: (f) => ipcRenderer.on('examen', (_e, p) => f(p)), journal: call('journal'), garage: call('garage'), onGarage: (f) => ipcRenderer.on('garage', (_e, p) => f(p)), chat: call('chat'), models: call('models'),
  saveChats: call('saveChats'), saveSettings: call('saveSettings'), retry: call('retry'),
  freeGpu: call('freeGpu'), eco: call('eco'), partage: call('partage'), onEco: (f) => ipcRenderer.on('eco', (_e, s) => f(s)), openLog: call('openLog'), openPersona: call('openPersona'),
  voice: (m) => ipcRenderer.send('voice', m),
  onVoice: (f) => ipcRenderer.on('voice', (_e, m) => f(m)),
  onPull: (f) => ipcRenderer.on('pull', (_e, p) => f(p)),
  installVoices: call('installVoices'), install: call('install'), onInstall: (f) => ipcRenderer.on('install', (_e, s) => f(s)),
  onVoices: (f) => ipcRenderer.on('voices', (_e, s) => f(s)),
  code: call('code'), memory: call('memory'), lecons: call('lecons'), skills: call('skills'),
  update: call('update'), texture: call('texture'), places: call('places'), lieu: call('lieu'), rando: call('rando'), appareils: call('appareils'), photo: call('photo'), objects: call('objects'), images: call('images'), videos: call('videos'), chanson: call('chanson'), onChanson: (f) => ipcRenderer.on('chanson', (_e, s) => f(s)), onVideos: (f) => ipcRenderer.on('videos', (_e, s) => f(s)), plan: call('plan'), montage: call('montage'), prods: call('prods'), fileAt: (f) => webUtils.getPathForFile(f), camera: call('camera'), apparition: call('apparition'), music: call('music'), retouche: call('retouche'), onMusic: (f) => ipcRenderer.on('music', (_e, s) => f(s)), onImages: (f) => ipcRenderer.on('images', (_e, s) => f(s)),
  mini: (a, v) => ipcRenderer.send('mini:' + (a === 'state' ? 'state' : 'wake'), v), onMini: (f) => ipcRenderer.on('mini', (_e, m) => f(m)),
  onUpdate: (f) => ipcRenderer.on('update', (_e, s) => f(s)),
  warm: (m) => ipcRenderer.send('warm', m),
  stop: (id) => ipcRenderer.send('stop', id),
  onChat: (f) => ipcRenderer.on('chat', (_e, m) => f(m)),
  onStatus: (f) => ipcRenderer.on('status', (_e, s) => f(s)),
});
