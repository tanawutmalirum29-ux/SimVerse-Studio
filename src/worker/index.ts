type Env = { ASSETS?: { fetch(request: Request): Promise<Response> } };
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (path === "/api/health" && request.method === "GET") return json({ service: "simverse-studio", stage: "foundation", ready: false, publishingEnabled: false });
    if (path === "/api" || path.startsWith("/api/")) return json({ error: { code: "FOUNDATION_ONLY", message: "ระบบหลังบ้านยังไม่เปิดใช้งานจริง" } }, 503);
    // Only a data-free prototype; do not deploy with real data before auth is implemented.
    if (env.ASSETS && (request.method === "GET" || request.method === "HEAD")) return env.ASSETS.fetch(request);
    return json({ error: { code: "NOT_FOUND" } }, 404);
  }
};
