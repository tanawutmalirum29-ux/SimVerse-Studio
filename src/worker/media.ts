import type { Env } from "./bindings.ts";
import type { Membership } from "./auth.ts";
import { fail, json } from "./http.ts";

export const MAX_PREVIEW_BYTES = 16 * 1024 * 1024;
const PAGE_SIZE = 50;
type Asset = { id: string; original_filename: string; size_bytes: number; mime: string; created_at: string; validation_state: string };
type AssetObject = Asset & { object_key: string };
const publicColumns = "id,original_filename,size_bytes,mime,created_at,validation_state";
function publicAsset(row: AssetObject | Asset): Asset {
  return { id: row.id, original_filename: row.original_filename, size_bytes: row.size_bytes, mime: row.mime, created_at: row.created_at, validation_state: row.validation_state };
}
function storage(env: Env) {
  if (!env.DB || !env.MEDIA) fail(503,"MEDIA_UNAVAILABLE","ยังไม่ได้ตั้งค่าฐานข้อมูลหรือคลังวิดีโอ");
  return { db: env.DB, bucket: env.MEDIA };
}
function cleanFilename(value: string | null): string {
  const basename = (value ?? "clip.mp4").normalize("NFC").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,"").split(/[\\/]/).pop()?.trim() ?? "";
  const stem = Array.from(basename.replace(/\.mp4$/i,"")).slice(0,100).join("");
  return (stem || "clip") + ".mp4";
}
async function readBounded(request: Request): Promise<Uint8Array<ArrayBuffer>> {
  const declared = request.headers.get("Content-Length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) <= 0 || Number(declared) > MAX_PREVIEW_BYTES)) {
    fail(413,"FILE_TOO_LARGE","ระยะทดลองรองรับ MP4 ไม่เกิน 16 MiB");
  }
  if (!request.body) fail(422,"INVALID_MEDIA","ไม่พบข้อมูลไฟล์");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      total += part.value.byteLength;
      if (total > MAX_PREVIEW_BYTES) {
        try { await reader.cancel(); } catch { /* do not retain oversize data */ }
        fail(413,"FILE_TOO_LARGE","ระยะทดลองรองรับ MP4 ไม่เกิน 16 MiB");
      }
      chunks.push(part.value);
    }
  } finally { reader.releaseLock(); }
  if (total === 0 || (declared !== null && total !== Number(declared))) fail(422,"INVALID_MEDIA","ขนาดข้อมูลไม่ตรงหรือไฟล์ว่าง");
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.byteLength; }
  return bytes;
}
// Only a top-level ISO BMFF box sanity check. This is NOT codec verification,
// malware scanning or provider-format validation. Stored uploads remain unvalidated for publishing.
export function plausibleMp4(bytes: Uint8Array): boolean {
  if (bytes.length < 32) return false;
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let offset = 0, count = 0;
  let ftyp = false, moov = false, mdat = false;
  while (offset < bytes.length) {
    if (++count > 10000 || bytes.length - offset < 8) return false;
    let size = view.getUint32(offset);
    const type = String.fromCharCode(...bytes.subarray(offset+4,offset+8));
    let header = 8;
    if (size === 1) {
      if (bytes.length-offset < 16) return false;
      const wide = view.getBigUint64(offset+8);
      if (wide > BigInt(bytes.length-offset)) return false;
      size = Number(wide); header = 16;
    } else if (size === 0) size = bytes.length-offset;
    if (size < header || size > bytes.length-offset) return false;
    if (count === 1 && type !== "ftyp") return false;
    if (type === "ftyp") {
      if (ftyp || size < header+8) return false;
      ftyp = true;
    }
    if (type === "moov" && size > header) moov = true;
    if (type === "mdat" && size > header) mdat = true;
    offset += size;
  }
  return ftyp && moov && mdat && offset === bytes.length;
}
export async function listAssets(env: Env, member: Membership, url: URL): Promise<Response> {
  const { db } = storage(env);
  const cursor = url.searchParams.get("before");
  let rows: Asset[];
  if (cursor) {
    if (cursor.length > 80) fail(400,"INVALID_CURSOR","ตัวชี้รายการไม่ถูกต้อง");
    const previous = await db.prepare("SELECT created_at,id FROM assets WHERE workspace_id=? AND id=? AND state='ready'").bind(member.id,cursor).first<{created_at:string;id:string}>();
    if (!previous) fail(404,"NOT_FOUND","ไม่พบรายการ");
    rows = (await db.prepare("SELECT "+publicColumns+" FROM assets WHERE workspace_id=? AND state='ready' AND (created_at<? OR (created_at=? AND id<?)) ORDER BY created_at DESC,id DESC LIMIT ?").bind(member.id,previous.created_at,previous.created_at,previous.id,PAGE_SIZE+1).all<Asset>()).results;
  } else rows = (await db.prepare("SELECT "+publicColumns+" FROM assets WHERE workspace_id=? AND state='ready' ORDER BY created_at DESC,id DESC LIMIT ?").bind(member.id,PAGE_SIZE+1).all<Asset>()).results;
  return json({ items: rows.slice(0,PAGE_SIZE).map(publicAsset), nextCursor: rows.length>PAGE_SIZE ? rows[PAGE_SIZE-1].id : null });
}
export async function importAsset(request: Request, env: Env, member: Membership, url: URL): Promise<Response> {
  if (member.role === "viewer") fail(403,"FORBIDDEN","ไม่มีสิทธิ์นำเข้าวิดีโอ");
  if (env.ENABLE_PREVIEW_UPLOAD !== "true") fail(503,"MEDIA_DISABLED","ยังไม่ได้เปิดนำเข้าไฟล์ระยะทดลอง");
  const { db, bucket } = storage(env);
  const mime = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (mime !== "video/mp4" && mime !== "application/octet-stream") fail(415,"INVALID_MEDIA","รองรับเฉพาะไฟล์ MP4");
  const filename = cleanFilename(url.searchParams.get("filename"));
  const bytes = await readBounded(request);
  if (!plausibleMp4(bytes)) fail(422,"INVALID_MEDIA","โครงสร้าง MP4 ไม่ถูกต้องหรือยังบันทึกไม่เสร็จ");
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)), b=>b.toString(16).padStart(2,"0")).join("");
  const existing = await db.prepare("SELECT "+publicColumns+",object_key,state FROM assets WHERE workspace_id=? AND sha256=?").bind(member.id,digest).first<AssetObject & {state:string}>();
  if (existing) {
    if (existing.state !== "ready" || !(await bucket.head(existing.object_key))) fail(409,"ASSET_REVIEW_REQUIRED","ไฟล์เดิมต้องตรวจสอบก่อน กรุณาแจ้งผู้ดูแล");
    return json({ asset: publicAsset(existing), duplicate: true });
  }
  // Same content has same private object key in a single workspace. Retrying after
  // an interrupted DB write is safe. Never delete on uncertain outcomes.
  const key = "originals/"+member.id+"/"+digest+".mp4";
  await bucket.put(key,bytes.buffer,{sha256:digest,httpMetadata:{contentType:"video/mp4"}});
  const id = crypto.randomUUID();
  const result = await db.prepare("INSERT INTO assets(id,workspace_id,sha256,object_key,size_bytes,mime,state,created_at,original_filename,validation_state) VALUES(?,?,?,?,?,'video/mp4','ready',?,?,'structure_only') ON CONFLICT(workspace_id,sha256) DO NOTHING").bind(id,member.id,digest,key,bytes.byteLength,new Date().toISOString(),filename).run();
  void result;
  const saved = await db.prepare("SELECT "+publicColumns+",object_key,state FROM assets WHERE workspace_id=? AND sha256=?").bind(member.id,digest).first<AssetObject & {state:string}>();
  if (!saved || saved.state !== "ready") fail(409,"ASSET_REVIEW_REQUIRED","ไฟล์ต้องตรวจสอบก่อน");
  return json({ asset: publicAsset(saved), duplicate: saved.id !== id }, saved.id === id ? 201 : 200);
}
export async function downloadAsset(env: Env, member: Membership, id: string): Promise<Response> {
  const { db, bucket } = storage(env);
  const row = await db.prepare("SELECT "+publicColumns+",object_key FROM assets WHERE workspace_id=? AND id=? AND state='ready'").bind(member.id,id).first<AssetObject>();
  if (!row) fail(404,"NOT_FOUND","ไม่พบไฟล์");
  const object = await bucket.get(row.object_key);
  if (!object || object.size !== row.size_bytes) fail(409,"ASSET_REVIEW_REQUIRED","ไฟล์ในคลังต้องตรวจสอบก่อน");
  const encoded = encodeURIComponent(row.original_filename).replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
  return new Response(object.body,{headers:{
    "Content-Type":"application/octet-stream",
    "Content-Length":String(object.size),
    "Content-Disposition":"attachment; filename=\"clip.mp4\"; filename*=UTF-8''"+encoded,
    "Cache-Control":"private, no-store",
    "X-Content-Type-Options":"nosniff",
    "Referrer-Policy":"no-referrer",
    "Content-Security-Policy":"default-src 'none'; sandbox"
  }});
}
