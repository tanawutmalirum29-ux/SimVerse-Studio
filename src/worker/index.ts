import type { Env } from "./bindings.ts";
import { readConfig, verifyIdentity, membership, sameOriginMutation, type KeyResolver } from "./auth.ts";
import { errorResponse, fail, json } from "./http.ts";
import {listPlans,createPlan,updatePlan,deletePlan} from "./plans.ts";
import {youtubeStatus,youtubeConnect,youtubeCallback,youtubeDisconnect,type ProviderFetch} from "./youtube.ts";

export function createStudioWorker(keyResolver?: KeyResolver,providerFetch:ProviderFetch=(url,init)=>fetch(url,init)) {
  return {
    async fetch(request: Request, env: Env): Promise<Response> {
      const url = new URL(request.url), path = url.pathname;
      if (path === "/api/health" && request.method === "GET") return json({ service:"simverse-studio",stage:"queue-foundation",ready:false,publishingEnabled:false });
      try {
        const config = readConfig(env);
        if (!config || !env.DB) fail(503,"SETUP_REQUIRED","ระบบยังไม่ได้ตั้งค่า Access และฐานข้อมูล");
        if (url.origin !== config.origin) fail(403,"FORBIDDEN","ไม่อนุญาตให้เข้าถึงผ่านโดเมนนี้");
        const subject = await verifyIdentity(request,config,keyResolver);
        if (!subject) fail(401,"UNAUTHENTICATED","กรุณาเข้าสู่ระบบผ่าน Cloudflare Access");
        const member = await membership(env,config,subject);
        if (!member) fail(403,"FORBIDDEN","บัญชีนี้ไม่ได้รับสิทธิ์ในพื้นที่ทำงาน");
        if (!sameOriginMutation(request,config)) fail(403,"ORIGIN_DENIED","คำขอไม่ได้มาจากเว็บไซต์ที่ได้รับอนุญาต");
        if (path === "/api/v1/me" && request.method === "GET") return json({
          workspace:{id:member.id,name:member.name,timezone:member.timezone,role:member.role},
          compose:{canPrepare:member.role!=="viewer",uploadEnabled:false},
          publishingEnabled:false
        });
        if(path==="/api/v1/accounts/youtube"&&request.method==="GET")return await youtubeStatus(env,member);
        if(path==="/api/v1/accounts/youtube/connect"&&request.method==="POST")return await youtubeConnect(env,config,member,subject);
        if(path==="/api/v1/oauth/youtube/callback"&&request.method==="GET")return await youtubeCallback(request,env,config,member,subject,providerFetch);
        if(path==="/api/v1/accounts/youtube"&&request.method==="DELETE")return await youtubeDisconnect(env,member,providerFetch);
        if(path==="/api/v1/plans"&&request.method==="GET")return await listPlans(env,member,url);
        if(path==="/api/v1/plans"&&request.method==="POST")return await createPlan(request,env,member,subject);
        const plan=/^\/api\/v1\/plans\/([a-zA-Z0-9-]{1,80})$/.exec(path);
        if(plan&&request.method==="PATCH")return await updatePlan(request,env,member,plan[1]);
        if(plan&&request.method==="DELETE")return await deletePlan(request,env,member,plan[1]);
        // Plans are metadata only. No library, media upload, activation or publishing API.
        if (path === "/api" || path.startsWith("/api/")) fail(503,"FEATURE_DISABLED","ฟังก์ชันนี้ยังไม่เปิดใช้งาน");
        if (env.ASSETS && (request.method === "GET" || request.method === "HEAD")) {
          const asset = await env.ASSETS.fetch(request);
          const headers = new Headers(asset.headers);
          headers.set("Cache-Control","private, no-store");
          headers.set("X-Content-Type-Options","nosniff");
          headers.set("Referrer-Policy","no-referrer");
          headers.set("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
          return new Response(asset.body,{status:asset.status,headers});
        }
        fail(404,"NOT_FOUND","ไม่พบหน้า");
      } catch (error) { return errorResponse(error); }
    }
  };
}
export default createStudioWorker();
