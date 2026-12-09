import { vi } from 'vitest';
import {
  BackendClient,
  type BackendRequest,
  type BackendResponse,
} from '../backend/backend-client';
import type { RememberedSession, StoredTerminal } from '../secure-store';
import {
  SessionService,
  type SessionSecureStore,
} from '../services/session-service';
import {
  TerminalService,
  type TerminalCodeStore,
  type TerminalSecureStore,
} from '../services/terminal-service';

/*
 * Shared fakes for main-process unit tests (plain Node, no Electron).
 * All secrets here are placeholders.
 */

/** 43-char base64url placeholder in the backend's deviceKey format. */
export const DEVICE_KEY = 'A'.repeat(40) + '_-0';

export const TERMINAL_INFO = {
  id: 'd444212d-33cb-4819-899d-207668eeadd2',
  name: 'Counter 1',
  businessId: '4f3cf177-8fd3-4434-ae00-1c27f006a703',
  branchId: '7b59bc33-1b69-4bd0-ac67-44c29b5090cd',
  activatedAt: '2026-12-08T00:00:00.000Z',
};

/** A fully bound terminal as stored after activation. */
export const TERMINAL: StoredTerminal = {
  ...TERMINAL_INFO,
  terminalCode: 'POS-0001',
  deviceKey: DEVICE_KEY,
};

export const SESSION: RememberedSession = {
  refreshToken: 'refresh-placeholder',
  user: { id: 'u1', email: 'cashier@example.com', name: 'Cashier' },
  role: 'Cashier',
  isOwner: false,
  permissions: [],
};

/**
 * In-memory stand-in for SecureStore. A memory-only (non-persistent) store is
 * the same thing on the next launch: a fresh instance with nothing in it.
 */
export class FakeSecureStore
  implements TerminalSecureStore, SessionSecureStore
{
  terminal: StoredTerminal | null;
  rememberedSession: RememberedSession | null;

  constructor(
    terminal: StoredTerminal | null = null,
    session: RememberedSession | null = null,
  ) {
    this.terminal = terminal;
    this.rememberedSession = session;
  }

  async setTerminal(terminal: StoredTerminal): Promise<void> {
    this.terminal = terminal;
    this.rememberedSession = null;
  }

  async clearTerminal(): Promise<void> {
    this.terminal = null;
    this.rememberedSession = null;
  }

  async setRememberedSession(session: RememberedSession | null): Promise<void> {
    this.rememberedSession = session;
  }
}

export class FakeAppStore implements TerminalCodeStore {
  initialLoad = false;
  constructor(public terminalCode: string | null = null) {}
}

export function response(
  status: number,
  body: unknown = null,
): BackendResponse {
  return { status, body, headers: new Headers() };
}

/**
 * Wires the real services to fakes. `routes` answers requests by
 * "METHOD path"; anything unrouted fails the test loudly with a 599.
 */
export function setup(
  store: FakeSecureStore,
  appStore: FakeAppStore,
  routes: Record<string, (request: BackendRequest) => BackendResponse> = {},
) {
  const client = new BackendClient('http://localhost:0/api/v1');
  const send = vi.spyOn(client, 'send').mockImplementation(async (request) => {
    const route = routes[`${request.method} ${request.path}`];
    return route ? route(request) : response(599);
  });
  const terminals = new TerminalService(client, store, appStore);
  const sessions = new SessionService(client, store, terminals, appStore);
  return { send, terminals, sessions };
}
