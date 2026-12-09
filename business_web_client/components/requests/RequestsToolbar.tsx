"use client";

import { RequestBranchDialog } from "@/components/requests/RequestBranchDialog";
import { RequestTerminalsDialog } from "@/components/requests/RequestTerminalsDialog";
import { Can } from "@/components/shared/Can";
import { Permission } from "@/lib/permissions";
import type { Branch } from "@/types/shared/api";

/** Header actions of the requests page. Creation needs request:create (the backend enforces it too). */
export function RequestsToolbar({ branches }: { branches: Branch[] }) {
  return (
    <Can permission={Permission.REQUEST_CREATE}>
      <RequestTerminalsDialog branches={branches} />
      <RequestBranchDialog />
    </Can>
  );
}
