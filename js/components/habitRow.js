/**
 * Single habit checkbox row.
 * Returns an HTMLElement for a habit with a checked/unchecked state.
 */

export function buildHabitRow(habit, checked, onChange) {
  const row = document.createElement('label');
  row.className = 'checkbox-wrap';
  row.htmlFor   = `habit-${habit.id}`;

  const input = document.createElement('input');
  input.type    = 'checkbox';
  input.id      = `habit-${habit.id}`;
  input.checked = checked;
  input.addEventListener('change', e => onChange(habit.id, e.target.checked));

  const box = document.createElement('span');
  box.className = 'check-box';

  const label = document.createElement('span');
  label.className = 'checkbox-label';
  label.textContent = (habit.icon ? habit.icon + ' ' : '') + habit.name;

  row.appendChild(input);
  row.appendChild(box);
  row.appendChild(label);

  return row;
}
