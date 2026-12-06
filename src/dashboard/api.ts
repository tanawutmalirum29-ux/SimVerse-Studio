export type Session = { workspace:{id:string;name:string;timezone:string;role:"owner"|"editor"|"viewer"}; media:{available:boolean;canImport:boolean;maxBytes:number}; publishingEnabled:false };
export type Asset = {id:string;original_filename:string;size_bytes:number;mime:string;created_at:string;validation_state:string};
export async function api<T>(path:string, init?:RequestInit):Promise<T> {
  const res = await fetch(path,{...init,credentials:"same-origin",cache:"no-store",redirect:"error"});
  if (!res.headers.get("Content-Type")?.includes("application/json")) throw new Error("ยังไม่ได้เชื่อม Worker หรือ Access");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message ?? "ระบบไม่พร้อมใช้งาน");
  return data as T;
}
