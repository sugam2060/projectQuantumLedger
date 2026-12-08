import { FortisLoader } from "@/components/shared/FortisLoader";

/** Static shell shown while the session loads: the sidebar column is reserved so nothing shifts. */
export function ShellSkeleton() {
  return (
    <div className="flex min-h-screen">
      <div className="hidden w-60 shrink-0 border-r border-dark-outline-variant bg-dark-primary-container lg:block" />
      <div className="flex flex-1 items-center justify-center bg-light-surface">
        <FortisLoader label="Loading your workspace" />
      </div>
    </div>
  );
}
