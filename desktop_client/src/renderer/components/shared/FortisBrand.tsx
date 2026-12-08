import type { SVGProps } from 'react';

/*
 * Fortis brand marks, traced from the SVGs embedded in designs/*.html.
 * Inline SVG keeps them crisp at any size and needs no network or data: URL.
 */

const BLADES = [
  'M0 111 183 0l59 35L59 147v125L0 307z',
  'm99 177 183-111 59 35-183 112v124l-59-35z',
  'm158 237 101-61 59 35-101 61v96l-59-35z',
] as const;

/** Wordmark: emblem plus "FORTIS" lettering (designs header logo). */
export function FortisLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 1290 400"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Fortis"
      {...props}
    >
      <g transform="translate(40 30)">
        <path fill="#111D25" d={BLADES[0]} />
        <path fill="#496D59" d={BLADES[1]} />
        <path fill="#111D25" d={BLADES[2]} />
      </g>
      <g
        transform="translate(40 0)"
        fill="none"
        stroke="#111D25"
        strokeWidth={36}
        strokeLinejoin="miter"
        strokeMiterlimit={10}
      >
        <path d="M394 98V268M376 116H486M394 176H466" />
        <path d="M564 116H602L638 152V214L602 250H564L528 214V152Z" />
        <path d="M698 98V268M698 116H770L804 150V176L770 210H698" />
        <path d="M850 116H990M920 116V268" />
        <path stroke="#496D59" d="M1032 98V268" />
        <path d="M1186 134V116H1110L1092 134V165L1110 183H1168L1186 201V232L1168 250H1092V232" />
      </g>
      <path
        transform="translate(40 0)"
        fill="#111D25"
        d="M738 196H782L834 268H788Z"
      />
    </svg>
  );
}

/** Three-blade emblem on its own (watermarks). */
export function FortisEmblem(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 361 378" xmlns="http://www.w3.org/2000/svg" {...props}>
      <g transform="translate(10 10)">
        <path fill="#111D25" d={BLADES[0]} />
        <path fill="#496D59" d={BLADES[1]} />
        <path fill="#111D25" d={BLADES[2]} />
      </g>
    </svg>
  );
}

export { BLADES as FORTIS_BLADE_PATHS };
