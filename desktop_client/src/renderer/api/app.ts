import type { AppInfo, AppState, Connectivity } from '@shared/ipc';
import { unwrap } from './client';

export function getAppInfo(): Promise<AppInfo> {
  return unwrap(window.fortis.app.getInfo());
}

/** Whether the Fortis backend is reachable from this terminal. */
export function checkConnectivity(): Promise<Connectivity> {
  return unwrap(window.fortis.app.checkConnectivity());
}

/** Non-secret persisted app state (electron-store, read-only here). */
export function getAppState(): Promise<AppState> {
  return unwrap(window.fortis.appState.get());
}
