# Fortis Desktop Client

Electron POS terminal app. It activates a terminal, signs in staff and will run billing and inventory at the
counter. It uses the backend API at `/api/v1` (contract: `../backend/endpoints-details.md`).

## Scope

The desktop app is responsible **only for billing and inventory management**. Build only screens that have a
mockup in `designs/`: `universal_loader.html`, `terminal_activation.html`, `sign_in.html`. After sign-in the app
shows a minimal signed-in placeholder (`src/renderer/pages/HomePage.tsx`). Don't add admin, staff or reporting
screens.

## Commands

```bash
npm start                 # electron-forge start (dev, Vite HMR)
npm run package | make    # package / build installers (Squirrel, ZIP, deb, rpm)
npm run lint | lint:fix   # oxlint + oxfmt
npm run typecheck         # tsc --noEmit
npm test                  # vitest run (unit tests: src/**/*.test.ts, plain Node)
```

Unit tests run without Electron, so code under test must not import `electron` or `electron-store`. Services take
narrow `Pick<...>` store types (`TerminalSecureStore`, `TerminalCodeStore`, `SessionSecureStore`) so tests can pass
in-memory fakes.

Against a local backend: `FORTIS_API_BASE_URL=http://localhost:<PORT>/api/v1 npm start` (use the backend's
`PORT`). To drive the dev app from a script, append Chromium flags after `--`:
`npm start -- -- --remote-debugging-port=9229`.

## Environment

See `.env.example`. Nothing secret is configured; tokens are obtained at runtime.

| Variable               | Where                            | Meaning                                                                                                                          |
| ---------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `FORTIS_API_BASE_URL`  | build default + runtime override | Backend root incl. `/api/v1`. Packaged builds require `https` (http only for localhost). Default `http://localhost:3000/api/v1`. |
| `FORTIS_OPEN_DEVTOOLS` | runtime, dev only                | `1` opens detached DevTools. DevTools are disabled in packaged builds.                                                           |

## Stack

- Electron 45 + Electron Forge 8 with the Vite plugin. TypeScript (strict, no `any`).
- Check Electron, Forge, electron-store and Zustand APIs with context7 (or the installed `.d.ts` files) before
  using them.
- Main process: **electron-store** 12 (ESM-only; Vite bundles it into the CJS `main.cjs`, which works) for
  non-secret state, Electron `safeStorage` for secrets, zod for every IPC payload and backend response.
