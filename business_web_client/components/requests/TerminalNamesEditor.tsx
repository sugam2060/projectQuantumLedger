"use client";

import type { ReactNode } from "react";
import { MdOutlineAdd, MdOutlineDeleteOutline } from "react-icons/md";
import { Button } from "@/components/ui/button";
import { MAX_TERMINAL_NAMES } from "@/types/requests/schemas";

type Props = {
  rows: { id: string }[];
  /** Renders the text field for row `index` (the parent owns the typed form control). */
  renderInput: (index: number) => ReactNode;
  onAdd: () => void;
  onRemove: (index: number) => void;
  error?: string | undefined;
};

/** Field-array chrome shared by both creation dialogs: rows, add and remove. */
export function TerminalNamesEditor({ rows, renderInput, onAdd, onRemove, error }: Props) {
  return (
    <fieldset className="flex flex-col gap-gutter-sm">
      <legend className="mb-gutter-xs font-label text-label-lg text-light-on-surface">Terminal names</legend>
      {rows.map((row, index) => (
        <div key={row.id} className="flex items-start gap-gutter-sm">
          <div className="flex-1">{renderInput(index)}</div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="mt-6"
            disabled={rows.length === 1}
            aria-label={`Remove terminal ${index + 1}`}
            onClick={() => onRemove(index)}
          >
            <MdOutlineDeleteOutline aria-hidden="true" className="size-5" />
          </Button>
        </div>
      ))}
      {error ? <p role="alert" className="font-body text-body-sm text-light-error">{error}</p> : null}
      <Button type="button" variant="outline" size="sm" className="w-fit" disabled={rows.length >= MAX_TERMINAL_NAMES} onClick={onAdd}>
        <MdOutlineAdd aria-hidden="true" className="size-4" />
        Add terminal
      </Button>
    </fieldset>
  );
}
