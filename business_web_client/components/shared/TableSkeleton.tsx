import { Skeleton } from "@/components/ui/skeleton";

/** Loading placeholder with the same outer box as a data table, so the page does not jump. */
export function TableSkeleton({ columns, rows = 5 }: { columns: number; rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
      <div className="flex gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm">
        {Array.from({ length: columns }, (_, index) => <Skeleton key={index} className="h-4 flex-1" />)}
      </div>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex gap-gutter-md border-b border-light-outline-variant px-gutter-md py-gutter-md last:border-b-0">
          {Array.from({ length: columns }, (_, index) => <Skeleton key={index} className="h-5 flex-1" />)}
        </div>
      ))}
    </div>
  );
}
