export function NavSkeleton() {
  return (
    <div role="status" aria-label="Loading navigation" className="flex gap-1 lg:flex-col">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="h-10 w-28 animate-pulse rounded bg-dark-surface-container lg:w-full" />
      ))}
    </div>
  );
}
