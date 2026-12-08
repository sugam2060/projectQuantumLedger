import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEVICE_KEY, SESSION, TERMINAL } from './test/fakes';

/*
 * The real SecureStore against a fake `electron`: safeStorage "encrypts" by
 * base64-wrapping, so the test can read back what would be written to disk.
 */
const electron = vi.hoisted(() => ({
  userData: '',
  encryptionAvailable: true,
}));

vi.mock('electron', () => ({
  app: { getPath: () => electron.userData },
  safeStorage: {
    isAsyncEncryptionAvailable: async () => electron.encryptionAvailable,
    getSelectedStorageBackend: () => 'gnome_libsecret',
    encryptStringAsync: async (text: string) =>
      Buffer.from(Buffer.from(text).toString('base64')),
    decryptStringAsync: async (data: Buffer) => ({
      result: Buffer.from(data.toString(), 'base64').toString(),
      shouldReEncrypt: false,
    }),
  },
}));

const { SecureStore } = await import('./secure-store');

const storeFile = () => path.join(electron.userData, 'fortis-secure-store.bin');
const decryptedFile = async () =>
  Buffer.from((await readFile(storeFile())).toString(), 'base64').toString();

beforeEach(async () => {
  electron.userData = await mkdtemp(path.join(tmpdir(), 'fortis-store-'));
  electron.encryptionAvailable = true;
});

afterEach(async () => {
  await rm(electron.userData, { recursive: true, force: true });
});

describe('SecureStore deviceKey', () => {
  it('persists the deviceKey only inside the encrypted file and reloads it', async () => {
    const store = await SecureStore.open();
    await store.setTerminal(TERMINAL);

    const raw = await readFile(storeFile(), 'utf8');
    expect(raw).not.toContain(DEVICE_KEY); // not plain text on disk
    expect(await decryptedFile()).toContain(DEVICE_KEY);

    const reopened = await SecureStore.open();
    expect(reopened.terminal?.deviceKey).toBe(DEVICE_KEY);
  });

  it('clearTerminal removes the terminal, deviceKey and remembered session', async () => {
    const store = await SecureStore.open();
    await store.setTerminal(TERMINAL);
    await store.setRememberedSession(SESSION);

    await store.clearTerminal();

    expect(store.terminal).toBeNull();
    expect(store.rememberedSession).toBeNull();
    expect(await decryptedFile()).not.toContain(DEVICE_KEY);
    expect((await SecureStore.open()).terminal).toBeNull();
  });

  it('writes nothing when OS encryption is unavailable', async () => {
    electron.encryptionAvailable = false;
    const store = await SecureStore.open();
    await store.setTerminal(TERMINAL);

    expect(store.terminal?.deviceKey).toBe(DEVICE_KEY);
    await expect(readFile(storeFile())).rejects.toThrow();
  });
});
