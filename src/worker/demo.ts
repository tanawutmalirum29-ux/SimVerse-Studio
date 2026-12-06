// Public UI-only Worker. Deliberately does NOT import the private Worker,
// OAuth code, database or any storage binding. Even if someone configures
// credentials on this Worker, none of its routes can use them.
import {json} from "./http.ts";
type DemoEnv={ASSETS?:{fetch(request:Request):Promise<Response>}};
export default {
 async fetch(request:Request,env:DemoEnv):Promise<Response>{
  const path=new URL(request.url).pathname;
  if(path==="/api/health"&&request.method==="GET")return json({service:"simverse-studio",stage:"draft-assistant-preview",ready:true,mode:"demo",publishingEnabled:false});
  if(path==="/api/v1/me"&&request.method==="GET")return json({mode:"demo",workspace:{id:"demo",name:"พื้นที่ทดลองในเบราว์เซอร์",timezone:"Asia/Bangkok",role:"owner"},compose:{canPrepare:true,uploadEnabled:false},publishingEnabled:false});
  if(path==="/api"||path.startsWith("/api/"))return json({error:{code:"DEMO_ONLY",message:"หน้าเว็บทดลองไม่เชื่อมฐานข้อมูลหรือบัญชีจริง"}},503);
  if(!env.ASSETS||!["GET","HEAD"].includes(request.method))return json({error:{code:"NOT_FOUND",message:"ไม่พบหน้า"}},404);
  const asset=await env.ASSETS.fetch(request),headers=new Headers(asset.headers);
  headers.set("X-Robots-Tag","noindex, nofollow");
  headers.set("Cache-Control","no-store");
  headers.set("X-Content-Type-Options","nosniff");
  headers.set("Referrer-Policy","no-referrer");
  headers.set("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  return new Response(asset.body,{status:asset.status,headers});
 }
};
