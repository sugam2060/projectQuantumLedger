import type { Metadata } from "next";
import { RequestBusinessLayout } from "@/components/request_business/RequestBusinessLayout";
import { RequestWizard } from "@/components/request_business/RequestWizard";

export const metadata: Metadata = {
  title: "Request a business",
  description: "Apply for a Fortis business account. Our team verifies your KYC documents and provisions your workspace.",
};

export default function RequestBusinessPage() {
  return (
    <RequestBusinessLayout>
      <RequestWizard />
    </RequestBusinessLayout>
  );
}
