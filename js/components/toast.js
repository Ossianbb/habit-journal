/**
 * Toast notification component.
 * showToast(message, type) — type: 'success' | 'warn' | 'error' | 'info'
 */

let toastEl = null;
let hideTimer = null;

function getOrCreateToast() {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'toast';
    toastEl.style.cssText = `
      position: fixed;
      bottom: calc(var(--tab-height) + env(safe-area-inset-bottom) + 12px);
      left: 50%;
      transform: translateX(-50%) translateY(20px);
      background: #1e2f4a;
      border: 1px solid rgba(200,169,110,0.3);
      color: #e8dcc8;
      font-family: var(--font-serif);
      font-size: 0.82rem;
      padding: 9px 18px;
      border-radius: 99px;
      white-space: nowrap;
      opacity: 0;
      transition: opacity 200ms ease, transform 200ms ease;
      z-index: 500;
      pointer-events: none;
      box-shadow: 0 4px 20px rgba(0,0,0,0.4);
    `;
    document.body.appendChild(toastEl);
  }
  return toastEl;
}

const COLOURS = {
  success: '#5a9e7a',
  warn:    '#c8a96e',
  error:   '#c0606a',
  info:    '#9ea8bc',
};

export function showToast(message, type = 'info', duration = 2800) {
  const el = getOrCreateToast();
  el.textContent = message;
  el.style.borderColor = `${COLOURS[type] || COLOURS.info}55`;
  el.style.color = COLOURS[type] || COLOURS.info;

  // Force reflow to restart animation
  el.style.opacity = '0';
  el.style.transform = 'translateX(-50%) translateY(20px)';
  requestAnimationFrame(() => {
    el.style.opacity = '1';
    el.style.transform = 'translateX(-50%) translateY(0)';
  });

  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(-50%) translateY(10px)';
  }, duration);
}

export function hideToast() {
  if (toastEl) {
    toastEl.style.opacity = '0';
  }
  if (hideTimer) clearTimeout(hideTimer);
}
