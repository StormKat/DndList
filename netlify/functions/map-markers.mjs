import { getStore } from "@netlify/blobs";

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" }
  });
}

export default async request => {
  if (!["GET", "POST"].includes(request.method)) return json({ error: "Method not allowed" }, 405);
  const character = new URL(request.url).searchParams.get("character");
  if (!character || !/^[a-z0-9_-]{1,40}$/i.test(character)) return json({ error: "Invalid character" }, 400);
  const store = getStore({ name: "character-map-markers", consistency: "strong" });
  const key = character.toLowerCase() + "-barovia";
  if (request.method === "GET") {
    return json({ markers: (await store.get(key, { type: "json" }))?.markers || [] });
  }
  const token = Netlify.env.get("PORTRAIT_UPLOAD_TOKEN");
  if (!token) return json({ error: "Password not configured" }, 503);
  if (request.headers.get("x-upload-token") !== token) return json({ error: "Неверный пароль редактора" }, 401);
  let payload;
  try {
    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > 256 * 1024) return json({ error: "Too large" }, 413);
    payload = JSON.parse(body);
  } catch { return json({ error: "Invalid JSON" }, 400); }
  if (!Array.isArray(payload.ops) || !payload.ops.length || payload.ops.length > 500 ||
      payload.ops.some(op => !op || !/^[a-z0-9-]{1,80}$/i.test(op.id) ||
        !["put", "delete"].includes(op.type) || (op.type === "put" &&
        (typeof op.name !== "string" || !op.name.trim() || op.name.length > 100 ||
          !Number.isFinite(op.x) || op.x < 0 || op.x > 1 ||
          !Number.isFinite(op.y) || op.y < 0 || op.y > 1)))) {
    return json({ error: "Invalid markers" }, 400);
  }
  // Merge individual edits and retry conditional writes to preserve other devices' markers.
  for (let attempt = 0; attempt < 4; attempt++) {
    const current = await store.getWithMetadata(key, { type: "json" });
    const markers = new Map((current?.data.markers || []).map(marker => [marker.id, marker]));
    for (const op of payload.ops) {
      if (op.type === "delete") markers.delete(op.id);
      else markers.set(op.id, { id: op.id, name: op.name.trim(), x: op.x, y: op.y });
    }
    if (markers.size > 500) return json({ error: "Не больше 500 меток" }, 400);
    const data = { markers: [...markers.values()], updatedAt: new Date().toISOString() };
    const result = await store.setJSON(key, data, current ? { onlyIfMatch: current.etag } : { onlyIfNew: true });
    if (result.modified) return json(data);
  }
  return json({ error: "Карта обновилась на другом устройстве. Повтори сохранение." }, 409);
};
