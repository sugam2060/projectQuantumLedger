import Link from "next/link";
import { MdChevronRight, MdFirstPage } from "react-icons/md";
import { Button } from "@/components/ui/button";

type CursorPagerProps = {
  /** Href of the first page; shown when the user is past it. */
  firstHref: string;
  /** Href of the next page, or null on the last page. */
  nextHref: string | null;
  onFirstPage: boolean;
};

/** Keyset pagination only moves forward, so offer "Back to start" plus "Next". */
export function CursorPager({ firstHref, nextHref, onFirstPage }: CursorPagerProps) {
  if (onFirstPage && !nextHref) return null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-end gap-gutter-sm">
      {!onFirstPage ? (
        <Button render={<Link href={firstHref} />} variant="outline" size="sm">
          <MdFirstPage aria-hidden="true" className="size-4" />
          Back to start
        </Button>
      ) : null}
      {nextHref ? (
        <Button render={<Link href={nextHref} />} variant="outline" size="sm">
          Next
          <MdChevronRight aria-hidden="true" className="size-4" />
        </Button>
      ) : null}
    </nav>
  );
}
