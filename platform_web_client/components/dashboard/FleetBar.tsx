import type { DashboardSummary } from "@/types/dashboard/api";

type Terminals = DashboardSummary["terminals"];

const SEGMENTS: { key: keyof Omit<Terminals, "total">; label: string; className: string }[] = [
  { key: "active", label: "Active", className: "bg-light-secondary" },
  { key: "inactive", label: "Not activated", className: "bg-light-outline-variant" },
  { key: "maintenance", label: "Maintenance", className: "bg-light-warning" },
  { key: "revoked", label: "Revoked", className: "bg-light-error" },
];

/** Terminal status split. Labels carry the numbers, so colour is never the only signal. */
export function FleetBar({ terminals }: { terminals: Terminals }) {
  if (terminals.total === 0) return null;
  return (
    <div className="flex flex-col gap-gutter-sm">
      <div role="img" aria-label="Terminal status split" className="flex h-2 w-full overflow-hidden rounded-full bg-light-surface-container">
        {SEGMENTS.map(({ key, className }) =>
          terminals[key] > 0 ? (
            <span key={key} className={className} style={{ width: `${(terminals[key] / terminals.total) * 100}%` }} />
          ) : null,
        )}
      </div>
      <ul className="flex flex-wrap gap-x-gutter-md gap-y-1">
        {SEGMENTS.map(({ key, label, className }) => (
          <li key={key} className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant">
            <span aria-hidden="true" className={`size-2 rounded-full ${className}`} />
            {label} <span className="font-mono tabular-nums text-light-on-surface">{terminals[key]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
