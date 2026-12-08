const dateTime = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
const date = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

/** UTC on purpose: the server and browser render the same text, so there is no hydration mismatch. */
export const formatDateTime = (iso: string | null): string => (iso ? `${dateTime.format(new Date(iso))} UTC` : "Never");
export const formatDate = (iso: string): string => date.format(new Date(iso));
