/**
 * Supabase клиент — работа с базой данных.
 * Устанавливается: npm install @supabase/supabase-js
 */
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || '';

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ SUPABASE_URL и SUPABASE_SERVICE_KEY должны быть указаны в .env');
}

const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * Сохраняет массив вакансий в Supabase.
 * Использует hh_id для upsert — новые добавляются, старые обновляются.
 */
export async function upsertVacancies(vacancies) {
  if (!vacancies.length) return { inserted: 0, updated: 0 };

  const rows = vacancies.map(v => ({
    hh_id: v.hh_id,
    title: v.title,
    company: v.company,
    salary_from: v.salary_from,
    salary_to: v.salary_to,
    currency: v.currency,
    gross: v.gross,
    location: v.location,
    experience: v.experience,
    remote: v.remote,
    url: v.url,
    last_seen_at: new Date().toISOString(),
  }));

  // Находим существующие вакансии по hh_id
  const existingIds = rows.map(r => r.hh_id);
  const { data: existing } = await supabase
    .from('vacancies')
    .select('hh_id')
    .in('hh_id', existingIds);

  const existingSet = new Set((existing || []).map(e => e.hh_id));

  const toInsert = rows.filter(r => !existingSet.has(r.hh_id));
  const toUpdate = rows.filter(r => existingSet.has(r.hh_id));

  if (toInsert.length) {
    const insertRows = toInsert.map(r => ({ ...r, first_seen_at: r.last_seen_at }));
    const { error: insertError } = await supabase.from('vacancies').insert(insertRows);
    if (insertError) throw new Error('Insert error: ' + insertError.message);
  }

  for (const row of toUpdate) {
    const { error: updateError } = await supabase
      .from('vacancies')
      .update({ last_seen_at: row.last_seen_at, is_active: true })
      .eq('hh_id', row.hh_id);
    if (updateError) throw new Error('Update error: ' + updateError.message);
  }

  return { inserted: toInsert.length, updated: toUpdate.length };
}

/**
 * Возвращает вакансии с поддержкой фильтров.
 */
export async function getVacancies(filters = {}) {
  let query = supabase
    .from('vacancies')
    .select('*')
    .eq('is_active', true)
    .order('last_seen_at', { ascending: false });

  if (filters.location) {
    query = query.ilike('location', '%' + filters.location + '%');
  }
  if (filters.experience) {
    query = query.eq('experience', filters.experience);
  }
  if (filters.remote !== undefined) {
    query = query.eq('remote', filters.remote);
  }
  if (filters.since) {
    // since = ISO date string, показать только те, что появились после этой даты
    query = query.gte('first_seen_at', filters.since);
  }
  if (filters.limit) {
    query = query.limit(filters.limit);
  }

  const { data, error } = await query;
  if (error) throw new Error('Query error: ' + error.message);
  return data || [];
}

/**
 * Возвращает количество новых вакансий за период (часы).
 */
export async function getNewVacanciesCount(hours = 24) {
  const since = new Date(Date.now() - hours * 3600 * 1000).toISOString();
  const { count, error } = await supabase
    .from('vacancies')
    .select('*', { count: 'exact', head: true })
    .gte('first_seen_at', since);

  if (error) throw new Error(error.message);
  return count || 0;
}
