import { getSupabase } from './db.js';

let _session = null;

export function initAuth() {
  const sb = getSupabase();

  return new Promise(resolve => {
    const { data: { subscription } } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') {
        _session = session;
        subscription.unsubscribe();
        resolve(session);
      }
    });

    // Safety timeout — if INITIAL_SESSION never fires, proceed as logged out
    setTimeout(() => { subscription.unsubscribe(); resolve(null); }, 6000);
  });
}

export function onAuthChange(callback) {
  const sb = getSupabase();
  sb.auth.onAuthStateChange((event, session) => {
    _session = session;
    callback(event, session);
  });
}

export function getSession() { return _session; }

export function isLoggedIn() { return !!_session; }

export async function sendMagicLink(email) {
  const sb = getSupabase();
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin + '/' }
  });
  return { error };
}

export async function signOut() {
  const sb = getSupabase();
  const { error } = await sb.auth.signOut();
  _session = null;
  return { error };
}
