import { z } from "zod";

const pageSchema = z.coerce.number().int().min(1).max(10_000).catch(1);

type RawParam = string | string[] | undefined;

function first(value: RawParam): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** `?page=` as a positive integer; anything invalid becomes page 1. */
export function parsePage(value: RawParam): number {
  return pageSchema.parse(first(value) ?? 1);
}

export function parseEnum<const T extends readonly string[]>(
  value: RawParam,
  allowed: T,
  fallback: T[number],
): T[number] {
  const candidate = first(value);
  return allowed.find((option) => option === candidate) ?? fallback;
}
