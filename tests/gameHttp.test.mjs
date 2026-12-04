import test from "node:test";
import assert from "node:assert/strict";
import { readGameJsonBody, GAME_MAX_REQUEST_BYTES, getGameCorsHeaders } from "../supabase/functions/_shared/game-http.mjs";

test("accepts a small JSON object", async () => {
  const request = new Request("https://example.test", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "snapshot" }),
  });
  const result = await readGameJsonBody(request);
  assert.equal(result.ok, true);
  assert.deepEqual(result.body, { action: "snapshot" });
});

test("rejects an oversized declared body before reading", async () => {
  const request = new Request("https://example.test", {
    method: "POST",
    headers: { "content-length": String(GAME_MAX_REQUEST_BYTES + 1) },
    body: "{}",
  });
  const result = await readGameJsonBody(request);
  assert.equal(result.ok, false);
  assert.equal(result.status, 413);
});

test("rejects oversized streamed bodies even without content-length", async () => {
  const body = new Uint8Array(GAME_MAX_REQUEST_BYTES + 1);
  const request = new Request("https://example.test", { method: "POST", body });
  const result = await readGameJsonBody(request);
  assert.equal(result.ok, false);
  assert.equal(result.status, 413);
});

test("rejects invalid JSON and non-object JSON", async () => {
  const invalid = await readGameJsonBody(new Request("https://example.test", { method: "POST", body: "{" }));
  const array = await readGameJsonBody(new Request("https://example.test", { method: "POST", body: "[]" }));
  assert.equal(invalid.status, 400);
  assert.equal(array.status, 400);
});

test("rejects a missing body", async () => {
  const result = await readGameJsonBody(new Request("https://example.test", { method: "POST" }));
  assert.equal(result.status, 400);
});


test("Games CORS is closed by default for browser origins and never emits wildcard", () => {
  const headers = getGameCorsHeaders("");
  assert.equal(headers["Access-Control-Allow-Origin"], undefined);
  assert.equal(headers.Vary, "Origin");
  assert.notEqual(headers["Access-Control-Allow-Origin"], "*");
});

test("Games CORS allows only an exact configured HTTP(S) origin", () => {
  const headers = getGameCorsHeaders("https://app.meei.example");
  assert.equal(headers["Access-Control-Allow-Origin"], "https://app.meei.example");
  assert.equal(getGameCorsHeaders("*")["Access-Control-Allow-Origin"], undefined);
  assert.equal(getGameCorsHeaders("https://app.meei.example/path")["Access-Control-Allow-Origin"], undefined);
  assert.equal(getGameCorsHeaders("javascript://app.meei.example")["Access-Control-Allow-Origin"], undefined);
});
