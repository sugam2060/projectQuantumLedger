import { SectionCard } from "@/components/shared/SectionCard";
import { formatDate } from "@/lib/format";
import type { BusinessDetail } from "@/types/businesses/api";

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="font-label text-label-md text-light-on-surface-variant">{label}</dt>
      <dd className="font-body text-body-md break-words text-light-on-surface">{children}</dd>
    </div>
  );
}

export function BusinessProfile({ business }: { business: BusinessDetail }) {
  const details = business.addressDetails;
  const address =
    [details?.addressLine1, details?.addressLine2, details?.city, details?.postalCode, details?.country]
      .filter(Boolean)
      .join(", ") ||
    business.address ||
    "—";

  return (
    <SectionCard title="Business profile">
      <dl className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 xl:grid-cols-3">
        <Detail label="Legal name">{business.legalName}</Detail>
        <Detail label="PAN">
          <span className="font-mono text-mono-md">{business.pan ?? "—"}</span>
        </Detail>
        <Detail label="Registered">{formatDate(business.createdAt)}</Detail>
        <Detail label="Contact email">{business.primaryContactEmail ?? "—"}</Detail>
        <Detail label="Contact number">
          <span className="font-mono text-mono-md">{business.primaryContactNumber ?? "—"}</span>
        </Detail>
        <Detail label="Address">{address}</Detail>
      </dl>
    </SectionCard>
  );
}
