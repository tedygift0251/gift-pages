import renderTemplate1 from "./templates/template-1.js";
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const SESSION_DURATION = 8 * 60 * 60 * 1000;
const SESSION_COOKIE = "__Host-gift_admin";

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

const MEDIA_KEY_REGEX =
  /^[a-f0-9-]+\.(jpg|jpeg|png|webp|gif|mp4|mp3|m4a|wav|ogg)$/i;

function json(data, status = 200, extraHeaders = {}) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}

async function getSessionKey(env) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.ADMIN_PASSWORD),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex) {
  if (!/^[a-f0-9]{64}$/i.test(hex)) return null;

  const bytes = new Uint8Array(32);

  for (let i = 0; i < 32; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }

  return bytes;
}

async function createSessionCookie(env) {
  const expires = Date.now() + SESSION_DURATION;
  const message = String(expires);
  const key = await getSessionKey(env);

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(message)
  );

  const token = message + "." + bytesToHex(new Uint8Array(signature));

  return (
    SESSION_COOKIE + "=" + token +
    "; Path=/" +
    "; HttpOnly" +
    "; Secure" +
    "; SameSite=Strict" +
    "; Max-Age=" + Math.floor(SESSION_DURATION / 1000)
  );
}

async function isAdmin(request, env) {
  if (!env.ADMIN_PASSWORD) return false;

  const cookieHeader = request.headers.get("Cookie") || "";
  const match = cookieHeader.match(
    new RegExp("(?:^|;\\s*)" + SESSION_COOKIE + "=([^;]+)")
  );

  if (!match) return false;

  const parts = match[1].split(".");
  if (parts.length !== 2) return false;

  const expires = Number(parts[0]);

  if (!Number.isSafeInteger(expires) || expires <= Date.now()) {
    return false;
  }

  const signature = hexToBytes(parts[1]);
  if (!signature) return false;

  try {
    const key = await getSessionKey(env);

    return await crypto.subtle.verify(
      "HMAC",
      key,
      signature,
      new TextEncoder().encode(parts[0])
    );
  } catch {
    return false;
  }
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// Sovg‘a sahifasini yaratish: preview va ommaviy sahifa uchun umumiy funksiya.
async function renderGiftPage(env, gift, origin) {
  const photos = await env.DB.prepare(`
    SELECT image_url, caption
    FROM gift_photos
    WHERE gift_id=?
    ORDER BY sort_order
  `).bind(gift.id).all();

  const media = await env.DB.prepare(`
    SELECT media_type, media_url, title
    FROM gift_media
    WHERE gift_id=?
    ORDER BY created_at
  `).bind(gift.id).all();

  const photoHtml = photos.results.map(photo =>
    '<figure><img src="' + escapeHtml(photo.image_url) +
    '" alt="Sovg‘a rasmi"><figcaption>' +
    escapeHtml(photo.caption || "") +
    '</figcaption></figure>'
  ).join("");

  const mediaHtml = media.results.map(item =>
    item.media_type === "video"
      ? '<video controls playsinline src="' +
        escapeHtml(item.media_url) + '"></video>'
      : '<audio controls src="' +
        escapeHtml(item.media_url) + '"></audio>'
  ).join("");

  return `<!DOCTYPE html>
<html lang="uz">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(gift.greeting_title || "Siz uchun sovg‘a")}</title>
<style>
*{box-sizing:border-box}
body{
  margin:0;
  padding:25px 15px;
  background:#faf5f5;
  color:#493943;
  font-family:Georgia,serif;
  text-align:center
}
main{
  max-width:700px;
  margin:25px auto;
  background:#fff;
  padding:28px;
  border-radius:20px
}
h1{color:#9b647d}
p{line-height:1.8;white-space:pre-wrap}
.gallery figure{margin:20px 0}
.gallery img,video{
  width:100%;
  max-width:560px;
  border-radius:14px
}
figcaption{margin:8px}
audio{
  display:block;
  margin:18px auto;
  max-width:100%
}
</style>
</head>
<body>
<main>
<h1>${escapeHtml(gift.greeting_title || "Siz uchun sovg‘a")}</h1>
<h2>${escapeHtml(gift.recipient_name)}</h2>
<p>${escapeHtml(gift.letter_text || "")}</p>
<div class="gallery">${photoHtml}</div>
<div>${mediaHtml}</div>
<p>${escapeHtml(gift.closing_message || "")}</p>
</main>
</body>
</html>`;
}

function adminPage() {
  return `<!DOCTYPE html>
<html lang="uz">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gift Pages — Admin</title>
<style>
*{box-sizing:border-box}
body{font-family:Arial;background:#f5f1fa;margin:0;padding:18px;color:#30283a}
main{max-width:700px;margin:25px auto;background:white;padding:24px;border-radius:16px}
input,textarea,select,button{width:100%;padding:12px;margin:7px 0;border:1px solid #ddd;border-radius:8px;font:inherit}
button{background:#7652a8;color:white;border:0;cursor:pointer}
button.secondary{background:#eee;color:#30283a}
button.danger{background:#bd3d50}
button.success{background:#32845b}
.card{border:1px solid #eee;padding:14px;border-radius:10px;margin:12px 0}
#panel{display:none}
#status{white-space:pre-wrap}
small{color:#777}
a{display:inline-block;margin:8px 0;color:#7652a8;word-break:break-all}
hr{margin:25px 0;border:0;border-top:1px solid #eee}
.gift-actions{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:12px}
.gift-actions button{margin:0}
.gift-link-area{display:none;background:#f7f3fb;padding:12px;border-radius:10px;margin-top:12px}
.gift-link-area input{background:white}
.qr-area{text-align:center;margin-top:12px}
.qr-area img{width:220px;height:220px;max-width:100%;background:white;padding:8px;border:1px solid #eee;border-radius:8px}
.copy-btn{background:#32845b}
@media(max-width:450px){
  main{padding:16px}
  .gift-actions{grid-template-columns:1fr}
}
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

<section id="panel" style="display:none">

<h3>Yangi sovg‘a yaratish</h3>
<input id="slug" placeholder="Sahifa kodi: gift-004">
<input id="recipient" placeholder="Qabul qiluvchi ismi">
<input id="greeting" placeholder="Tabrik sarlavhasi">
<textarea id="letter" placeholder="Tabrik maktubi"></textarea>
<textarea id="closing" placeholder="Yakuniy xabar"></textarea>
<button id="createBtn">Sovg‘a yaratish</button>

<hr>
<h3>Sovg‘ani tahrirlash</h3>
<p><small>Tahrir qilmoqchi bo‘lgan sovg‘ani tanlang.</small></p>
<select id="editGiftSelect"></select>
<input id="editRecipient" placeholder="Qabul qiluvchi ismi">
<input id="editGreeting" placeholder="Tabrik sarlavhasi">
<textarea id="editLetter" placeholder="Tabrik maktubi"></textarea>
<textarea id="editClosing" placeholder="Yakuniy xabar"></textarea>
<button id="saveEditBtn">O‘zgarishlarni saqlash</button>

<hr>
<h3>Media yuklash va sovg‘aga biriktirish</h3>
<select id="giftSelect"></select>
<input id="mediaFile" type="file" accept="image/*,video/mp4,audio/*">
<input id="mediaTitle" placeholder="Media nomi yoki rasm izohi">

<select id="mediaType">
<option value="photo">Rasm</option>
<option value="video">Video</option>
<option value="music">Musiqa</option>
</select>

<button id="uploadBtn">Yuklash va biriktirish</button>

<hr>
<h3>Sovg‘alar ro‘yxati</h3>
<button class="secondary" id="refreshBtn">Ro‘yxatni yangilash</button>
<div id="giftList"></div>
</section>

<p id="status"></p>
</main>

<script>
let giftCache = [];

const statusBox = document.getElementById("status");

// Cookie brauzer tomonidan avtomatik yuboriladi.
const headers = () => ({});

function showAdminPanel(message) {
  document.getElementById("login").style.display = "none";
  document.getElementById("panel").style.display = "block";

  if (message) statusBox.textContent = message;

  loadGifts();
}

document.getElementById("loginBtn").onclick = async () => {
  const password = document.getElementById("password").value;

  if (!password) {
    statusBox.textContent = "Parolni kiriting.";
    return;
  }

  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ password })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      statusBox.textContent = "Parol noto‘g‘ri.";
      return;
    }

    document.getElementById("password").value = "";
    showAdminPanel("Admin panelga xush kelibsiz!");
  } catch {
    statusBox.textContent = "Server bilan aloqa yo‘q.";
  }
};

// Sahifa yangilanganda mavjud cookie tekshiriladi.
(async function restoreAdminSession() {
  try {
    const response = await fetch("/api/admin/check");

    if (response.ok) {
      showAdminPanel("Admin panelga xush kelibsiz!");
    }
  } catch {
    statusBox.textContent = "Server bilan aloqa yo‘q.";
  }
})();

function fillEditForm() {
  const id = document.getElementById("editGiftSelect").value;
  const gift = giftCache.find(item => item.id === id);

  if (!gift) return;

  document.getElementById("editRecipient").value =
    gift.recipient_name || "";

  document.getElementById("editGreeting").value =
    gift.greeting_title || "";

  document.getElementById("editLetter").value =
    gift.letter_text || "";

  document.getElementById("editClosing").value =
    gift.closing_message || "";
}

// Havola va QR kod maydonlarini yaratish.
function createLinkArea(gift, card) {
  const area = document.createElement("div");
  area.className = "gift-link-area";
  area.style.display = "block";

  const label = document.createElement("p");
  label.textContent = "Sovg‘a havolasi:";

  const input = document.createElement("input");
  input.type = "text";
  input.readOnly = true;

  const link = location.origin + "/" + gift.slug;
  input.value = link;

  const copy = document.createElement("button");
  copy.className = "copy-btn";
  copy.textContent = "Silkani nusxalash";

  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(link);
      statusBox.textContent = "Silka nusxalandi!";
    } catch {
      input.select();
      statusBox.textContent = "Silkani nusxalash uchun matnni belgilang.";
    }
  };

  const qrButton = document.createElement("button");
  qrButton.className = "secondary";
  qrButton.textContent = "Silkani QR kod qilish";

  const qrArea = document.createElement("div");
  qrArea.className = "qr-area";

  qrButton.onclick = () => {
    qrArea.innerHTML = "";

    const qrImage = document.createElement("img");
    qrImage.alt = "Sovg‘a QR kodi";

    qrImage.src =
      "https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=" +
      encodeURIComponent(link);

    const download = document.createElement("a");
    download.textContent = "QR kodni yuklab olish";
    download.href = qrImage.src;
    download.target = "_blank";
    download.rel = "noopener";
    download.download = gift.slug + "-qr.png";

    qrArea.append(qrImage, document.createElement("br"), download);
    statusBox.textContent = "QR kod tayyorlanmoqda.";
  };

  area.append(label, input, copy, qrButton, qrArea);
  card.appendChild(area);
}

async function previewGift(giftId) {
  const previewWindow = window.open("about:blank", "_blank");

  if (!previewWindow) {
    statusBox.textContent = "Brauzer yangi oynani ochishga ruxsat bermadi.";
    return;
  }

  previewWindow.document.write(
    "<p style='font-family:Arial;padding:30px'>Sovg‘a yuklanmoqda...</p>"
  );

  try {
    const response = await fetch(
      "/api/admin/preview/" + encodeURIComponent(giftId),
      { headers: headers() }
    );

    if (!response.ok) {
      previewWindow.close();
      statusBox.textContent = "Ko‘rish sahifasini ochishda xatolik.";
      return;
    }

    const html = await response.text();
    previewWindow.document.open();
    previewWindow.document.write(html);
    previewWindow.document.close();

  } catch {
    previewWindow.close();
    statusBox.textContent = "Server bilan aloqa yo‘q.";
  }
}

async function loadGifts() {
  try {
    const response = await fetch("/api/admin/gifts", {
      headers: headers()
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      statusBox.textContent = "Sovg‘alar ro‘yxatini olishda xatolik.";
      return;
    }

    giftCache = result.gifts || [];

    const select = document.getElementById("giftSelect");
    const editSelect = document.getElementById("editGiftSelect");
    const list = document.getElementById("giftList");

    select.innerHTML = "";
    editSelect.innerHTML = "";
    list.innerHTML = "";

    giftCache.forEach(gift => {
      const option = document.createElement("option");
      option.value = gift.id;
      option.textContent = gift.slug + " — " + gift.recipient_name;
      select.appendChild(option);

      const editOption = document.createElement("option");
      editOption.value = gift.id;
      editOption.textContent = gift.slug + " — " + gift.recipient_name;
      editSelect.appendChild(editOption);

      const card = document.createElement("div");
      card.className = "card";

      const title = document.createElement("strong");
      title.textContent = gift.slug + " — " + gift.recipient_name;

      const state = document.createElement("p");
      state.textContent = "Holati: " + gift.status;

      const actions = document.createElement("div");
      actions.className = "gift-actions";

      const preview = document.createElement("button");
      preview.textContent = "Ko‘rish";
      preview.onclick = () => previewGift(gift.id);

      const linkButton = document.createElement("button");
      linkButton.className = "success";
      linkButton.textContent = "Silka chiqarish";

      linkButton.onclick = () => {
        const existing = card.querySelector(".gift-link-area");

        if (existing) {
          existing.style.display =
            existing.style.display === "none" ? "block" : "none";
        } else {
          createLinkArea(gift, card);
        }
      };

      const publish = document.createElement("button");
      publish.className = "secondary";
      publish.textContent = gift.status === "published"
        ? "E’lonni bekor qilish"
        : "E’lon qilish";

      publish.onclick = () => changeStatus(
        gift.id,
        gift.status === "published" ? "unpublish" : "publish"
      );

      const edit = document.createElement("button");
      edit.className = "secondary";
      edit.textContent = "Tahrirlash";

      edit.onclick = () => {
        editSelect.value = gift.id;
        fillEditForm();
        document.getElementById("editRecipient").scrollIntoView({
          behavior: "smooth",
          block: "center"
        });
      };

      const remove = document.createElement("button");
      remove.className = "danger";
      remove.textContent = "Sovg‘ani o‘chirish";
      remove.onclick = () => deleteGift(gift.id, gift.slug);

      actions.append(preview, linkButton, publish, edit, remove);
      card.append(title, state, actions);
      list.appendChild(card);
    });

    if (!giftCache.length) {
      list.textContent = "Hozircha sovg‘alar yo‘q.";
    } else {
      fillEditForm();
    }
  } catch {
    statusBox.textContent = "Server bilan aloqa yo‘q.";
  }
}

document.getElementById("editGiftSelect").onchange = fillEditForm;

async function changeStatus(id, action) {
  try {
    const response = await fetch(
      "/api/gifts/" + encodeURIComponent(id) + "/" + action,
      {
        method: "POST",
        headers: headers()
      }
    );

    const result = await response.json();

    statusBox.textContent = result.success
      ? "Holat yangilandi."
      : "Xatolik: " + result.error;

    await loadGifts();
  } catch {
    statusBox.textContent = "Server bilan aloqa yo‘q.";
  }
}

document.getElementById("saveEditBtn").onclick = async () => {
  const id = document.getElementById("editGiftSelect").value;

  if (!id) {
    statusBox.textContent = "Tahrirlash uchun sovg‘ani tanlang.";
    return;
  }

  const recipient = document.getElementById("editRecipient").value.trim();

  if (!recipient) {
    statusBox.textContent = "Qabul qiluvchi ismi majburiy.";
    return;
  }

  try {
    const response = await fetch(
      "/api/gifts/" + encodeURIComponent(id),
      {
        method: "PUT",
        headers: {
          ...headers(),
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          recipient_name: recipient,
          greeting_title: document.getElementById("editGreeting").value,
          letter_text: document.getElementById("editLetter").value,
          closing_message: document.getElementById("editClosing").value
        })
      }
    );

    const result = await response.json();

    statusBox.textContent = result.success
      ? "Sovg‘a ma’lumotlari yangilandi."
      : "Xatolik: " + (result.error || "Noma’lum xato");

    if (result.success) await loadGifts();
  } catch {
    statusBox.textContent = "Server bilan aloqa yo‘q.";
  }
};

async function deleteGift(id, slug) {
  const confirmed = confirm(
    "Haqiqatan ham " + slug + " sovg‘asini o‘chirmoqchimisiz?\\n\\n" +
    "Bu amalni ortga qaytarib bo‘lmaydi. Sovg‘aga bog‘langan media yozuvlari ham o‘chiriladi."
  );

  if (!confirmed) {
    statusBox.textContent = "O‘chirish bekor qilindi.";
    return;
  }

  try {
    const response = await fetch(
      "/api/gifts/" + encodeURIComponent(id),
      {
        method: "DELETE",
        headers: headers()
      }
    );

    const result = await response.json();

    statusBox.textContent = result.success
      ? "Sovg‘a o‘chirildi."
      : "O‘chirish xatosi: " + (result.error || "Noma’lum xato");

    if (result.success) await loadGifts();
  } catch {
    statusBox.textContent = "Server bilan aloqa yoki o‘chirish xatosi.";
  }
}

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
        ...headers(),
        "Content-Type": "application/json"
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

    if (result.success) {
      document.getElementById("slug").value = "";
      document.getElementById("recipient").value = "";
      document.getElementById("greeting").value = "";
      document.getElementById("letter").value = "";
      document.getElementById("closing").value = "";
      await loadGifts();
    }
  } catch {
    statusBox.textContent = "Server bilan aloqa yo‘q.";
  }
};

document.getElementById("uploadBtn").onclick = async () => {
  const file = document.getElementById("mediaFile").files[0];
  const giftId = document.getElementById("giftSelect").value;
  const type = document.getElementById("mediaType").value;

  if (!giftId) {
    statusBox.textContent = "Avval sovg‘a yarating.";
    return;
  }

  if (!file) {
    statusBox.textContent = "Avval fayl tanlang.";
    return;
  }

  if (file.size > 50 * 1024 * 1024) {
    statusBox.textContent = "Fayl 50 MB dan katta.";
    return;
  }

  const expected = type === "photo"
    ? file.type.startsWith("image/")
    : type === "video"
      ? file.type === "video/mp4"
      : file.type.startsWith("audio/");

  if (!expected) {
    statusBox.textContent = "Tanlangan media turi mos emas.";
    return;
  }

  try {
    const upload = await fetch("/api/media", {
      method: "POST",
      headers: {
        ...headers(),
        "Content-Type": file.type
      },
      body: file
    });

    const uploaded = await upload.json();

    if (!upload.ok || !uploaded.success) {
      statusBox.textContent = "Yuklash xatosi: " + uploaded.error;
      return;
    }

    const endpoint = type === "photo" ? "photos" : "media";

    const body = type === "photo"
      ? {
          key: uploaded.key,
          caption: document.getElementById("mediaTitle").value
        }
      : {
          key: uploaded.key,
          media_type: type,
          title: document.getElementById("mediaTitle").value
        };

    const attached = await fetch(
      "/api/gifts/" + encodeURIComponent(giftId) + "/" + endpoint,
      {
        method: "POST",
        headers: {
          ...headers(),
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      }
    );

    const result = await attached.json();

    statusBox.textContent = result.success
      ? "Fayl yuklandi va sovg‘aga biriktirildi: " + uploaded.url
      : "Fayl yuklandi, lekin biriktirishda xatolik: " + result.error;

    if (result.success) {
      document.getElementById("mediaFile").value = "";
      document.getElementById("mediaTitle").value = "";
    }
  } catch {
    statusBox.textContent = "Server bilan aloqa yoki yuklash xatosi.";
  }
};

document.getElementById("refreshBtn").onclick = loadGifts;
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
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store"
        }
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
        return json({
          success: false,
          error: error.message
        }, 500);
      }
    }

    // Admin login: parol tekshiriladi va imzolangan cookie beriladi.
    if (path === "/api/admin/login" && request.method === "POST") {
      if (!env.ADMIN_PASSWORD) {
        return json({
          success: false,
          error: "Admin paroli serverda sozlanmagan."
        }, 500);
      }

      try {
        const data = await request.json();

        if (
          typeof data.password !== "string" ||
          data.password !== env.ADMIN_PASSWORD
        ) {
          return json({ success: false }, 401);
        }

        const cookie = await createSessionCookie(env);

        return json(
          { success: true },
          200,
          { "Set-Cookie": cookie }
        );
      } catch {
        return json({ success: false }, 400);
      }
    }

    if (path === "/api/admin/check" && request.method === "GET") {
      if (!(await isAdmin(request, env))) {
        return json({ success: false }, 401);
      }

      return json({ success: true });
    }

    if (path === "/api/admin/gifts" && request.method === "GET") {
      if (!(await isAdmin(request, env))) {
        return json({ success: false }, 401);
      }

      try {
        const { results } = await env.DB.prepare(`
          SELECT
            id,
            slug,
            recipient_name,
            greeting_title,
            letter_text,
            closing_message,
            status
          FROM gifts
          ORDER BY created_at DESC
        `).all();

        return json({
          success: true,
          gifts: results
        });
      } catch (error) {
        return json({
          success: false,
          error: error.message
        }, 500);
      }
    }

    // Admin uchun preview: draft va published sovg‘alarni ko‘rsatadi.
    if (
      path.startsWith("/api/admin/preview/") &&
      request.method === "GET"
    ) {
      if (!(await isAdmin(request, env))) {
        return new Response("Ruxsat yo‘q", { status: 401 });
      }

      const giftId = decodeURIComponent(
        path.slice("/api/admin/preview/".length)
      );

      try {
        const gift = await env.DB.prepare(`
          SELECT
            id,
            slug,
            recipient_name,
            greeting_title,
            letter_text,
            closing_message
          FROM gifts
          WHERE id=?
        `).bind(giftId).first();

        if (!gift) {
          return new Response("Sovg‘a topilmadi", { status: 404 });
        }

        const page = await renderGiftPage(env, gift, url.origin);

        return new Response(page, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store"
          }
        });
      } catch (error) {
        return new Response(
          "Preview xatosi: " + error.message,
          { status: 500 }
        );
      }
    }

    if (path === "/api/gifts" && request.method === "POST") {
      if (!(await isAdmin(request, env))) {
        return json({
          success: false,
          error: "Ruxsat yo‘q"
        }, 401);
      }

      try {
        const data = await request.json();

        if (!data.id || !data.slug || !data.recipient_name) {
          return json({
            success: false,
            error: "ID, sahifa kodi va ism majburiy"
          }, 400);
        }

        if (!/^[a-zA-Z0-9-]{1,80}$/.test(data.slug)) {
          return json({
            success: false,
            error: "Sahifa kodi noto‘g‘ri"
          }, 400);
        }

        await env.DB.prepare(`
          INSERT INTO gifts (
            id,
            slug,
            recipient_name,
            greeting_title,
            letter_text,
            closing_message,
            status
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
          id: data.id,
          slug: data.slug
        });
      } catch (error) {
        return json({
          success: false,
          error: error.message
        }, 500);
      }
    }

    // Sovg‘ani tahrirlash yoki o‘chirish.
    const giftManage = path.match(/^\/api\/gifts\/([^/]+)$/);

    if (giftManage && ["PUT", "DELETE"].includes(request.method)) {
      if (!(await isAdmin(request, env))) {
        return json({
          success: false,
          error: "Ruxsat yo‘q"
        }, 401);
      }

      const giftId = decodeURIComponent(giftManage[1]);

      try {
        const gift = await env.DB.prepare(
          "SELECT id FROM gifts WHERE id = ?"
        ).bind(giftId).first();

        if (!gift) {
          return json({
            success: false,
            error: "Sovg‘a topilmadi"
          }, 404);
        }

        if (request.method === "PUT") {
          const data = await request.json();

          if (
            typeof data.recipient_name !== "string" ||
            !data.recipient_name.trim()
          ) {
            return json({
              success: false,
              error: "Qabul qiluvchi ismi majburiy"
            }, 400);
          }

          await env.DB.prepare(`
            UPDATE gifts
            SET recipient_name = ?,
                greeting_title = ?,
                letter_text = ?,
                closing_message = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).bind(
            data.recipient_name.trim(),
            data.greeting_title || null,
            data.letter_text || null,
            data.closing_message || null,
            giftId
          ).run();

          return json({ success: true });
        }

        if (request.method === "DELETE") {
          const photos = await env.DB.prepare(`
            SELECT image_url
            FROM gift_photos
            WHERE gift_id = ?
          `).bind(giftId).all();

          const media = await env.DB.prepare(`
            SELECT media_url
            FROM gift_media
            WHERE gift_id = ?
          `).bind(giftId).all();

          const keys = new Set();

          for (const item of [
            ...photos.results,
            ...media.results
          ]) {
            try {
              const mediaUrl = new URL(
                item.image_url || item.media_url
              );

              if (mediaUrl.pathname.startsWith("/media/")) {
                const key = mediaUrl.pathname.slice("/media/".length);

                if (MEDIA_KEY_REGEX.test(key)) {
                  keys.add(key);
                }
              }
            } catch {
              // Noto‘g‘ri media URL o‘tkazib yuboriladi.
            }
          }

          await env.DB.prepare(
            "DELETE FROM gift_photos WHERE gift_id = ?"
          ).bind(giftId).run();

          await env.DB.prepare(
            "DELETE FROM gift_media WHERE gift_id = ?"
          ).bind(giftId).run();

          await env.DB.prepare(
            "DELETE FROM nfc_tags WHERE gift_id = ?"
          ).bind(giftId).run();

          await env.DB.prepare(
            "DELETE FROM gifts WHERE id = ?"
          ).bind(giftId).run();

          const cleanup = await Promise.allSettled(
            [...keys].map(key => env.MEDIA.delete(key))
          );

          const cleanupFailed = cleanup.some(
            result => result.status === "rejected"
          );

          return json({
            success: true,
            mediaCleanupWarning: cleanupFailed
          });
        }
      } catch (error) {
        return json({
          success: false,
          error: error.message
        }, 500);
      }
    }

    if (path === "/api/media" && request.method === "POST") {
      if (!(await isAdmin(request, env))) {
        return json({
          success: false,
          error: "Ruxsat yo‘q"
        }, 401);
      }

      const contentType = (
        request.headers.get("Content-Type") || ""
      ).split(";")[0].trim();

      const extension = ALLOWED_TYPES[contentType];

      if (!extension) {
        return json({
          success: false,
          error: "Fayl turi ruxsat etilmagan"
        }, 415);
      }

      const declaredSize = Number(
        request.headers.get("Content-Length") || 0
      );

      if (declaredSize > MAX_FILE_SIZE) {
        return json({
          success: false,
          error: "Fayl 50 MB dan katta"
        }, 413);
      }

      try {
        const bytes = await request.arrayBuffer();

        if (bytes.byteLength > MAX_FILE_SIZE) {
          return json({
            success: false,
            error: "Fayl 50 MB dan katta"
          }, 413);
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
        return json({
          success: false,
          error: error.message
        }, 500);
      }
    }

    const giftAction = path.match(
      /^\/api\/gifts\/([^/]+)\/(photos|media|publish|unpublish)$/
    );

    if (giftAction) {
      if (!(await isAdmin(request, env))) {
        return json({
          success: false,
          error: "Ruxsat yo‘q"
        }, 401);
      }

      const giftId = decodeURIComponent(giftAction[1]);
      const action = giftAction[2];

      try {
        const gift = await env.DB.prepare(
          "SELECT id FROM gifts WHERE id = ?"
        ).bind(giftId).first();

        if (!gift) {
          return json({
            success: false,
            error: "Sovg‘a topilmadi"
          }, 404);
        }

        if (action === "publish" && request.method === "POST") {
          await env.DB.prepare(`
            UPDATE gifts
            SET status='published',
                updated_at=CURRENT_TIMESTAMP
            WHERE id=?
          `).bind(giftId).run();

          return json({ success: true });
        }

        if (action === "unpublish" && request.method === "POST") {
          await env.DB.prepare(`
            UPDATE gifts
            SET status='unpublished',
                updated_at=CURRENT_TIMESTAMP
            WHERE id=?
          `).bind(giftId).run();

          return json({ success: true });
        }

        if (action === "photos" && request.method === "POST") {
          const data = await request.json();

          if (
            !data.key ||
            !/^[a-f0-9-]+\.(jpg|jpeg|png|webp|gif)$/i.test(data.key)
          ) {
            return json({
              success: false,
              error: "Rasm fayli noto‘g‘ri"
            }, 400);
          }

          const imageUrl = url.origin + "/media/" + data.key;

          const order = await env.DB.prepare(`
            SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order
            FROM gift_photos
            WHERE gift_id=?
          `).bind(giftId).first();

          await env.DB.prepare(`
            INSERT INTO gift_photos (
              id,
              gift_id,
              image_url,
              caption,
              sort_order
            ) VALUES (?, ?, ?, ?, ?)
          `).bind(
            crypto.randomUUID(),
            giftId,
            imageUrl,
            data.caption || null,
            order.next_order
          ).run();

          return json({ success: true });
        }

        if (action === "media" && request.method === "POST") {
          const data = await request.json();

          if (
            !data.key ||
            !/^[a-f0-9-]+\.(mp4|mp3|m4a|wav|ogg)$/i.test(data.key)
          ) {
            return json({
              success: false,
              error: "Media fayli noto‘g‘ri"
            }, 400);
          }

          if (!["video", "music"].includes(data.media_type)) {
            return json({
              success: false,
              error: "Media turi noto‘g‘ri"
            }, 400);
          }

          await env.DB.prepare(`
            INSERT INTO gift_media (
              id,
              gift_id,
              media_type,
              media_url,
              title
            ) VALUES (?, ?, ?, ?, ?)
          `).bind(
            crypto.randomUUID(),
            giftId,
            data.media_type,
            url.origin + "/media/" + data.key,
            data.title || null
          ).run();

          return json({ success: true });
        }
      } catch (error) {
        return json({
          success: false,
          error: error.message
        }, 500);
      }
    }

    // R2 fayllarini brauzerga chiqarish.
    if (path.startsWith("/media/") && request.method === "GET") {
      const key = path.slice("/media/".length);

      if (!MEDIA_KEY_REGEX.test(key)) {
        return new Response("Fayl topilmadi", { status: 404 });
      }

      try {
        const object = await env.MEDIA.get(key);

        if (!object) {
          return new Response("Fayl topilmadi", { status: 404 });
        }

        const headers = new Headers();
        object.writeHttpMetadata(headers);
        headers.set("ETag", object.httpEtag);
        headers.set("Cache-Control", "public, max-age=86400");

        return new Response(object.body, { headers });
      } catch (error) {
        return new Response(
          "Media xatosi: " + error.message,
          { status: 500 }
        );
      }
    }

    // Eski API havolalari ham saqlanadi.
    if (path.startsWith("/api/gifts/") && request.method === "GET") {
      const slug = path.slice("/api/gifts/".length);

      if (!slug || slug.includes("/")) {
        return json({ success: false }, 400);
      }

      try {
        const gift = await env.DB.prepare(`
          SELECT
            id,
            slug,
            recipient_name,
            greeting_title,
            letter_text,
            closing_message,
            status
          FROM gifts
          WHERE slug=? AND status='published'
        `).bind(slug).first();

        if (!gift) {
          return json({
            success: false,
            error: "Sovg‘a topilmadi"
          }, 404);
        }

        const photos = await env.DB.prepare(`
          SELECT image_url, caption, sort_order
          FROM gift_photos
          WHERE gift_id=?
          ORDER BY sort_order
        `).bind(gift.id).all();

        const media = await env.DB.prepare(`
          SELECT media_type, media_url, title
          FROM gift_media
          WHERE gift_id=?
          ORDER BY created_at
        `).bind(gift.id).all();

        return json({
          success: true,
          gift,
          photos: photos.results,
          media: media.results
        });
      } catch (error) {
        return json({
          success: false,
          error: error.message
        }, 500);
      }
    }

    // Yangi qisqa havola: /gift-001
    // Eski havola: /gift/gift-001 ham ishlaydi.
    let publicSlug = null;

    if (path.startsWith("/gift/") && request.method === "GET") {
      publicSlug = path.slice("/gift/".length);
    } else if (
      /^\/gift-[a-zA-Z0-9-]+$/.test(path) &&
      request.method === "GET"
    ) {
      publicSlug = path.slice(1);
    }

    if (publicSlug !== null) {
      if (!publicSlug || publicSlug.includes("/")) {
        return new Response("Sovg‘a topilmadi", { status: 404 });
      }

      try {
        const gift = await env.DB.prepare(`
          SELECT
            id,
            slug,
            recipient_name,
            greeting_title,
            letter_text,
            closing_message
          FROM gifts
          WHERE slug=? AND status='published'
        `).bind(publicSlug).first();

        if (!gift) {
          return new Response("Sovg‘a topilmadi", {
            status: 404
          });
        }

        const page = await renderGiftPage(env, gift, url.origin);

        return new Response(page, {
          headers: {
            "Content-Type": "text/html; charset=utf-8"
          }
        });

      } catch (error) {
        return new Response(
          "Server xatosi: " + error.message,
          { status: 500 }
        );
      }
    }

    return new Response("Sahifa topilmadi", { status: 404 });
  }
};
