"use client";

import { ErrorPanel } from "@/components/shared/ErrorPanel";

export default function AppError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel title="This page could not load" onRetry={retry} />;
}
