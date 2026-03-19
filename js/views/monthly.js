import { getEntriesForMonth, getActiveHabits, getCompletionsForMonth } from '../db.js';
import { buildCalendarEl } from '../components/calendar.js';
import { goTo } from '../router.js';
import { pageLoaderHTML } from '../components/loader.js';

let _params = null;

export function render(params) {
  _params = params;
  const { ym } = params;
  const [year, month] = ym.split('-').map(Number);
  const monthName = new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return `
    <div class="journal-page" style="min-height:100%;">
      <div style="padding: 16px var(--page-pad) 0;">
        <div class="calendar-header">
          <button class="btn btn-icon btn-ghost" id="prev-month" aria-label="Previous month">‹</button>
          <h2 class="calendar-month-title">${monthName}</h2>
          <button class="btn btn-icon btn-ghost" id="next-month" aria-label="Next month">›</button>
        </div>
        <div id="calendar-wrap">${pageLoaderHTML('Loading calendar…')}</div>
      </div>

      <div style="padding: 16px var(--page-pad);">
        <div class="section-header">
          <span class="section-title">This month</span>
          <a href="#/goals/${ym}" class="btn btn-ghost" style="padding:5px 12px;font-size:0.85rem;">Goals →</a>
        </div>
        <div id="month-stats" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
          ${statSkeleton()}${statSkeleton()}${statSkeleton()}
        </div>
      </div>
    </div>`;
}

function statSkeleton() {
  return `<div class="card" style="text-align:center;padding:14px 8px;">
    <div style="height:28px;background:var(--color-border);border-radius:4px;margin-bottom:6px;"></div>
    <div style="height:12px;background:var(--color-border);border-radius:4px;width:60%;margin:0 auto;"></div>
  </div>`;
}

export async function mount(params) {
  _params = params;
  const { ym } = params;

  // Navigation
  document.getElementById('prev-month').addEventListener('click', () => goTo(adjacentMonth(ym, -1)));
  document.getElementById('next-month').addEventListener('click', () => goTo(adjacentMonth(ym, 1)));

  // Load data in parallel
  const [{ data: entries }, { data: habits }, { data: comps }] = await Promise.all([
    getEntriesForMonth(ym),
    getActiveHabits(`${ym}-01`),
    getCompletionsForMonth(ym),
  ]);

  // Build day data map
  const dayData = {};
  const habitCount = (habits || []).length;

  if (comps) {
    for (const c of comps) {
      if (!c.done) continue;
      dayData[c.entry_date] = dayData[c.entry_date] || { habits: habitCount, done: 0 };
      dayData[c.entry_date].done++;
    }
  }

  // Fill in days with no completions but having an entry
  (entries || []).forEach(e => {
    if (!dayData[e.entry_date]) {
      dayData[e.entry_date] = { habits: habitCount, done: 0 };
    }
  });

  // Ensure all days in month have habits count
  const [year, month] = ym.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = `${ym}-${String(d).padStart(2,'0')}`;
    if (dayData[ds]) dayData[ds].habits = habitCount;
  }

  // Render calendar
  const calWrap = document.getElementById('calendar-wrap');
  if (calWrap) {
    calWrap.innerHTML = '';
    calWrap.appendChild(buildCalendarEl(ym, dayData, date => {
      goTo(`#/day/${date}`);
    }));
  }

  // Compute month stats
  const totalDone   = comps ? comps.filter(c => c.done).length : 0;
  const totalPossible = habitCount * daysInMonth;
  const completionPct = totalPossible > 0 ? Math.round(totalDone / totalPossible * 100) : 0;
  const entriesCount  = (entries || []).length;

  const statsEl = document.getElementById('month-stats');
  if (statsEl) {
    statsEl.innerHTML = `
      <div class="card" style="text-align:center;padding:14px 8px;">
        <div class="stat-value" style="font-size:1.6rem;">${completionPct}%</div>
        <div class="stat-label">Habit rate</div>
      </div>
      <div class="card" style="text-align:center;padding:14px 8px;">
        <div class="stat-value" style="font-size:1.6rem;">${entriesCount}</div>
        <div class="stat-label">Days logged</div>
      </div>
      <div class="card" style="text-align:center;padding:14px 8px;">
        <div class="stat-value" style="font-size:1.6rem;">${habitCount}</div>
        <div class="stat-label">Active habits</div>
      </div>`;
  }
}

export function unmount() {}

function adjacentMonth(ym, delta) {
  const [year, month] = ym.split('-').map(Number);
  const d = new Date(year, month - 1 + delta, 1);
  const newYm = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  return `#/monthly/${newYm}`;
}
