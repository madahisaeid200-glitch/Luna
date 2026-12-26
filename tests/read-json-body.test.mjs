import assert from "node:assert/strict";
import { test } from "node:test";
import { readJsonBodyBounded } from "../diagnostics/read-json-body.mjs";

function requestFromStream(chunks, headers = {}) {
  return new Request("https://luna-worker.test/", {
    method: "POST",
    headers,
    body: new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      }
    }),
    duplex: "half"
  });
}

test("bounded JSON reader parses valid UTF-8 JSON", async () => {
  const request = requestFromStream(['{"mode":"ping","label":"LUNA"}'], { "Content-Type": "application/json" });
  const result = await readJsonBodyBounded(request, 128);
  assert.deepEqual(result, { ok: true, value: { mode: "ping", label: "LUNA" } });
});

test("bounded JSON reader rejects oversized declared length before reading", async () => {
  const request = new Request("https://luna-worker.test/", {
    method: "POST",
    headers: { "Content-Length": "129" },
    body: '{"mode":"ping"}'
  });
  const result = await readJsonBodyBounded(request, 128);
  assert.equal(result.ok, false);
  assert.equal(result.status, 413);
  assert.equal(result.code, "REQUEST_BODY_TOO_LARGE");
});

test("bounded JSON reader counts streamed bytes when Content-Length is absent", async () => {
  const request = requestFromStream(['{"payload":"', "x".repeat(120), '"}']);
  const result = await readJsonBodyBounded(request, 64);
  assert.equal(result.ok, false);
  assert.equal(result.status, 413);
  assert.equal(result.code, "REQUEST_BODY_TOO_LARGE");
});

test("bounded JSON reader rejects malformed JSON and invalid UTF-8", async () => {
  const malformed = requestFromStream(["{not-json"]);
  const malformedResult = await readJsonBodyBounded(malformed, 128);
  assert.equal(malformedResult.code, "INVALID_JSON");

  const invalidUtf8 = new Request("https://luna-worker.test/", {
    method: "POST",
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array([0xc3, 0x28]));
        controller.close();
      }
    }),
    duplex: "half"
  });
  const utf8Result = await readJsonBodyBounded(invalidUtf8, 128);
  assert.equal(utf8Result.code, "INVALID_JSON");
});
