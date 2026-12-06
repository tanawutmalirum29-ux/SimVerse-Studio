export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status=status; this.code=code; }
}
export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: {
    "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer"
  } });
}
export function fail(status: number, code: string, message: string): never {
  throw new HttpError(status, code, message);
}
export function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) return json({ error: { code: error.code, message: error.message } }, error.status);
  return json({ error: { code: "SERVICE_UNAVAILABLE", message: "บริการไม่พร้อมใช้งาน กรุณาตรวจสอบการตั้งค่าและลองใหม่" } }, 503);
}
