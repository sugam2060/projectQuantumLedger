import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  cleanUpOnUninstall,
  isSafeUserDataPath,
  USER_DATA_FOLDER_NAME,
} from './uninstall-cleanup';

let tmp: string;
let userData: string;

const run = (flag: string[], target = userData) =>
  cleanUpOnUninstall({
    argv: ['app.exe', ...flag],
    userDataPath: target,
    homeDir: os.homedir(),
    remove: fs.rmSync,
  });

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fortis-uninstall-'));
  userData = path.join(tmp, USER_DATA_FOLDER_NAME);
  fs.mkdirSync(path.join(userData, 'Local Storage'), { recursive: true });
  fs.writeFileSync(path.join(userData, 'fortis-secure-store.bin'), 'x');
  fs.writeFileSync(path.join(userData, 'Local Storage', 'leveldb'), 'y');
});

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe('cleanUpOnUninstall', () => {
  it('deletes the userData folder and its files on --squirrel-uninstall', () => {
    expect(run(['--squirrel-uninstall', '1.0.0'])).toEqual({
      status: 'removed',
    });
    expect(fs.existsSync(userData)).toBe(false);
    expect(fs.existsSync(tmp)).toBe(true);
  });

  it.each([
    ['--squirrel-updated'],
    ['--squirrel-obsolete'],
    ['--squirrel-install'],
    [],
  ])('keeps userData for %s', (...flag) => {
    expect(run(flag)).toEqual({ status: 'skipped', reason: 'not-uninstall' });
    expect(fs.existsSync(path.join(userData, 'fortis-secure-store.bin'))).toBe(
      true,
    );
  });

  it('succeeds when the folder does not exist', () => {
    fs.rmSync(userData, { recursive: true });
    expect(run(['--squirrel-uninstall']).status).toBe('removed');
  });

  it('never throws when deletion fails', () => {
    const result = cleanUpOnUninstall({
      argv: ['--squirrel-uninstall'],
      userDataPath: userData,
      homeDir: os.homedir(),
      remove: () => {
        throw new Error('EBUSY');
      },
    });
    expect(result).toEqual({ status: 'failed' });
  });

  it('refuses unsafe paths and deletes nothing', () => {
    const wrongName = path.join(tmp, 'Other');
    fs.mkdirSync(wrongName);
    for (const target of [
      '',
      '   ',
      path.parse(tmp).root,
      os.homedir(),
      tmp,
      wrongName,
    ]) {
      expect(run(['--squirrel-uninstall'], target)).toEqual({
        status: 'refused',
        reason: 'unsafe-path',
      });
    }
    expect(fs.existsSync(wrongName)).toBe(true);
    expect(fs.existsSync(userData)).toBe(true);
  });
});

describe('isSafeUserDataPath', () => {
  it('requires the product folder name', () => {
    expect(isSafeUserDataPath(userData, os.homedir())).toBe(true);
    expect(
      isSafeUserDataPath(path.join(tmp, 'fortis pos x'), os.homedir()),
    ).toBe(false);
  });
});
