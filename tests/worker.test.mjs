import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {generateKeyPair,exportJWK,createLocalJWKSet,SignJWT} from "jose";
import worker,{createStudioWorker} from "../src/worker/index.ts";

const origin="https://studio.example.test",issuer="https://example.cloudflareaccess.com",audience="test-audience";
const {privateKey,publicKey}=await generateKeyPair("RS256");
const key={...await exportJWK(publicKey),kid:"test-key",alg:"RS256",use:"sig"};
const app=createStudioWorker(()=>createLocalJWKSet({keys:[key]}));
async function token(subject="owner",{aud=audience,iss=issuer,expires="1h",nbf}={}){
 let jwt=new SignJWT({}).setProtectedHeader({alg:"RS256",kid:"test-key"}).setSubject(subject).setIssuer(iss).setAudience(aud).setIssuedAt().setExpirationTime(expires);
 if(nbf!==undefined)jwt=jwt.setNotBefore(nbf);
 return jwt.sign(privateKey);
}
function setup(){
 const sqlite=new DatabaseSync(":memory:");
 for(const migration of ["0001_foundation.sql","0002_transient_publish.sql","0003_youtube_read.sql","0004_publication_plans.sql"])sqlite.exec(readFileSync(new URL("../migrations/"+migration,import.meta.url),"utf8"));
 sqlite.exec("INSERT INTO workspaces(id,name,created_at) VALUES('one','Studio','2026-12-06'),('two','Other','2026-12-06'); INSERT INTO members VALUES('one','owner','owner'),('one','editor','editor'),('one','viewer','viewer'),('two','other','owner');");
 const DB={prepare(sql){let params=[];const statement=sqlite.prepare(sql);return {bind(...v){params=v;return this;},async first(){return statement.get(...params)??null;},async all(){return {results:statement.all(...params)};},async run(){return statement.run(...params);}};}};
 return {sqlite,env:{DB,STUDIO_ORIGIN:origin,ACCESS_ISSUER:issuer,ACCESS_AUD:audience,WORKSPACE_ID:"one",ASSETS:{async fetch(){return new Response("private UI");}}}};
}
function request(path,jwt,init={}){
 const headers=new Headers(init.headers);
 if(jwt)headers.set("Cf-Access-Jwt-Assertion",jwt);
 return new Request(origin+path,{...init,headers});
}
test("unconfigured worker denies private routes and static assets",async()=>{
 const health=await worker.fetch(request("/api/health"),{});
 assert.equal((await health.json()).ready,false);
 assert.equal(health.headers.get("Cache-Control"),"private, no-store");
 for(const path of ["/","/assets/a.js","/api/v1/me","/api/publish"])assert.equal((await worker.fetch(request(path),{ASSETS:{fetch(){throw Error("not allowed");}}})).status,503);
});
test("JWT verification, workspace membership and no storage requirement",async()=>{
 const {env,sqlite}=setup();
 try{
  assert.equal((await app.fetch(request("/api/v1/me",null,{headers:{"Cf-Access-Authenticated-User-Email":"owner@example.test"}}),env)).status,401);
  for(const t of [await token("owner",{aud:"wrong"}),await token("owner",{iss:"https://other.cloudflareaccess.com"}),await token("owner",{expires:"-1h"}),await token("owner",{nbf:"1h"}),"invalid.token.value"])assert.equal((await app.fetch(request("/api/v1/me",t),env)).status,401);
  assert.equal((await app.fetch(request("/",await token("other")),env)).status,403);
  assert.equal((await app.fetch(new Request("https://wrong.example/api/v1/me",{headers:{"Cf-Access-Jwt-Assertion":await token()}}),env)).status,403);
  const response=await app.fetch(request("/api/v1/me",await token()),env);
  assert.equal(response.status,200);const data=await response.json();assert.equal(data.workspace.role,"owner");assert.equal(data.compose.canPrepare,true);assert.equal(data.compose.uploadEnabled,false);assert.equal(data.publishingEnabled,false);
  assert.equal((await (await app.fetch(request("/api/v1/me",await token("viewer")),env)).json()).compose.canPrepare,false);
  const ui=await app.fetch(request("/",await token()),env);assert.equal(ui.status,200);assert.match(ui.headers.get("Content-Security-Policy"),/media-src 'self' blob:/);
 }finally{sqlite.close();}
});
test("old library routes, direct deletion, upload and publish are not exposed",async()=>{
 const {env,sqlite}=setup();const jwt=await token();
 try{
  for(const path of ["/api/v1/assets","/api/v1/assets/import","/api/v1/assets/x/download","/api/v1/uploads","/api/v1/batches","/api/v1/cleanup","/api/publish"]){
   assert.equal((await app.fetch(request(path,jwt),env)).status,503);
   assert.equal((await app.fetch(request(path,jwt,{method:"POST",headers:{Origin:origin}}),env)).status,503);
  }
  assert.equal((await app.fetch(request("/api/publish",jwt,{method:"POST",headers:{Origin:"https://evil.test"}}),env)).status,403);
  assert.equal((await app.fetch(request("/api/publish",jwt,{method:"POST"}),env)).status,403);
 }finally{sqlite.close();}
});

