import { whenAllowed } from "@/lib/forbidden";
import { Can } from "@/components/shared/Can";
import { Suspense } from "react";
import type { Metadata } from "next";
import { getBusiness } from "@/api/businesses";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { RestrictedState } from "@/components/shared/RestrictedState";
import { BusinessSettingsForm } from "@/components/settings/BusinessSettingsForm";
import { BusinessSummary } from "@/components/settings/BusinessSummary";
import { Skeleton } from "@/components/ui/skeleton";
import { getAppContext } from "@/lib/auth/context";
import { Permission } from "@/lib/permissions";
import type { BusinessProfileValues } from "@/types/settings/schemas";

export const metadata: Metadata = { title: "Business settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Business settings" description="Your business profile, contact details and registered documents." />
      <PageBody>
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <Settings />
        </Suspense>
      </PageBody>
    </>
  );
}

async function Settings() {
  const { businessId } = await getAppContext();

  const result = await whenAllowed(getBusiness(businessId));
  if (!result.allowed) return <RestrictedState what="business settings" />;
  const business = result.data;
  const address = business.addressDetails;
  const current: Record<keyof BusinessProfileValues, string> = {
    displayName: business.displayName,
    country: address?.country ?? "",
    city: address?.city ?? "",
    postalCode: address?.postalCode ?? "",
    addressLine1: address?.addressLine1 ?? "",
    addressLine2: address?.addressLine2 ?? "",
    primaryContactNumber: business.primaryContactNumber,
    primaryContactEmail: business.primaryContactEmail,
  };

  return (
    <div className="flex max-w-3xl flex-col gap-gutter-lg">
      <BusinessSummary business={business} />
      <Can
        permission={Permission.BUSINESS_UPDATE}
        fallback={
          <p className="rounded-md border border-light-info bg-light-info-container p-gutter-md font-body text-body-sm text-light-on-info-container">
            You can view the profile. Changing it needs the business update permission.
          </p>
        }
      >
        <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
          <BusinessSettingsForm current={current} />
        </section>
      </Can>
    </div>
  );
}
