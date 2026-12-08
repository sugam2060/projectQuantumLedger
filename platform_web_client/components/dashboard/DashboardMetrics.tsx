import Link from "next/link";
import { MdOutlineDomain, MdOutlinePendingActions, MdOutlinePointOfSale, MdOutlineStore } from "react-icons/md";
import { getDashboardSummary } from "@/api/platform-dashboard";
import { Badge } from "@/components/ui/badge";
import { MdOutlineSchedule } from "react-icons/md";
import { FleetBar } from "./FleetBar";
import { MetricCard } from "./MetricCard";

export async function DashboardMetrics() {
  const summary = await getDashboardSummary();
  const { businesses, businessRequests, branches, terminals } = summary;

  return (
    <section aria-label="Platform totals" className="grid grid-cols-1 items-stretch gap-gutter-md sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard
        label="Active businesses"
        value={businesses.active}
        icon={MdOutlineDomain}
        iconClassName="text-light-secondary"
        note={`${businesses.inactive} awaiting owner sign-up`}
      />
      <MetricCard
        label="Pending requests"
        value={businessRequests.pending}
        icon={MdOutlinePendingActions}
        iconClassName="text-light-warning"
        note={
          businessRequests.pending > 0 ? (
            <Link href="/businesses?view=requests" className="rounded-full outline-none focus-visible:outline-2 focus-visible:outline-light-primary">
              <Badge variant="warning">
                <MdOutlineSchedule aria-hidden="true" />
                Review now
              </Badge>
            </Link>
          ) : (
            "Nothing waiting"
          )
        }
      />
      <MetricCard
        label="Total branches"
        value={branches.total}
        icon={MdOutlineStore}
        iconClassName="text-light-primary"
        note={`Across ${businesses.total} businesses`}
      />
      <MetricCard
        label="Total terminals"
        value={terminals.total}
        icon={MdOutlinePointOfSale}
        iconClassName="text-light-secondary"
        note={`${terminals.active} active`}
      >
        <FleetBar terminals={terminals} />
      </MetricCard>
    </section>
  );
}
