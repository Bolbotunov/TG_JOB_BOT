import process from "node:process";

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

const HH_SEARCH_URL = "https://hh.ru/search/vacancy";
const SEARCH_PARAMS = {
  text: "React",
  experience: "between1And3",
};
const CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36";

function decodeHtmlEntities(str) {
  return str
    .replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, "/")
    .replace(/&#x60;/g, "")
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

function formatCompensation(compensation) {
  if (!compensation || compensation.noCompensation) {
    return "💰 Зарплата: не указана";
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

  return "💰 Зарплата: " + range + " " + currency + gross;
}

function formatVacancy(vacancy, index) {
  const name = vacancy.name || "Не указано";
  const company = vacancy.company?.name || "Не указана";
  const salary = formatCompensation(vacancy.compensation);
  const url = vacancy.links?.desktop || "Нет ссылки";

  const lines = [
    "",
    "=".repeat(60),
    "  📌 Вакансия #" + (index + 1),
    "=".repeat(60),
    "  🏷️  Название:     " + name,
    "  🏢 Компания:     " + company,
    "  " + salary,
    "  🔗 Ссылка:       " + url,
    "=".repeat(60),
  ];
  return lines.join("\n");
}

function printVacancies(vacancies) {
  console.log("");
  console.log("\u2588".repeat(60));
  console.log("  📋  РЕЗУЛЬТАТЫ ПОИСКА ВАКАНСИЙ");
  console.log("\u2588".repeat(60));

  if (vacancies.length === 0) {
    console.log("\n  ❌ Вакансий не найдено.\n");
    return;
  }

  const totalResults = vacancies.length;
  console.log("\n  Найдено вакансий: " + totalResults + "\n");

  for (let i = 0; i < vacancies.length; i++) {
    console.log(formatVacancy(vacancies[i], i));
  }

  console.log("\n  ✅ Готово.\n");
}

async function fetchVacancyHTML() {
  const url =
    HH_SEARCH_URL + "?" + new URLSearchParams(SEARCH_PARAMS).toString();
  console.log("\n  🔍 Запрашиваю: " + url + "\n");

  const response = await fetch(url, {
    headers: {
      "User-Agent": CHROME_UA,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
  });

  if (!response.ok) {
    throw new Error(
      "Ошибка HTTP " +
        response.status +
        " " +
        response.statusText +
        "\n  URL: " +
        url,
    );
  }

  return await response.text();
}

async function main() {
  try {
    console.log("\n\u{1F680}  TG Job Bot — запуск...\n");

    const html = await fetchVacancyHTML();
    const data = extractInitialStateJSON(html);

    const vacancySearchResult = data.vacancySearchResult;

    if (!vacancySearchResult) {
      throw new Error("Отсутствует поле vacancySearchResult в initialState");
    }

    const vacancies = vacancySearchResult.vacancies;

    if (!Array.isArray(vacancies)) {
      throw new Error("field vacancySearchResult.vacancies is not an array");
    }

    printVacancies(vacancies);

    if (!TELEGRAM_TOKEN || !TELEGRAM_CHAT_ID) {
      console.log(
        "  \u2139\ufe0f  Telegram-интеграция не настроена. Укажите TELEGRAM_TOKEN и TELEGRAM_CHAT_ID в .env для следующего шага.\n",
      );
    }
  } catch (error) {
    console.error("\n\u274C  Ошибка:", error.message ?? error);
    process.exitCode = 1;
  }
}

main();
