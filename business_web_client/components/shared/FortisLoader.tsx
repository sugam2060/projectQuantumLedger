import type { ComponentProps, CSSProperties } from "react";
import clsx, { type ClassValue } from "clsx";

type LoaderStyle = CSSProperties & Record<"--loader-size", string>;

export type FortisLoaderProps = {
  /** Mark size in px. The mockup uses 24-128 presets and a 16-160 slider. */
  size?: number;
  /** `light` for light backgrounds, `dark` for the navy brand surface. */
  surface?: "light" | "dark";
  /** Accessible name announced to screen readers. */
  label?: string;
  /** Anything clsx accepts: strings, arrays, objects, conditionals. */
  className?: ClassValue;
} & Omit<ComponentProps<"div">, "className" | "children">;

/** Animated Fortis mark (designs/universal_loader.html). Server-safe: no state or effects. */
export function FortisLoader({
  size = 64,
  surface = "light",
  label = "Loading",
  className,
  style,
  ...props
}: FortisLoaderProps) {
  const loaderStyle: LoaderStyle = { ...style, "--loader-size": `${size}px` };

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      data-surface={surface}
      className={clsx("fortis-loader", className)}
      style={loaderStyle}
      {...props}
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
            d="M0 111 183 0l59 35L59 147v125L0 307z"
          />
          <path
            className="fortis-loader__blade fortis-loader__blade--2"
            fill="var(--blade-accent)"
            d="m99 177 183-111 59 35-183 112v124l-59-35z"
          />
          <path
            className="fortis-loader__blade fortis-loader__blade--3"
            fill="var(--blade-primary)"
            d="m158 237 101-61 59 35-101 61v96l-59-35z"
          />
        </g>
      </svg>
    </div>
  );
}
