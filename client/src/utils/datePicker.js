export function openDatePicker(input) {
  if (!input) return;
  input.focus({ preventScroll: true });
  if (typeof input.showPicker === 'function') input.showPicker();
}

export function dayAfter(dateString) {
  const date = new Date(`${dateString}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}
