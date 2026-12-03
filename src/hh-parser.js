/**
 * Парсинг hh.ru — извлекает вакансии из HTML страницы поиска.
 */

const HH_SEARCH_URL = 'https://hh.ru/search/vacancy';
const CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36';

/** Декодирует HTML-сущности в строке JSON */
function decodeHtmlEntities(str) {
  return str
    .replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

/** Извлекает JSON из <template id="HH-Lux-InitialState"> */
function extractInitialStateJSON(html) {
  const templateRegex = /<template\s+[^>]*id\s*=\s*"HH-Lux-InitialState"[^>]*>/i;
  const match = html.match(templateRegex);
  if (!match) throw new Error('Не найден тег <template id="HH-Lux-InitialState">');

  const startIdx = match.index + match[0].length;
  const endIdx = html.indexOf('</template>', startIdx);
  if (endIdx <= startIdx) throw new Error('Не найден закрывающий тег </template>');

  const rawJson = html.substring(startIdx, endIdx).trim();
  if (!rawJson) throw new Error('Текст внутри <template> пуст');

  return JSON.parse(decodeHtmlEntities(rawJson));
}

/**
 * Парсит HTML страницы поиска hh.ru и возвращает массив вакансий.
 * @param {object} options - параметры поиска
 * @param {string} options.text - поисковый запрос
 * @param {string} options.experience - опыт ('between1And3' и т.д.)
 * @param {string} [options.area] - регион (например, 1002 для Минска)
 * @param {string} [options.remote] - удалённая работа (1 или 0)
 */
export async function fetchVacancies(options = {}) {
  const params = {
    text: options.text || 'Frontend',
    experience: options.experience || 'between1And3',
  };
  if (options.area) params.area = options.area;
  if (options.remote !== undefined) params.remote = options.remote ? '1' : '0';

  const url = HH_SEARCH_URL + '?' + new URLSearchParams(params).toString();

  const response = await fetch(url, {
    headers: {
      'User-Agent': CHROME_UA,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
  });

  if (!response.ok) {
    throw new Error('Ошибка HTTP ' + response.status + ' при запросе к ' + url);
  }

  const html = await response.text();
  const data = extractInitialStateJSON(html);
  const result = data.vacancySearchResult;

  if (!result) throw new Error('Отсутствует поле vacancySearchResult');
  if (!Array.isArray(result.vacancies)) throw new Error('vacancies — не массив');

  return result.vacancies;
}

/**
 * Преобразует "сырую" вакансию из hh.ru в нормализованный объект.
 */
export function normalizeVacancy(raw) {
  const comp = raw.compensation || {};
  const salaryFrom = comp.from != null ? Number(comp.from) : null;
  const salaryTo = comp.to != null ? Number(comp.to) : null;

  return {
    hh_id: String(raw.vacancyId),
    title: raw.name || '',
    company: raw.company?.name || '',
    salary_from: salaryFrom,
    salary_to: salaryTo,
    currency: comp.currencyCode || null,
    gross: comp.gross || false,
    location: raw.area?.name || '',
    experience: raw.workExperience || null,
    remote: raw.workScheduleByDays === 'REMOTE' || raw.workFormats?.includes('REMOTE') || false,
    url: raw.links?.desktop || `https://hh.ru/vacancy/${raw.vacancyId}`,
    raw_data: raw,
  };
}

/**
 * Форматирует вакансию для отправки в Telegram (HTML).
 */
export function formatVacancyToHTML(vacancy) {
  const salary = formatSalaryText(vacancy);
  let text = '';
  text += '<b>Название:</b> ' + esc(vacancy.title) + '\n';
  text += '<b>Компания:</b> ' + esc(vacancy.company) + '\n';
  text += '<b>Зарплата:</b> ' + esc(salary) + '\n';

  if (vacancy.location) {
    text += '<b>Локация:</b> ' + esc(vacancy.location) + '\n';
  }
  if (vacancy.remote) {
    text += '🏠 <b>Удалёнка</b>\n';
  }

  text += '<b>Ссылка:</b> <a href="' + esc(vacancy.url) + '">перейти</a>';
  return text;
}

function formatSalaryText(v) {
  if (v.salary_from == null && v.salary_to == null) return 'не указана';
  const parts = [];
  if (v.salary_from != null) parts.push('от ' + v.salary_from);
  if (v.salary_to != null) parts.push('до ' + v.salary_to);
  const range = parts.join(' ');
  const cur = v.currency || '';
  const gross = v.gross ? ' (до вычета налогов)' : ' (на руки)';
  return range + ' ' + cur + gross;
}

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
