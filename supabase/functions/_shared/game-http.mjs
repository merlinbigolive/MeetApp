export const GAME_MAX_REQUEST_BYTES = 16 * 1024;

export async function readGameJsonBody(request, maxBytes = GAME_MAX_REQUEST_BYTES) {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) {
      return { ok: false, status: 400, error: "Invalid request size." };
    }
    if (Number(contentLength) > maxBytes) {
      return { ok: false, status: 413, error: "Request body is too large." };
    }
  }

  if (!request.body) {
    return { ok: false, status: 400, error: "A JSON request body is required." };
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
        await reader.cancel().catch(() => undefined);
        return { ok: false, status: 413, error: "Request body is too large." };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400, error: "Could not read request body." };
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return { ok: false, status: 400, error: "Request body must be valid JSON." };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, status: 400, error: "Request body must be a JSON object." };
  }
  return { ok: true, body: parsed };
}


// Native Android requests do not require browser CORS headers. Browser access
// is opt-in and uses one exact configured origin; wildcard CORS is never used.
export function getGameCorsHeaders(configuredOrigin = "") {
  const headers = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  const origin = String(configuredOrigin || "").trim();
  if (!origin || origin === "*") return headers;
  try {
    const parsed = new URL(origin);
    if ((parsed.protocol === "https:" || parsed.protocol === "http:")
      && parsed.origin === origin
      && !parsed.username && !parsed.password) {
      headers["Access-Control-Allow-Origin"] = origin;
    }
  } catch {
    // Invalid configuration fails closed: browser clients receive no ACAO header.
  }
  return headers;
}
