"use client";

import { MdOutlineErrorOutline } from "react-icons/md";
import { Button } from "@/components/ui/button";

/** Shared body of every error.tsx: say what failed, offer a retry. */
export function ErrorPanel({ title, onRetry }: { title: string; onRetry: () => void }) {
  return (
    <div role="alert" className="m-gutter-lg flex flex-col items-start gap-gutter-md rounded-lg border border-light-error bg-light-error-container p-gutter-lg text-light-on-error-container">
      <div className="flex items-start gap-gutter-sm">
        <MdOutlineErrorOutline aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        <div className="flex flex-col gap-1">
          <h2 className="font-title text-title-md">{title}</h2>
          <p className="font-body text-body-sm text-pretty">The API did not answer as expected. Your data was not changed. Try again; if it keeps failing, contact support.</p>
        </div>
      </div>
      <Button variant="outline" onClick={onRetry}>Try again</Button>
    </div>
  );
}
