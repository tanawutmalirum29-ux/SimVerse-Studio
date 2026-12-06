import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker/index.ts";
test("health explicitly indicates foundation not ready", async () => {
  const response = await worker.fetch(new Request("https://example.test/api/health"), {});
  assert.equal(response.status,200);
  assert.equal((await response.json()).ready,false);
  assert.equal(response.headers.get("Cache-Control"),"no-store");
});
test("every non-health API fails closed", async () => {
  for(const path of ["/api","/api/publish","/api/oauth/callback","/api/v1/accounts"]) {
    const response = await worker.fetch(new Request("https://example.test"+path,{method:"POST"}),{});
    assert.equal(response.status,503);
  }
});
