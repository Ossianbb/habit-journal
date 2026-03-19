/**
 * Hash-based SPA router.
 * Each view module must export: { render(params), mount(params), unmount() }
 */

let currentView = null;
let currentRoute = null;
const container = () => document.getElementById('page-area');

const routes = [
  { pattern: /^#\/login$/,                     view: () => import('./views/login.js'),   params: () => ({}) },
  { pattern: /^#\/day\/(\d{4}-\d{2}-\d{2})$/,  view: () => import('./views/daily.js'),   params: m => ({ date: m[1] }) },
  { pattern: /^#\/monthly\/(\d{4}-\d{2})$/,     view: () => import('./views/monthly.js'), params: m => ({ ym: m[1] }) },
  { pattern: /^#\/goals\/(\d{4}-\d{2})$/,       view: () => import('./views/goals.js'),   params: m => ({ ym: m[1] }) },
  { pattern: /^#\/habits$/,                     view: () => import('./views/habits.js'),  params: () => ({}) },
  { pattern: /^#\/charts$/,                     view: () => import('./views/charts.js'),  params: () => ({}) },
  // Default: redirect to today's monthly view
  { pattern: /^#\/?$/,                          view: null, redirect: () => todayMonthHash() },
];

function todayMonthHash() {
  const now = new Date();
  const ym  = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return `#/monthly/${ym}`;
}

export function todayHash() {
  const now = new Date();
  const d   = now.toISOString().split('T')[0];
  return `#/day/${d}`;
}

export function currentYM() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

async function navigate(hash) {
  hash = hash || window.location.hash || '#/';

  for (const route of routes) {
    const m = hash.match(route.pattern);
    if (!m) continue;

    if (route.redirect) {
      window.location.hash = route.redirect();
      return;
    }

    const params = route.params(m);

    // Unmount current view
    if (currentView?.unmount) {
      try { await currentView.unmount(); } catch {}
    }

    // Load and render new view
    const mod = await route.view();
    const el  = document.createElement('div');
    el.className = 'view-container view-enter';
    el.innerHTML = mod.render(params);

    const area = container();
    area.innerHTML = '';
    area.appendChild(el);
    area.scrollTop = 0;

    currentView  = mod;
    currentRoute = hash;

    if (mod.mount) {
      try { await mod.mount(params); } catch (err) { console.error('mount error', err); }
    }

    updateTabBar(hash);
    return;
  }

  // No match — go home
  window.location.hash = todayMonthHash();
}

function updateTabBar(hash) {
  document.querySelectorAll('.tab-item').forEach(el => {
    const tab = el.dataset.tab;
    let active = false;
    if (tab === '#/day')      active = hash.startsWith('#/day/');
    else if (tab === '#/monthly') active = hash.startsWith('#/monthly/');
    else if (tab === '#/goals')   active = hash.startsWith('#/goals/');
    else if (tab === '#/charts')  active = hash === '#/charts';
    el.classList.toggle('active', active);
  });
}

export function initRouter() {
  window.addEventListener('hashchange', () => navigate(window.location.hash));
  navigate(window.location.hash);
}

export function goTo(hash) {
  window.location.hash = hash;
}
