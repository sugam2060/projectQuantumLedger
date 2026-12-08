import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type SectionCardProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
};

/** Titled card used for every table or detail block, so headings and spacing stay consistent. */
export function SectionCard({ title, description, action, children, className }: SectionCardProps) {
  return (
    <Card className={cn("min-w-0", className)}>
      <div className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-title text-title-lg text-light-primary">{title}</h2>
          {description ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">{description}</p>
          ) : null}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}
