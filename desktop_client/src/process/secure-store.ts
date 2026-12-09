import { app, safeStorage } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

/*
 * Encrypted on-disk state: the activated terminal and, when the operator chose
 * "Remember me", the refresh token of their session. The file is encrypted with
 * Electron safeStorage (DPAPI on Windows, Keychain on macOS, libsecret/kwallet on
 * Linux). Access tokens are never written to disk.
 *
 * When OS-backed encryption is unavailable (or Linux falls back to the
 * plain-text backend) nothing is persisted: the store keeps state in memory
 * only and the terminal must be activated again on the next launch.
 */

const terminalSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  businessId: z.string().min(1),
  branchId: z.string().min(1),
  activatedAt: z.string(),
  /**
   * Activation code, kept here too so a lost app-state file can be repaired.
   * Optional because terminals activated before it existed don't have it.
   */
  terminalCode: z.string().min(1).max(64).optional(),
  /**
   * Device-binding secret from activation, sent on every terminal sign-in.
   * Optional only so older records still parse; a terminal without it is
   * treated as not activated (TerminalService.getState).
   */
  deviceKey: z.string().min(1).optional(),
});

const rememberedSessionSchema = z.object({
  refreshToken: z.string().min(1),
  user: z.object({ id: z.string(), email: z.string(), name: z.string() }),
  role: z.string().nullable(),
  isOwner: z.boolean(),
  permissions: z.array(z.string()),
});

const storeSchema = z.object({
  version: z.literal(1),
  terminal: terminalSchema.nullable(),
  session: rememberedSessionSchema.nullable(),
});

export type StoredTerminal = z.infer<typeof terminalSchema>;
export type RememberedSession = z.infer<typeof rememberedSessionSchema>;
type StoreData = z.infer<typeof storeSchema>;

const EMPTY: StoreData = { version: 1, terminal: null, session: null };

export class SecureStore {
  private data: StoreData = EMPTY;
  private persistent = false;
  private writeChain: Promise<void> = Promise.resolve();

  private constructor(private readonly filePath: string) {}

  /** Must be called after `app` is ready. */
  static async open(): Promise<SecureStore> {
    const store = new SecureStore(
      path.join(app.getPath('userData'), 'fortis-secure-store.bin'),
    );
    await store.load();
    return store;
  }

  get isPersistent(): boolean {
    return this.persistent;
  }

  get terminal(): StoredTerminal | null {
    return this.data.terminal;
  }

  get rememberedSession(): RememberedSession | null {
    return this.data.session;
  }

  async setTerminal(terminal: StoredTerminal): Promise<void> {
    // A new terminal identity invalidates any session bound to the old one.
    await this.update({ terminal, session: null });
  }

  /** Forgets the terminal (incl. its deviceKey) and any session bound to it. */
  async clearTerminal(): Promise<void> {
    await this.update({ terminal: null, session: null });
  }

  async setRememberedSession(session: RememberedSession | null): Promise<void> {
    await this.update({ session });
  }

  private async update(patch: Partial<Omit<StoreData, 'version'>>) {
    this.data = { ...this.data, ...patch };
    await this.flush();
  }

  private async load(): Promise<void> {
    this.persistent = await this.encryptionIsTrustworthy();
    if (!this.persistent) {
      console.warn(
        '[secure-store] OS encryption unavailable; credentials are kept in memory only.',
      );
      return;
    }

    let encrypted: Buffer;
    try {
      encrypted = await fs.readFile(this.filePath);
    } catch {
      return; // First launch: nothing stored yet.
    }

    try {
      const { result, shouldReEncrypt } =
        await safeStorage.decryptStringAsync(encrypted);
      const parsed = storeSchema.safeParse(JSON.parse(result));
      if (!parsed.success) throw new Error('unexpected store shape');
      this.data = parsed.data;
      if (shouldReEncrypt) await this.flush();
    } catch (error) {
      console.warn(
        '[secure-store] Stored credentials could not be read and were discarded.',
        error instanceof Error ? error.message : '',
      );
      this.data = EMPTY;
      await fs.rm(this.filePath, { force: true });
    }
  }

  private async encryptionIsTrustworthy(): Promise<boolean> {
    try {
      if (!(await safeStorage.isAsyncEncryptionAvailable())) return false;
      if (
        process.platform === 'linux' &&
        safeStorage.getSelectedStorageBackend() === 'basic_text'
      ) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  /** Serialises writes and replaces the file atomically. */
  private flush(): Promise<void> {
    if (!this.persistent) return Promise.resolve();
    const snapshot = JSON.stringify(this.data);
    this.writeChain = this.writeChain
      .catch(() => undefined)
      .then(async () => {
        const encrypted = await safeStorage.encryptStringAsync(snapshot);
        const tmp = `${this.filePath}.tmp`;
        await fs.mkdir(path.dirname(this.filePath), { recursive: true });
        await fs.writeFile(tmp, encrypted, { mode: 0o600 });
        await fs.rename(tmp, this.filePath);
      });
    return this.writeChain;
  }
}