import {YOUTUBE_READ_SCOPE} from "../src/worker/youtube.ts";
import {hashSecret,pkceChallenge,openSecret} from "../src/worker/youtube-crypto.ts";
const keyHex="ab".repeat(32);
const googleEnv=env=>({...env,ENABLE_YOUTUBE_READ:"true",GOOGLE_CLIENT_ID:"fixture-client",GOOGLE_CLIENT_SECRET:"fixture-secret",YOUTUBE_TOKEN_KEY_HEX:keyHex});
const channelId="UC"+"a".repeat(22);
function googleFixture(){
 const calls=[];
 const provider=async(url,init)=>{
  calls.push({url,init});
  if(url==="https://oauth2.googleapis.com/token")return Response.json({access_token:"fixture-access-token",token_type:"Bearer",expires_in:3600,scope:YOUTUBE_READ_SCOPE});
  if(url.startsWith("https://www.googleapis.com/youtube/v3/channels?"))return Response.json({items:[{id:channelId,snippet:{title:"SimVerse test"}}]});
  if(url==="https://oauth2.googleapis.com/revoke")return new Response(null,{status:200});
  throw Error("unexpected host");
 };
 return {calls,provider};
}
const appWith=provider=>createStudioWorker(()=>createLocalJWKSet({keys:[key]}),provider);
const begin=(jwt,instance,env)=>instance.fetch(request("/api/v1/accounts/youtube/connect",jwt,{method:"POST",headers:{Origin:origin}}),env);
async function startFlow(jwt,instance,env){
 const response=await begin(jwt,instance,env);assert.equal(response.status,200);
 const url=new URL((await response.json()).authorizationUrl);
 assert.equal(url.origin,"https://accounts.google.com");assert.equal(url.searchParams.get("scope"),YOUTUBE_READ_SCOPE);
 assert.equal(url.searchParams.get("code_challenge_method"),"S256");assert.equal(url.searchParams.get("access_type"),"online");
 assert.equal(url.searchParams.get("redirect_uri"),origin+"/api/v1/oauth/youtube/callback");
 assert.equal(url.searchParams.has("client_secret"),false);
 return url;
}
const callback=(jwt,instance,env,state,extra="code=fixture-code")=>instance.fetch(request("/api/v1/oauth/youtube/callback?state="+encodeURIComponent(state)+"&"+extra,jwt),env);
const status=(jwt,instance,env)=>instance.fetch(request("/api/v1/accounts/youtube",jwt),env);
test("YouTube is disabled without config; only owner can start or unlink; no provider calls",async()=>{
 const {env,sqlite}=setup();const fixture=googleFixture(),instance=appWith(fixture.provider);
 try{
  const jwt=await token(),editor=await token("editor");
  assert.equal((await (await status(jwt,instance,env)).json()).status,"disabled");
  assert.equal((await begin(jwt,instance,env)).status,503);
  assert.equal((await begin(editor,instance,googleEnv(env))).status,403);
  assert.equal((await instance.fetch(request("/api/v1/accounts/youtube/connect",jwt,{method:"POST",headers:{Origin:"https://evil.test"}}),googleEnv(env))).status,403);
  assert.equal((await instance.fetch(request("/api/v1/accounts/youtube",editor,{method:"DELETE",headers:{Origin:origin}}),googleEnv(env))).status,403);
  assert.equal(fixture.calls.length,0);
 }finally{sqlite.close();}
});
test("owner OAuth verifies state, PKCE, single channel, encrypted token, replay and unlink",async()=>{
 const x=setup(),fixture=googleFixture(),instance=appWith(fixture.provider),env=googleEnv(x.env),jwt=await token();
 try{
  const url=await startFlow(jwt,instance,env),state=url.searchParams.get("state");
  const pending=x.sqlite.prepare("SELECT * FROM youtube_links").get();
  assert.equal(pending.flow_hash,await hashSecret(state));assert.ok(!pending.verifier_box.includes(state));
  assert.equal((await begin(jwt,instance,env)).status,409);
  assert.equal((await callback(jwt,instance,env,"x".repeat(43))).headers.get("Location"),origin+"/?youtube=expired");
  assert.equal((await callback(await token("editor"),instance,env,state)).status,403);
  assert.equal(fixture.calls.length,0);
  const response=await callback(jwt,instance,env,state);
  assert.equal(response.status,303);assert.equal(response.headers.get("Location"),origin+"/?youtube=connected");
  const params=fixture.calls[0].init.body;
  assert.equal(params.get("code"),"fixture-code");assert.equal(await pkceChallenge(params.get("code_verifier")),url.searchParams.get("code_challenge"));
  assert.equal(fixture.calls[0].init.redirect,"error");assert.equal(fixture.calls[1].init.headers.Authorization,"Bearer fixture-access-token");
  assert.equal(new URL(fixture.calls[1].url).searchParams.get("mine"),"true");
  const saved=x.sqlite.prepare("SELECT * FROM youtube_links").get();
  assert.equal(saved.verifier_box,null);assert.equal(saved.owner_subject,null);assert.ok(!saved.token_box.includes("fixture-access-token"));
  assert.equal(await openSecret(keyHex,"one",saved.flow_hash,"access",saved.token_box),"fixture-access-token");
  await assert.rejects(()=>openSecret(keyHex,"two",saved.flow_hash,"access",saved.token_box));
  const shown=await (await status(jwt,instance,env)).json();assert.equal(shown.status,"connected");assert.equal(shown.channel.title,"SimVerse test");assert.equal(shown.publishingEnabled,false);assert.ok(!JSON.stringify(shown).includes("fixture-access-token"));
  assert.equal((await callback(jwt,instance,env,state)).headers.get("Location"),origin+"/?youtube=expired");
  assert.equal(fixture.calls.length,2);
  const disconnected=await instance.fetch(request("/api/v1/accounts/youtube",jwt,{method:"DELETE",headers:{Origin:origin}}),env);
  assert.equal((await disconnected.json()).providerRevoked,true);
  assert.equal(fixture.calls[2].url,"https://oauth2.googleapis.com/revoke");assert.equal(x.sqlite.prepare("SELECT count(*) n FROM youtube_links").get().n,0);
  assert.equal((await (await status(jwt,instance,env)).json()).status,"disconnected");
 }finally{x.sqlite.close();}
});
test("expired, cancelled and cross-workspace OAuth callbacks never exchange credentials",async()=>{
 const x=setup(),fixture=googleFixture(),instance=appWith(fixture.provider),env=googleEnv(x.env),jwt=await token();
 try{
  let flow=await startFlow(jwt,instance,env);
  assert.equal((await callback(await token("other"),instance,{...env,WORKSPACE_ID:"two"},flow.searchParams.get("state"))).headers.get("Location"),origin+"/?youtube=expired");
  x.sqlite.exec("UPDATE youtube_links SET deadline_ms=0");
  assert.equal((await callback(jwt,instance,env,flow.searchParams.get("state"))).headers.get("Location"),origin+"/?youtube=expired");
  flow=await startFlow(jwt,instance,env);
  assert.equal((await callback(jwt,instance,env,flow.searchParams.get("state"),"error=access_denied")).headers.get("Location"),origin+"/?youtube=denied");
  assert.equal((await (await status(jwt,instance,env)).json()).status,"failed");
  assert.equal(fixture.calls.length,0);
 }finally{x.sqlite.close();}
});
test("unapproved broader scopes or ambiguous channel results fail closed",async()=>{
 for(const invalid of ["scope","channel"]){
  const x=setup(),env=googleEnv(x.env),jwt=await token();
  const fixture=googleFixture(),instance=appWith(async(url,init)=>{
   if(invalid==="scope"&&url==="https://oauth2.googleapis.com/token")return Response.json({access_token:"secret",token_type:"Bearer",expires_in:3600,scope:YOUTUBE_READ_SCOPE+" https://www.googleapis.com/auth/youtube.upload"});
   if(invalid==="channel"&&url.startsWith("https://www.googleapis.com/youtube/v3/channels?"))return Response.json({items:[]});
   return fixture.provider(url,init);
  });
  try{
   const flow=await startFlow(jwt,instance,env);
   assert.equal((await callback(jwt,instance,env,flow.searchParams.get("state"))).headers.get("Location"),origin+"/?youtube=failed");
   assert.equal(x.sqlite.prepare("SELECT token_box FROM youtube_links").get().token_box,null);
  }finally{x.sqlite.close();}
 }
});
test("disconnect during exchange cannot restore a deleted connection",async()=>{
 const x=setup(),env=googleEnv(x.env),jwt=await token(),fixture=googleFixture();
 let instance;
 instance=appWith(async(url,init)=>{
  if(url.startsWith("https://www.googleapis.com/youtube/v3/channels?"))await instance.fetch(request("/api/v1/accounts/youtube",jwt,{method:"DELETE",headers:{Origin:origin}}),env);
  return fixture.provider(url,init);
 });
 try{
  const flow=await startFlow(jwt,instance,env);
  assert.equal((await callback(jwt,instance,env,flow.searchParams.get("state"))).headers.get("Location"),origin+"/?youtube=expired");
  assert.equal(x.sqlite.prepare("SELECT count(*) n FROM youtube_links").get().n,0);
 }finally{x.sqlite.close();}
});

