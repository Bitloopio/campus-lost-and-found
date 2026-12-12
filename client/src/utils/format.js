// Dates are shown in the person's own time zone and language.
const LOCALES = { en: 'en-IN', hi: 'hi-IN' };

export function formatDateTime(value, lang = 'en') {
  if (!value) return '—';
  return new Date(value).toLocaleString(LOCALES[lang], {
    day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
  });
}

export function formatDate(value, lang = 'en') {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatTime(value, lang = 'en') {
  return new Date(value).toLocaleTimeString(LOCALES[lang], { hour: 'numeric', minute: '2-digit' });
}

// Monday (UTC) of the week a date falls in, as "YYYY-MM-DD". Same rule as the server.
export function weekStartOf(value) {
  const d = new Date(value);
  const diff = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diff)).toISOString().slice(0, 10);
}

// "This week" / "Last week" / "Week of 1 Dec" from the Monday the API sends.
export function weekLabel(weekStart, t, lang) {
  const monday = new Date(`${weekStart}T00:00:00Z`);
  const now = new Date();
  const day = (now.getUTCDay() + 6) % 7;
  const thisMonday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day);
  const weeksAgo = Math.round((thisMonday - monday.getTime()) / (7 * 24 * 60 * 60 * 1000));
  if (weeksAgo <= 0) return t('week.this');
  if (weeksAgo === 1) return t('week.last');
  return t('week.of', {
    date: monday.toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'short', timeZone: 'UTC' }),
  });
}

// Value for <input type="datetime-local"> in local time, e.g. "2026-12-11T15:30".
export function toLocalInput(date = new Date()) {
  const d = new Date(date);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function isToday(value) {
  return new Date(value).toDateString() === new Date().toDateString();
}

// The item's name for display: its own title, or its category's name.
export function itemName(item, t) {
  return item.title || t(`category.${item.category}`);
}
