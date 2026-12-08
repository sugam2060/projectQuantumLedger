import type { PermissionInfo } from "@/types/shared/api";

export type MatrixRow = {
  resource: string;
  label: string;
  /** action -> catalogue entry; missing actions are not defined for the resource. */
  cells: Map<string, PermissionInfo>;
};

export type Matrix = { actions: string[]; rows: MatrixRow[] };

const ACTION_ORDER = ["read", "create", "update", "delete", "invite", "activate", "revoke", "end", "manage"];

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Turns the flat `resource:action` catalogue into a resource x action grid. */
export function buildMatrix(catalogue: PermissionInfo[]): Matrix {
  const rows = new Map<string, MatrixRow>();
  const actions = new Set<string>();

  for (const entry of catalogue) {
    const [resource, action] = entry.key.split(":");
    if (!resource || !action) continue;
    actions.add(action);
    const row = rows.get(resource) ?? { resource, label: capitalize(resource), cells: new Map() };
    row.cells.set(action, entry);
    rows.set(resource, row);
  }

  const known = ACTION_ORDER.filter((action) => actions.has(action));
  const extra = [...actions].filter((action) => !ACTION_ORDER.includes(action)).sort();
  return { actions: [...known, ...extra], rows: [...rows.values()] };
}
