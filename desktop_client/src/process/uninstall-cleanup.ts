import path from 'node:path';

/** Folder name of userData (`%APPDATA%\<productName>`); a deletion target must end with it. */
export const USER_DATA_FOLDER_NAME = 'Fortis POS';

/**
 * Squirrel.Windows launches the app with this flag on uninstall only. The
 * `--squirrel-updated`, `--squirrel-obsolete` and `--squirrel-install` flags
 * must never trigger a cleanup, or updates would wipe the activated terminal.
 */
export const SQUIRREL_UNINSTALL_ARG = '--squirrel-uninstall';

export type UninstallCleanupResult =
  | { status: 'skipped'; reason: 'not-uninstall' }
  | { status: 'refused'; reason: 'unsafe-path' }
  | { status: 'removed' }
  | { status: 'failed' };

export type RemoveDirectory = (
  target: string,
  options: {
    recursive: true;
    force: true;
    maxRetries: number;
    retryDelay: number;
  },
) => void;

export interface UninstallCleanupDeps {
  argv: readonly string[];
  userDataPath: string;
  homeDir: string;
  /** Synchronous so it completes before the Squirrel handler quits the app (e.g. `fs.rmSync`). */
  remove: RemoveDirectory;
}

export function isSquirrelUninstall(argv: readonly string[]): boolean {
  return argv.includes(SQUIRREL_UNINSTALL_ARG);
}

function isSamePath(a: string, b: string): boolean {
  const norm = (value: string) =>
    path
      .resolve(value)
      .replace(/[\\/]+$/, '')
      .toLowerCase();
  return norm(a) === norm(b);
}

/** True only for a non-root, non-home path whose last segment is the product folder. */
export function isSafeUserDataPath(
  userDataPath: string,
  homeDir: string,
): boolean {
  if (userDataPath.trim() === '') return false;
  const resolved = path.resolve(userDataPath);
  if (resolved === path.parse(resolved).root) return false;
  if (homeDir.trim() !== '' && isSamePath(resolved, homeDir)) return false;
  return path.basename(resolved) === USER_DATA_FOLDER_NAME;
}

/**
 * Deletes userData when (and only when) the app is being uninstalled.
 * Best-effort: never throws, and reports nothing but a status (no paths).
 */
export function cleanUpOnUninstall(
  deps: UninstallCleanupDeps,
): UninstallCleanupResult {
  if (!isSquirrelUninstall(deps.argv))
    return { status: 'skipped', reason: 'not-uninstall' };
  if (!isSafeUserDataPath(deps.userDataPath, deps.homeDir)) {
    return { status: 'refused', reason: 'unsafe-path' };
  }
  try {
    deps.remove(path.resolve(deps.userDataPath), {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200,
    });
    return { status: 'removed' };
  } catch {
    return { status: 'failed' };
  }
}
