export const platforms = ["youtube", "facebook", "instagram", "tiktok"] as const;
export type Platform = (typeof platforms)[number];
export type Capability = "readPosts" | "publish" | "schedule" | "analytics" | "comments" | "messages" | "revenue";
export type Grant = {
  connected: boolean;
  approvedCapabilities: readonly Capability[];
  expiresAt: string | null;
  // Must be established by trusted backend from verified account/app permissions.
  businessAccountsApproved?: boolean;
};
export type Gate = { allowed: true } | { allowed: false; code: "UNCONNECTED" | "EXPIRED" | "MISSING_GRANT" | "POLICY_BLOCKED" | "NOT_IMPLEMENTED" };
export const platformInfo: Record<Platform, { label: string; detail: string }> = {
  youtube: { label: "YouTube", detail: "Data API และ Analytics API; ต้องเชื่อม OAuth และตรวจโควตา" },
  facebook: { label: "Facebook Page", detail: "Page, Reels, คอมเมนต์ และ Insights ตามสิทธิ์ Meta" },
  instagram: { label: "Instagram", detail: "บัญชี Professional; สิทธิ์ตาม Instagram API" },
  tiktok: { label: "TikTok", detail: "Business Accounts API เมื่อได้รับอนุมัติ; มีการเผยแพร่ด้วยตนเองเป็นทางเลือก" }
};
export function capabilityGate(platform: Platform, capability: Capability, grant: Grant, implemented: boolean = false, now = Date.now()): Gate {
  if (platform === "tiktok" && (capability === "publish" || capability === "schedule") && !grant.businessAccountsApproved) return { allowed: false, code: "POLICY_BLOCKED" };
  if (!grant.connected) return { allowed: false, code: "UNCONNECTED" };
  if (grant.expiresAt !== null && (!Number.isFinite(Date.parse(grant.expiresAt)) || Date.parse(grant.expiresAt) <= now)) return { allowed: false, code: "EXPIRED" };
  if (!grant.approvedCapabilities.includes(capability)) return { allowed: false, code: "MISSING_GRANT" };
  if (!implemented) return { allowed: false, code: "NOT_IMPLEMENTED" };
  return { allowed: true };
}
