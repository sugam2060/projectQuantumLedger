import { notFound } from "next/navigation";
import { ApiError } from "@/api/client";

/** For path-param reads: a missing or malformed id (404/400) renders not-found; anything else surfaces. */
export function notFoundOnMissing(error: unknown): never {
  if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
  throw error;
}
