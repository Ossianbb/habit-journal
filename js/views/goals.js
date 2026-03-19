import { getGoals, upsertGoals } from '../db.js';
import { showToast } from '../components/toast.js';
import { enqueue, isOnline, requestBackgroundSync } from '../sync.js';
import { pageLoaderHTML } from '../components/loader.js';

let _debounceTimer = null;
let _params = null;

export function render(params) {
  _params = params;
  const { ym } = params;
  const [year, month] = ym.split('-').map(Number);
  const monthName = new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return `
    <div class="journal-page daily-page">
      <div class="daily-date-stamp">
        <span class="mono">${monthName}</span>
        <span id="goals-save-status" style="font-family:var(--font-serif);font-size:0.72rem;color:var(--color-ink-muted);margin-left:auto;"></span>
      </div>
      <h3 style="color:var(--color-ink-accent);margin-bottom:18px;">Monthly Goals</h3>
      <div id="goals-content">${pageLoaderHTML()}</div>
    </div>`;
}

export async function mount(params) {
  _params = params;
  const { ym } = params;

  const { data: goals } = await getGoals(ym);

  const content = document.getElementById('goals-content');
  if (!content) return;

  content.innerHTML = `
    <p style="font-family:var(--font-serif);font-size:0.85rem;color:var(--color-ink-muted);font-style:italic;margin-bottom:20px;">
      What do you want to achieve this month? Focus on five things that matter most.
    </p>
    <div class="goals-list">
      ${[1,2,3,4,5].map(i => `
        <div class="goal-item">
          <span class="goal-num">${i}</span>
          <div class="field" style="flex:1;margin:0;">
            <textarea id="goal-${i}" rows="2" placeholder="Goal ${i}…"
              style="width:100%;">${e(goals?.[`goal_${i}`])}</textarea>
          </div>
        </div>`).join('')}
    </div>`;

  content.querySelectorAll('textarea').forEach(el =>
    el.addEventListener('input', scheduleAutosave)
  );
}

export function unmount() {
  if (_debounceTimer) { clearTimeout(_debounceTimer); _debounceTimer = null; }
}

function scheduleAutosave() {
  setStatus('Unsaved…', 'var(--color-ink-muted)');
  if (_debounceTimer) clearTimeout(_debounceTimer);
  _debounceTimer = setTimeout(save, 800);
}

async function save() {
  if (!_params) return;
  const { ym } = _params;

  const goals = {};
  for (let i = 1; i <= 5; i++) {
    goals[`goal_${i}`] = document.getElementById(`goal-${i}`)?.value.trim() || null;
  }

  if (isOnline()) {
    setStatus('Saving…', 'var(--color-ink-muted)');
    const { error } = await upsertGoals(ym, goals);
    if (error) {
      setStatus('Error', 'var(--color-ink-red)');
      showToast('Failed to save goals', 'error');
    } else {
      setStatus('Saved ✓', 'var(--color-ink-green)');
    }
  } else {
    enqueue({ type: 'upsertGoals', key: `goals-${ym}`, payload: { ym, goals } });
    requestBackgroundSync();
    setStatus('Offline — queued', 'var(--color-ink-accent)');
  }
}

function setStatus(text, color) {
  const el = document.getElementById('goals-save-status');
  if (el) { el.textContent = text; el.style.color = color; }
}

const e = s => (s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
