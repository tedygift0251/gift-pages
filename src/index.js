
const MAX_FILE_SIZE = 50 * 1024 * 1024;

const ALLOWED_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
  "audio/ogg": "ogg"
};

function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

function isAdmin(request, env) {
  const password = env.ADMIN_PASSWORD;
  return Boolean(password) &&
    request.headers.get("X-Admin-Password") === password;
}

function adminPage() {
  return `<!DOCTYPE html>
<html lang="uz">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gift Pages Admin</title>
<style>
*{box-sizing:border-box}
body{font-family:Arial;background:#f5f1fa;margin:0;padding:20px;color:#30283a}
main{max-width:600px;margin:30px auto;background:white;padding:25px;border-radius:16px}
input,textarea,button{width:100%;padding:13px;margin:8px 0;border:1px solid #ddd;border-radius:8px;font:inherit}
button{background:#7652a8;color:white;border:0;cursor:pointer}
h2{color:#7652a8}
#panel{display:none}
#status{white-space:pre-wrap}
</style>
</head>
<body>
<main>
<h2>Gift Pages — Admin</h2>
<section id="login">
<p>Admin parolini kiriting</p>
<input id="password" type="password" placeholder="Maxfiy parol">
<button id="loginBtn">Kirish</button>
</section>
<section id="panel">
<h3>Yangi sovg‘a yaratish</h3>
<input id="slug" placeholder="Sahifa kodi: gift-001">
<input id="recipient" placeholder="Qabul qiluvchi ismi">
<input id="greeting" placeholder="Tabrik sarlavhasi">
<textarea id="letter" placeholder="Tabrik maktubi"></textarea>
<textarea id="closing" placeholder="Yakuniy xabar"></textarea>
<button id="createBtn">Sovg‘a yaratish</button>
<hr>
<h3>Media yuklash</h3>
<input id="mediaFile" type="file" accept="image/*,video/mp4,audio/*">
<button id="uploadBtn">Faylni yuklash</button>
</section>
<p id="status"></p>
</main>
<script>
let adminPassword = "";
const statusBox = document.getElementById("status");

document.getElementById("loginBtn").onclick = async () => {
  const password = document.getElementById("password").value;
  if (!password) {
    statusBox.textContent = "Parolni kiriting.";
    return;
  }
  try {
    const response = await fetch("/api/admin/check", {
      headers: { "X-Admin-Password": password }
    });
    if (!response.ok) {
      statusBox.textContent = "Parol noto‘g‘ri.";
      return;
    }
    adminPassword = password;
    document.getElementById("login").style.display = "none";
    document.getElementById("panel").style.display = "block";
    statusBox.textContent = "Admin panelga xush kelibsiz!";
  } catch {
    statusBox.textContent = "Server bilan aloqa yo‘q.";
  }
};

document.getElementById("createBtn").onclick = async () => {
  const slug = document.getElementById("slug").value.trim();
  const recipient = document.getElementById("recipient").value.trim();

  if (!slug || !recipient) {
    statusBox.textContent = "Sahifa kodi va ism majburiy.";
    return;
  }

  try {
    const response = await fetch("/api/gifts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Password": adminPassword
      },
      body: JSON.stringify({
        id: crypto.randomUUID(),
        slug,
        recipient_name: recipient,
        greeting_title: document.getElementById("greeting").value,
        letter_text: document.getElementById("letter").value,
        closing_message: document.getElementById("closing").value
      })
    });
    const result = await response.json();
    statusBox.textContent = result.success
      ? "Sovg‘a yaratildi: " + result.slug
      : "Xatolik: " + (result.error || "Noma’lum xato");
  } catch {
    statusBox.textContent = "Server bilan aloqa yo‘q.";
  }
};

document.getElementById("uploadBtn").onclick = async () => {
  const file = document.getElementById("mediaFile").files[0];
  if (!file) {
    statusBox.textContent = "Avval fayl tanlang.";
    return;
  }
  if (file.size > 50 * 1024 * 1024) {
    statusBox.textContent = "Fayl 50 MB dan katta.";
    return;
  }
  try {
    const response = await fetch("/api/media", {
      method: "POST",
      headers: {
        "Content-Type": file.type,
        "X-Admin-Password": adminPassword
      },
      body: file
    });
    const result = await response.json();
    statusBox.textContent = result.success
      ? "Fayl yuklandi: " + result.url
      : "Xatolik: " + (result.error || "Noma’lum xato");
  } catch {
    statusBox.textContent = "Yuklashda xatolik yuz berdi.";
  }
};
</script>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/") {
      return new Response("Gift Pages server ishlayapti!");
    }

    if (path === "/admin" && request.method === "GET") {
      return new Response(adminPage(), {
        headers: { "Content-Type": "text/html; charset=utf-8" }
      });
    }

    if (path === "/api/test-db" && request.method === "GET") {
      try {
        const result = await env.DB.prepare(
          "SELECT 1 AS test"
        ).first();
        return json({ success: true, database: "connected", result });
      } catch (error) {
        return json({ success: false, error: error.message }, 500);
      }
    }

    if (path === "/api/admin/check" && request.method === "GET") {
      if (!isAdmin(request, env)) {
        return json({ success: false, error: "Parol noto‘g‘ri" }, 401);
      }
      return json({ success: true });
    }

    if (path === "/api/gifts" && request.method === "POST") {
      if (!isAdmin(request, env)) {
        return json({ success: false, error: "Ruxsat yo‘q" }, 401);
      }

      try {
        const data = await request.json();

        if (!data.id || !data.slug || !data.recipient_name) {
          return json({
            success: false,
            error: "id, slug va recipient_name majburiy"
          }, 400);
        }

        if (!/^[a-zA-Z0-9-]{1,80}$/.test(data.slug)) {
          return json({ success: false, error: "Sahifa kodi noto‘g‘ri" }, 400);
        }

        await env.DB.prepare(`
          INSERT INTO gifts (
            id, slug, recipient_name, greeting_title,
            letter_text, closing_message, status
          ) VALUES (?, ?, ?, ?, ?, ?, 'draft')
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
          message: "Sovg‘a sahifasi yaratildi",
          id: data.id,
          slug: data.slug
        });
      } catch (error) {
        return json({ success: false, error: error.message }, 500);
      }
    }

    if (path === "/api/media" && request.method === "POST") {
      if (!isAdmin(request, env)) {
        return json({ success: false, error: "Ruxsat yo‘q" }, 401);
      }

      const contentType = (request.headers.get("Content-Type") || "")
        .split(";")[0].trim();
      const extension = ALLOWED_TYPES[contentType];

      if (!extension) {
        return json({ success: false, error: "Fayl turi ruxsat etilmagan" }, 415);
      }

      const declaredSize = Number(request.headers.get("Content-Length") || 0);
      if (declaredSize > MAX_FILE_SIZE) {
        return json({ success: false, error: "Fayl 50 MB dan katta" }, 413);
      }

      try {
        const bytes = await request.arrayBuffer();

        if (bytes.byteLength > MAX_FILE_SIZE) {
          return json({ success: false, error: "Fayl 50 MB dan katta" }, 413);
        }

        const key = crypto.randomUUID() + "." + extension;

        await env.MEDIA.put(key, bytes, {
          httpMetadata: { contentType }
        });

        return json({
          success: true,
          key,
          url: url.origin + "/media/" + key
        });
      } catch (error) {
        return json({ success: false, error: error.message }, 500);
      }
    }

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

    if (path.startsWith("/api/gifts/") && request.method === "GET") {
      try {
        const slug = path.slice("/api/gifts/".length);

        if (!slug || slug.includes("/")) {
          return json({ success: false, error: "Noto‘g‘ri manzil" }, 400);
        }

        const gift = await env.DB.prepare(`
          SELECT id, slug, recipient_name, greeting_title,
                 letter_text, closing_message, status
          FROM gifts
          WHERE slug = ? AND status = 'published'
        `).bind(slug).first();

        if (!gift) {
          return json({ success: false, error: "Sovg‘a topilmadi" }, 404);
        }

        return json({ success: true, gift });
      } catch (error) {
        return json({ success: false, error: error.message }, 500);
      }
    }

    return new Response("Sahifa topilmadi", { status: 404 });
  }
};
