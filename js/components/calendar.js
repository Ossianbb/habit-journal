/**
 * Reusable calendar grid component.
 * Renders a month calendar with optional completion dots per day.
 */

const DAY_LABELS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

/**
 * @param {string} ym - 'YYYY-MM'
 * @param {Object} dayData - map of date string → { habits: N, done: N, hasEntry: bool }
 * @param {Function} onDayClick - (dateStr) => void
 * @returns {HTMLElement}
 */
export function buildCalendarEl(ym, dayData = {}, onDayClick) {
  const [year, month] = ym.split('-').map(Number);
  const today = new Date().toISOString().split('T')[0];

  const firstDay = new Date(year, month - 1, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month, 0).getDate();

  const wrap = document.createElement('div');

  // Day labels
  const labels = document.createElement('div');
  labels.className = 'calendar-grid';
  labels.style.marginBottom = '2px';
  DAY_LABELS.forEach(d => {
    const el = document.createElement('div');
    el.className = 'cal-day-label';
    el.textContent = d;
    labels.appendChild(el);
  });
  wrap.appendChild(labels);

  // Day cells
  const grid = document.createElement('div');
  grid.className = 'calendar-grid';

  // Empty cells before first day
  for (let i = 0; i < firstDay; i++) {
    const cell = document.createElement('div');
    cell.className = 'cal-day empty';
    grid.appendChild(cell);
  }

  // Day cells
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${ym}-${String(d).padStart(2, '0')}`;
    const info    = dayData[dateStr] || {};
    const isToday = dateStr === today;

    const cell = document.createElement('div');
    cell.className = 'cal-day' + (isToday ? ' today' : '');
    cell.dataset.date = dateStr;

    const num = document.createElement('span');
    num.className = 'day-num';
    num.textContent = d;
    cell.appendChild(num);

    // Completion arc
    if (info.habits > 0) {
      const arcWrap = document.createElement('div');
      arcWrap.className = 'completion-arc';
      const arcFill = document.createElement('div');
      arcFill.className = 'completion-arc-fill';
      const pct = Math.round((info.done / info.habits) * 100);
      arcFill.style.width = `${pct}%`;
      arcWrap.appendChild(arcFill);
      cell.appendChild(arcWrap);
    }

    cell.addEventListener('click', () => onDayClick && onDayClick(dateStr));
    cell.addEventListener('touchend', e => { e.preventDefault(); onDayClick && onDayClick(dateStr); });

    grid.appendChild(cell);
  }

  wrap.appendChild(grid);
  return wrap;
}
