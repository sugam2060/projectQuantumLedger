"use client";

import { useSessionIdentity } from "@/components/providers/SessionProvider";

/** The signed-in user and business context, as known from the server's light /me. */
export const useCurrentUser = useSessionIdentity;
