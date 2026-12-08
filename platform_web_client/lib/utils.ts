import { createCn } from "cn/config";

// Our type-scale tokens (--text-*) live in app/globals.css. Registering them as font sizes keeps
// `text-label-md text-light-on-surface` from being treated as two conflicting text colours.
const FONT_SIZES = [
  "display-lg",
  "display-lg-mobile",
  "headline-lg",
  "headline-md",
  "headline-sm",
  "title-lg",
  "title-md",
  "body-lg",
  "body-md",
  "body-sm",
  "label-lg",
  "label-md",
  "label-sm",
  "mono-lg",
  "mono-md",
  "mono-sm",
];

export const cn = createCn({
  extend: { classGroups: { "font-size": [{ text: FONT_SIZES }] } },
});
