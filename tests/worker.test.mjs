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
 for(const migration of ["0001_foundation.sql","0002_transient_publish.sql"])sqlite.exec(readFileSync(new URL("../migrations/"+migration,import.meta.url),"utf8"));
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
