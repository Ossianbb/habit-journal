import { sendMagicLink } from '../auth.js';
import { showToast } from '../components/toast.js';

export function render() {
  return `
    <div style="
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 32px 24px;
      background: var(--color-cover);
      background-image: radial-gradient(circle, rgba(140,160,200,0.08) 1.5px, transparent 1.5px);
      background-size: 22px 22px;
    ">
      <div style="max-width: 340px; width: 100%;">
        <div style="text-align:center; margin-bottom: 40px;">
          <div style="font-size: 3.5rem; margin-bottom: 10px;">📓</div>
          <h1 style="font-size: 2.2rem; color: var(--color-ink-accent); margin-bottom: 6px;">My Journal</h1>
          <p style="font-family: var(--font-serif); color: var(--color-ink-muted); font-size: 0.9rem; font-style: italic;">
            Your daily habit companion
          </p>
        </div>

        <div class="card" style="margin-bottom: 16px;">
          <form id="login-form">
            <div class="field" style="margin-bottom: 16px;">
              <label for="email-input">Email address</label>
              <input
                id="email-input"
                type="email"
                placeholder="you@example.com"
                autocomplete="email"
                required
                style="font-size: 1.1rem;"
              />
            </div>
            <button type="submit" class="btn btn-primary btn-full" id="send-btn">
              Send magic link
            </button>
          </form>
        </div>

        <p id="login-msg" style="
          text-align: center;
          font-family: var(--font-serif);
          font-size: 0.82rem;
          color: var(--color-ink-muted);
          min-height: 1.4em;
          font-style: italic;
        "></p>

        <p style="
          text-align: center;
          font-family: var(--font-serif);
          font-size: 0.78rem;
          color: var(--color-ink-muted);
          margin-top: 32px;
          opacity: 0.6;
        ">
          No password needed — check your inbox for a sign-in link.
        </p>
      </div>
    </div>`;
}

export function mount() {
  const form    = document.getElementById('login-form');
  const emailEl = document.getElementById('email-input');
  const btn     = document.getElementById('send-btn');
  const msgEl   = document.getElementById('login-msg');

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const email = emailEl.value.trim();
    if (!email) return;

    btn.disabled   = true;
    btn.textContent = 'Sending…';
    msgEl.textContent = '';

    const { error } = await sendMagicLink(email);

    if (error) {
      btn.disabled   = false;
      btn.textContent = 'Send magic link';
      msgEl.style.color = 'var(--color-ink-red)';
      msgEl.textContent = error.message || 'Failed to send link. Try again.';
    } else {
      btn.textContent   = '✓ Link sent!';
      msgEl.style.color = 'var(--color-ink-green)';
      msgEl.textContent = `Check your inbox at ${email}`;
      showToast('Magic link sent — check your email', 'success');
    }
  });
}

export function unmount() {}
