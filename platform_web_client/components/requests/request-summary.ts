import { parsePayload, type ServiceRequest } from "@/types/requests/api";

const shortId = (id: string) => id.slice(0, 8).toUpperCase();
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** One-line description of what a request asks for. */
export function summarizeRequest(request: ServiceRequest): string {
  const parsed = parsePayload(request);
  if (!parsed) return "Details unavailable";
  switch (parsed.kind) {
    case "branch_create": {
      const { branch } = parsed.payload;
      return `${branch.name} (${branch.code}) · ${plural(branch.terminalNames.length, "terminal")}`;
    }
    case "terminal_create":
      return `${plural(parsed.payload.terminalNames.length, "terminal")} for ${parsed.payload.branchName ?? shortId(parsed.payload.branchId)}`;
    case "terminal_revoke":
      return `Terminal ${parsed.payload.terminalName ?? shortId(parsed.payload.terminalId)}`;
    case "branch_revoke":
      return `Branch ${parsed.payload.branchName ?? shortId(parsed.payload.branchId)}`;
  }
}

export function isRevokeKind(kind: ServiceRequest["kind"]): boolean {
  return kind === "terminal_revoke" || kind === "branch_revoke";
}