- Renderer: React 19 with:
  - **Tailwind CSS v4** (`@tailwindcss/vite`) for all styling. Tokens live in `src/renderer/index.css` `@theme`
    and keep the mockups' class names (`bg-light-surface`, `p-gutter-xl`, `text-label-md`, ...).
  - **shadcn/ui** (`base-nova` style, Base UI primitives) in `src/renderer/components/ui/`. Add components with
    `npx shadcn@latest add <name>`, then fix the output: this CLI version writes `IconPlaceholder` imports and
    `import { cn } from "cn"` for the `react-icons` library. Replace them with `react-icons/md` icons and
    `@/lib/utils`, restyle with Fortis tokens, and never install the `cn` or `next-themes` packages.
  - **react-icons** (`react-icons/md`, matching the mockups' Material Symbols) for icons.
  - **react-hook-form** (`useForm`) + **zod** schema + `zodResolver` from **@hookform/resolvers/zod** for every form.
  - **Zustand** for renderer-only in-memory state (`src/renderer/stores/`). Never persist it; anything that must
    survive a restart lives in the main process.
  - Fonts are bundled with `@fontsource` (Instrument Sans, Alata, Spline Sans Mono), never loaded from a CDN.
- `cn()` (`src/renderer/lib/utils.ts`) registers the custom type scale with tailwind-merge. Add new `text-*` size
  tokens there too, or tailwind-merge will drop them next to a text colour.

## Layout

```
src/process/                      Node / main-process side (never imported by the renderer)
  main.ts                         main entry (lifecycle, wiring)
  preload.ts                      contextBridge: exposes `window.fortis` (src/types/shared/bridge.ts) only
  config.ts                       FORTIS_API_BASE_URL resolution and checks
  security.ts                     CSP, permission denial, navigation/window-open lockdown, trusted-URL check
  window.ts                       BrowserWindow (hardened webPreferences, app icon)
  ipc.ts                          ipcMain.handle registration: sender check + zod validation per channel
  errors.ts                       AppError and safe IPC error mapping
  secure-store.ts                 safeStorage-encrypted store: terminal identity, remembered refresh token
  store/app-store.ts              electron-store JSON: non-secret state (terminalCode, initialLoad)
  backend/*-api.ts                backend HTTP calls and response schemas, grouped by resource (auth, me, terminals, health)
  services/                       terminal activation and operator session (tokens, single-flight refresh, /me)
src/renderer/                     React renderer (sandboxed, no Node)
  renderer.tsx, App.tsx, index.css    entry, screen switch, Tailwind tokens
  pages/<PageName>Page.tsx        one file per screen; composes components only
  components/ui/                  shadcn primitives (Fortis-styled)
  components/shared/              components used by 2+ screens (AppShell, FormCard, TextField, StatusBanner, ...)
  components/<page_name>/<Component>.tsx    components for one screen
  hooks/                          custom hooks (use<Name>.ts)
  stores/                         Zustand stores (in memory only), e.g. permissions-store.ts
  api/                            typed functions per resource; they call `window.fortis`
  lib/                            small helpers (cn, status chip text)
  types/shared/, types/<page_name>/    renderer-only types
src/types/shared/                 types shared by both sides: ipc.ts (IPC payload schemas + results), ipc-channels.ts, bridge.ts
src/types/declarations.d.ts       ambient types (Forge Vite globals, window.fortis)
index.html                        renderer HTML (loads /src/renderer/renderer.tsx)
assets/logo/fortis.ico            app, installer and window icon
forge.config.mts, vite.{main,preload,renderer}.config.mts    build config
vitest.config.mts                 unit tests (`*.test.ts` next to the code; shared fakes in src/process/test/fakes.ts)
```

- Import aliases: `@/…` is `src/renderer/…` (renderer only); `@shared/…` is `src/types/shared/…` (both sides).
  Process code uses relative imports plus `@shared`. Never import `src/process` from the renderer or `@/` from
  process code.
- Split every screen into components under `src/renderer/components/<page_name>/`. Screen files only compose them.
- Put reusable stateful or effect logic in a custom hook in `src/renderer/hooks/`, not inline in components.
- Derive types from zod schemas (`z.infer` / `z.input` / `z.output`) where possible.
- Every backend call goes through `src/renderer/api/`. Components never call `fetch` (the CSP blocks it anyway).
  `api/` functions call the preload bridge; the main process makes the HTTP request in `src/process/backend/`
  and attaches tokens there.
- Keep privileged work (tokens, file system, devices, printers) in the main process behind typed IPC.

## Icon

`assets/logo/fortis.ico` is used for `packagerConfig.icon` (`assets/logo/fortis`; Packager adds `.ico` on
Windows), the Squirrel `setupIcon`, and the BrowserWindow `icon`. `packagerConfig.extraResource` copies it to
`resources/fortis.ico`; `src/process/window.ts` reads it from `process.resourcesPath` when packaged and from
`assets/logo/` in dev. There is no `.icns` (macOS) or `.png` (Linux) yet; add them to `assets/logo/` before
building for those platforms.

## Persistent state

| Store                                         | File (userData)           | Holds                                                                                                | Rules                                                                                                                                    |
| --------------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `SecureStore` (`src/process/secure-store.ts`) | `fortis-secure-store.bin` | terminal identity (incl. its `deviceKey` and a copy of its `terminalCode`), remembered refresh token | Encrypted with `safeStorage`. Nothing is persisted if OS encryption is unavailable.                                                      |
| `AppStore` (`src/process/store/app-store.ts`) | `fortis-app-state.json`   | `terminalCode` (string or null, set on activation), `initialLoad` (boolean, default false)           | Plain JSON. **Never** put tokens, passwords or anything credential-like here. Renderer reads it via `window.fortis.appState.get()` only. |

userData is `%APPDATA%\<productName>` (`Fortis POS`).

**Uninstall cleanup (Windows).** Squirrel runs the app with `--squirrel-uninstall`; `src/process/main.ts` then calls
`cleanUpOnUninstall` (`src/process/uninstall-cleanup.ts`, pure, injected deps, unit-tested) before the
`electron-squirrel-startup` quit. It synchronously deletes the whole userData folder (secure store, app state, Local
Storage, caches) so a reinstall starts at activation. Only `--squirrel-uninstall` triggers it; `--squirrel-updated`,
`--squirrel-obsolete` and `--squirrel-install` keep the activated terminal. It refuses an empty path, a drive root,
the home directory, or a path not ending in `Fortis POS`, is best-effort, never throws and logs no paths.
The deb, rpm and zip makers have no per-user uninstall hook, so Linux leaves `~/.config/Fortis POS` and macOS leaves
`~/Library/Application Support/Fortis POS`. The backend still marks the terminal active after an uninstall, so a
fresh install is rejected (409 "already activated on another device") until a manager runs `reset-activation`.

### Activated = terminal + deviceKey AND terminalCode

**Without `terminalCode` the sign-in screen must never render.** `TerminalService.getState()` reports activated only
when the encrypted terminal (with its `deviceKey`) and `AppStore.terminalCode` are present, and repairs a
half-present identity first:

- terminal stored without `deviceKey` (activated before device binding): clear the terminal, remembered session and
  code → activation. A manager must `reset-activation` it on the backend first.
- terminal stored, code missing: restore the code from the terminal's stored copy; if there is none (terminals
  activated before the copy existed), clear the terminal and the remembered session → activation.
