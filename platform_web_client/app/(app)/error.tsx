"use client";

import { ErrorPanel } from "@/components/shared/ErrorPanel";

// Boundary for every page in the app shell. The sidebar stays; only the page body is replaced.
export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex-1 p-gutter-lg">
      <ErrorPanel
        title="This page could not load"
        message="The platform API did not answer as expected. Try again, and contact the platform team if it keeps happening."
        onRetry={reset}
      />
    </main>
  );
}
