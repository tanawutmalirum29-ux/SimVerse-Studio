import type {Env} from "./bindings.ts";
import type {Config,Membership} from "./auth.ts";
import {fail,json} from "./http.ts";
import {randomSecret,hashSecret,pkceChallenge,sealSecret,openSecret} from "./youtube-crypto.ts";

export const YOUTUBE_READ_SCOPE="https://www.googleapis.com/auth/youtube.readonly";
const AUTH="https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN="https://oauth2.googleapis.com/token";
const CHANNEL="https://www.googleapis.com/youtube/v3/channels";
const REVOKE="https://oauth2.googleapis.com/revoke";
const CALLBACK="/api/v1/oauth/youtube/callback";
const FLOW_TTL=10*60*1000;
export type ProviderFetch=(url:string,init?:RequestInit)=>Promise<Response>;
type Link={flow_hash:string;phase:"pending"|"exchanging"|"connected"|"failed"|"revoking";owner_subject:string|null;deadline_ms:number|null;verifier_box:string|null;token_box:string|null;channel_id:string|null;channel_title:string|null;expires_ms:number|null;checked_at:string|null};
function settings(env:Env){
  if(env.ENABLE_YOUTUBE_READ!=="true"||!env.GOOGLE_CLIENT_ID?.trim()||!env.GOOGLE_CLIENT_SECRET?.trim()||!env.YOUTUBE_TOKEN_KEY_HEX||!/^[a-f0-9]{64}$/i.test(env.YOUTUBE_TOKEN_KEY_HEX))return null;
  return {id:env.GOOGLE_CLIENT_ID,secret:env.GOOGLE_CLIENT_SECRET,key:env.YOUTUBE_TOKEN_KEY_HEX};
}
function owner(member:Membership){if(member.role!=="owner")fail(403,"FORBIDDEN","เฉพาะเจ้าของพื้นที่ทำงานเท่านั้น");}
function db(env:Env){if(!env.DB)fail(503,"SETUP_REQUIRED","ยังไม่ได้ตั้งค่าฐานข้อมูล");return env.DB;}
async function link(env:Env,workspace:string){
  return db(env).prepare("SELECT flow_hash,phase,owner_subject,deadline_ms,verifier_box,token_box,channel_id,channel_title,expires_ms,checked_at FROM youtube_links WHERE workspace_id=?").bind(workspace).first<Link>();
}
function redirect(config:Config,outcome:"connected"|"denied"|"failed"|"expired"){
  return new Response(null,{status:303,headers:{Location:config.origin+"/?youtube="+outcome,"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}});
}
async function providerJson(call:ProviderFetch,url:string,init:RequestInit){
  // Fixed official hosts, no automatic redirects (credentials must not follow redirects).
  const response=await call(url,{...init,redirect:"error",signal:AbortSignal.timeout(12000),cache:"no-store"});
  if(!response.ok||response.status>=300)throw new Error("PROVIDER_REJECTED");
  return await response.json() as Record<string,unknown>;
}
export async function youtubeStatus(env:Env,member:Membership){
  const cfg=settings(env);
  // Access + D1 remain sufficient for the base preview.
  const row=await link(env,member.id);
  const now=Date.now();
  const connected=!!cfg&&row?.phase==="connected"&&(row.expires_ms??0)>now;
  const revoking=row?.phase==="revoking"&&(row.deadline_ms??0)>now;
  const status=revoking?"revoking":!cfg?"disabled":connected?"connected":row?.phase==="connected"?"expired":row?.phase==="pending"||row?.phase==="exchanging"||row?.phase==="revoking"?((row.deadline_ms??0)>now?"pending":"expired"):row?.phase==="failed"?"failed":"disconnected";
  return json({configured:!!cfg,status,canConnect:!!cfg&&member.role==="owner"&&!connected&&!revoking&&status!=="pending",canDisconnect:member.role==="owner"&&!!row&&!revoking,channel:connected?{id:row!.channel_id,title:row!.channel_title,checkedAt:row!.checked_at,expiresAt:new Date(row!.expires_ms!).toISOString()}:null,publishingEnabled:false});
}
export async function youtubeConnect(env:Env,config:Config,member:Membership,subject:string){
  owner(member);const cfg=settings(env);
  if(!cfg)fail(503,"YOUTUBE_SETUP_REQUIRED","ยังไม่ได้ตั้งค่า Google OAuth");
  const state=randomSecret(),flow=await hashSecret(state),verifier=randomSecret(),now=Date.now();
  const verifierBox=await sealSecret(cfg.key,member.id,flow,"pkce",verifier);
  const row=await db(env).prepare(`
    INSERT INTO youtube_links(workspace_id,flow_hash,phase,owner_subject,deadline_ms,verifier_box)
    VALUES(?,?,'pending',?,?,?)
    ON CONFLICT(workspace_id) DO UPDATE SET flow_hash=excluded.flow_hash,phase='pending',
      owner_subject=excluded.owner_subject,deadline_ms=excluded.deadline_ms,verifier_box=excluded.verifier_box,
      token_box=NULL,channel_id=NULL,channel_title=NULL,expires_ms=NULL,checked_at=NULL
    WHERE youtube_links.phase='failed'
       OR (youtube_links.phase IN ('pending','exchanging','revoking') AND youtube_links.deadline_ms<=?)
       OR (youtube_links.phase='connected' AND youtube_links.expires_ms<=?)
    RETURNING flow_hash
  `).bind(member.id,flow,subject,now+FLOW_TTL,verifierBox,now,now).first<{flow_hash:string}>();
  if(!row)fail(409,"YOUTUBE_LINK_ACTIVE","มีการเชื่อมบัญชีหรือคำขออยู่แล้ว กรุณายกเลิกก่อนเริ่มใหม่");
  const url=new URL(AUTH);
  url.search=new URLSearchParams({client_id:cfg.id,redirect_uri:config.origin+CALLBACK,response_type:"code",scope:YOUTUBE_READ_SCOPE,state,code_challenge:await pkceChallenge(verifier),code_challenge_method:"S256",access_type:"online",prompt:"select_account consent"}).toString();
  return json({authorizationUrl:url.toString()});
}
export async function youtubeCallback(request:Request,env:Env,config:Config,member:Membership,subject:string,call:ProviderFetch){
  owner(member);const cfg=settings(env);
  if(!cfg)return redirect(config,"failed");
  const url=new URL(request.url),states=url.searchParams.getAll("state"),codes=url.searchParams.getAll("code");
  if(states.length!==1||!/^[A-Za-z0-9_-]{43}$/.test(states[0]))return redirect(config,"expired");
  const flow=await hashSecret(states[0]),now=Date.now();
  const row=await link(env,member.id);
  if(!row||row.phase!=="pending"||row.owner_subject!==subject||row.flow_hash!==flow||!row.verifier_box||(row.deadline_ms??0)<=now)return redirect(config,"expired");
  const claimed=await db(env).prepare("UPDATE youtube_links SET phase='exchanging',verifier_box=NULL WHERE workspace_id=? AND flow_hash=? AND phase='pending' AND owner_subject=? AND deadline_ms>? RETURNING flow_hash").bind(member.id,flow,subject,now).first<{flow_hash:string}>();
  if(!claimed)return redirect(config,"expired");
  const markFailed=()=>db(env).prepare("UPDATE youtube_links SET phase='failed',owner_subject=NULL,deadline_ms=NULL WHERE workspace_id=? AND flow_hash=? AND phase='exchanging'").bind(member.id,flow).run();
  if(url.searchParams.has("error")||codes.length!==1||!codes[0]||codes[0].length>2048){await markFailed();return redirect(config,url.searchParams.has("error")?"denied":"failed");}
  try{
    const verifier=await openSecret(cfg.key,member.id,flow,"pkce",row.verifier_box);
    const result=await providerJson(call,TOKEN,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:cfg.id,client_secret:cfg.secret,code:codes[0],code_verifier:verifier,grant_type:"authorization_code",redirect_uri:config.origin+CALLBACK})});
    const access=result.access_token,expires=result.expires_in,scope=result.scope;
    if(typeof access!=="string"||access.length<1||access.length>8192||typeof result.token_type!=="string"||result.token_type.toLowerCase()!=="bearer"||typeof expires!=="number"||!Number.isInteger(expires)||expires<1||expires>86400||typeof scope!=="string"||scope.trim()!==YOUTUBE_READ_SCOPE)throw new Error("UNEXPECTED_GRANT");
    const expiresAt=Date.now()+expires*1000;
    const channelUrl=new URL(CHANNEL);
    channelUrl.search=new URLSearchParams({part:"snippet",mine:"true",maxResults:"2",fields:"nextPageToken,items(id,snippet(title))"}).toString();
    const profile=await providerJson(call,channelUrl.toString(),{method:"GET",headers:{Authorization:"Bearer "+access}});
    if(!Array.isArray(profile.items)||profile.items.length!==1||profile.nextPageToken)throw new Error("CHANNEL_SELECTION_REQUIRED");
    const channel=profile.items[0] as {id?:unknown;snippet?:{title?:unknown}};
    if(typeof channel?.id!=="string"||!/^UC[A-Za-z0-9_-]{22}$/.test(channel.id)||typeof channel.snippet?.title!=="string"||!channel.snippet.title.trim()||channel.snippet.title.length>300)throw new Error("INVALID_CHANNEL");
    const box=await sealSecret(cfg.key,member.id,flow,"access",access);
    // A disconnect, replaced/expired flow or owner removal during network calls
    // must not silently reconnect the channel.
    const saved=await db(env).prepare(`
      UPDATE youtube_links SET phase='connected',owner_subject=NULL,deadline_ms=NULL,
      token_box=?,channel_id=?,channel_title=?,expires_ms=?,checked_at=?
      WHERE workspace_id=? AND flow_hash=? AND phase='exchanging' AND deadline_ms>?
        AND EXISTS(SELECT 1 FROM members WHERE workspace_id=? AND identity_subject=? AND role='owner')
      RETURNING flow_hash
    `).bind(box,channel.id,channel.snippet.title,expiresAt,new Date().toISOString(),member.id,flow,Date.now(),member.id,subject).first<{flow_hash:string}>();
    return redirect(config,saved?"connected":"expired");
  }catch{await markFailed();return redirect(config,"failed");}
}
export async function youtubeDisconnect(env:Env,member:Membership,call:ProviderFetch){
  owner(member);
  const row=await link(env,member.id);
  if(!row)return json({disconnected:true,providerRevoked:false,googleAccountReviewRequired:true});
  const now=Date.now();
  if(row.phase==="revoking"&&(row.deadline_ms??0)>now)fail(409,"YOUTUBE_REVOCATION_PENDING","กำลังถอนสิทธิ์ กรุณาตรวจสถานะอีกครั้ง");
  // Reserve a short-lived revocation tombstone before the upstream request.
  // Clear all local credential/metadata fields immediately, prevent concurrent
  // reconnect and reject delayed callbacks. Do not touch the remote videos.
  const claim=await db(env).prepare(`
    UPDATE youtube_links SET phase='revoking',deadline_ms=?,owner_subject=NULL,
      verifier_box=NULL,token_box=NULL,channel_id=NULL,channel_title=NULL,expires_ms=NULL,checked_at=NULL
    WHERE workspace_id=? AND flow_hash=? AND phase=?
    RETURNING flow_hash
  `).bind(now+60000,member.id,row.flow_hash,row.phase).first<{flow_hash:string}>();
  if(!claim)fail(409,"YOUTUBE_LINK_CHANGED","สถานะเปลี่ยนแล้ว กรุณาตรวจสอบอีกครั้ง");
  let revoked=false;
  const cfg=settings(env);
  if(row.token_box&&cfg){
    try{
      const access=await openSecret(cfg.key,member.id,row.flow_hash,"access",row.token_box);
      const response=await call(REVOKE,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({token:access}),redirect:"error",signal:AbortSignal.timeout(12000),cache:"no-store"});
      revoked=response.ok;
    }catch{/* Local access is already removed. User can revoke in Google Account. */}
  }
  // Only release this tombstone, never a later connection.
  await db(env).prepare("DELETE FROM youtube_links WHERE workspace_id=? AND flow_hash=? AND phase='revoking' AND deadline_ms=?").bind(member.id,row.flow_hash,now+60000).run();
  return json({disconnected:true,providerRevoked:revoked,googleAccountReviewRequired:!revoked});
}
