/**
 * Supabase client with lazy initialization.
 */
import { createClient } from "@supabase/supabase-js";

let _supabase = null;

function getSupabase() {
  if (_supabase) return _supabase;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_KEY must be set");
  }
  _supabase = createClient(url, key);
  return _supabase;
}

export async function upsertVacancies(vacancies) {
  if (!vacancies.length) return { inserted: 0, updated: 0 };
  const supabase = getSupabase();
  const rows = vacancies.map(v => ({
    hh_id: v.hh_id, title: v.title, company: v.company,
    salary_from: v.salary_from, salary_to: v.salary_to,
    currency: v.currency, gross: v.gross, location: v.location,
    experience: v.experience, remote: v.remote, url: v.url,
    last_seen_at: new Date().toISOString(),
  }));
  const eids = rows.map(r => r.hh_id);
  const { data: existing } = await supabase.from("vacancies").select("hh_id").in("hh_id", eids);
  const eset = new Set((existing || []).map(e => e.hh_id));
  const toIns = rows.filter(r => !eset.has(r.hh_id));
  const toUpd = rows.filter(r => eset.has(r.hh_id));
  if (toIns.length) {
    const ins = toIns.map(r => ({ ...r, first_seen_at: r.last_seen_at }));
    const { error: e } = await supabase.from("vacancies").insert(ins);
    if (e) throw new Error("Insert: " + e.message);
  }
  for (const r of toUpd) {
    const { error: e } = await supabase.from("vacancies").update({ last_seen_at: r.last_seen_at, is_active: true }).eq("hh_id", r.hh_id);
    if (e) throw new Error("Update: " + e.message);
  }
  return { inserted: toIns.length, updated: toUpd.length };
}

export async function getVacancies(filters = {}) {
  const supabase = getSupabase();
  let q = supabase.from("vacancies").select("*").eq("is_active", true).order("last_seen_at", { ascending: false });
  if (filters.location) q = q.ilike("location", "%" + filters.location + "%");
  if (filters.experience) q = q.eq("experience", filters.experience);
  if (filters.remote !== undefined) q = q.eq("remote", filters.remote);
  if (filters.since) q = q.gte("first_seen_at", filters.since);
  if (filters.limit) q = q.limit(filters.limit);
  const { data, error } = await q;
  if (error) throw new Error("Query: " + error.message);
  return data || [];
}

export async function getNewVacanciesCount(hours = 24) {
  const supabase = getSupabase();
  const since = new Date(Date.now() - hours * 3600 * 1000).toISOString();
  const { count, error } = await supabase.from("vacancies").select("*", { count: "exact", head: true }).gte("first_seen_at", since);
  if (error) throw new Error(error.message);
  return count || 0;
}