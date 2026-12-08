"use client";

import { MdOutlineErrorOutline } from "react-icons/md";
import { Button } from "@/components/ui/button";

type ErrorPanelProps = { title: string; message: string; onRetry?: () => void };

export function ErrorPanel({ title, message, onRetry }: ErrorPanelProps) {
  return (
    <div
      role="alert"
      className="flex items-start gap-gutter-sm rounded-md border border-light-error bg-light-error-container p-gutter-md text-light-on-error-container"
    >
      <MdOutlineErrorOutline aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="flex flex-1 flex-col items-start gap-gutter-sm">
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-lg">{title}</span>
          <p className="font-body text-body-sm text-pretty">{message}</p>
        </div>
        {onRetry ? (
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            Try again
          </Button>
        ) : null}
      </div>
    </div>
  );
}
