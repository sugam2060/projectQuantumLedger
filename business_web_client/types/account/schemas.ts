import { z } from "zod";

export const accountSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100, "Use 100 characters or fewer."),
});
export type AccountValues = z.infer<typeof accountSchema>;
