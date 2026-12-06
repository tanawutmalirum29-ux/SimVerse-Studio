import test from "node:test";
import assert from "node:assert/strict";
import { capabilityGate, platforms } from "../src/core/platforms.ts";
import { canTransition, assertTransition, classifyFailure, intentKey } from "../src/core/publishing.ts";
const now = Date.parse("2026-12-06T00:00:00Z");
const grant = { connected: true, approvedCapabilities: ["publish"], expiresAt: null };
test("default gates never enable publishing", () => {
  for (const p of platforms) assert.equal(capabilityGate(p,"publish",grant).allowed,false);
});
test("TikTok internal direct publish denied despite other grants", () => {
  assert.deepEqual(capabilityGate("tiktok","publish",grant,true),{allowed:false,code:"POLICY_BLOCKED"});
  assert.equal(capabilityGate("tiktok","publish",{...grant,businessAccountsApproved:true},false).allowed,false);
});
test("reject disconnected, missing or expired grants", () => {
  assert.equal(capabilityGate("youtube","publish",{...grant,connected:false},true).allowed,false);
  assert.equal(capabilityGate("youtube","analytics",grant,true).allowed,false);
  for(const expiresAt of ["invalid","2026-12-05T00:00:00Z"]) assert.equal(capabilityGate("youtube","publish",{...grant,expiresAt},true,now).allowed,false);
});
test("verified grant and implemented adapter are necessary", () => {
  assert.equal(capabilityGate("youtube","publish",grant,true,now).allowed,true);
});
test("approval and upstream processing required; terminal state cannot repeat", () => {
  assert.equal(canTransition("draft","queued"),false);
  assert.equal(canTransition("draft","approved"),true);
  assert.equal(canTransition("uploading","published"),false);
  assert.equal(canTransition("processing","published"),true);
  assert.equal(canTransition("published","queued"),false);
  assert.throws(()=>assertTransition("published","queued"),/INVALID_TRANSITION/);
});
test("ambiguous failure must reconcile before retry", () => {
  assert.equal(classifyFailure("unknown_outcome"),"reconcile");
  assert.equal(canTransition("reconcile","uploading"),false);
  assert.equal(classifyFailure("definitely_not_sent"),"retry_wait");
  assert.equal(classifyFailure("permission_denied"),"blocked");
});
test("intent keys are stable and scoped", () => {
  assert.equal(intentKey("w1","t1"),intentKey("w1","t1"));
  assert.notEqual(intentKey("w1","t1"),intentKey("w2","t1"));
  assert.notEqual(intentKey("a,b","c"),intentKey("a","b,c"));
  assert.throws(()=>intentKey("","t1"),/INVALID_INTENT/);
});
