import type { ReactNode } from "react";
import type { IconType } from "react-icons";
import { Card } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";

type MetricCardProps = {
  label: string;
  value: number;
  icon: IconType;
  iconClassName: string;
  /** Right-aligned context next to the number. */
  note?: ReactNode;
  /** Extra visual under the number (e.g. a breakdown bar). */
  children?: ReactNode;
};

export function MetricCard({ label, value, icon: Icon, iconClassName, note, children }: MetricCardProps) {
  return (
    <Card className="h-full justify-between">
      <div className="flex items-center justify-between gap-gutter-sm">
        <h2 className="font-label text-label-md font-normal text-light-on-surface-variant">{label}</h2>
        <Icon aria-hidden="true" className={`size-5 ${iconClassName}`} />
      </div>
      <div className="flex items-baseline justify-between gap-gutter-sm">
        <span className="font-mono text-mono-lg text-light-primary tabular-nums">{formatNumber(value)}</span>
        {note ? <span className="text-right font-body text-body-sm text-light-on-surface-variant">{note}</span> : null}
      </div>
      {children}
    </Card>
  );
}