test("revocation locks a concurrent connect and clears local credential before upstream call",async()=>{
 const x=setup(),env=googleEnv(x.env),jwt=await token(),fixture=googleFixture();
 let instance;
 instance=appWith(async(url,init)=>{
  if(url==="https://oauth2.googleapis.com/revoke"){
   assert.equal(x.sqlite.prepare("SELECT token_box FROM youtube_links").get().token_box,null);
   assert.equal((await begin(jwt,instance,env)).status,409);
   assert.equal((await (await status(jwt,instance,env)).json()).status,"revoking");
  }
  return fixture.provider(url,init);
 });
 try{
  const flow=await startFlow(jwt,instance,env);
  await callback(jwt,instance,env,flow.searchParams.get("state"));
  const result=await instance.fetch(request("/api/v1/accounts/youtube",jwt,{method:"DELETE",headers:{Origin:origin}}),env);
  assert.equal((await result.json()).providerRevoked,true);
  assert.equal(x.sqlite.prepare("SELECT count(*) n FROM youtube_links").get().n,0);
 }finally{x.sqlite.close();}
});

import {toBangkokLocal} from "../src/core/schedule.ts";
const planId="12345678-1234-4234-8234-123456789abc";
const planInput=()=>({id:planId,label:"Future clip",sourceName:"clip.mp4",targets:[
 {platform:"youtube",kind:"short",title:"Video title",caption:"one",localTime:toBangkokLocal(Date.now()+86400000)},
 {platform:"facebook",kind:"reel",title:"",caption:"two",localTime:toBangkokLocal(Date.now()+86400000)},
 {platform:"instagram",kind:"reel",title:"",caption:"three",localTime:toBangkokLocal(Date.now()+2*86400000)},
 {platform:"tiktok",kind:"video",title:"",caption:"four",localTime:null}
 ],approved:true,publishingEnabled:true,token:"ignored",mediaAttached:true});
