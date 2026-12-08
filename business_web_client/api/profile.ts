import "server-only";

import { authedFetch } from "@/api/authed";

export function updateProfile(name: string) {
  return authedFetch<{ user: { id: string; email: string; name: string } }>("/authentication/me", {
    method: "PATCH",
    body: { name },
  });
}
