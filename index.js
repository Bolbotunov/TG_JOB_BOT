import process from "node:process";
import { Telegraf } from "telegraf";
import "dotenv/config";

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
const HH_SEARCH_URL = "https://hh.ru/search/vacancy";
const SEARCH_PARAMS = {
  text: "Frontend",
  experience: "between1And3",
};
const CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36";
const VACANCIES_PER_REQUEST = 5;

if (!TELEGRAM_TOKEN) {
  console.error("❌ Ошибка: не указан TELEGRAM_TOKEN в .env");
  process.exit(1);
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, "/")
    .replace(/&#x60;/g, "`")
    .replace(/&#x3D;/g, "=");
}

function extractInitialStateJSON(html) {
  const templateRegex =
    /<template\s+[^>]*id\s*=\s*"HH-Lux-InitialState"[^>]*>/i;
  const match = html.match(templateRegex);

  if (!match) {
    throw new Error('Не найден тег <template id="HH-Lux-InitialState">');
  }

  const startIdx = match.index + match[0].length;
  const endIdx = html.indexOf("</template>", startIdx);

  if (endIdx <= startIdx) {
    throw new Error("Не найден закрывающий тег </template>");
  }

  const rawJson = html.substring(startIdx, endIdx).trim();

  if (!rawJson) {
    throw new Error("Текст внутри <template> пуст");
  }

  return JSON.parse(decodeHtmlEntities(rawJson));
}

async function fetchVacancyHTML() {
  const url =
    HH_SEARCH_URL + "?" + new URLSearchParams(SEARCH_PARAMS).toString();

  const response = await fetch(url, {
    headers: {
      "User-Agent": CHROME_UA,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
  });

  if (!response.ok) {
    throw new Error("Ошибка HTTP " + response.status);
  }

  return await response.text();
}

function parseVacanciesFromHTML(html) {
  const data = extractInitialStateJSON(html);
  const vacancySearchResult = data.vacancySearchResult;

  if (!vacancySearchResult) {
    throw new Error("Отсутствует поле vacancySearchResult в initialState");
  }

  const vacancies = vacancySearchResult.vacancies;

  if (!Array.isArray(vacancies)) {
    throw new Error("vacancySearchResult.vacancies — не массив");
  }

  return vacancies;
}

function formatCompensation(compensation) {
  if (!compensation || compensation.noCompensation) {
    return "не указана";
  }

  const parts = [];
  if (compensation.from != null) {
    parts.push("от " + compensation.from);
  }
  if (compensation.to != null) {
    parts.push("до " + compensation.to);
  }

  const range = parts.length > 0 ? parts.join(" ") : "не указана";
  const currency = compensation.currencyCode
    ? compensation.currencyCode.toUpperCase()
    : "";
  const gross = compensation.gross ? " (до вычета налогов)" : " (на руки)";

  return range + " " + currency + gross;
}

function formatVacancyToHTML(vacancy) {
  const name = vacancy.name || "Не указано";
  const company = vacancy.company?.name || "Не указана";
  const salary = formatCompensation(vacancy.compensation);
  const url = vacancy.links?.desktop || "";

  let text = "";
  text += "<b>Название:</b> " + escapeHTML(name) + "\n";
  text += "<b>Компания:</b> " + escapeHTML(company) + "\n";
  text += "<b>Зарплата:</b> " + escapeHTML(salary) + "\n";

  if (url) {
    text += '<b>Ссылка:</b> <a href="' + escapeHTML(url) + '">перейти</a>';
  } else {
    text += "<b>Ссылка:</b> нет";
  }

  return text;
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const bot = new Telegraf(TELEGRAM_TOKEN);

bot.start((ctx) => {
  return ctx.reply(
    "👋 <b>Привет!</b>\n\n" +
      "Я помогу найти свежие вакансии Frontend-разработчика.\n\n" +
      "Нажми /vacancies, чтобы получить топ-" +
      VACANCIES_PER_REQUEST +
      " актуальных вакансий.",
    { parse_mode: "HTML" },
  );
});

bot.command("vacancies", async (ctx) => {
  try {
    const statusMsg = await ctx.reply("🔍 Ищу вакансии на hh.ru...");

    const html = await fetchVacancyHTML();
    const vacancies = parseVacanciesFromHTML(html);
    try {
      await ctx.telegram.deleteMessage(ctx.chat.id, statusMsg.message_id);
    } catch {
      /* ignore */
    }

    if (vacancies.length === 0) {
      return ctx.reply("❌ Вакансий не найдено. Попробуйте позже.", {
        parse_mode: "HTML",
      });
    }

    const top = vacancies.slice(0, VACANCIES_PER_REQUEST);
    let sent = 0;

    for (const v of top) {
      const text = formatVacancyToHTML(v);
      await ctx.reply("<b>📌 Вакансия #" + (sent + 1) + "</b>\n" + text, {
        parse_mode: "HTML",
        disable_web_page_preview: true,
      });
      sent++;
    }

    const summary =
      "✅ <b>Готово!</b> Показано <b>" +
      top.length +
      "</b> из <b>" +
      vacancies.length +
      "</b> найденных вакансий.";
    await ctx.reply(summary, { parse_mode: "HTML" });
  } catch (error) {
    console.error("Ошибка в /vacancies:", error.message);
    await ctx.reply(
      "❌ <b>Ошибка при поиске вакансий:</b>\n" + escapeHTML(error.message),
      { parse_mode: "HTML" },
    );
  }
});

bot.on("text", (ctx) => {
  return ctx.reply(
    "Используй команды:\n" +
      "/start — приветствие\n" +
      "/vacancies — поиск вакансий",
  );
});

bot.launch().then(() => {
  console.log("✅ TG Job Bot запущен. Нажмите Ctrl+C для остановки.");
});

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
