import { Suspense } from "react";
import type { Metadata } from "next";
import { AccountForm } from "@/components/account/AccountForm";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { getAppContext } from "@/lib/auth/context";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <>
      <PageHeader title="Account" description="Your own profile. Business settings are managed separately." />
      <PageBody>
        <Suspense fallback={<Skeleton className="h-48 max-w-md" />}>
          <Account />
        </Suspense>
      </PageBody>
    </>
  );
}

async function Account() {
  const { me } = await getAppContext();
  return <AccountForm name={me.user.name} email={me.user.email} />;
}
