"use client";

import type { ReactNode } from "react";
import { buildMatrix } from "@/lib/permission-matrix";
import type { PermissionInfo } from "@/types/shared/api";

type PermissionMatrixProps = {
  catalogue: PermissionInfo[];
  /** Renders the control for one permission. Cells a resource does not define render as an empty mark. */
  renderCell: (permission: PermissionInfo) => ReactNode;
  /** Optional per-resource control (for example "select all"). */
  renderRowAction?: (resource: string, permissions: PermissionInfo[]) => ReactNode;
  caption: string;
};

/**
 * Resource x action grid for the permission catalogue. One layout serves both the role editor
 * (checkboxes) and the member override view (allow / deny / inherit).
 */
export function PermissionMatrix({ catalogue, renderCell, renderRowAction, caption }: PermissionMatrixProps) {
  const { actions, rows } = buildMatrix(catalogue);

  return (
    <div className="overflow-x-auto rounded-md border border-light-outline-variant">
      <table className="w-full min-w-[640px] border-collapse font-body text-body-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="bg-light-surface-container-low text-left">
            <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface">Resource</th>
            {actions.map((action) => (
              <th key={action} scope="col" className="px-gutter-sm py-gutter-sm text-center font-label text-label-md capitalize text-light-on-surface-variant">
                {action}
              </th>
            ))}
            {renderRowAction ? <th scope="col" className="px-gutter-sm py-gutter-sm text-right font-label text-label-md text-light-on-surface-variant">All</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.resource} className="border-t border-light-outline-variant">
              <th scope="row" className="px-gutter-md py-gutter-sm text-left font-label text-label-md text-light-on-surface">{row.label}</th>
              {actions.map((action) => {
                const permission = row.cells.get(action);
                return (
                  <td key={action} className="px-gutter-sm py-gutter-sm text-center">
                    {permission ? renderCell(permission) : <span aria-hidden="true" className="text-light-outline">–</span>}
                  </td>
                );
              })}
              {renderRowAction ? <td className="px-gutter-sm py-gutter-sm text-right">{renderRowAction(row.resource, [...row.cells.values()])}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
