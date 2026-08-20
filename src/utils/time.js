function toDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(date) {
  if (!date) return null;
  const d = toDate(date);
  if (!d) return null;
  return d.toISOString().slice(0, 10);
}

function daysBetween(start, end) {
  const s = toDate(start);
  const e = toDate(end);
  if (!s || !e) return null;
  return Math.floor((e - s) / (24 * 60 * 60 * 1000));
}

function isWithinDays(dateValue, lookbackDays, now = new Date()) {
  const date = toDate(dateValue);
  if (!date) return false;
  const delta = daysBetween(date, now);
  return delta !== null && delta >= 0 && delta <= lookbackDays;
}

module.exports = {
  toDate,
  formatDate,
  daysBetween,
  isWithinDays,
};
