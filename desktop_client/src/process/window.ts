import { app, BrowserWindow } from 'electron';
import path from 'node:path';

/**
 * assets/logo/fortis.ico: read from the project in dev, and from
 * resources/ in packaged builds (packagerConfig.extraResource).
 */
function windowIconPath(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'fortis.ico')
    : path.join(app.getAppPath(), 'assets', 'logo', 'fortis.ico');
}

export function createMainWindow(isDevelopment: boolean): BrowserWindow {
  const window = new BrowserWindow({
    icon: windowIconPath(),
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 680,
    show: false,
    title: 'Fortis POS',
    backgroundColor: '#FBF9F9',
    autoHideMenuBar: !isDevelopment,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false,
      webviewTag: false,
      spellcheck: false,
      devTools: isDevelopment,
    },
  });

  window.once('ready-to-show', () => window.show());

  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    void window.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    void window.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }

  if (isDevelopment && process.env.FORTIS_OPEN_DEVTOOLS === '1') {
    window.webContents.openDevTools({ mode: 'detach' });
  }

  return window;
}
