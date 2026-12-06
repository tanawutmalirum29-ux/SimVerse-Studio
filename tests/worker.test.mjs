import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {generateKeyPair,exportJWK,createLocalJWKSet,SignJWT} from "jose";
import worker,{createStudioWorker} from "../src/worker/index.ts";
import {plausibleMp4,MAX_PREVIEW_BYTES} from "../src/worker/media.ts";

const origin="https://studio.example.test",issuer="https://example.cloudflareaccess.com",audience="test-audience";
const {privateKey,publicKey}=await generateKeyPair("RS256");
const key={...await exportJWK(publicKey),kid:"test-key",alg:"RS256",use:"sig"};
const resolver=createLocalJWKSet({keys:[key]});
const app=createStudioWorker(()=>resolver);
async function token(subject="owner",{aud=audience,iss=issuer,expires="1h",nbf}={}){
  let jwt=new SignJWT({}).setProtectedHeader({alg:"RS256",kid:"test-key"}).setSubject(subject).setIssuer(iss).setAudience(aud).setIssuedAt().setExpirationTime(expires);
  if(nbf!==undefined)jwt=jwt.setNotBefore(nbf);
  return jwt.sign(privateKey);
}
function setup(){
  const sqlite=new DatabaseSync(":memory:");
  for(const migration of ["0001_foundation.sql","0002_private_media.sql"])sqlite.exec(readFileSync(new URL("../migrations/"+migration,import.meta.url),"utf8"));
  sqlite.exec("INSERT INTO workspaces(id,name,created_at) VALUES('one','Studio','2026-12-06'),('two','Other','2026-12-06'); INSERT INTO members VALUES('one','owner','owner'),('one','editor','editor'),('one','viewer','viewer'),('two','other','owner');");
  const DB={prepare(sql){let params=[];const statement=sqlite.prepare(sql);return {bind(...v){params=v;return this;},async first(){return statement.get(...params)??null;},async all(){return {results:statement.all(...params)};},async run(){return statement.run(...params);}};}};
  const objects=new Map();
  const MEDIA={async put(key,value){objects.set(key,value.slice(0));},async head(key){const b=objects.get(key);return b?{size:b.byteLength}:null;},async get(key){const b=objects.get(key);return b?{size:b.byteLength,body:new Blob([b]).stream()}:null;}};
  return {sqlite,objects,env:{DB,MEDIA,STUDIO_ORIGIN:origin,ACCESS_ISSUER:issuer,ACCESS_AUD:audience,WORKSPACE_ID:"one",ENABLE_PREVIEW_UPLOAD:"true",ASSETS:{async fetch(){return new Response("private UI");}}}};
}
function request(path,jwt,init={}){
  const headers=new Headers(init.headers);
  if(jwt)headers.set("Cf-Access-Jwt-Assertion",jwt);
  return new Request(origin+path,{...init,headers});
}
function box(type,payload){
  const out=Buffer.alloc(8+payload.length);out.writeUInt32BE(out.length);out.write(type,4);Buffer.from(payload).copy(out,8);return out;
}
const clip=Buffer.concat([box("ftyp",Buffer.from("isom0000")),box("moov",[1]),box("mdat",[1,2,3])]);
const upload=(jwt,body=clip,headers={})=>request("/api/v1/assets/import?filename=test.mp4",jwt,{method:"POST",headers:{"Origin":origin,"Content-Type":"video/mp4",...headers},body});
test("unconfigured worker denies every private route and static assets",async()=>{
 const health=await worker.fetch(request("/api/health"),{});
 assert.equal((await health.json()).ready,false);
 assert.equal(health.headers.get("Cache-Control"),"private, no-store");
 for(const path of ["/","/assets/a.js","/api/v1/me","/api/publish"])assert.equal((await worker.fetch(request(path),{ASSETS:{fetch(){throw Error("not allowed");}}})).status,503);
});
test("JWT is verified and workspace membership is required; spoofed headers fail",async()=>{
 const {env,sqlite}=setup();
 try {
  assert.equal((await app.fetch(request("/api/v1/me",null,{headers:{"Cf-Access-Authenticated-User-Email":"owner@example.test"}}),env)).status,401);
  for(const t of [await token("owner",{aud:"wrong"}),await token("owner",{iss:"https://other.cloudflareaccess.com"}),await token("owner",{expires:"-1h"}),await token("owner",{nbf:"1h"}),"invalid.token.value"])assert.equal((await app.fetch(request("/api/v1/me",t),env)).status,401);
  assert.equal((await app.fetch(request("/",await token("other")),env)).status,403);
  assert.equal((await app.fetch(new Request("https://wrong.example/api/v1/me",{headers:{"Cf-Access-Jwt-Assertion":await token()}}),env)).status,403);
  const response=await app.fetch(request("/api/v1/me",await token()),env);
  assert.equal(response.status,200);const data=await response.json();assert.equal(data.workspace.role,"owner");assert.equal(data.publishingEnabled,false);assert.equal(data.media.canImport,true);
  assert.equal((await app.fetch(request("/",await token()),env)).status,200);
  assert.equal((await app.fetch(request("/api/publish",await token(),{method:"POST",headers:{Origin:origin}}),env)).status,503);
 }finally{sqlite.close();}
});
test("reject cross-origin mutation, viewer upload, feature-off and unsupported media",async()=>{
 const {env,sqlite,objects}=setup();const jwt=await token();
 try{
  assert.equal((await app.fetch(upload(jwt,clip,{Origin:"https://evil.test"}),env)).status,403);
  assert.equal((await app.fetch(request("/api/v1/assets/import",jwt,{method:"POST",body:clip}),env)).status,403);
  assert.equal((await app.fetch(upload(await token("viewer")),env)).status,403);
  assert.equal((await app.fetch(upload(jwt),{...env,ENABLE_PREVIEW_UPLOAD:"false"})).status,503);
  assert.equal((await app.fetch(upload(jwt,clip,{"Content-Type":"text/html"}),env)).status,415);
  assert.equal((await app.fetch(upload(jwt,Buffer.from("not mp4")),env)).status,422);
  assert.equal((await app.fetch(upload(jwt,clip,{"Content-Length":String(MAX_PREVIEW_BYTES+1)}),env)).status,413);
  assert.equal((await app.fetch(upload(jwt,new Uint8Array(MAX_PREVIEW_BYTES+1)),env)).status,413);
  assert.equal(objects.size,0);
 }finally{sqlite.close();}
});
test("MP4 top-level sanity check rejects malformed boxes and accepts structural fixture",()=>{
 assert.equal(plausibleMp4(clip),true);assert.equal(plausibleMp4(clip.subarray(0,clip.length-1)),false);
 const bad=Buffer.from(clip);bad.writeUInt32BE(4,0);assert.equal(plausibleMp4(bad),false);
});
test("deduplication, private download, workspace isolation and DB constraints",async()=>{
 const {env,sqlite,objects}=setup();const jwt=await token();
 try{
  const first=await app.fetch(upload(jwt),env);assert.equal(first.status,201);
  const a=(await first.json()).asset;assert.equal(a.validation_state,"structure_only");
  const retry=await app.fetch(upload(jwt),env);assert.equal(retry.status,200);assert.equal((await retry.json()).duplicate,true);
  assert.equal(objects.size,1);assert.equal(sqlite.prepare("SELECT count(*) n FROM assets").get().n,1);
  const list=await app.fetch(request("/api/v1/assets",await token("viewer")),env);assert.equal((await list.json()).items[0].id,a.id);
  const dl=await app.fetch(request("/api/v1/assets/"+a.id+"/download",jwt),env);
  assert.equal(dl.status,200);assert.match(dl.headers.get("Content-Disposition"),/attachment/);assert.deepEqual(Buffer.from(await dl.arrayBuffer()),clip);
  const other=await token("other");const env2={...env,WORKSPACE_ID:"two"};
  assert.deepEqual((await (await app.fetch(request("/api/v1/assets",other),env2)).json()).items,[]);
  assert.equal((await app.fetch(request("/api/v1/assets/"+a.id+"/download",other),env2)).status,404);
  assert.equal((await app.fetch(request("/api/v1/assets?before="+a.id,other),env2)).status,404);
  assert.equal((await app.fetch(upload(other),env2)).status,201);assert.equal(objects.size,2);
  assert.throws(()=>sqlite.exec("INSERT INTO variants(id,workspace_id,asset_id,object_key,transform_json,state) VALUES('v','two','"+a.id+"','k','{}','pending')"));
 }finally{sqlite.close();}
});
