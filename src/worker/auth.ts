import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import type { Env } from "./bindings.ts";

export type Config = { origin: string; issuer: string; audience: string; workspaceId: string };
export type Membership = { id: string; name: string; timezone: string; role: "owner" | "editor" | "viewer" };
export type KeyResolver = (issuer: string) => JWTVerifyGetKey;
const keys = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
const remoteKeys: KeyResolver = issuer => {
  let resolver = keys.get(issuer);
  if (!resolver) {
    resolver = createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs"), { timeoutDuration: 5000, cooldownDuration: 30000, cacheMaxAge: 300000 });
    keys.set(issuer, resolver);
  }
  return resolver;
};
export function readConfig(env: Env): Config | null {
  const origin = env.STUDIO_ORIGIN, issuer = env.ACCESS_ISSUER, audience = env.ACCESS_AUD, workspaceId = env.WORKSPACE_ID;
  if (!origin || !issuer || !audience?.trim() || !workspaceId || !/^[a-zA-Z0-9_-]{1,80}$/.test(workspaceId)) return null;
  try {
    const u = new URL(origin);
    if (u.protocol !== "https:" || u.origin !== origin || u.username || u.password) return null;
  } catch { return null; }
  // A trusted deployment setting, never inferred from token claims or request headers.
  if (!/^https:\/\/[a-z0-9][a-z0-9-]*\.cloudflareaccess\.com$/.test(issuer)) return null;
  return { origin, issuer, audience, workspaceId };
}
export async function verifyIdentity(request: Request, config: Config, resolve: KeyResolver = remoteKeys): Promise<string | null> {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token || token.length > 16384) return null;
  try {
    const { payload } = await jwtVerify(token, resolve(config.issuer), {
      algorithms: ["RS256"], issuer: config.issuer, audience: config.audience, requiredClaims: ["sub", "exp", "iat"]
    });
    if (typeof payload.sub !== "string" || !payload.sub.trim() || payload.sub.length > 255 || typeof payload.iat !== "number" || !Number.isFinite(payload.iat) || payload.iat > Date.now() / 1000 + 30) return null;
    return payload.sub;
  } catch { return null; }
}
export async function membership(env: Env, config: Config, subject: string): Promise<Membership | null> {
  if (!env.DB) return null;
  const row = await env.DB.prepare(
    "SELECT w.id,w.name,w.timezone,m.role FROM workspaces w JOIN members m ON m.workspace_id=w.id WHERE w.id=? AND m.identity_subject=?"
  ).bind(config.workspaceId, subject).first<Membership>();
  if (!row || !["owner","editor","viewer"].includes(row.role)) return null;
  return row;
}
export function sameOriginMutation(request: Request, config: Config): boolean {
  // GET/HEAD are read-only except the OAuth callback, which verifies a one-time
  // state bound to the authenticated owner; unsafe methods require exact Origin.
  if (request.method === "GET" || request.method === "HEAD") return true;
  return request.headers.get("Origin") === config.origin &&
    (!request.headers.has("Sec-Fetch-Site") || request.headers.get("Sec-Fetch-Site") === "same-origin");
}
