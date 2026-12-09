import { z } from "zod";

/** The only argument the client may send to the /me Server Action. */
export const initialLoadSchema = z.boolean();

/** What the browser keeps from /authentication/me. `permissions` is null on a light (initialLoad=false) response. */
export type MeSnapshot = {
  isOwner: boolean;
  roleTemplate: string | null;
  roleTemplateVersion: string | null;
  permissions: string[] | null;
};

/** Identity facts the server already knows from the light /me. Static for one signed-in tree. */
export type SessionIdentity = {
  userId: string;
  name: string;
  email: string;
  businessId: string;
  branchId: string | null;
  isOwner: boolean;
};
