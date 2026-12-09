/// <reference types="@electron-forge/plugin-vite/forge-vite-env" />
declare module '*.css';

interface Window {
  /** Typed bridge exposed by src/process/preload.ts. */
  readonly fortis: import('@shared/bridge').FortisBridge;
}

/** Build-time default backend URL (vite.main.config.mts). Main process only. */
declare const __FORTIS_DEFAULT_API_BASE_URL__: string;
