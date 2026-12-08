/** Inline status banner shown at the top of a form card (see the mockups). */
export type StatusBannerKind = 'error' | 'warning' | 'success';

export type StatusBannerState = {
  kind: StatusBannerKind;
  title: string;
  message: string;
  /** Short status chip, e.g. "404 Not Found". */
  code?: string;
};
