import { app, session, type WebContents } from 'electron';

/*
 * Window and session hardening (https://www.electronjs.org/docs/latest/tutorial/security):
 * strict CSP, no permissions, no navigation away from the bundle, no new
 * windows, no <webview>.
 */

/** Origin of the Vite dev server in development, otherwise null. */
const devServerOrigin: string | null = MAIN_WINDOW_VITE_DEV_SERVER_URL
  ? new URL(MAIN_WINDOW_VITE_DEV_SERVER_URL).origin
  : null;

/** True for our own renderer: the dev server in development, the packaged index.html otherwise. */
export function isTrustedAppUrl(rawUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (devServerOrigin) return url.origin === devServerOrigin;
  return url.protocol === 'file:' && url.pathname.endsWith('/index.html');
}

/**
 * Dev-only CSP sent as a header (Vite HMR needs inline scripts and its
 * websocket). Packaged builds get a stricter policy as a <meta> tag injected by
 * vite.renderer.config.mts, since file:// responses carry no headers.
 */
function developmentCsp(origin: string): string {
  const ws = origin.replace(/^http/, 'ws');
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    `connect-src 'self' ${ws}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-src 'none'",
  ].join('; ');
}

/** Session-wide hardening. Call once, after `app` is ready. */
export function hardenDefaultSession(): void {
  const ses = session.defaultSession;

  ses.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });
  ses.setPermissionCheckHandler(() => false);

  if (devServerOrigin) {
    const csp = developmentCsp(devServerOrigin);
    ses.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [csp],
        },
      });
    });
  }
}

/** Applies navigation and window-open lockdown to every web contents. */
export function lockDownWebContents(): void {
  app.on('web-contents-created', (_event, contents: WebContents) => {
    contents.on('will-navigate', (event, url) => {
      if (!isTrustedAppUrl(url)) event.preventDefault();
    });
    contents.on('will-redirect', (event, url) => {
      if (!isTrustedAppUrl(url)) event.preventDefault();
    });
    contents.on('will-attach-webview', (event) => {
      event.preventDefault();
    });
    // No screen opens links. If one ever needs to, add an explicit
    // allow-list here and hand the URL to shell.openExternal.
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  });
}
