const { contextBridge, ipcRenderer } = require('electron');

const on = (channel) => (fn) => ipcRenderer.on(channel, (_e, ...args) => fn(...args));
const send = (channel) => (...args) => ipcRenderer.send(channel, ...args);

contextBridge.exposeInMainWorld('zwierzak', {
  // zwierzak
  onView: on('view'),
  onLook: on('look'),
  onDance: on('dance'),
  onReturned: on('returned'),
  onVoice: on('voice'),
  ready: () => ipcRenderer.send('ready'),
  interactive: (value) => ipcRenderer.send('interactive', Boolean(value)),
  dragStart: () => ipcRenderer.send('drag-start'),
  dragMove: () => ipcRenderer.send('drag-move'),
  dragEnd: () => ipcRenderer.send('drag-end'),
  menu: () => ipcRenderer.send('menu'),
  // warstwa z rzutem
  onPlay: on('play'),
  stageStarted: () => ipcRenderer.send('stage-started'),
  stageDone: send('stage-done'),
  // szyba
  onMode: on('mode'),
  onSessions: on('sessions'),
  onChat: on('chat'),
  onWrite: on('write'),
  glassReady: () => ipcRenderer.send('glass-ready'),
  onPlace: on('place'),
  size: send('size'),
  pin: send('pin'),
  voice: send('voice'),
  openSession: (id) => ipcRenderer.send('open-session', String(id)),
  recents: () => ipcRenderer.invoke('recents'),
  openRecent: (kind, id) => ipcRenderer.send('open-recent', String(kind), String(id)),
  dismiss: (id) => ipcRenderer.send('dismiss', String(id)),
  ask: (target, text, images) => ipcRenderer.invoke('ask', String(target), String(text), images),
  settings: () => ipcRenderer.invoke('settings'),
  set: send('set'),
  onSettings: on('settings'),
  models: () => ipcRenderer.invoke('models'),
  chat: (text, model, images) => ipcRenderer.send('chat', String(text), String(model), images),
  chatStop: () => ipcRenderer.send('chat-stop'),
  chatReset: () => ipcRenderer.send('chat-reset'),
  login: () => ipcRenderer.send('login'),
  // launcher
  onState: on('state'),
  state: () => ipcRenderer.invoke('state'),
  account: () => ipcRenderer.invoke('account'),
  power: send('power'),
  autostart: send('autostart'),
  update: () => ipcRenderer.send('update'),
  openSettings: () => ipcRenderer.send('open-settings'),
  moveTo: send('move-to'),
  speech: () => ipcRenderer.invoke('speech'),
  transcribe: (wav) => ipcRenderer.invoke('transcribe', wav),
});
