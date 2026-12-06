import type { Platform, Capability } from "../core/platforms.ts";
// Planned server-only adapter. No persistent asset library or media variants.
export type PublishIntent = Readonly<{
  batchId: string;
  targetId: string;
  accountId: string;
  temporaryMediaKey: string | null; // provider-specific upload session or transient source only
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
  publish(intent: PublishIntent): Promise<RemoteOutcome>;
  reconcile(intent: PublishIntent, remoteOperationId?: string): Promise<RemoteOutcome>;
}
