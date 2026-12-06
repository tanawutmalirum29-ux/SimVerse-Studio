// Foundation domain rules only; persistence, authorization and execution remain server-side tasks.
export type PublishState = "draft" | "approved" | "scheduled" | "queued" | "uploading" | "processing" | "reconcile" | "published" | "retry_wait" | "blocked" | "manual_required" | "cancelled" | "failed";
const transitions: Record<PublishState, readonly PublishState[]> = {
  draft: ["approved", "cancelled"],
  approved: ["scheduled", "queued", "manual_required", "blocked", "cancelled"],
  scheduled: ["queued", "blocked", "cancelled"],
  queued: ["uploading", "blocked", "cancelled"],
  uploading: ["processing", "reconcile", "retry_wait", "blocked", "failed"],
  processing: ["published", "reconcile", "blocked", "failed"],
  reconcile: ["processing", "published", "retry_wait", "blocked", "failed"],
  published: [],
  retry_wait: ["queued", "blocked", "cancelled", "failed"],
  blocked: ["approved", "cancelled", "manual_required"],
  manual_required: ["reconcile", "cancelled"],
  cancelled: [],
  failed: []
};
export function canTransition(from: PublishState, to: PublishState): boolean {
  return transitions[from].includes(to);
}
export function assertTransition(from: PublishState, to: PublishState): void {
  if (!canTransition(from, to)) throw new Error("INVALID_TRANSITION");
}
// One stable intent per target, independent of retry attempts or queue delivery.
export function intentKey(workspaceId: string, targetId: string): string {
  if (!workspaceId || !targetId) throw new Error("INVALID_INTENT");
  return JSON.stringify([workspaceId, targetId]);
}
export function classifyFailure(outcome: "definitely_not_sent" | "unknown_outcome" | "permission_denied" | "invalid_payload" | "confirmed_rate_limited"): PublishState {
  switch (outcome) {
    case "unknown_outcome": return "reconcile";
    case "definitely_not_sent":
    case "confirmed_rate_limited": return "retry_wait";
    case "permission_denied": return "blocked";
    case "invalid_payload": return "failed";
  }
}
