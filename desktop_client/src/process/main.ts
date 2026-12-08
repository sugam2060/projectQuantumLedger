import { app, BrowserWindow, dialog, Menu } from 'electron';
import started from 'electron-squirrel-startup';
import { BackendClient } from './backend/backend-client';
import { loadConfig } from './config';
import { registerIpcHandlers } from './ipc';
import { SecureStore } from './secure-store';
import { hardenDefaultSession, lockDownWebContents } from './security';
import { SessionService } from './services/session-service';
import { TerminalService } from './services/terminal-service';
import { AppStore } from './store/app-store';
import { createMainWindow } from './window';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

// Every renderer runs sandboxed, whatever its webPreferences say.
app.enableSandbox();
lockDownWebContents();

// One POS client per machine: a second launch focuses the existing window.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows();
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  void bootstrap();
}

async function bootstrap(): Promise<void> {
  await app.whenReady();

  let config;
  try {
    config = loadConfig();
  } catch (error) {
    dialog.showErrorBox(
      'Fortis POS configuration error',
      error instanceof Error ? error.message : String(error),
    );
    app.quit();
    return;
  }

  if (!config.isDevelopment) Menu.setApplicationMenu(null);
  hardenDefaultSession();

  const store = await SecureStore.open();
  const appStore = new AppStore();
  // Every launch starts without a pending permission load; the first /me
  // after a session is established sets it.
  appStore.initialLoad = false;
  const client = new BackendClient(config.apiBaseUrl);
  const terminals = new TerminalService(client, store, appStore);
  const sessions = new SessionService(client, store, terminals, appStore);
  registerIpcHandlers({ client, terminals, sessions, appStore });

  createMainWindow(config.isDevelopment);

  // On macOS re-create a window when the dock icon is clicked and none is open.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow(config.isDevelopment);
    }
  });
}

// Quit when all windows are closed, except on macOS.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
