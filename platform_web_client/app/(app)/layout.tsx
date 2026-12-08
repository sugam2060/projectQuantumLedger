import type { ReactNode } from "react";
import { SessionProvider } from "@/components/session/SessionProvider";
import { AppSidebar } from "@/components/app_shell/AppSidebar";

// The frame is static. SessionProvider holds the per-tree session store (role + permissions from /me);
// the nav, user menu and permission-gated buttons read it.
// Auth is enforced per page/action (verifySession) and by the backend, not by this layout.
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <div className="flex min-h-screen flex-col bg-light-surface lg:flex-row">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </div>
    </SessionProvider>
  );
}
