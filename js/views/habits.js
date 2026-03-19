import { getAllHabits, createHabit, retireHabit, reactivateHabit, updateHabit } from '../db.js';
import { showToast } from '../components/toast.js';
import { pageLoaderHTML } from '../components/loader.js';

let _habits = [];

export function render() {
  return `
    <div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
        <h2 style="font-size:1.4rem;">Habits</h2>
        <button class="btn btn-primary" id="add-habit-btn" style="padding:8px 14px;font-size:0.9rem;">
          + Add habit
        </button>
      </div>

      <!-- Add habit form (hidden by default) -->
      <div id="add-form" class="card" style="display:none;margin-bottom:16px;">
        <h3 style="font-size:1rem;margin-bottom:12px;">New habit</h3>
        <div class="field" style="margin-bottom:10px;">
          <label>Name</label>
          <input id="new-habit-name" type="text" placeholder="e.g. Morning walk" />
        </div>
        <div class="field" style="margin-bottom:10px;">
          <label>Icon (optional emoji)</label>
          <input id="new-habit-icon" type="text" placeholder="🚶" maxlength="4" style="width:80px;" />
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-primary" id="save-habit-btn">Save</button>
          <button class="btn btn-ghost" id="cancel-habit-btn">Cancel</button>
        </div>
      </div>

      <div id="habits-list">${pageLoaderHTML()}</div>
    </div>`;
}

export async function mount() {
  document.getElementById('add-habit-btn').addEventListener('click', showAddForm);
  document.getElementById('cancel-habit-btn').addEventListener('click', hideAddForm);
  document.getElementById('save-habit-btn').addEventListener('click', handleAdd);

  await loadHabits();
}

export function unmount() { _habits = []; }

async function loadHabits() {
  const { data, error } = await getAllHabits();
  if (error) { showToast('Failed to load habits', 'error'); return; }

  _habits = data || [];
  renderList();
}

function renderList() {
  const list = document.getElementById('habits-list');
  if (!list) return;

  if (!_habits.length) {
    list.innerHTML = `<div class="empty-state">
      <span class="empty-icon">📋</span>
      <p>No habits yet. Add your first one above.</p>
    </div>`;
    return;
  }

  const active   = _habits.filter(h => !h.active_to);
  const retired  = _habits.filter(h =>  h.active_to);

  list.innerHTML = '';

  if (active.length) {
    const section = document.createElement('div');
    section.innerHTML = `<div class="section-header" style="margin-bottom:8px;"><span class="section-title">Active</span></div>`;
    const card = document.createElement('div');
    card.className = 'card';
    active.forEach(h => card.appendChild(buildHabitRow(h, false)));
    section.appendChild(card);
    list.appendChild(section);
  }

  if (retired.length) {
    const section = document.createElement('div');
    section.style.marginTop = '20px';
    section.innerHTML = `<div class="section-header" style="margin-bottom:8px;"><span class="section-title">Retired</span></div>`;
    const card = document.createElement('div');
    card.className = 'card';
    retired.forEach(h => card.appendChild(buildHabitRow(h, true)));
    section.appendChild(card);
    list.appendChild(section);
  }
}

function buildHabitRow(habit, isRetired) {
  const row = document.createElement('div');
  row.className = 'habit-manage-row';
  row.dataset.id = habit.id;

  row.innerHTML = `
    <span class="habit-icon">${habit.icon || '•'}</span>
    <span class="habit-name ${isRetired ? 'habit-retired' : ''}">${esc(habit.name)}</span>
    <div class="habit-actions">
      ${isRetired
        ? `<button class="btn btn-ghost btn-icon" data-action="reactivate" title="Reactivate">↑</button>`
        : `<button class="btn btn-danger btn-icon" data-action="retire" title="Retire">✕</button>`
      }
    </div>`;

  row.querySelector('[data-action]').addEventListener('click', async e => {
    const action = e.currentTarget.dataset.action;
    if (action === 'retire') {
      const today = new Date().toISOString().split('T')[0];
      const { error } = await retireHabit(habit.id, today);
      if (error) showToast('Failed to retire habit', 'error');
      else { showToast(`"${habit.name}" retired`, 'success'); await loadHabits(); }
    } else if (action === 'reactivate') {
      const { error } = await reactivateHabit(habit.id);
      if (error) showToast('Failed to reactivate habit', 'error');
      else { showToast(`"${habit.name}" reactivated`, 'success'); await loadHabits(); }
    }
  });

  return row;
}

function showAddForm() {
  document.getElementById('add-form').style.display = 'block';
  document.getElementById('add-habit-btn').style.display = 'none';
  document.getElementById('new-habit-name').focus();
}

function hideAddForm() {
  document.getElementById('add-form').style.display = 'none';
  document.getElementById('add-habit-btn').style.display = '';
  document.getElementById('new-habit-name').value = '';
  document.getElementById('new-habit-icon').value = '';
}

async function handleAdd() {
  const name = document.getElementById('new-habit-name').value.trim();
  const icon = document.getElementById('new-habit-icon').value.trim();

  if (!name) {
    showToast('Please enter a habit name', 'warn');
    document.getElementById('new-habit-name').focus();
    return;
  }

  const today = new Date().toISOString().split('T')[0];
  const activeFrom = today.substring(0, 7) + '-01'; // start of current month

  const btn = document.getElementById('save-habit-btn');
  btn.disabled = true;
  btn.textContent = 'Saving…';

  const { error } = await createHabit(name, icon || null, activeFrom);

  btn.disabled = false;
  btn.textContent = 'Save';

  if (error) {
    showToast('Failed to create habit', 'error');
  } else {
    showToast(`"${name}" added!`, 'success');
    hideAddForm();
    await loadHabits();
  }
}

const esc = s => (s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;');
