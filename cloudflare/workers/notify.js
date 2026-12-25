import { WorkerEntrypoint } from "cloudflare:workers";
export default {
  async fetch(request, env) {
    const allowedOrigins = [
      "https://evgen1008.github.io",
      "https://golos-istorii.ru",
      "https://www.golos-istorii.ru",
      "http://golos-istorii.ru",
      "http://www.golos-istorii.ru"
    ];

    const origin = request.headers.get("Origin") || "";

    const corsHeaders = {
      "Access-Control-Allow-Origin": allowedOrigins.includes(origin)
        ? origin
        : "https://golos-istorii.ru",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response("OK");
    }

    try {
      const data = await request.json();

      const event = data.event || "visit";
      const page = data.page || "Главная";
      const referrer = data.referrer || "Прямой переход";
      const media = data.media || "";
      const session = data.session || "----";

      const cf = request.cf || {};
      const country = cf.country || "Не определено";
      const city = cf.city || "Не определено";
      const region = cf.region || "";

      const ua = request.headers.get("user-agent") || "";

      let device = "Не определено";
      if (/Android/i.test(ua)) {
        device = "Android";
      } else if (/iPhone|iPad/i.test(ua)) {
        device = "iPhone / iPad";
      } else if (/Windows/i.test(ua)) {
        device = "Windows";
      } else if (/Macintosh|Mac OS X/i.test(ua)) {
        device = "Mac";
      } else if (/Linux/i.test(ua)) {
        device = "Linux";
      }

      let browser = "Не определено";
      if (/Edg\//i.test(ua)) {
        browser = "Microsoft Edge";
      } else if (/Chrome\//i.test(ua)) {
        browser = "Google Chrome";
      } else if (/Firefox\//i.test(ua)) {
        browser = "Firefox";
      } else if (/Safari\//i.test(ua)) {
        browser = "Safari";
      }

      const location =
        city !== "Не определено"
          ? `${city}${region ? ", " + region : ""}`
          : "Не определено";

      const time = new Date().toLocaleString("ru-RU", {
        timeZone: "Europe/Moscow"
      });

      const visitorInfo =
        `\n🆔 Сеанс: ${session}\n` +
        `📄 Страница: ${page}\n` +
        `🌍 Страна: ${country}\n` +
        `🏙 Город: ${location}\n` +
        `💻 Устройство: ${device}\n` +
        `🌐 Браузер: ${browser}\n` +
        `🕐 ${time}`;

      let text = "";

      if (event === "media_play") {
        text =
          `▶ Посетитель запустил пример [${session}]\n` +
          `🎵 Файл: ${media || "Не определён"}` +
          visitorInfo;

      } else if (event === "pricing_view") {
        text =
          `💰 Посетитель дошёл до блока цен [${session}]` +
          visitorInfo;

      } else if (event === "form_start") {
        text =
          `📝 Посетитель начал заполнять заявку [${session}]` +
          visitorInfo;

      } else if (event === "max_click") {
        text =
          `💬 Посетитель нажал «Написать в MAX» [${session}]` +
          visitorInfo;

      } else {
        text =
          `👤 Новый посетитель сайта «Голос истории» [${session}]\n\n` +
          `📄 Страница: ${page}\n` +
          `🔗 Источник: ${referrer}\n` +
          `🌍 Страна: ${country}\n` +
          `🏙 Город: ${location}\n` +
          `💻 Устройство: ${device}\n` +
          `🌐 Браузер: ${browser}\n` +
          `🕐 ${time}`;
      }

      const telegramResponse = await fetch(
        `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            chat_id: env.TELEGRAM_CHAT_ID,
            text
          })
        }
      );

      const telegramText = await telegramResponse.text();

      if (!telegramResponse.ok) {
        return new Response(telegramText, {
          status: 500,
          headers: corsHeaders
        });
      }

      return new Response("OK", {
        headers: corsHeaders
      });

    } catch (error) {
      console.error(error);

      return new Response("Error", {
        status: 500,
        headers: corsHeaders
      });
    }
  }
};
export class ReviewNotifier extends WorkerEntrypoint {
  async sendReview(review) {
    if (!review || typeof review.id !== "string" || !/^[0-9a-f-]{36}$/i.test(review.id)) throw new Error("invalid_review");
    const text = "Новый отзыв на сайте «Голос истории»\nИмя: " + String(review.name).slice(0,100) + "\nОценка: " + Number(review.rating) + "/5\n" + String(review.message).slice(0,3000) + "\nМодерация: https://golos-istorii.ru/reviews-admin.html";
    const r = await fetch("https://api.telegram.org/bot" + this.env.TELEGRAM_BOT_TOKEN + "/sendMessage", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({chat_id:this.env.TELEGRAM_CHAT_ID,text})});
    if (!r.ok) throw new Error("telegram_delivery_failed");
    return true;
  }
}
