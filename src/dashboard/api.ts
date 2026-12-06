import {demoApi} from './demo-api.ts';
let demoMode=false;
export type Session = { mode?:"demo"; workspace:{id:string;name:string;timezone:string;role:"owner"|"editor"|"viewer"}; compose:{canPrepare:boolean;uploadEnabled:false}; publishingEnabled:false };
export async function api<T>(path:string, init?:RequestInit):Promise<T> {
  if(demoMode&&path!=="/api/v1/me")return demoApi<T>(path,init);
  const res = await fetch(path,{...init,credentials:"same-origin",cache:"no-store",redirect:"error"});
  if (!res.headers.get("Content-Type")?.includes("application/json")) throw new Error("ยังไม่ได้เชื่อม Worker หรือ Access");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message ?? "ระบบไม่พร้อมใช้งาน");
  if(path==="/api/v1/me")demoMode=data.mode==="demo";
  return data as T;
}