- code present, terminal missing (secure-store file deleted, or the store is memory-only because OS encryption is
  unavailable): clear the code → activation.

`requireTerminal()` checks both too, so `SessionService.signIn` refuses with `not_activated` before any backend call,
and `restore()` returns null. The renderer goes to activation on a `not_activated` sign-in error and re-checks the
state after sign-out. The stored code never reaches the renderer (`TerminalInfo` has no code). Clearing the terminal
drops the remembered refresh token locally without revoking it on the backend (it expires).

## Adding an IPC call

1. Add the channel to `src/types/shared/ipc-channels.ts` and the payload zod schema / result type to
   `src/types/shared/ipc.ts`.
2. Add the function to `FortisBridge` (`src/types/shared/bridge.ts`) and to `src/process/preload.ts` (one
   `ipcRenderer.invoke` line).
3. Register it in `src/process/ipc.ts` with `handle(channel, run, messages, schema)`; it checks the sender and
   validates the payload. Handlers return `IpcResult<T>` (`{ ok, data } | { ok: false, error }`), never throw.
4. Wrap it in `src/renderer/api/<resource>.ts` with `unwrap()`.

## Auth and terminal flow

- **Activation** (`POST /businesses/:businessId/branches/:branchId/terminals/activate`) needs a user token with
  `terminal:activate`. An inactive terminal can't sign in as `desktop`, so the activation card also asks for an
  authorizing owner/manager. Main signs them in as `X-Client-Type: web` (no terminal needed), activates, then
  revokes that session. Their credentials are never stored. On success `terminalCode` is written to `AppStore`.
- **Device binding** (backend "Round 2"): the activation response carries a one-time `deviceKey` (43-char base64url).
  It is stored **only** in `SecureStore` (never electron-store, never IPC/renderer, never logged) and cleared with the
  terminal (`clearTerminal`). `409 "Terminal is already activated on another device"` shows "This terminal is
  already activated on another machine. Ask a manager to reset its activation."; the revoked 409 keeps its own text.
