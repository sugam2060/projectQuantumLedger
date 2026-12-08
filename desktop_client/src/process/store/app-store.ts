import Store from 'electron-store';
import type { AppState } from '@shared/ipc';

/*
 * Non-secret app state, kept as plain JSON by electron-store in the userData
 * folder (`fortis-app-state.json`). Main process only; the renderer reads it
 * through the typed `appState.get` IPC call.
 *
 * Never put tokens, passwords or anything credential-like here: those belong
 * in the safeStorage-encrypted SecureStore (src/process/secure-store.ts).
 */

type AppStoreSchema = {
  /** Activation code of this terminal, set when activation succeeds. */
  terminalCode: string | null;
  /**
   * True while a full permission load (`GET /authentication/me` with
   * `x-initial-load: true`) is pending. Reset to false on every app start and
   * on sign-out; set true when a session starts or the role version changes.
   */
  initialLoad: boolean;
};

export class AppStore {
  private readonly store: Store<AppStoreSchema>;

  /** Must be called after `app` is ready (electron-store reads `app.getPath`). */
  constructor() {
    this.store = new Store<AppStoreSchema>({
      name: 'fortis-app-state',
      clearInvalidConfig: true,
      defaults: { terminalCode: null, initialLoad: false },
      schema: {
        terminalCode: { type: ['string', 'null'], maxLength: 64 },
        initialLoad: { type: 'boolean' },
      },
    });
  }

  get terminalCode(): string | null {
    return this.store.get('terminalCode');
  }

  set terminalCode(code: string | null) {
    this.store.set('terminalCode', code);
  }

  get initialLoad(): boolean {
    return this.store.get('initialLoad');
  }

  set initialLoad(pending: boolean) {
    this.store.set('initialLoad', pending);
  }

  snapshot(): AppState {
    return { terminalCode: this.terminalCode, initialLoad: this.initialLoad };
  }
}
