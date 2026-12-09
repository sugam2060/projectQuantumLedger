import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { FORTIS_BLADE_PATHS } from './FortisBrand';

type FortisLoaderProps = {
  /** Mark size in px (16-160, as in designs/universal_loader.html). */
  size?: number;
  surface?: 'light' | 'dark';
  /** Visible caption under the mark; also used as the accessible label. */
  label?: string;
  className?: string;
};

/** Universal Fortis loader: three blades pulsing in sequence. */
export function FortisLoader({
  size = 64,
  surface = 'light',
  label = 'Loading',
  className,
}: FortisLoaderProps) {
  const clamped = Math.max(16, Math.min(160, size));
  const style = { '--loader-size': `${clamped}px` } as CSSProperties;

  return (
    <div
      className={cn('fortis-loader', className)}
      data-surface={surface}
      role="status"
      aria-live="polite"
      aria-label={label}
      style={style}
    >
      <svg
        className="fortis-loader__mark"
        viewBox="0 0 361 378"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <g transform="translate(10 10)">
          <path
            className="fortis-loader__blade fortis-loader__blade--1"
            fill="var(--blade-primary)"
            d={FORTIS_BLADE_PATHS[0]}
          />
          <path
            className="fortis-loader__blade fortis-loader__blade--2"
            fill="var(--blade-accent)"
            d={FORTIS_BLADE_PATHS[1]}
          />
          <path
            className="fortis-loader__blade fortis-loader__blade--3"
            fill="var(--blade-primary)"
            d={FORTIS_BLADE_PATHS[2]}
          />
        </g>
      </svg>
      {label ? (
        <span className="fortis-loader__label font-mono text-mono-sm">
          {label}
        </span>
      ) : null}
    </div>
  );
}
