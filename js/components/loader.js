/**
 * Loading spinner / skeleton utilities.
 */

export function spinnerHTML(size = '32px') {
  return `<div class="spinner" style="width:${size};height:${size};border-radius:50%;border:3px solid rgba(200,169,110,0.15);border-top-color:var(--color-ink-accent);animation:spin 700ms linear infinite;"></div>`;
}

export function pageLoaderHTML(message = 'Loading…') {
  return `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:200px;gap:14px;">
      ${spinnerHTML()}
      <p style="font-family:var(--font-serif);font-size:0.85rem;color:var(--color-ink-muted);font-style:italic;">${message}</p>
    </div>`;
}

// Ensure spin keyframe exists
const style = document.createElement('style');
style.textContent = '@keyframes spin { to { transform: rotate(360deg); } }';
document.head.appendChild(style);
