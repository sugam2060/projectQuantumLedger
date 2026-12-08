const STATUS_TEXT: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  429: 'Too Many Requests',
  500: 'Server Error',
  503: 'Unavailable',
};

/** "404 Not Found"-style chip text for a banner, or "Offline" without a status. */
export function statusChip(status: number | null): string {
  if (status === null) return 'Offline';
  const text = STATUS_TEXT[status];
  return text ? `${status} ${text}` : String(status);
}
