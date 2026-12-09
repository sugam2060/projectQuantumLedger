import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder with the same footprint as a titled table card, so streaming causes no layout shift. */
export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg"
    >
      <Skeleton className="h-6 w-48" />
      <div className="flex flex-col gap-gutter-sm">
        {Array.from({ length: rows }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}
