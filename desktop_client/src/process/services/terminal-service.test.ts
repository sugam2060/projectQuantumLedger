import { describe, expect, it } from 'vitest';
import type { SignInInput } from '@shared/ipc';
import { AppError } from '../errors';
import {
  FakeAppStore,
  FakeSecureStore,
  SESSION,
  TERMINAL,
  TERMINAL_INFO,
  setup,
} from '../test/fakes';

describe('TerminalService.getState', () => {
  it('is activated when the terminal (with deviceKey) and terminalCode are present', async () => {
    const store = new FakeSecureStore(TERMINAL, SESSION);
    const appStore = new FakeAppStore('POS-0001');
    const { terminals } = setup(store, appStore);

    await expect(terminals.getState()).resolves.toEqual({
      activated: true,
      terminal: TERMINAL_INFO,
    });
    expect(store.rememberedSession).toEqual(SESSION);
  });

  it('never exposes the stored code or deviceKey to the renderer', async () => {
    const { terminals } = setup(
      new FakeSecureStore(TERMINAL),
      new FakeAppStore('POS-0001'),
    );

    const state = await terminals.getState();
    expect(state).toEqual({ activated: true, terminal: TERMINAL_INFO });
    expect(JSON.stringify(state)).not.toContain(TERMINAL.deviceKey);
  });

  it('recovers a missing terminalCode from the stored terminal', async () => {
    const store = new FakeSecureStore(TERMINAL, SESSION);
    const appStore = new FakeAppStore(null);
    const { terminals } = setup(store, appStore);

    const state = await terminals.getState();
    expect(state.activated).toBe(true);
    expect(appStore.terminalCode).toBe('POS-0001');
    expect(store.rememberedSession).toEqual(SESSION);
  });

  it('clears the terminal, deviceKey and remembered session when the code is missing and cannot be recovered', async () => {
    const store = new FakeSecureStore(
      { ...TERMINAL, terminalCode: undefined },
      SESSION,
    );
    const appStore = new FakeAppStore(null);
    const { terminals } = setup(store, appStore);

    await expect(terminals.getState()).resolves.toEqual({ activated: false });
    expect(store.terminal).toBeNull();
    expect(store.rememberedSession).toBeNull();
    expect(appStore.terminalCode).toBeNull();
  });

  it('clears a terminal activated before device binding (no deviceKey), and its code', async () => {
    const store = new FakeSecureStore(
      { ...TERMINAL, deviceKey: undefined },
      SESSION,
    );
    const appStore = new FakeAppStore('POS-0001');
    const { terminals } = setup(store, appStore);

    await expect(terminals.getState()).resolves.toEqual({ activated: false });
    expect(store.terminal).toBeNull();
    expect(store.rememberedSession).toBeNull();
    expect(appStore.terminalCode).toBeNull();
  });

  it('clears the code when the terminal is missing', async () => {
    const appStore = new FakeAppStore('POS-0001');
    const { terminals } = setup(new FakeSecureStore(null), appStore);

    await expect(terminals.getState()).resolves.toEqual({ activated: false });
    expect(appStore.terminalCode).toBeNull();
  });

  it('is not activated when neither is present', async () => {
    const appStore = new FakeAppStore(null);
    const { terminals } = setup(new FakeSecureStore(), appStore);

    await expect(terminals.getState()).resolves.toEqual({ activated: false });
    expect(appStore.terminalCode).toBeNull();
  });

  it('with a memory-only secure store, the next launch drops back to activation', async () => {
    const appStore = new FakeAppStore(null);
    const firstRun = new FakeSecureStore();
    await firstRun.setTerminal(TERMINAL);
    appStore.terminalCode = 'POS-0001';
    expect(
      (await setup(firstRun, appStore).terminals.getState()).activated,
    ).toBe(true);

    // Relaunch: the encrypted store kept nothing, the JSON app state kept the code.
    const { terminals } = setup(new FakeSecureStore(), appStore);
    await expect(terminals.getState()).resolves.toEqual({ activated: false });
    expect(appStore.terminalCode).toBeNull();
  });
});

describe('SessionService sign-in guard', () => {
  const input: SignInInput = {
    email: 'cashier@example.com',
    password: 'placeholder-password',
    remember: false,
  };

  it.each([
    ['terminalCode is missing', TERMINAL, null],
    ['the terminal is missing', null, 'POS-0001'],
    [
      'the deviceKey is missing',
      { ...TERMINAL, deviceKey: undefined },
      'POS-0001',
    ],
  ] as const)(
    'refuses with not_activated when %s, without calling the backend',
    async (_case, terminal, code) => {
      const { sessions, send } = setup(
        new FakeSecureStore(terminal),
        new FakeAppStore(code),
      );

      const attempt = sessions.signIn(input);
      await expect(attempt).rejects.toBeInstanceOf(AppError);
      await expect(attempt).rejects.toMatchObject({ code: 'not_activated' });
      expect(send).not.toHaveBeenCalled();
    },
  );

  it('does not restore a remembered session when terminalCode is missing', async () => {
    const { sessions, send } = setup(
      new FakeSecureStore(TERMINAL, SESSION),
      new FakeAppStore(null),
    );

    await expect(sessions.restore()).resolves.toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
});
