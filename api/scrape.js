/**
 * Vercel Serverless Function — Периодический парсинг hh.ru
 * Вызывается cron-job.org раз в N часов.
 * GET /api/scrape
 */
import { fetchVacancies, normalizeVacancy } from '../src/hh-parser.js';
import { upsertVacancies } from '../src/db.js';

export default async function handler(req, res) {
  try {
    console.log('Scrape started...');
    const rawVacancies = await fetchVacancies({
      text: req.query.text || 'Frontend',
      experience: req.query.experience || 'between1And3',
    });

    const normalized = rawVacancies.map(normalizeVacancy);
    let result = { total: normalized.length };

    if (process.env.SUPABASE_URL) {
      result = await upsertVacancies(normalized);
    }

    console.log('Scrape done:', result);
    res.status(200).json({ ok: true, ...result });
  } catch (error) {
    console.error('Scrape error:', error.message);
    res.status(500).json({ ok: false, error: error.message });
  }
}
