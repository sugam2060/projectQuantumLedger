import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatDateTime } from "@/lib/format";
import type { Business } from "@/types/shared/api";

/** Read-only facts about the business: the ones the API does not let a business change. */
export function BusinessSummary({ business }: { business: Business }) {
  return (
    <section aria-labelledby="business-facts" className="flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-md">
        <h2 id="business-facts" className="font-title text-title-lg text-light-primary">Registered details</h2>
        <StatusBadge status={business.isActive ? "active" : "inactive"} />
      </div>
      <dl className="grid grid-cols-1 gap-gutter-md font-body text-body-md sm:grid-cols-3">
        <div className="flex flex-col gap-0.5">
          <dt className="text-body-sm text-light-on-surface-variant">Legal name</dt>
          <dd className="text-light-on-surface">{business.legalName}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-body-sm text-light-on-surface-variant">Business ID</dt>
          <dd className="break-all font-mono text-mono-md">{business.id}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-body-sm text-light-on-surface-variant">Registered</dt>
          <dd>{formatDateTime(business.createdAt)}</dd>
        </div>
      </dl>
    </section>
  );
}
