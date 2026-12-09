import type {
  ActivateTerminalInput,
  AppInfo,
  AppState,
  Connectivity,
  IpcResult,
  MeCheck,
  PasswordResetInput,
  PasswordResetResult,
  SessionInfo,
  SignInInput,
  TerminalInfo,
  TerminalState,
} from './ipc';

/**
 * The only API the renderer can reach, exposed by src/process/preload.ts as
 * `window.fortis`. Tokens never cross this boundary: the main process keeps
 * them and attaches them to backend requests itself.
 */
export type FortisBridge = {
  app: {
    getInfo: () => Promise<IpcResult<AppInfo>>;
    checkConnectivity: () => Promise<IpcResult<Connectivity>>;
  };
  appState: {
    /** Non-secret persisted state (electron-store). Read-only for the renderer. */
    get: () => Promise<IpcResult<AppState>>;
  };
  terminal: {
    getState: () => Promise<IpcResult<TerminalState>>;
    activate: (
      input: ActivateTerminalInput,
    ) => Promise<IpcResult<TerminalInfo>>;
  };
  session: {
    /** Returns the current session, resuming a remembered one if possible. */
    restore: () => Promise<IpcResult<SessionInfo | null>>;
    signIn: (input: SignInInput) => Promise<IpcResult<SessionInfo>>;
    signOut: () => Promise<IpcResult<null>>;
    /** GET /authentication/me; main decides the x-initial-load header. */
    checkMe: () => Promise<IpcResult<MeCheck>>;
  };
  password: {
    requestReset: (
      input: PasswordResetInput,
    ) => Promise<IpcResult<PasswordResetResult>>;
  };
};
