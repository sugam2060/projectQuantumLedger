import { create } from 'zustand';
import type { MeCheck } from '@shared/ipc';

/**
 * Effective permissions of the signed-in operator, from
 * `GET /authentication/me` (via `window.fortis.session.checkMe`).
 * In memory only: never persisted; cleared on sign-out.
 */
type PermissionsState = {
  permissions: string[];
  roleTemplate: string | null;
  roleTemplateVersion: string | null;
  isOwner: boolean;
  /** ISO time of the last full permission load, or null before the first one. */
  loadedAt: string | null;
  /** Applies a /me result; keeps the cached list when it was a light check. */
  applyMe: (me: MeCheck) => void;
  clear: () => void;
  can: (permission: string) => boolean;
};

const EMPTY = {
  permissions: [],
  roleTemplate: null,
  roleTemplateVersion: null,
  isOwner: false,
  loadedAt: null,
} satisfies Partial<PermissionsState>;

export const usePermissionsStore = create<PermissionsState>()((set, get) => ({
  ...EMPTY,
  applyMe: (me) =>
    set((state) => ({
      roleTemplate: me.roleTemplate,
      roleTemplateVersion: me.roleTemplateVersion,
      isOwner: me.isOwner,
      ...(me.effectivePermissions
        ? { permissions: me.effectivePermissions, loadedAt: me.checkedAt }
        : { permissions: state.permissions, loadedAt: state.loadedAt }),
    })),
  clear: () => set(EMPTY),
  // Owners bypass endpoint role mappings and get an empty permission list.
  can: (permission) => get().isOwner || get().permissions.includes(permission),
}));
