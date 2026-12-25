
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const method = request.method;

    // CORS
    const origin = request.headers.get("Origin");

    const allowedOrigins = [
      "https://golos-istorii.ru",
      "https://www.golos-istorii.ru"
    ];

    const corsHeaders = {
      "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Max-Age": "86400",
      "Cache-Control": "no-store",
      "Vary": "Origin"
    };

    if (allowedOrigins.includes(origin)) {
      corsHeaders["Access-Control-Allow-Origin"] = origin;
    }

    if (method === "OPTIONS") {
      return new Response(null, {
        status: allowedOrigins.includes(origin) ? 204 : 403,
        headers: corsHeaders
      });
    }

    const json = (data, status = 200) =>
      Response.json(data, {
        status,
        headers: corsHeaders
      });

    try {
      // Public reviews
      if (url.pathname === "/api/reviews") {
        if (method === "GET") {
          const { results } = await env.DB.prepare(
            "SELECT id, name, rating, service, message, created_at FROM reviews WHERE status = 'published' ORDER BY created_at DESC"
          ).all();

          return json({
            reviews: results,
            siteKey: env.TURNSTILE_SITE_KEY
          });
        }

        if (method === "POST") {
          const data = await request.json();

          const name = String(data.name || "").trim();
          const service = String(data.service || "").trim();
          const message = String(data.message || "").trim();
          const rating = Number(data.rating);
          const token = data["cf-turnstile-response"];

          if (
            !name || name.length > 100 ||
            !service || service.length > 150 ||
            message.length < 10 ||
            message.length > 3000 ||
            !Number.isInteger(rating) ||
            rating < 1 || rating > 5
          ) {
            return json({ error: "invalid_data" }, 400);
          }

          if (!token || !env.TURNSTILE_SECRET_KEY) {
            return json({ error: "captcha_required" }, 400);
          }

          const verification = await fetch(
            "https://challenges.cloudflare.com/turnstile/v0/siteverify",
            {
              method: "POST",
              body: new URLSearchParams({
                secret: env.TURNSTILE_SECRET_KEY,
                response: token
              })
            }
          );

          const captcha = await verification.json();

          if (
            !captcha.success ||
            !["golos-istorii.ru", "www.golos-istorii.ru"]
              .includes(captcha.hostname)
          ) {
            return json({ error: "captcha_failed" }, 403);
          }

          const reviewId = crypto.randomUUID();
          await env.DB.prepare(
            "INSERT INTO reviews (id, name, rating, service, message, status) VALUES (?, ?, ?, ?, ?, 'pending')"
          ).bind(
            reviewId,
            name,
            rating,
            service,
            message
          ).run();

          // Notifications run after the review is safely stored.
          const review = { id: reviewId, name, rating, service, message };
          ctx.waitUntil((async () => {
            const jobs = [];
            if (env.REVIEW_NOTIFIER) jobs.push(Promise.resolve().then(() => env.REVIEW_NOTIFIER.sendReview(review)));
            if (env.RESEND_API_KEY && env.REVIEW_EMAIL_TO) jobs.push((async () => {
              const r = await fetch("https://api.resend.com/emails", {
                method: "POST",
                headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json", "Idempotency-Key": "review-" + reviewId },
                body: JSON.stringify({
                  from: "Голос истории <reviews@notify.golos-istorii.ru>",
                  to: [env.REVIEW_EMAIL_TO],
                  subject: "Новый отзыв — Голос истории",
                  text: "Имя: " + name + "\nОценка: " + rating + "/5\n" + message + "\nМодерация: https://golos-istorii.ru/reviews-admin.html"
                })
              });
              if (!r.ok) throw new Error("email_delivery_failed");
            })());
            const results = await Promise.allSettled(jobs);
            if (results.some(result => result.status === "rejected")) console.error("review_notification_failed", reviewId);
          })());
          return json({ success: true }, 201);
        }

        return json({ error: "method_not_allowed" }, 405);
      }

      // Administration
      if (url.pathname === "/api/reviews/admin") {
        if (
          !env.ADMIN_TOKEN ||
          request.headers.get("Authorization") !==
            "Bearer " + env.ADMIN_TOKEN
        ) {
          return json({ error: "unauthorized" }, 401);
        }

        if (method === "GET") {
          const { results } = await env.DB.prepare(
            "SELECT * FROM reviews ORDER BY created_at DESC"
          ).all();

          return json({ reviews: results });
        }

        if (method === "PATCH") {
          const data = await request.json();

          if (
            typeof data.id !== "string" ||
            !["pending", "published", "rejected"]
              .includes(data.status)
          ) {
            return json({ error: "invalid_data" }, 400);
          }

          const result = await env.DB.prepare(
            "UPDATE reviews SET status = ? WHERE id = ?"
          ).bind(data.status, data.id).run();

          if (!result.meta.changes) {
            return json({ error: "not_found" }, 404);
          }

          return json({ success: true });
        }

        return json({ error: "method_not_allowed" }, 405);
      }

      // Health check
      if (url.pathname === "/" && method === "GET") {
        const result = await env.DB.prepare(
          "SELECT COUNT(*) AS total FROM reviews"
        ).first();

        return json({
          status: "ok",
          database: "connected",
          total_reviews: result.total
        });
      }

      return json({ error: "not_found" }, 404);

    } catch (error) {
      return json({ error: "server_error" }, 500);
    }
  }
};
