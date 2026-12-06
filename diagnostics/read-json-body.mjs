/**
 * Read a JSON request body with a hard streaming byte limit.
 * Content-Length is an early rejection hint only; the stream is still counted
 * because clients can omit or misstate that header.
 */
export async function readJsonBodyBounded(request, maxBytes) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new TypeError("JSON_BODY_LIMIT_INVALID");
  }

  const declaredLength = request.headers.get("Content-Length");
  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength)) {
      return { ok: false, status: 400, code: "CONTENT_LENGTH_INVALID" };
    }
    if (Number(declaredLength) > maxBytes) {
      try { await request.body?.cancel("Request body exceeds the configured limit."); } catch {}
      return { ok: false, status: 413, code: "REQUEST_BODY_TOO_LARGE" };
    }
  }

  if (!request.body) {
    return { ok: false, status: 400, code: "INVALID_JSON" };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        try { await reader.cancel("Request body exceeds the configured limit."); } catch {}
        return { ok: false, status: 413, code: "REQUEST_BODY_TOO_LARGE" };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, code: "REQUEST_BODY_READ_FAILED" };
  } finally {
    try { reader.releaseLock(); } catch {}
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { ok: true, value: JSON.parse(source) };
  } catch {
    return { ok: false, status: 400, code: "INVALID_JSON" };
  }
}
