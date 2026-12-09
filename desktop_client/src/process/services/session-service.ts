import type {
  MeCheck,
  SessionInfo,
  SignInInput,
  TerminalInfo,
} from '@shared/ipc';
import type { z } from 'zod';
import {
  logout,
  refreshSession,
  terminalLogin,
  type LoginResponse,
  type Membership,
} from '../backend/auth-api';
import {
  BackendError,
  codeForStatus,
  type BackendClient,
  type BackendRequest,
  type BackendResponse,
} from '../backend/backend-client';
import { meRequest, meResponseSchema } from '../backend/me-api';
import { AppError } from '../errors';
import type { SecureStore } from '../secure-store';
import type { AppStore } from '../store/app-store';
import type { TerminalService } from './terminal-service';

/** The parts of SecureStore this service uses (lets tests pass a fake). */
export type SessionSecureStore = Pick<
  SecureStore,
  'terminal' | 'rememberedSession' | 'setRememberedSession'
>;

type ActiveSession = {
  accessToken: string;
  /** Null when the backend issued no refresh token. */
  refreshToken: string | null;
  info: SessionInfo;
};

/**
 * Operator session for this terminal. Tokens live only here, in the main
 * process. With "Remember me" the refresh token is also kept in the encrypted
 * store so the next launch can resume; the access token is never persisted.
 */
export class SessionService {
  private session: ActiveSession | null = null;
  private refreshInFlight: Promise<ActiveSession | null> | null = null;
  private meInFlight: Promise<MeCheck> | null = null;
  /** role_template_version of the last full permission load; undefined = none yet. */
  private loadedRoleVersion: string | null | undefined = undefined;
  /**
   * role_template_version from the last light /me. The backend takes it from
   * the access-token claim (it only changes when the token is reissued), while
   * a full load reads the database, so light checks compare with each other.
   */
  private lightRoleVersion: string | null | undefined = undefined;

  constructor(
    private readonly client: BackendClient,
    private readonly store: SessionSecureStore,
    private readonly terminals: Pick<
      TerminalService,
      'requireTerminal' | 'isActivated'
    >,
    private readonly appStore: Pick<AppStore, 'initialLoad'>,
  ) {}

  /** A new session needs a full permission load on its first /me. */
  private startPermissionCycle(): void {
    this.loadedRoleVersion = undefined;
    this.lightRoleVersion = undefined;
    this.appStore.initialLoad = true;
  }

  /** Current session, or a remembered one resumed with a token refresh. */
  async restore(): Promise<SessionInfo | null> {
    if (this.session) return this.session.info;
    const remembered = this.store.rememberedSession;
    // No session without a full terminal identity (terminal + terminalCode).
    if (!this.terminals.isActivated() || !remembered) return null;
    // Refresh needs no deviceKey: the session is already bound to the device.
    const terminal = this.terminals.requireTerminal().info;

    this.session = {
      accessToken: '',
      refreshToken: remembered.refreshToken,
      info: {
        user: remembered.user,
        role: remembered.role,
        isOwner: remembered.isOwner,
        permissions: remembered.permissions,
        remember: true,
        terminal,
      },
    };
    try {
      const refreshed = await this.refresh();
      if (refreshed) this.startPermissionCycle();
      return refreshed?.info ?? null;
    } catch (error) {
      // Offline: keep the remembered token for the next attempt, but ask the
      // operator to sign in now.
      this.session = null;
      if (error instanceof BackendError && error.code === 'network') {
        return null;
      }
      throw error;
    }
  }

  async signIn(input: SignInInput): Promise<SessionInfo> {
    // Throws `not_activated` unless both the terminal and terminalCode exist,
    // before any backend call.
    const { info: terminal, deviceKey } = this.terminals.requireTerminal();
    await this.signOut();

    let response: LoginResponse;
    try {
      response = await terminalLogin(
        this.client,
        { terminalId: terminal.id, deviceKey },
        input,
      );
    } catch (error) {
      if (
        error instanceof BackendError &&
        (error.code === 'unauthorized' || error.code === 'validation')
      ) {
        // The backend uses one generic 401 for bad credentials AND for a
        // reset/replaced device binding, so local state is never cleared here.
        throw new AppError(
          'unauthorized',
          'Email or password is incorrect, or this account cannot use this terminal. If a manager reset this terminal’s activation, it must be activated again.',
          error.status,
        );
      }
      throw error;
    }

    const membership = pickMembership(response.memberships, terminal);
    const info: SessionInfo = {
      user: response.user,
      role: membership?.role ?? null,
      isOwner: membership?.isOwner ?? false,
      permissions: response.effectivePermissions,
      remember: input.remember,
      terminal,
    };
    this.session = {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken ?? null,
      info,
    };
    await this.persist();
    this.startPermissionCycle();
    return info;
  }

  async signOut(): Promise<void> {
    const current = this.session;
    const terminal = this.store.terminal;
    const refreshToken =
      current?.refreshToken ?? this.store.rememberedSession?.refreshToken;
    this.session = null;
    this.loadedRoleVersion = undefined;
    this.lightRoleVersion = undefined;
    this.appStore.initialLoad = false;
    if (this.store.rememberedSession) {
      await this.store.setRememberedSession(null);
    }
    if (refreshToken) {
      await logout(this.client, 'desktop', refreshToken, terminal?.id);
    }
  }

