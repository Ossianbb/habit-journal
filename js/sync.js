/**
 * Offline Write Queue
 * Stores writes to localStorage when offline, drains on reconnect.
 */

import { upsertEntry, toggleCompletion, upsertGoals } from './db.js';
import { showToast } from './components/toast.js';

const QUEUE_KEY = 'journal_sync_queue';

function loadQueue() {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  } catch { return []; }
}

function saveQueue(q) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
}

export function enqueue(op) {
  const q = loadQueue();
  // De-duplicate: replace existing op with same key
  const key = op.key;
  const idx = q.findIndex(x => x.key === key);
  if (idx !== -1) q.splice(idx, 1);
  q.push({ ...op, ts: Date.now() });
  saveQueue(q);
}

export function queueLength() {
  return loadQueue().length;
}

export async function drainQueue() {
  const q = loadQueue();
  if (!q.length) return;

  const failed = [];
  for (const op of q) {
    try {
      let error;
      if (op.type === 'upsertEntry') {
        ({ error } = await upsertEntry(op.payload));
      } else if (op.type === 'toggleCompletion') {
        ({ error } = await toggleCompletion(op.payload.habitId, op.payload.date, op.payload.done));
      } else if (op.type === 'upsertGoals') {
        ({ error } = await upsertGoals(op.payload.ym, op.payload.goals));
      }
      if (error) failed.push(op);
    } catch {
      failed.push(op);
    }
  }

  saveQueue(failed);

  if (failed.length === 0 && q.length > 0) {
    showToast('Synced — all changes saved', 'success');
  } else if (failed.length > 0) {
    showToast(`Sync: ${failed.length} item(s) still pending`, 'warn');
  }
}

// Drain on coming back online
window.addEventListener('online', () => {
  if (navigator.onLine) drainQueue();
});

// Register background sync with service worker
export async function requestBackgroundSync() {
  if (!('serviceWorker' in navigator) || !('SyncManager' in window)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.sync.register('journal-sync');
  } catch { /* not supported */ }
}

export function isOnline() { return navigator.onLine; }
