
const MAX_FILE_SIZE = 50 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/ogg"
];

function isAdmin(request, env) {
  return request.headers.get("X-Admin-Password") === env.ADMIN_PASSWORD;
}

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/") {
      return new Response("Gift Pages server ishlayapti!", {
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }

    if (path === "/api/test-db" && request.method === "GET") {
      try {
        const result = await env.DB.prepare(
          "SELECT 1 AS test"
        ).first();

        return json({
          success: true,
          database: "connected",
          result
        });
      } catch (error) {
        return json({ success: false, error: error.message }, 500);
      }
    }

    // Admin orqali sovg'a yaratish
    if (path === "/api/gifts" && request.method === "POST") {
      if (!isAdmin(request, env)) {
        return json({ success: false, error: "Ruxsat yo'q" }, 401);
      }

      try {
        const data = await request.json();

        if (!data.id || !data.slug || !data.recipient_name) {
          return json({
            success: false,
            error: "id, slug va recipient_name majburiy"
          }, 400);
        }

        await env.DB.prepare(`
          INSERT INTO gifts (
            id, slug, recipient_name, greeting_title,
            letter_text, closing_message, status
          )
          VALUES (?, ?, ?, ?, ?, ?, 'draft')
        `).bind(
          data.id,
          data.slug,
          data.recipient_name,
          data.greeting_title || null,
          data.letter_text || null,
          data.closing_message || null
        ).run();

        return json({
          success: true,
          message: "Sovg'a sahifasi yaratildi",
          id: data.id,
          slug: data.slug
        });
      } catch (error) {
        return json({ success: false, error: error.message }, 500);
      }
    }

    // R2 ga media yuklash
    if (path === "/api/media" && request.method === "POST") {
      if (!isAdmin(request, env)) {
        return json({ success: false, error: "Ruxsat yo'q" }, 401);
      }

      const contentType = request.headers.get("Content-Type") || "";

      if (!ALLOWED_TYPES.includes(contentType.split(";")[0].trim())) {
        return json({ success: false, error: "Bu fayl turi ruxsat etilmagan" }, 415);
      }

      const fileSize = Number(request.headers.get("Content-Length") || 0);

      if (fileSize > MAX_FILE_SIZE) {
        return json({ success: false, error: "Fayl 50 MB dan katta" }, 413);
      }

      try {
        const key = crypto.randomUUID();
        const extension = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
          "image/gif": "gif",
          "video/mp4": "mp4",
          "audio/mpeg": "mp3",
          "audio/mp4": "m4a",
          "audio/wav": "wav",
          "audio/ogg": "ogg"
        }[contentType.split(";")[0].trim()];

        const objectKey = `${key}.${extension}`;

        await env.MEDIA.put(objectKey, request.body, {
          httpMetadata: { contentType }
        });

        return json({
          success: true,
          key: objectKey,
          url: `${url.origin}/media/${objectKey}`
        });
      } catch (error) {
        return json({ success: false, error: error.message }, 500);
      }
    }

    // R2 dan media ko'rish
    if (path.startsWith("/media/") && request.method === "GET") {
      const key = path.slice("/media/".length);

      if (!/^[a-f0-9-]+\.(jpg|png|webp|gif|mp4|mp3|m4a|wav|ogg)$/i.test(key)) {
        return new Response("Fayl topilmadi", { status: 404 });
      }

      const object = await env.MEDIA.get(key);

      if (!object) {
        return new Response("Fayl topilmadi", { status: 404 });
      }

      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set("ETag", object.httpEtag);
      headers.set("Cache-Control", "public, max-age=86400");

      return new Response(object.body, { headers });
    }

    // E'lon qilingan sovg'ani ko'rish
    if (path.startsWith("/api/gifts/") && request.method === "GET") {
      try {
        const slug = path.slice("/api/gifts/".length);

        if (!slug || slug.includes("/")) {
          return json({ success: false, error: "Noto'g'ri manzil" }, 400);
        }

        const gift = await env.DB.prepare(`
          SELECT id, slug, recipient_name, greeting_title,
                 letter_text, closing_message, status
          FROM gifts
          WHERE slug = ? AND status = 'published'
        `).bind(slug).first();

        if (!gift) {
          return json({ success: false, error: "Sovg'a topilmadi" }, 404);
        }

        return json({ success: true, gift });
      } catch (error) {
        return json({ success: false, error: error.message }, 500);
      }
    }

    return new Response("Sahifa topilmadi", { status: 404 });
  }
};