  /**
   * Sends an authenticated request for the signed-in operator. On a 401 it
   * refreshes once (single-flight, as the backend requires) and retries.
   * Billing and inventory calls will go through here.
   */
  async authorizedRequest(
    request: Omit<BackendRequest, 'accessToken' | 'terminalId' | 'clientType'>,
  ): Promise<BackendResponse> {
    const current = this.session;
    if (!current) throw new AppError('unauthorized', 'Sign in to continue.');
    const terminalId = current.info.terminal.id;

    const first = await this.client.send({
      ...request,
      clientType: 'desktop',
      terminalId,
      accessToken: current.accessToken,
    });
    if (first.status !== 401) return first;

    const refreshed = await this.refresh();
    if (!refreshed) {
      throw new AppError(
        'unauthorized',
        'Your session has ended. Sign in again.',
      );
    }
    return this.client.send({
      ...request,
      clientType: 'desktop',
      terminalId,
      accessToken: refreshed.accessToken,
    });
  }

  /**
   * GET /authentication/me with `x-initial-load` driven by the app store:
   * - `initialLoad` true (first /me after sign-in or restore): full load with
   *   effective permissions, then `initialLoad` goes back to false.
   * - otherwise a light check (`false`); if `role_template_version` differs
   *   from the last full load, refetch once with `true`.
   * Concurrent callers share one request.
   */
  checkMe(): Promise<MeCheck> {
    this.meInFlight ??= this.doCheckMe().finally(() => {
      this.meInFlight = null;
    });
    return this.meInFlight;
  }

  private async doCheckMe(): Promise<MeCheck> {
    const full =
      this.appStore.initialLoad || this.loadedRoleVersion === undefined;
    let me = await this.authorizedJson(meRequest(full), meResponseSchema);

    if (!full) {
      const previous =
        this.lightRoleVersion === undefined
          ? this.loadedRoleVersion
          : this.lightRoleVersion;
      this.lightRoleVersion = me.role_template_version;
      if (me.role_template_version !== previous) {
        this.appStore.initialLoad = true;
        me = await this.authorizedJson(meRequest(true), meResponseSchema);
      }
    }

    const permissions = me.effectivePermissions ?? null;
    if (permissions) {
      this.loadedRoleVersion = me.role_template_version;
      this.appStore.initialLoad = false;
      if (this.session) {
        this.session.info = { ...this.session.info, permissions };
      }
    }

    return {
      user: me.user,
      isOwner: me.is_owner,
      roleTemplate: me.role_template,
      roleTemplateVersion: me.role_template_version,
      effectivePermissions: permissions,
      checkedAt: new Date().toISOString(),
    };
  }

  /** authorizedRequest plus a 2xx check and zod validation of the body. */
  private async authorizedJson<Schema extends z.ZodType>(
    request: Omit<BackendRequest, 'accessToken' | 'terminalId' | 'clientType'>,
    schema: Schema,
  ): Promise<z.output<Schema>> {
    const response = await this.authorizedRequest(request);
    if (response.status < 200 || response.status >= 300) {
      throw new BackendError(
        codeForStatus(response.status),
        response.status,
        null,
      );
    }
    const parsed = schema.safeParse(response.body);
    if (!parsed.success) {
      console.error(`[backend] Unexpected response shape from ${request.path}`);
      throw new BackendError('server', response.status, null);
    }
    return parsed.data;
  }

  /**
   * Rotates the refresh token. Concurrent callers share one request: two
   * parallel refreshes with the same token look like token theft to the
   * backend and revoke every session.
   */
  private refresh(): Promise<ActiveSession | null> {
    this.refreshInFlight ??= this.doRefresh().finally(() => {
      this.refreshInFlight = null;
    });
    return this.refreshInFlight;
  }

  private async doRefresh(): Promise<ActiveSession | null> {
    const current = this.session;
    if (!current?.refreshToken) {
      this.session = null;
      return null;
    }
    try {
      const response = await refreshSession(
        this.client,
        current.info.terminal.id,
        current.refreshToken,
      );
      this.session = {
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
        info: {
          ...current.info,
          user: response.user ?? current.info.user,
          permissions:
            response.effectivePermissions ?? current.info.permissions,
        },
      };
      await this.persist();
      return this.session;
    } catch (error) {
      if (error instanceof BackendError && error.code === 'unauthorized') {
        // Expired, revoked, or the terminal was revoked: start over.
        this.session = null;
        await this.store.setRememberedSession(null);
        return null;
      }
      throw error;
    }
  }

  private async persist(): Promise<void> {
    const current = this.session;
    if (!current?.info.remember || !current.refreshToken) {
      if (this.store.rememberedSession) {
        await this.store.setRememberedSession(null);
      }
      return;
    }
    await this.store.setRememberedSession({
      refreshToken: current.refreshToken,
      user: current.info.user,
      role: current.info.role,
      isOwner: current.info.isOwner,
      permissions: current.info.permissions,
    });
  }
}

/** The membership that covers this terminal's branch. */
function pickMembership(
  memberships: Membership[],
  terminal: TerminalInfo,
): Membership | undefined {
  const inBusiness = memberships.filter(
    (item) => item.businessId === terminal.businessId,
  );
  return (
    inBusiness.find((item) => item.branchId === terminal.branchId) ??
    inBusiness.find((item) => item.isOwner || item.branchId === null) ??
    inBusiness[0]
  );
}
