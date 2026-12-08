import Image from "next/image";
import { Suspense } from "react";
import { NavSkeleton } from "./NavSkeleton";
import { SidebarNav } from "./SidebarNav";
import { SidebarUser } from "./SidebarUser";

/**
 * Fully static frame. The nav and user menu are client components reading the session store, so
 * this no longer needs to read the session cookie on the server.
 */
export function AppSidebar() {
  return (
    <aside className="flex w-full shrink-0 flex-col justify-between gap-gutter-lg border-b border-dark-outline-variant bg-dark-primary-container p-gutter-md text-dark-on-primary-container lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:border-r lg:border-b-0 lg:p-gutter-lg">
      <div className="flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-sm">
          <Image src="/logo/fortis_logo_darkbg.svg" alt="Fortis" width={86} height={27} priority className="h-6 w-auto" />
          <span className="rounded-sm border border-dark-outline-variant px-2 py-0.5 font-mono text-mono-sm text-fortis-sage">
            Platform
          </span>
        </div>
        <Suspense fallback={<NavSkeleton />}>
          <SidebarNav />
        </Suspense>
      </div>
      <div className="border-t border-dark-outline-variant pt-gutter-md lg:pb-gutter-md">
        <SidebarUser />
      </div>
    </aside>
  );
}
