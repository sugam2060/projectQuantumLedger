import type {
  ActivateTerminalInput,
  TerminalInfo,
  TerminalState,
} from '@shared/ipc';
import { logout, managerLogin } from '../backend/auth-api';
import { BackendError, type BackendClient } from '../backend/backend-client';
import { activateTerminal } from '../backend/terminals-api';
import { AppError } from '../errors';
import type { SecureStore, StoredTerminal } from '../secure-store';
import type { AppStore } from '../store/app-store';

/** The parts of SecureStore this service uses (lets tests pass a fake). */
export type TerminalSecureStore = Pick<
  SecureStore,
  'terminal' | 'setTerminal' | 'clearTerminal'
>;
/** The parts of AppStore this service uses. */
export type TerminalCodeStore = Pick<AppStore, 'terminalCode'>;

/** An activated terminal plus its device-binding secret (main process only). */
export type BoundTerminal = { info: TerminalInfo; deviceKey: string };

/**
 * Terminal identity: activation and the stored terminal credential.
 *
 * The terminal counts as activated only when BOTH the encrypted terminal
 * (SecureStore) and `terminalCode` (AppStore) are present. Without the code the
 * sign-in screen must never render.
 */
export class TerminalService {
  constructor(
    private readonly client: BackendClient,
    private readonly store: TerminalSecureStore,
    private readonly appStore: TerminalCodeStore,
  ) {}

  /**
   * Activation state, repairing a half-present identity first:
   * - terminal stored, code missing: restore the code from the stored terminal
   *   if it has one; otherwise forget the terminal and any remembered session.
   * - code present, terminal missing (deleted file, or the secure store is
   *   memory-only): clear the code.
   */
  async getState(): Promise<TerminalState> {
    const terminal = this.store.terminal;
    const code = this.appStore.terminalCode;

    if (terminal && !terminal.deviceKey) {
      // Activated before device binding: terminal sign-in can never succeed
      // (the backend requires deviceKey). A manager resets the activation and
      // this machine activates again.
      await this.store.clearTerminal();
      if (code) this.appStore.terminalCode = null;
      return { activated: false };
    }
    if (terminal && terminal.terminalCode && code !== terminal.terminalCode) {
      // The encrypted copy is authoritative.
      this.appStore.terminalCode = terminal.terminalCode;
      return { activated: true, terminal: toTerminalInfo(terminal) };
    }
    if (terminal && code) {
      return { activated: true, terminal: toTerminalInfo(terminal) };
    }
    if (terminal) {
      await this.store.clearTerminal();
    }
    if (code) {
      this.appStore.terminalCode = null;
    }
    return { activated: false };
  }

  /**
   * The stored terminal and its deviceKey, or a `not_activated` error unless
   * the terminal, its deviceKey and terminalCode are all present. Guards
   * sign-in and session restore. The key stays in the main process.
   */
  requireTerminal(): BoundTerminal {
    const terminal = this.store.terminal;
    if (!terminal?.deviceKey || !this.appStore.terminalCode) {
      throw new AppError(
        'not_activated',
        'This terminal has not been activated yet.',
      );
    }
    return { info: toTerminalInfo(terminal), deviceKey: terminal.deviceKey };
  }

  /** True when sign-in is allowed (terminal, deviceKey and code present). */
  isActivated(): boolean {
    return Boolean(
      this.store.terminal?.deviceKey && this.appStore.terminalCode,
    );
  }
  /**
   * Activates the terminal with the emailed code. A manager (or owner) with
   * `terminal:activate` at the branch authorises it; their short-lived
   * session is revoked straight after, and their credentials are never stored.
   */
  async activate(input: ActivateTerminalInput): Promise<TerminalInfo> {
    const manager = await managerLogin(
      this.client,
      input.managerEmail,
      input.managerPassword,
    ).catch((error: unknown) => {
      throw rethrowAs(error, 'manager_login');
    });

    try {
      const activated = await activateTerminal(this.client, {
        businessId: input.businessId,
        branchId: input.branchId,
        terminalCode: input.terminalCode.toUpperCase(),
        accessToken: manager.accessToken,
      }).catch((error: unknown) => {
        throw rethrowAs(error, 'activate');
      });

      if (activated.status !== 'active') {
        throw new AppError(
          'conflict',
          'This terminal is suspended or decommissioned and cannot be activated. Contact your store administrator to issue a new terminal.',
          409,
        );
      }

      const terminalCode = input.terminalCode.toUpperCase();
      const terminal: TerminalInfo = {
        id: activated.id,
        name: activated.name,
        businessId: input.businessId,
        branchId: input.branchId,
        activatedAt: new Date().toISOString(),
      };
      // deviceKey is returned once; it goes only into the encrypted store.
      await this.store.setTerminal({
        ...terminal,
        terminalCode,
        deviceKey: activated.deviceKey,
      });
      this.appStore.terminalCode = terminalCode;
      return terminal;
    } finally {
      if (manager.refreshToken) {
        await logout(this.client, 'web', manager.refreshToken);
      }
    }
  }
}

/** The renderer-facing shape (the stored code stays in the main process). */
function toTerminalInfo(terminal: StoredTerminal): TerminalInfo {
  return {
    id: terminal.id,
    name: terminal.name,
    businessId: terminal.businessId,
    branchId: terminal.branchId,
    activatedAt: terminal.activatedAt,
  };
}

export const ALREADY_ACTIVATED_MESSAGE =
  'This terminal is already activated on another machine. Ask a manager to reset its activation.';

type Step = 'manager_login' | 'activate';

/** Maps backend failures of each step to the messages shown on the activation card. */
function rethrowAs(error: unknown, step: Step): unknown {
  if (!(error instanceof BackendError)) return error;
  const { status } = error;

  if (step === 'manager_login') {
    if (error.code === 'unauthorized' || error.code === 'validation') {
      return new AppError(
        'unauthorized',
        'The authorizing manager email or password was not accepted.',
        status,
      );
    }
    return error;
  }

  switch (error.code) {
    case 'not_found':
      return new AppError(
        'not_found',
        'No inactive terminal matched those details. Verify the emailed code, Business ID, and Branch ID, then try again.',
        status,
      );
    case 'conflict':
      // Two 409s (contract): "Terminal is already activated on another device"
      // and "Terminal cannot be activated" (revoked). Only the body tells them apart.
      return new AppError(
        'conflict',
        /already activated/i.test(error.backendMessage ?? '')
          ? ALREADY_ACTIVATED_MESSAGE
          : 'This terminal is suspended or decommissioned and cannot be activated. Contact your store administrator to issue a new terminal.',
        status,
      );
    case 'forbidden':
      return new AppError(
        'forbidden',
        'The authorizing account is not allowed to activate terminals at this branch.',
        status,
      );
    case 'validation':
      return new AppError(
        'validation',
        'The Business ID, Branch ID, or code was not accepted. Check them and try again.',
        status,
      );
    default:
      return error;
  }
}
