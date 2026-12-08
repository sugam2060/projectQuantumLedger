// Sandboxed preload: the single bridge between the renderer and the main process.
// It exposes narrow, typed functions only. `ipcRenderer` itself is never exposed.
import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '@shared/ipc-channels';
import type { FortisBridge } from '@shared/bridge';

const bridge: FortisBridge = {
  app: {
    getInfo: () => ipcRenderer.invoke(IPC_CHANNELS.appGetInfo),
    checkConnectivity: () =>
      ipcRenderer.invoke(IPC_CHANNELS.appCheckConnectivity),
  },
  appState: {
    get: () => ipcRenderer.invoke(IPC_CHANNELS.appStateGet),
  },
  terminal: {
    getState: () => ipcRenderer.invoke(IPC_CHANNELS.terminalGetState),
    activate: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.terminalActivate, input),
  },
  session: {
    restore: () => ipcRenderer.invoke(IPC_CHANNELS.sessionRestore),
    signIn: (input) => ipcRenderer.invoke(IPC_CHANNELS.sessionSignIn, input),
    signOut: () => ipcRenderer.invoke(IPC_CHANNELS.sessionSignOut),
    checkMe: () => ipcRenderer.invoke(IPC_CHANNELS.sessionCheckMe),
  },
  password: {
    requestReset: (input) =>
      ipcRenderer.invoke(IPC_CHANNELS.passwordRequestReset, input),
  },
};

contextBridge.exposeInMainWorld('fortis', bridge);
