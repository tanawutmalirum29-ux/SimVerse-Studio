import type { Platform, Capability } from "../core/platforms.ts";
// Planned typed boundary. Implement one adapter per provider with reviewed scopes.
// Never pass OAuth credentials to the browser, queue message or log.
export type PublishIntent = Readonly<{
  targetId: string;
  accountId: string;
  assetId: string;
  variantId: string;
  title: string;
  caption: string;
  scheduledAt: string | null;
  approvedSnapshotHash: string;
  idempotencyKey: string;
}>;
export type RemoteOutcome =
  | { kind: "accepted"; remoteOperationId: string }
  | { kind: "published"; remotePostId: string }
  | { kind: "unknown"; remoteOperationId?: string }
  | { kind: "blocked"; reason: string }
  | { kind: "not_sent"; retryAfterSeconds?: number }
  | { kind: "failed"; reason: string };
export interface PlatformAdapter {
  readonly platform: Platform;
  discoverCapabilities(accountId: string): Promise<readonly Capability[]>;
  validate(intent: PublishIntent): Promise<readonly string[]>;
  // Server must persist attempt/operation IDs and acquire a lease before calling.
  publish(intent: PublishIntent): Promise<RemoteOutcome>;
  // Read-only reconciliation; never blindly re-upload when outcome is unknown.
  reconcile(intent: PublishIntent, remoteOperationId?: string): Promise<RemoteOutcome>;
}
