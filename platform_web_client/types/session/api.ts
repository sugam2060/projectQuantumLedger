import { z } from "zod";
import { PLATFORM_ROLES } from "@/lib/auth/permissions";

/**
 * GET /platform/user/me (backend/endpoints-details.md, "Round 3"). The permission list is only present
 * when the request sent `x-initial-load: true`. `status`, `isBootstrap` and `session` are returned too but
 * the UI does not use them; unknown fields are ignored.
 */
export const platformMeSchema = z.object({
  user: z.object({
    id: z.string(),
    email: z.string().optional(),
    name: z.string().optional(),
    displayName: z.string().optional(),
  }),
  role: z.enum(PLATFORM_ROLES),
  effectivePermissions: z.array(z.string()).optional(),
});

export type PlatformMe = z.infer<typeof platformMeSchema>;

export const fetchMeInputSchema = z.object({ initialLoad: z.boolean() });
