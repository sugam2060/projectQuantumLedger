import { z } from "zod";

export const businessLogSchema = z.object({
  id: z.string(),
  source: z.enum(["platform", "access"]),
  action: z.string(),
  actor: z.string().nullable(),
  endpointPath: z.string().nullable(),
  httpMethod: z.string().nullable(),
  responseStatus: z.number().nullable(),
  terminalId: z.string().nullable(),
  branchId: z.string().nullable(),
  createdAt: z.string(),
  metadata: z.record(z.string(), z.unknown()).nullable(),
});

export const businessLogsPageSchema = z.object({
  items: z.array(businessLogSchema),
  nextCursor: z.string().nullable(),
});

export type BusinessLog = z.infer<typeof businessLogSchema>;
export type BusinessLogsPage = z.infer<typeof businessLogsPageSchema>;
