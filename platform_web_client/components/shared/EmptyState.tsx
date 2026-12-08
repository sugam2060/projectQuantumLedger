import type { ReactNode } from "react";

type EmptyStateProps = { title: string; message: string; action?: ReactNode };

export function EmptyState({ title, message, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-gutter-sm rounded-md border border-dashed border-light-outline-variant px-gutter-lg py-section text-center">
      <p className="font-title text-title-md text-light-primary">{title}</p>
      <p className="max-w-[46ch] font-body text-body-sm text-pretty text-light-on-surface-variant">{message}</p>
      {action}
    </div>
  );
}
