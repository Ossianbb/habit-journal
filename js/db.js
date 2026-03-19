import { createClient } from '@supabase/supabase-js';

// ── Configuration ─────────────────────────────────────────────
// Replace these with your Supabase project values before deploying.
const SUPABASE_URL     = 'https://fbsblyvjhipmmuuwgeek.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZic2JseXZqaGlwbW11dXdnZWVrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM5MjUwNzAsImV4cCI6MjA4OTUwMTA3MH0.Ts13WkW_lLAEDoA1_qmCdak8T2YaGPqYALCBsiRGPJQ';

let _client = null;

export function getSupabase() {
  if (!_client) {
    _client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession:     true,
        autoRefreshToken:   true,
        detectSessionInUrl: true,
        storageKey:         'journal-auth',
      }
    });
  }
  return _client;
}

// ── Daily Entries ─────────────────────────────────────────────
export async function getEntry(date) {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('daily_entries')
    .select('*')
    .eq('entry_date', date)
    .maybeSingle();
  return { data, error };
}

export async function upsertEntry(payload) {
  const sb = getSupabase();
  const userId = (await sb.auth.getUser()).data?.user?.id;
  if (!userId) return { error: new Error('Not authenticated') };

  const { data, error } = await sb
    .from('daily_entries')
    .upsert({ ...payload, user_id: userId }, { onConflict: 'user_id,entry_date' })
    .select()
    .single();
  return { data, error };
}

export async function getEntriesForMonth(ym) {
  const sb = getSupabase();
  const from = `${ym}-01`;
  const to   = `${ym}-31`;
  const { data, error } = await sb
    .from('daily_entries')
    .select('entry_date,task_1_done,task_2_done,task_3_done,weight_kg,sleep_score')
    .gte('entry_date', from)
    .lte('entry_date', to)
    .order('entry_date');
  return { data, error };
}

// ── Habits ────────────────────────────────────────────────────
export async function getActiveHabits(date) {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('habits')
    .select('*')
    .lte('active_from', date)
    .or(`active_to.is.null,active_to.gt.${date}`)
    .order('sort_order');
  return { data, error };
}

export async function getAllHabits() {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('habits')
    .select('*')
    .order('sort_order');
  return { data, error };
}

export async function createHabit(name, icon, activeFrom) {
  const sb = getSupabase();
  const userId = (await sb.auth.getUser()).data?.user?.id;
  // Max sort_order
  const { data: existing } = await sb.from('habits').select('sort_order').order('sort_order', { ascending: false }).limit(1);
  const sortOrder = existing?.length ? (existing[0].sort_order + 1) : 0;

  const { data, error } = await sb
    .from('habits')
    .insert({ user_id: userId, name, icon, active_from: activeFrom, sort_order: sortOrder })
    .select()
    .single();
  return { data, error };
}

export async function retireHabit(id, date) {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('habits')
    .update({ active_to: date })
    .eq('id', id)
    .select()
    .single();
  return { data, error };
}

export async function reactivateHabit(id) {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('habits')
    .update({ active_to: null })
    .eq('id', id)
    .select()
    .single();
  return { data, error };
}

export async function updateHabit(id, changes) {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('habits')
    .update(changes)
    .eq('id', id)
    .select()
    .single();
  return { data, error };
}

// ── Habit Completions ─────────────────────────────────────────
export async function getCompletionsForMonth(ym) {
  const sb = getSupabase();
  const from = `${ym}-01`;
  const to   = `${ym}-31`;
  const { data, error } = await sb
    .from('habit_completions')
    .select('habit_id, entry_date, done')
    .gte('entry_date', from)
    .lte('entry_date', to);
  return { data, error };
}

export async function getCompletionsForDate(date) {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('habit_completions')
    .select('habit_id, done')
    .eq('entry_date', date);
  return { data, error };
}

export async function toggleCompletion(habitId, date, done) {
  const sb = getSupabase();
  const userId = (await sb.auth.getUser()).data?.user?.id;
  const { data, error } = await sb
    .from('habit_completions')
    .upsert({ user_id: userId, habit_id: habitId, entry_date: date, done },
             { onConflict: 'user_id,habit_id,entry_date' })
    .select()
    .single();
  return { data, error };
}

// ── Monthly Goals ─────────────────────────────────────────────
export async function getGoals(ym) {
  const sb = getSupabase();
  const { data, error } = await sb
    .from('monthly_goals')
    .select('*')
    .eq('year_month', ym)
    .maybeSingle();
  return { data, error };
}

export async function upsertGoals(ym, goals) {
  const sb = getSupabase();
  const userId = (await sb.auth.getUser()).data?.user?.id;
  const { data, error } = await sb
    .from('monthly_goals')
    .upsert({ user_id: userId, year_month: ym, ...goals },
             { onConflict: 'user_id,year_month' })
    .select()
    .single();
  return { data, error };
}

// ── Analytics ─────────────────────────────────────────────────
export async function getCompletionRatesForMonth(ym) {
  const sb = getSupabase();
  const from = `${ym}-01`;
  const to   = `${ym}-31`;

  const [{ data: habits }, { data: comps }] = await Promise.all([
    sb.from('habits').select('id,name,icon').lte('active_from', to).or(`active_to.is.null,active_to.gt.${from}`).order('sort_order'),
    sb.from('habit_completions').select('habit_id,done').gte('entry_date', from).lte('entry_date', to)
  ]);

  if (!habits) return { data: [], error: null };

  // Count days in month
  const daysInMonth = new Date(parseInt(ym.split('-')[0]), parseInt(ym.split('-')[1]), 0).getDate();

  return {
    data: habits.map(h => {
      const done = (comps || []).filter(c => c.habit_id === h.id && c.done).length;
      return { habit: h, done, total: daysInMonth, pct: Math.round(done / daysInMonth * 100) };
    }),
    error: null
  };
}

export async function getMonthlyTrends(months = 6) {
  const sb = getSupabase();
  const now = new Date();
  const monthList = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthList.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  const from = `${monthList[0]}-01`;
  const to   = `${monthList[monthList.length - 1]}-31`;

  const [{ data: habits }, { data: comps }] = await Promise.all([
    sb.from('habits').select('id,name,icon').order('sort_order').limit(5),
    sb.from('habit_completions').select('habit_id,entry_date,done').gte('entry_date', from).lte('entry_date', to)
  ]);

  if (!habits) return { data: { monthList, habits: [], series: {} }, error: null };

  const series = {};
  for (const h of habits) {
    series[h.id] = monthList.map(ym => {
      const mFrom = `${ym}-01`;
      const daysInMonth = new Date(parseInt(ym.split('-')[0]), parseInt(ym.split('-')[1]), 0).getDate();
      const mTo   = `${ym}-${String(daysInMonth).padStart(2,'0')}`;
      const done  = (comps || []).filter(c =>
        c.habit_id === h.id && c.done && c.entry_date >= mFrom && c.entry_date <= mTo
      ).length;
      return Math.round(done / daysInMonth * 100);
    });
  }

  return { data: { monthList, habits, series }, error: null };
}

export async function getHealthMetrics(days = 90) {
  const sb = getSupabase();
  const from = new Date();
  from.setDate(from.getDate() - days);
  const fromStr = from.toISOString().split('T')[0];

  const { data, error } = await sb
    .from('daily_entries')
    .select('entry_date,weight_kg,sleep_score')
    .gte('entry_date', fromStr)
    .not('weight_kg', 'is', null)
    .order('entry_date');

  return { data, error };
}
