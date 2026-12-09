import { getPricing } from "@/api/platform-pricing";
import { Can } from "@/components/session/Can";
import { SectionCard } from "@/components/shared/SectionCard";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlatformPermission } from "@/lib/auth/permissions";
import { formatDate, formatNpr } from "@/lib/format";
import { PRICING_ITEMS, PRICING_LABELS } from "@/types/pricing/api";
import { PricingForm } from "./PricingForm";

export async function PricingContent() {
  const { items } = await getPricing();
  const byItem = new Map(items.map((entry) => [entry.item, entry]));
  const rows = PRICING_ITEMS.map((item) => ({ item, entry: byItem.get(item) }));
  const initial = Object.fromEntries(rows.map(({ item, entry }) => [item, entry?.amountPaisa ?? 0])) as Record<
    (typeof PRICING_ITEMS)[number],
    number
  >;

  return (
    <>
      <SectionCard title="Current prices" description="Charged to businesses when they request a new branch or terminal.">
        <div className="overflow-x-auto rounded-md border border-light-outline-variant">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col">Item</TableHead>
                <TableHead scope="col" className="text-right">
                  Price
                </TableHead>
                <TableHead scope="col">Last updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ item, entry }) => (
                <TableRow key={item}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-label text-label-lg text-light-on-surface">{PRICING_LABELS[item].label}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">{PRICING_LABELS[item].description}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-mono-md tabular-nums whitespace-nowrap">
                    {entry ? formatNpr(entry.amountPaisa) : "Not set"}
                  </TableCell>
                  <TableCell className="font-body text-body-md text-light-on-surface-variant">{formatDate(entry?.updatedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </SectionCard>
      <Can permission={PlatformPermission.PRICING_MANAGE}>
        <SectionCard title="Edit prices" description="Enter amounts in NPR, up to two decimals. New prices apply to requests created from now on.">
          <PricingForm key={`${initial.branch}-${initial.terminal}`} initial={initial} />
        </SectionCard>
      </Can>
    </>
  );
}
