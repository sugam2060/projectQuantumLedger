import { app, ipcMain, type IpcMainInvokeEvent } from 'electron';
import type { z } from 'zod';
import { IPC_CHANNELS, type IpcChannel } from '@shared/ipc-channels';
import {
  activateTerminalInputSchema,
  passwordResetInputSchema,
  signInInputSchema,
  type AppInfo,
  type IpcResult,
} from '@shared/ipc';
import { requestPasswordReset } from './backend/auth-api';
import type { BackendClient } from './backend/backend-client';
import { isBackendReachable } from './backend/health-api';
import { AppError, toIpcError, type ErrorMessages } from './errors';
import { isTrustedAppUrl } from './security';
import type { SessionService } from './services/session-service';
import type { TerminalService } from './services/terminal-service';
import type { AppStore } from './store/app-store';

type Services = {
  client: BackendClient;
  terminals: TerminalService;
  sessions: SessionService;
  appStore: AppStore;
};

/** Only frames that show our own bundle may call privileged handlers. */
function assertTrustedSender(event: IpcMainInvokeEvent): void {
  const url = event.senderFrame?.url;
  if (!url || !isTrustedAppUrl(url)) {
    throw new AppError('forbidden', 'Untrusted IPC sender.');
  }
}

function handle<T>(
  channel: IpcChannel,
  run: () => Promise<T>,
  messages?: ErrorMessages,
): void;
function handle<T, Schema extends z.ZodType>(
  channel: IpcChannel,
  run: (input: z.output<Schema>) => Promise<T>,
  messages: ErrorMessages | undefined,
  schema: Schema,
): void;
function handle<T, Schema extends z.ZodType>(
  channel: IpcChannel,
  run: (input: z.output<Schema>) => Promise<T>,
  messages: ErrorMessages = {},
  schema?: Schema,
): void {
  ipcMain.handle(
    channel,
    async (event, payload: unknown): Promise<IpcResult<T>> => {
      try {
        assertTrustedSender(event);
        let input: z.output<Schema> | undefined;
        if (schema) {
          const parsed = schema.safeParse(payload);
          if (!parsed.success) {
            throw new AppError(
              'validation',
              parsed.error.issues[0]?.message ?? 'Invalid request.',
            );
          }
          input = parsed.data;
        }
        return { ok: true, data: await run(input as z.output<Schema>) };
      } catch (error) {
        return { ok: false, error: toIpcError(error, messages) };
      }
    },
  );
}

function currentPlatform(): AppInfo['platform'] {
  const { platform } = process;
  return platform === 'win32' || platform === 'darwin' || platform === 'linux'
    ? platform
    : 'other';
}

export function registerIpcHandlers({
  client,
  terminals,
  sessions,
  appStore,
}: Services): void {
  handle(IPC_CHANNELS.appGetInfo, async () => ({
    version: app.getVersion(),
    platform: currentPlatform(),
  }));

  handle(IPC_CHANNELS.appCheckConnectivity, async () => ({
    online: await isBackendReachable(client),
    checkedAt: new Date().toISOString(),
  }));

  handle(IPC_CHANNELS.appStateGet, async () => appStore.snapshot());

  handle(IPC_CHANNELS.terminalGetState, async () => terminals.getState());

  handle(
    IPC_CHANNELS.terminalActivate,
    (input) => terminals.activate(input),
    {},
    activateTerminalInputSchema,
  );

  handle(IPC_CHANNELS.sessionRestore, () => sessions.restore());

  handle(
    IPC_CHANNELS.sessionSignIn,
    (input) => sessions.signIn(input),
    {},
    signInInputSchema,
  );

  handle(IPC_CHANNELS.sessionSignOut, async () => {
    await sessions.signOut();
    return null;
  });

  handle(IPC_CHANNELS.sessionCheckMe, () => sessions.checkMe());

  handle(
    IPC_CHANNELS.passwordRequestReset,
    async (input) => {
      await requestPasswordReset(client, input.email);
      return {
        message:
          'If an account exists for this email, a reset link has been sent.',
      };
    },
    {},
    passwordResetInputSchema,
  );
}