const planReq=(jwt,method,data,path="/api/v1/plans",extra={})=>request(path,jwt,{method,headers:{Origin:origin,"Content-Type":"application/json",...extra},...(data===undefined?{}:{body:JSON.stringify(data)})});
test("durable plans accept four independent target dates; never authorize or queue publication",async()=>{
 const x=setup(),jwt=await token(),data=planInput();
 try{
  const response=await app.fetch(planReq(jwt,"POST",data),x.env);assert.equal(response.status,201);
  const saved=(await response.json()).plan;assert.equal(saved.revision,1);assert.equal(saved.state,"draft_only");assert.equal(saved.mediaAttached,false);assert.equal(saved.publishingEnabled,false);assert.equal(saved.targets.length,4);assert.equal(saved.targets[3].scheduledAt,null);
  assert.equal(saved.targets[0].scheduledAt,saved.targets[1].scheduledAt);assert.notEqual(saved.targets[1].scheduledAt,saved.targets[2].scheduledAt);
  assert.equal(Object.hasOwn(saved,"token"),false);
  assert.equal((await app.fetch(planReq(jwt,"POST",data),x.env)).status,200);
  assert.equal((await app.fetch(planReq(jwt,"POST",{...data,label:"different"}),x.env)).status,409);
  const list=await (await app.fetch(request("/api/v1/plans",await token("viewer")),x.env)).json();assert.equal(list.items.length,1);
  assert.equal(x.sqlite.prepare("SELECT count(*) n FROM publish_batches").get().n,0);
  assert.equal(x.sqlite.prepare("SELECT count(*) n FROM publish_batch_targets").get().n,0);
  assert.equal((await app.fetch(planReq(jwt,"POST",{},"/api/v1/plans/"+planId+"/activate"),x.env)).status,503);
 }finally{x.sqlite.close();}
});
test("plan edit/delete are revision checked, role and tenant scoped",async()=>{
 const x=setup(),jwt=await token(),data=planInput(),path="/api/v1/plans/"+planId;
 try{
  assert.equal((await app.fetch(planReq(await token("viewer"),"POST",data),x.env)).status,403);
  assert.equal((await app.fetch(planReq(jwt,"POST",data,"/api/v1/plans",{Origin:"https://evil.test"}),x.env)).status,403);
  await app.fetch(planReq(jwt,"POST",data),x.env);
  const other=await token("other"),env2={...x.env,WORKSPACE_ID:"two"};
  assert.deepEqual((await (await app.fetch(request("/api/v1/plans",other),env2)).json()).items,[]);
  assert.equal((await app.fetch(planReq(other,"PATCH",data,path,{"If-Match":'"1"'}),env2)).status,404);
  assert.equal((await app.fetch(request("/api/v1/plans?before="+planId,other),env2)).status,404);
  assert.equal((await app.fetch(planReq(jwt,"PATCH",data,path),x.env)).status,428);
  const changed=await app.fetch(planReq(jwt,"PATCH",{...data,label:"Rescheduled"},path,{"If-Match":'"1"'}),x.env);assert.equal(changed.status,200);assert.equal((await changed.json()).plan.revision,2);
  assert.equal((await app.fetch(planReq(jwt,"PATCH",data,path,{"If-Match":'"1"'}),x.env)).status,409);
  assert.equal((await app.fetch(planReq(jwt,"DELETE",undefined,path,{"If-Match":'"1"'}),x.env)).status,409);
  assert.equal((await app.fetch(planReq(await token("viewer"),"DELETE",undefined,path,{"If-Match":'"2"'}),x.env)).status,403);
  assert.equal((await app.fetch(planReq(jwt,"DELETE",undefined,path,{"If-Match":'"2"'}),x.env)).status,200);
  assert.equal(x.sqlite.prepare("SELECT count(*) n FROM publication_plans").get().n,0);
 }finally{x.sqlite.close();}
});
test("reject invalid date, duplicate platforms and oversized JSON",async()=>{
 const x=setup(),jwt=await token(),data=planInput();
 try{
  assert.equal((await app.fetch(planReq(jwt,"POST",{...data,targets:[data.targets[0],data.targets[0]]}),x.env)).status,422);
  assert.equal((await app.fetch(planReq(jwt,"POST",{...data,targets:[{...data.targets[0],localTime:"2026-02-30T12:00"}]}),x.env)).status,422);
  assert.equal((await app.fetch(planReq(jwt,"POST",{...data,targets:[{...data.targets[0],localTime:toBangkokLocal(Date.now()-86400000)}]}),x.env)).status,422);
  assert.equal((await app.fetch(planReq(jwt,"POST",{...data,label:"x".repeat(49000)}),x.env)).status,413);
  assert.equal(x.sqlite.prepare("SELECT count(*) n FROM publication_plans").get().n,0);
 }finally{x.sqlite.close();}
});

