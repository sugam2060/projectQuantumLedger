import { z } from "zod";

export const BUSINESS_REQUEST_STATUSES = ["pending", "approved", "rejected"] as const;
export type BusinessRequestStatus = (typeof BUSINESS_REQUEST_STATUSES)[number];

export type BusinessRequestSummary = {
  id: string;
  legalName: string;
  displayName: string;
  primaryContactName: string;
  primaryContactEmail: string;
  primaryContactPhone: string;
  address: {
    country: string | null;
    city: string | null;
    postalCode: string | null;
    addressLine1: string | null;
    addressLine2: string | null;
  } | null;
  status: BusinessRequestStatus;
  reviewedAt: string | null;
  reviewNotes: string | null;
  provisionedBusinessId: string | null;
  createdAt: string;
};

export type BusinessRequestDetail = BusinessRequestSummary & {
  reviewedBy: string | null;
  documents: {
    panCardFront: string | null;
    panCardBack: string | null;
    businessRegistrationCertificate: string | null;
  };
};

export const rejectRequestFormSchema = z.object({
  notes: z.string().trim().min(1, "Tell the applicant why it was rejected.").max(1000, "Keep it under 1000 characters."),
});

export const rejectRequestActionSchema = z.object({
  requestId: z.uuid(),
  notes: rejectRequestFormSchema.shape.notes,
});

export const approveRequestFormSchema = z.object({
  pan: z.string().trim().min(1, "Enter the business PAN.").max(64, "PAN is too long."),
  ownerEmail: z
    .string()
    .trim()
    .max(320)
    .refine((value) => value === "" || z.email().safeParse(value).success, {
      message: "Enter a valid email address.",
    }),
});

export type RejectRequestFormValues = z.infer<typeof rejectRequestFormSchema>;
export type ApproveRequestFormValues = z.infer<typeof approveRequestFormSchema>;
