"use client";

import { useState } from "react";
import { RevocationDialog } from "@/components/requests/RevocationDialog";
import { Can } from "@/components/shared/Can";
import { Button } from "@/components/ui/button";
import { Permission } from "@/lib/permissions";

export function RequestBranchRevocation({ branchId, branchName }: { branchId: string; branchName: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Can permission={Permission.REQUEST_CREATE}>
      <Button variant="outline" className="w-fit" onClick={() => setOpen(true)}>Request branch revocation</Button>
      <RevocationDialog target={open ? { kind: "branch_revoke", branchId } : null} name={branchName} onClose={() => setOpen(false)} />
    </Can>
  );
}
