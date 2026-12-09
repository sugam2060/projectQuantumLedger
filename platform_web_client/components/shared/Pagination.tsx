import Link from "next/link";
import { MdChevronLeft, MdChevronRight } from "react-icons/md";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";
import type { Pagination as PaginationData } from "@/types/shared/api";

type PaginationProps = {
  pagination: PaginationData;
  /** Builds the href for a page, preserving the page's other search params. */
  hrefForPage: (page: number) => string;
  noun: string;
};

export function Pagination({ pagination, hrefForPage, noun }: PaginationProps) {
  const { page, limit, total, totalPages } = pagination;
  if (total === 0) return null;
  const first = (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);

  return (
    <nav aria-label={`${noun} pages`} className="flex items-center justify-between gap-gutter-md">
      <p className="font-body text-body-sm text-light-on-surface-variant">
        Showing <span className="font-mono tabular-nums">{formatNumber(first)}–{formatNumber(last)}</span> of{" "}
        <span className="font-mono tabular-nums">{formatNumber(total)}</span> {noun}
      </p>
      <div className="flex items-center gap-gutter-sm">
        {page > 1 ? (
          <Button render={<Link href={hrefForPage(page - 1)} />} variant="outline" size="sm">
            <MdChevronLeft aria-hidden="true" className="size-4" />
            Previous
          </Button>
        ) : null}
        {page < totalPages ? (
          <Button render={<Link href={hrefForPage(page + 1)} />} variant="outline" size="sm">
            Next
            <MdChevronRight aria-hidden="true" className="size-4" />
          </Button>
        ) : null}
      </div>
    </nav>
  );
}
