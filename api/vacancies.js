/**
 * Vercel Serverless Function — Получение вакансий для дашборда
 * GET /api/vacancies?location=Минск&experience=between1And3&remote=true&since=2026-12-01
 */
import { getVacancies } from '../src/db.js';

export default async function handler(req, res) {
  try {
    const filters = {};
    if (req.query.location) filters.location = req.query.location;
    if (req.query.experience) filters.experience = req.query.experience;
    if (req.query.remote !== undefined) filters.remote = req.query.remote === 'true';
    if (req.query.since) filters.since = req.query.since;
    if (req.query.limit) filters.limit = parseInt(req.query.limit, 10);

    const vacancies = await getVacancies(filters);
    res.status(200).json({ ok: true, total: vacancies.length, items: vacancies });
  } catch (error) {
    console.error('API error:', error.message);
    res.status(500).json({ ok: false, error: error.message });
  }
}
