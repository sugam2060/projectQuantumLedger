"use client";

import { useSession } from "@/components/session/session-context";
import { PLATFORM_ROLE_LABELS } from "@/lib/auth/permissions";
import { UserMenu } from "./UserMenu";

export function SidebarUser() {
  const user = useSession((state) => state.user);
  const role = useSession((state) => state.role);

  if (!user || !role) {
    return (
      <div aria-hidden="true" className="flex items-center gap-gutter-sm p-1.5">
        <div className="size-9 animate-pulse rounded-full bg-dark-surface-container" />
        <div className="flex flex-col gap-1.5">
          <div className="h-3 w-24 animate-pulse rounded bg-dark-surface-container" />
          <div className="h-3 w-16 animate-pulse rounded bg-dark-surface-container" />
        </div>
      </div>
    );
  }
  return <UserMenu displayName={user.name} email={user.email} roleLabel={PLATFORM_ROLE_LABELS[role]} />;
}
