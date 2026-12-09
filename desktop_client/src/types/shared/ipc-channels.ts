/**
 * IPC channel names. Kept free of runtime dependencies so the sandboxed preload
 * bundle stays tiny. Every channel is a request/response `ipcMain.handle`.
 */
export const IPC_CHANNELS = {
  appGetInfo: 'app:get-info',
  appCheckConnectivity: 'app:check-connectivity',
  appStateGet: 'app-state:get',
  terminalGetState: 'terminal:get-state',
  terminalActivate: 'terminal:activate',
  sessionRestore: 'session:restore',
  sessionSignIn: 'session:sign-in',
  sessionSignOut: 'session:sign-out',
  sessionCheckMe: 'session:check-me',
  passwordRequestReset: 'password:request-reset',
} as const;

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];
