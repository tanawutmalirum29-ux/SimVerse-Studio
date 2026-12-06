import test from "node:test";
import assert from "node:assert/strict";
import demo from "../src/worker/demo.ts";
test("public demo serves only static UI and a clearly labeled preview session",async()=>{
 let assets=0;const env={ASSETS:{async fetch(){assets++;return new Response("<html>Demo</html>");}},DB:{prepare(){throw Error("demo must never use DB");}},GOOGLE_CLIENT_SECRET:"not-used"};
 const req=(path,method="GET")=>new Request("https://demo.example.test"+path,{method});
 const page=await demo.fetch(req("/"),env);assert.equal(page.status,200);assert.equal(page.headers.get("X-Robots-Tag"),"noindex, nofollow");
 const session=await(await demo.fetch(req("/api/v1/me"),env)).json();assert.equal(session.mode,"demo");assert.equal(session.compose.uploadEnabled,false);assert.equal(session.publishingEnabled,false);
 const health=await(await demo.fetch(req("/api/health"),env)).json();assert.equal(health.mode,"demo");
 for(const path of ["/api/v1/plans","/api/v1/accounts/youtube","/api/v1/oauth/youtube/callback","/api/v1/uploads","/api/publish"])for(const method of ["GET","POST","DELETE"])assert.equal((await demo.fetch(req(path,method),env)).status,503);
 assert.equal((await demo.fetch(req("/api/v1/me","POST"),env)).status,503);
 assert.equal(assets,1);
});
