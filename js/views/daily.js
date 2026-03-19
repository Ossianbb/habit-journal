import { getEntry, upsertEntry, getActiveHabits, getCompletionsForDate, toggleCompletion } from '../db.js';
import { buildHabitRow } from '../components/habitRow.js';
import { showToast } from '../components/toast.js';
import { enqueue, isOnline, requestBackgroundSync } from '../sync.js';
import { pageLoaderHTML } from '../components/loader.js';

let _debounceTimer = null;
let _params = null;
let _habits  = [];
let _comps   = {};  // habitId → bool

export function render(params) {
  _params = params;
  const { date } = params;
  const display  = formatDate(date);

  return `
    <div class="journal-page daily-page">
      <div class="daily-date-stamp">
        <span class="mono">${display}</span>
        <span id="save-status" style="font-family:var(--font-serif);font-size:0.72rem;color:var(--color-ink-muted);"></span>
      </div>

      <div style="margin-bottom:20px;">
        ${pageLoaderHTML('Opening journal…')}
      </div>
    </div>`;
}

export async function mount(params) {
  _params = params;
  const { date } = params;

  const [{ data: entry }, { data: habits }, { data: comps }] = await Promise.all([
    getEntry(date),
    getActiveHabits(date),
    getCompletionsForDate(date),
  ]);

  _habits = habits || [];
  _comps  = {};
  (comps || []).forEach(c => { _comps[c.habit_id] = c.done; });

  const area = document.querySelector('.daily-page');
  if (!area) return;

  const display = formatDate(date);

  area.innerHTML = `
    <div class="daily-date-stamp">
      <span class="mono">${display}</span>
      <span id="save-status" style="font-family:var(--font-serif);font-size:0.72rem;color:var(--color-ink-muted);margin-left:auto;"></span>
    </div>

    <!-- Moment / highlight -->
    <div class="field moment-field" style="margin-bottom:20px;">
      <label>✨ Today's highlight</label>
      <textarea id="moment" rows="3" placeholder="What was the best moment today?">${e(entry?.moment)}</textarea>
    </div>

    <!-- Tasks -->
    <div class="tasks-section" style="margin-bottom:20px;">
      <div class="section-header" style="margin-bottom:8px;">
        <span class="section-title">Three things</span>
      </div>
      ${[1,2,3].map(i => taskRowHTML(i, entry)).join('')}
    </div>

    <!-- Habits -->
    ${_habits.length ? `
      <div style="margin-bottom:20px;">
        <div class="section-header" style="margin-bottom:10px;">
          <span class="section-title">Habits</span>
        </div>
        <div class="daily-habits" id="habit-list"></div>
      </div>` : ''}

    <!-- Health metrics -->
    <div style="margin-bottom:20px;">
      <div class="section-header" style="margin-bottom:10px;">
        <span class="section-title">Health</span>
      </div>
      <div class="health-grid">
        <div class="health-metric">
          <span class="metric-label">Weight (kg)</span>
          <input id="weight" type="number" step="0.1" min="30" max="300"
            value="${entry?.weight_kg ?? ''}" placeholder="—" />
        </div>
        <div class="health-metric">
          <span class="metric-label">Sleep score</span>
          <input id="sleep" type="number" min="0" max="100"
            value="${entry?.sleep_score ?? ''}" placeholder="—" />
        </div>
      </div>
    </div>`;

  // Render habit rows
  const habitList = document.getElementById('habit-list');
  if (habitList) {
    _habits.forEach(habit => {
      const row = buildHabitRow(habit, !!_comps[habit.id], handleHabitToggle);
      habitList.appendChild(row);
    });
  }

  // Auto-save on input
  const inputs = area.querySelectorAll('input, textarea');
  inputs.forEach(el => el.addEventListener('input', scheduleAutosave));

  // Task checkbox changes
  [1,2,3].forEach(i => {
    const cb = document.getElementById(`task-${i}-done`);
    if (cb) {
      cb.addEventListener('change', () => {
        const textInput = document.getElementById(`task-${i}`);
        if (textInput) textInput.classList.toggle('done-text', cb.checked);
        scheduleAutosave();
      });
    }
  });
}

export function unmount() {
  if (_debounceTimer) { clearTimeout(_debounceTimer); _debounceTimer = null; }
  _habits = [];
  _comps  = {};
}

function taskRowHTML(i, entry) {
  const val  = entry?.[`task_${i}`] ?? '';
  const done = entry?.[`task_${i}_done`] ?? false;
  return `
    <div class="task-row">
      <label class="checkbox-wrap" style="padding:0;" for="task-${i}-done">
        <input type="checkbox" id="task-${i}-done" ${done ? 'checked' : ''} />
        <span class="check-box"></span>
      </label>
      <input type="text" id="task-${i}" placeholder="Task ${i}…"
        value="${e(val)}" class="${done ? 'done-text' : ''}" />
    </div>`;
}

function scheduleAutosave() {
  setSaveStatus('Unsaved…', 'var(--color-ink-muted)');
  if (_debounceTimer) clearTimeout(_debounceTimer);
  _debounceTimer = setTimeout(save, 800);
}

async function save() {
  if (!_params) return;
  const { date } = _params;

  const payload = {
    entry_date:   date,
    moment:       val('moment'),
    task_1:       val('task-1'),
    task_2:       val('task-2'),
    task_3:       val('task-3'),
    task_1_done:  checked('task-1-done'),
    task_2_done:  checked('task-2-done'),
    task_3_done:  checked('task-3-done'),
    weight_kg:    numVal('weight') || null,
    sleep_score:  intVal('sleep')  || null,
  };

  if (isOnline()) {
    setSaveStatus('Saving…', 'var(--color-ink-muted)');
    const { error } = await upsertEntry(payload);
    if (error) {
      setSaveStatus('Error saving', 'var(--color-ink-red)');
      showToast('Save failed — check connection', 'error');
    } else {
      setSaveStatus('Saved ✓', 'var(--color-ink-green)');
    }
  } else {
    enqueue({ type: 'upsertEntry', key: `entry-${date}`, payload });
    requestBackgroundSync();
    setSaveStatus('Offline — queued', 'var(--color-ink-accent)');
    showToast('Offline — will sync when connected', 'warn');
  }
}

async function handleHabitToggle(habitId, done) {
  const { date } = _params;
  _comps[habitId] = done;

  if (isOnline()) {
    const { error } = await toggleCompletion(habitId, date, done);
    if (error) showToast('Failed to save habit', 'error');
    else setSaveStatus('Saved ✓', 'var(--color-ink-green)');
  } else {
    enqueue({ type: 'toggleCompletion', key: `comp-${habitId}-${date}`, payload: { habitId, date, done } });
    requestBackgroundSync();
    setSaveStatus('Offline — queued', 'var(--color-ink-accent)');
  }
}

function setSaveStatus(text, color) {
  const el = document.getElementById('save-status');
  if (el) { el.textContent = text; el.style.color = color; }
}

// Helpers
const val    = id => (document.getElementById(id)?.value || '').trim();
const checked= id => !!document.getElementById(id)?.checked;
const numVal = id => { const v = parseFloat(document.getElementById(id)?.value); return isNaN(v) ? null : v; };
const intVal = id => { const v = parseInt(document.getElementById(id)?.value,10); return isNaN(v) ? null : v; };
const e      = s  => (s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');

function formatDate(date) {
  return new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
}
