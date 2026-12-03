/**
 * Bot logic — commands /start and /vacancies
 */
import { fetchVacancies, normalizeVacancy, formatVacancyToHTML } from "./hh-parser.js";
import { upsertVacancies } from "./db.js";

const N = 5;

export function registerCommands(bot, Telegraf) {
  bot.start((ctx) => {
    return ctx.reply(
      "\u{1F44B} <b>Привет!</b>\n\nЯ помогу найти свежие вакансии Frontend-разработчика.\n\nНажми /vacancies, чтобы получить топ-" + N + " актуальных вакансий.",
      { parse_mode: "HTML" }
    );
  });

  bot.command("vacancies", async (ctx) => {
    try {
      const s = await ctx.reply("\u{1F50D} Ищу вакансии на hh.ru...");
      const raw = await fetchVacancies();
      const vacs = raw.map(normalizeVacancy);
      try { await ctx.telegram.deleteMessage(ctx.chat.id, s.message_id); } catch {}
      if (vacs.length === 0) return ctx.reply("\u274C Вакансий не найдено.", { parse_mode: "HTML" });
      const top = vacs.slice(0, N);
      let i = 0;
      for (const v of top) {
        await ctx.reply("<b>\u{1F4CC} Вакансия #" + (++i) + "</b>\n" + formatVacancyToHTML(v), {
          parse_mode: "HTML", disable_web_page_preview: true,
        });
      }
      await ctx.reply("\u2705 <b>Готово!</b> Показано <b>" + i + "</b> из <b>" + vacs.length + "</b> найденных вакансий.", { parse_mode: "HTML" });
      if (process.env.SUPABASE_URL) {
        try { console.log("DB:", await upsertVacancies(vacs)); } catch(e) { console.error("DB err:", e.message); }
      }
    } catch (error) {
      console.error("Error:", error.message);
      const m = String(error.message).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
      await ctx.reply("\u274C <b>Ошибка</b>\n" + m, { parse_mode: "HTML" });
    }
  });

  bot.on("text", (ctx) => {
    return ctx.reply("Используй команды:\n/start — приветствие\n/vacancies — поиск вакансий");
  });
}