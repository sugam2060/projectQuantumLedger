import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/shared/AuthShell";
import { FortisLoader } from "@/components/shared/FortisLoader";
import { RegisterOwnerCard } from "@/components/register_owner/RegisterOwnerCard";

export const metadata: Metadata = {
  title: "Register as owner",
  // The page can be opened with a single-use redemption code in the URL.
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

type RegisterOwnerPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function RegisterOwnerPage({ searchParams }: RegisterOwnerPageProps) {
  return (
    <AuthShell>
      <Suspense fallback={<FortisLoader label="Loading" />}>
        <RegisterOwnerContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function RegisterOwnerContent({ searchParams }: RegisterOwnerPageProps) {
  const params = await searchParams;
  const pick = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
  };

  // Optional deep link: ?businessId=&branchId=&terminalCode=&code=&email=
  return (
    <RegisterOwnerCard
      prefill={{
        email: pick("email"),
        redeemCode: pick("code"),
        businessId: pick("businessId"),
        branchId: pick("branchId"),
        terminalCode: pick("terminalCode"),
      }}
    />
  );
}