- **Staff sign-in** uses `POST /authentication/terminal-login` with `terminalId` + `deviceKey` in the body, and falls
  back to `POST /authentication/login` with `X-Terminal-Id` + `X-Device-Key` if the route returns 404
  (`src/process/backend/auth-api.ts`). Refresh needs no key.
- terminal-login returns **one generic 401** for wrong credentials and for a reset/replaced device binding, so the
  client can't tell them apart and never clears the terminal on a 401; the sign-in message mentions both causes.
- Tokens stay in the main process. Access tokens are in memory only. With "Remember me" the refresh token is
  stored in the encrypted store and resumed on launch via `POST /authentication/refresh`. Refresh is
  single-flight (`SessionService.refresh`); parallel refreshes would trigger the backend's reuse detection.
- Billing and inventory calls should use `SessionService.authorizedRequest` (adds Bearer + `X-Terminal-Id`,
  refreshes once on 401).

## Permissions and `GET /authentication/me`

`SessionService.checkMe()` (IPC `session:check-me`) sends `x-client-type: desktop`, `x-terminal-id` and
`x-initial-load`. The renderer's `usePermissionSync` (on the home screen: on mount, every 5 min, on window focus)
puts the result into the Zustand `usePermissionsStore`.

- `initialLoad` (in `AppStore`) means "a full permission load is pending". It is reset to `false` on every app
  start and on sign-out, and set to `true` when a session starts (sign-in or restore).
- When it is `true` (or no full load has happened yet in this process) the call sends `x-initial-load: true`,
  gets `effectivePermissions`, then sets `initialLoad` back to `false`.
- Later checks send `false` and get only the role fields. If `role_template_version` changed, main sets
  `initialLoad` to `true` and refetches with `true`.
- Backend detail: with `false`, `role_template_version` comes from the **access-token claim**; with `true` it is
  read from the database. A light check therefore only sees a role change after the token is reissued (refresh),
  and light results are compared with the previous light result (the first one with the full-load version, which
  can cost one extra full load right after sign-in when the two differ).
- A 401 that survives a refresh clears the store and returns to sign-in. Network errors keep the cached list.

## Security rules

- Keep `contextIsolation` on, `nodeIntegration` off and the sandbox on (`app.enableSandbox()` in
  `src/process/main.ts`).
- Expose only narrow, typed functions through `contextBridge` in `src/process/preload.ts`. Never expose
  `ipcRenderer` itself. (electron-store registers its own `electron-store-get-data` listener in main; the renderer
  can't reach it because `ipcRenderer` isn't exposed. Don't call `Store.initRenderer()`.)
- Validate every IPC payload in the main process (with zod) and keep the trusted-sender check.
- Never forward raw backend error messages to the renderer; map them in `src/process/errors.ts` or the service.
- CSP: dev sends a header from `src/process/security.ts` (Vite needs inline scripts and its websocket). Packaged
  builds get a stricter `<meta>` CSP from `vite.renderer.config.mts`. Keep `connect-src 'self'`.
- Navigation, redirects, `window.open` and `<webview>` are blocked for every web contents; permissions are denied.
- Persist credentials only through `SecureStore` (Electron `safeStorage`).
- Don't weaken the fuses in `forge.config.mts`.
- DevTools are disabled in packaged builds and only opened in dev when `FORTIS_OPEN_DEVTOOLS=1`.

## Rules

- Build the UI from the `designs/` mockups and keep the Fortis palette. Never ship the mockups' CDN Tailwind script.
- Run `npm run lint` and `npm run typecheck` before calling work done, and check the change in the running app
  (`npm start`).
- On Windows checkouts with `core.autocrlf=true`, `oxfmt --check` reports untouched CRLF files (designs,
  `CLAUDE.md`, `.oxfmtrc.json`, `.oxlintrc.json`). Format the files you changed; don't rewrite unrelated files for
  line endings.
