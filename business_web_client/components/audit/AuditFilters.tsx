import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Member } from "@/types/shared/api";

const fieldClass =
  "min-h-10 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm font-body text-body-md text-light-on-surface outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary";

export type AuditFilterValues = { eventType: string; userId: string; from: string; to: string };

/** A plain GET form: filters live in the URL and work without client JavaScript. */
export function AuditFilters({ values, members }: { values: AuditFilterValues; members: Member[] }) {
  return (
    <form method="get" className="flex flex-wrap items-end gap-gutter-md">
      <label className="flex flex-col gap-1 font-label text-label-md text-light-on-surface">
        Event type
        <input name="eventType" defaultValue={values.eventType} placeholder="TERMINAL_ACTIVATED" spellCheck={false} className={`${fieldClass} w-56 font-mono`} />
      </label>
      {members.length > 0 ? (
        <label className="flex flex-col gap-1 font-label text-label-md text-light-on-surface">
          Person
          <select name="userId" defaultValue={values.userId} className={fieldClass}>
            <option value="">Everyone</option>
            {members.map((member) => <option key={member.userId} value={member.userId}>{member.name}</option>)}
          </select>
        </label>
      ) : null}
      <label className="flex flex-col gap-1 font-label text-label-md text-light-on-surface">
        From
        <input type="date" name="from" defaultValue={values.from} className={fieldClass} />
      </label>
      <label className="flex flex-col gap-1 font-label text-label-md text-light-on-surface">
        To
        <input type="date" name="to" defaultValue={values.to} className={fieldClass} />
      </label>
      <div className="flex gap-gutter-sm">
        <Button type="submit">Apply filters</Button>
        <Link href="/audit-log" className={buttonVariants({ variant: "outline" })}>Clear</Link>
      </div>
    </form>
  );
}
