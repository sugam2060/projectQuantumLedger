import type { IconType } from 'react-icons';
import {
  MdCheckCircleOutline,
  MdErrorOutline,
  MdWarningAmber,
} from 'react-icons/md';
import { cn } from '@/lib/utils';
import type {
  StatusBannerKind,
  StatusBannerState,
} from '@/types/shared/status-banner';

const STYLES: Record<
  StatusBannerKind,
  { box: string; chip: string; Icon: IconType }
> = {
  error: {
    box: 'bg-light-error-container text-light-on-error-container border-light-error',
    chip: 'bg-light-error text-light-on-error',
    Icon: MdErrorOutline,
  },
  warning: {
    box: 'bg-light-warning-container text-light-on-warning-container border-light-warning',
    chip: 'bg-light-warning text-light-on-warning',
    Icon: MdWarningAmber,
  },
  success: {
    box: 'bg-light-success-container text-light-on-success-container border-light-success',
    chip: 'bg-light-success text-light-on-success',
    Icon: MdCheckCircleOutline,
  },
};

/** Dynamic status / error banner from the activation and sign-in mockups. */
export function StatusBanner({ banner }: { banner: StatusBannerState | null }) {
  // The live region stays mounted so screen readers announce new content.
  return (
    <div aria-live="polite" aria-atomic="true" className="empty:hidden">
      {banner ? <BannerBody banner={banner} /> : null}
    </div>
  );
}

function BannerBody({ banner }: { banner: StatusBannerState }) {
  const { box, chip, Icon } = STYLES[banner.kind];

  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-gutter-sm rounded-md border p-gutter-md animate-in fade-in-0 duration-surface-enter',
        box,
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="flex flex-1 flex-col gap-1">
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-label text-label-lg">{banner.title}</span>
          {banner.code ? (
            <span
              className={cn(
                'rounded-sm px-2 py-0.5 font-mono text-mono-sm tabular-nums whitespace-nowrap',
                chip,
              )}
            >
              {banner.code}
            </span>
          ) : null}
        </div>
        <p className="font-body text-body-sm text-pretty">{banner.message}</p>
      </div>
    </div>
  );
}
