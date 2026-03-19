/**
 * App entry point.
 * Handles auth guard, router init, SW registration.
 */

import { initAuth, onAuthChange, isLoggedIn, signOut } from './auth.js';
import { initRouter, todayHash, currentYM, goTo } from './router.js';
import { drainQueue } from './sync.js';

async function boot() {
  // Register service worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(err =>
      console.warn('SW registration failed:', err)
    );
  }

  // Wait for Supabase to fully resolve auth state (including URL hash tokens from magic link)
  const session = await initAuth();

  const overlay = document.getElementById('loading-overlay');
  let isAppInitialized = false;

  if (session) {
    // Logged in
    isAppInitialized = true;
    document.body.classList.remove('no-session');
    setupUI();
    initRouter();

    // Drain any queued offline writes
    if (navigator.onLine) drainQueue();
  } else {
    // No session — show login
    document.body.classList.add('no-session');
    window.location.hash = '#/login';
    initRouter();
  }

  hideOverlay(overlay);

  // Listen for ongoing auth events after boot
  onAuthChange((event, _session) => {
    if (event === 'SIGNED_IN' && !isAppInitialized) {
      isAppInitialized = true;
      document.body.classList.remove('no-session');
      setupUI();
      goTo(todayHash());
    }
    if (event === 'SIGNED_OUT') {
      document.body.classList.add('no-session');
      goTo('#/login');
    }
  });
}

function hideOverlay(overlay) {
  if (!overlay) return;
  overlay.classList.add('hidden');
  setTimeout(() => overlay.remove(), 400);
}

function setupUI() {
  // Header sign-out button
  const signOutBtn = document.getElementById('btn-sign-out');
  if (signOutBtn) {
    signOutBtn.addEventListener('click', async () => {
      if (!confirm('Sign out?')) return;
      await signOut();
      document.body.classList.add('no-session');
      window.location.hash = '#/login';
      location.reload();
    });
  }

  // Habits settings button in header
  const habitsBtn = document.getElementById('btn-habits');
  if (habitsBtn) {
    habitsBtn.addEventListener('click', () => goTo('#/habits'));
  }

  // Tab bar navigation
  document.querySelectorAll('.tab-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      if (tab === '#/day') {
        goTo(todayHash());
      } else if (tab === '#/monthly') {
        goTo(`#/monthly/${currentYM()}`);
      } else if (tab === '#/goals') {
        goTo(`#/goals/${currentYM()}`);
      } else {
        goTo(tab);
      }
    });
  });

  // Background sync message from SW
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', event => {
      if (event.data?.type === 'BACKGROUND_SYNC') {
        drainQueue();
      }
    });
  }
}

boot().catch(err => {
  console.error('App boot failed:', err);
  document.body.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:center;height:100vh;padding:24px;text-align:center;color:#e8dcc8;font-family:serif;">
      <div>
        <p style="font-size:1.1rem;margin-bottom:8px;">Something went wrong starting the app.</p>
        <p style="font-size:0.85rem;color:#9ea8bc;">${err.message}</p>
        <button onclick="location.reload()" style="margin-top:16px;padding:10px 20px;background:#c8a96e;color:#0a1628;border:none;border-radius:8px;font-size:1rem;cursor:pointer;">
          Reload
        </button>
      </div>
    </div>`;
});