test("private plans reject over-90s and over-budget text; source facts never activate a batch",async()=>{
 const x=setup(),jwt=await token(),data=planInput();
 try{
  const selected={...data,sourceInfo:{durationSeconds:91,width:1080,height:1920}};
  assert.equal((await app.fetch(planReq(jwt,"POST",selected),x.env)).status,422);
  const targets=data.targets.map(t=>t.platform==="instagram"?{...t,hashtags:["#a","#b","#c","#d","#e","#f"]}:t);
  assert.equal((await app.fetch(planReq(jwt,"POST",{...data,targets}),x.env)).status,422);
  const valid={...data,sourceInfo:{durationSeconds:89,width:1080,height:1920},targets:data.targets.map(t=>t.platform==="youtube"?{...t,hashtags:["#SimVerse","#simverse"],keywords:["game simulation"]}:t)};
  const response=await app.fetch(planReq(jwt,"POST",valid),x.env);assert.equal(response.status,201);
  const saved=(await response.json()).plan;assert.equal(saved.sourceInfo.durationSeconds,89);assert.deepEqual(saved.targets[0].hashtags,["#SimVerse"]);assert.deepEqual(saved.targets[0].keywords,["game simulation"]);assert.equal(saved.mediaAttached,false);assert.equal(saved.publishingEnabled,false);assert.equal(saved.state,"draft_only");
  assert.equal((await app.fetch(planReq(jwt,"POST",valid),x.env)).status,200);
  assert.equal(x.sqlite.prepare("SELECT count(*) n FROM publish_batches").get().n,0);
 }finally{x.sqlite.close();}
});
