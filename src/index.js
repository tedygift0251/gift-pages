export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/") {
      return new Response("Gift Pages server ishlayapti!", {
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }

    if (url.pathname === "/api/test-db") {
      try {
        const result = await env.DB.prepare("SELECT 1 AS test").first();

        return Response.json({
          success: true,
          database: "connected",
          result
        });
      } catch (error) {
        return Response.json({
          success: false,
          error: error.message
        }, { status: 500 });
      }
    }

    if (url.pathname === "/api/gifts" && request.method === "POST") {
      try {
        const data = await request.json();

        if (!data.id || !data.slug || !data.recipient_name) {
          return Response.json({
            success: false,
            error: "id, slug va recipient_name majburiy"
          }, { status: 400 });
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

        return Response.json({
          success: true,
          message: "Sovg'a sahifasi yaratildi",
          id: data.id,
          slug: data.slug
        });
      } catch (error) {
        return Response.json({
          success: false,
          error: error.message
        }, { status: 500 });
      }
    }

    return new Response("Sahifa topilmadi", { status: 404 });
  }
};
