import { describe, expect, it } from 'vitest';
import type { ActivateTerminalInput, SignInInput } from '@shared/ipc';
import type { BackendRequest } from '../backend/backend-client';
import {
  DEVICE_KEY,
  FakeAppStore,
  FakeSecureStore,
  SESSION,
  TERMINAL,
  TERMINAL_INFO,
  response,
  setup,
} from '../test/fakes';
import { ALREADY_ACTIVATED_MESSAGE } from './terminal-service';

const ACTIVATE_PATH = `/businesses/${TERMINAL_INFO.businessId}/branches/${TERMINAL_INFO.branchId}/terminals/activate`;

const activation: ActivateTerminalInput = {
  terminalCode: 'pos-0001',
  businessId: TERMINAL_INFO.businessId,
  branchId: TERMINAL_INFO.branchId,
  managerEmail: 'manager@example.com',
  managerPassword: 'placeholder-password',
};

const signInInput: SignInInput = {
  email: 'cashier@example.com',
  password: 'placeholder-password',
  remember: false,
};

const loginBody = {
  accessToken: 'access-placeholder',
  refreshToken: 'refresh-placeholder',
  user: SESSION.user,
  memberships: [],
  effectivePermissions: [],
};

/** Manager web sign-in used by activation. */
const managerLogin = (request: BackendRequest) =>
  request.clientType === 'web'
    ? response(200, { ...loginBody, refreshToken: undefined })
    : response(599);

describe('activation stores the deviceKey', () => {
  it('keeps the one-time deviceKey in the secure store only', async () => {
    const store = new FakeSecureStore();
    const appStore = new FakeAppStore();
    const { terminals } = setup(store, appStore, {
      'POST /authentication/login': managerLogin,
      [`POST ${ACTIVATE_PATH}`]: () =>
        response(200, {
          id: TERMINAL_INFO.id,
          name: TERMINAL_INFO.name,
          terminalCode: 'POS-0001',
          status: 'active',
          deviceKey: DEVICE_KEY,
        }),
    });

    const result = await terminals.activate(activation);

    expect(store.terminal?.deviceKey).toBe(DEVICE_KEY);
    expect(store.terminal?.terminalCode).toBe('POS-0001');
    expect(appStore.terminalCode).toBe('POS-0001');
    // Neither the IPC result nor the plain-JSON app state carries the key.
    expect(JSON.stringify(result)).not.toContain(DEVICE_KEY);
    expect(JSON.stringify(appStore)).not.toContain(DEVICE_KEY);
  });

  it('rejects an activation response without a valid deviceKey and stores nothing', async () => {
    const store = new FakeSecureStore();
    const appStore = new FakeAppStore();
    const { terminals } = setup(store, appStore, {
      'POST /authentication/login': managerLogin,
      [`POST ${ACTIVATE_PATH}`]: () =>
        response(200, {
          id: TERMINAL_INFO.id,
          name: TERMINAL_INFO.name,
          status: 'active',
        }),
    });

    await expect(terminals.activate(activation)).rejects.toMatchObject({
      code: 'server',
    });
    expect(store.terminal).toBeNull();
    expect(appStore.terminalCode).toBeNull();
  });

  it.each([
    [
      'Terminal is already activated on another device',
      ALREADY_ACTIVATED_MESSAGE,
    ],
    [
      'Terminal cannot be activated',
      'This terminal is suspended or decommissioned and cannot be activated. Contact your store administrator to issue a new terminal.',
    ],
  ])('maps 409 "%s" to its banner message', async (backendMessage, shown) => {
    const store = new FakeSecureStore();
    const { terminals } = setup(store, new FakeAppStore(), {
      'POST /authentication/login': managerLogin,
      [`POST ${ACTIVATE_PATH}`]: () =>
        response(409, { statusCode: 409, message: backendMessage }),
    });

    await expect(terminals.activate(activation)).rejects.toMatchObject({
      code: 'conflict',
      status: 409,
      message: shown,
    });
    expect(store.terminal).toBeNull();
  });
});

describe('terminal sign-in sends the deviceKey', () => {
  it('puts terminalId and deviceKey in the terminal-login body', async () => {
    const requests: BackendRequest[] = [];
    const { sessions } = setup(
      new FakeSecureStore(TERMINAL),
      new FakeAppStore('POS-0001'),
      {
        'POST /authentication/terminal-login': (request) => {
          requests.push(request);
          return response(200, loginBody);
        },
      },
    );

    await sessions.signIn(signInInput);

    expect(requests).toHaveLength(1);
    expect(requests[0]?.body).toEqual({
      ...signInInput,
      terminalId: TERMINAL.id,
      deviceKey: DEVICE_KEY,
    });
    expect(requests[0]?.terminalId).toBe(TERMINAL.id);
  });

  it('falls back to /authentication/login with the X-Device-Key header on 404', async () => {
    const fallback: BackendRequest[] = [];
    const { sessions } = setup(
      new FakeSecureStore(TERMINAL),
      new FakeAppStore('POS-0001'),
      {
        'POST /authentication/terminal-login': () => response(404),
        'POST /authentication/login': (request) => {
          fallback.push(request);
          return response(200, loginBody);
        },
      },
    );

    await sessions.signIn(signInInput);

    expect(fallback[0]?.headers).toEqual({ 'X-Device-Key': DEVICE_KEY });
    expect(fallback[0]?.terminalId).toBe(TERMINAL.id);
    expect(fallback[0]?.body).toEqual(signInInput);
  });
});

describe('generic 401 from terminal-login', () => {
  it('reports unauthorized and keeps the terminal, code and deviceKey', async () => {
    // The contract uses one 401 for wrong passwords AND a reset/replaced
    // device binding, so the client must not wipe the terminal on it.
    const store = new FakeSecureStore(TERMINAL, SESSION);
    const appStore = new FakeAppStore('POS-0001');
    const { sessions } = setup(store, appStore, {
      'POST /authentication/terminal-login': () =>
        response(401, { statusCode: 401, message: 'Invalid credentials' }),
      'POST /authentication/logout': () => response(204),
    });

    await expect(sessions.signIn(signInInput)).rejects.toMatchObject({
      code: 'unauthorized',
    });
    expect(store.terminal).toEqual(TERMINAL);
    expect(appStore.terminalCode).toBe('POS-0001');
  });
});
