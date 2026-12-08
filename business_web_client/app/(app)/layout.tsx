import { Suspense, type ReactNode } from "react";
import { ApiError } from "@/api/errors";
import { getBusiness } from "@/api/businesses";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { AppShell } from "@/components/shell/AppShell";
import { ShellSkeleton } from "@/components/shell/ShellSkeleton";
import { getAppContext } from "@/lib/auth/context";
import { NAV_ITEMS } from "@/lib/nav";

export default function AppLayout({ children }: { children: ReactNode }) {
  // The session read is request-time data, so everything signed-in streams in behind this boundary.
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <SignedInShell>{children}</SignedInShell>
    </Suspense>
  );
}

async function businessName(businessId: string): Promise<string> {
  // A role without business:read gets a 403 here and falls back to the generic label.
  try {
    return (await getBusiness(businessId)).displayName;
  } catch (error) {
    if (error instanceof ApiError) return "Your business";
    throw error;
  }
}

async function SignedInShell({ children }: { children: ReactNode }) {
  const { me, businessId, branchId, isOwner } = await getAppContext();
  const name = await businessName(businessId);

  return (
    <SessionProvider
      key={me.user.id}
      identity={{ userId: me.user.id, name: me.user.name, email: me.user.email, businessId, branchId, isOwner }}
    >
      <AppShell
        items={NAV_ITEMS}
        businessName={name}
        user={{
          name: me.user.name,
          email: me.user.email,
          roleLabel: isOwner ? "Owner" : branchId ? "Branch staff" : "Staff",
        }}
      >
        {children}
      </AppShell>
    </SessionProvider>
  );
}
