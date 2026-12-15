/**
 * Date ranges for questions like "aaj", "kal", "pichle 7 din", "is hafte", "last month", "2026-12-10".
 * Ranges are [from, to) in the computer's local time (the same day boundaries you see on the website).
 */
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayLabel = (d) => `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

/** "YYYY-MM-DD" -> local midnight, or null when it is not a real date. */
export const parseDateOnly = (s) => {
  const m = String(s || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : null;
};

const make = (from, to, label) => ({ from, to, label });

export const PERIODS = ['today', 'yesterday', 'last_7_days', 'this_week', 'last_week', 'this_month', 'last_month'];

export const rangeFor = (name, now = new Date()) => {
  const today = startOfDay(now);
  const tomorrow = addDays(today, 1);
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  switch (name) {
    case 'today': return make(today, tomorrow, `Aaj (${dayLabel(today)})`);
    case 'yesterday': return make(addDays(today, -1), today, `Kal (${dayLabel(addDays(today, -1))})`);
    case 'last_7_days': return make(addDays(today, -6), tomorrow, 'Pichle 7 din');
    case 'this_week': return make(monday, tomorrow, 'Is hafte (Monday se aaj tak)');
    case 'last_week': return make(addDays(monday, -7), monday, 'Pichla hafta');
    case 'this_month': return make(firstOfMonth, tomorrow, `Is mahine (${MONTHS[today.getMonth()]} ${today.getFullYear()})`);
    case 'last_month': return make(new Date(today.getFullYear(), today.getMonth() - 1, 1), firstOfMonth, 'Pichla mahina');
    default: throw new Error(`Unknown period "${name}". Use one of: ${PERIODS.join(', ')}`);
  }
};

/** from/to are inclusive dates (to defaults to from). */
export const customRange = (fromDate, toDate = fromDate) => {
  if (toDate < fromDate) throw new Error('"to" date is before the "from" date');
  const same = +fromDate === +toDate;
  return make(fromDate, addDays(toDate, 1), same ? dayLabel(fromDate) : `${dayLabel(fromDate)} se ${dayLabel(toDate)}`);
};

const MONTH_WORDS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };

/** Dates written in a sentence: 2026-12-10, 10/12/2026, 10-12-2026, "10 dec", "10 dec 2026". */
const datesIn = (text, now) => {
  const found = [];
  const re = /(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[/-](\d{1,2})[/-](\d{4})|(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sept|sep|oct|nov|dec)[a-z]*\.?(?:\s*,?\s*(\d{4}))?/gi;
  for (const m of text.matchAll(re)) {
    let y; let mo; let d;
    if (m[1]) { y = +m[1]; mo = +m[2] - 1; d = +m[3]; }
    else if (m[4]) { d = +m[4]; mo = +m[5] - 1; y = +m[6]; }
    else { d = +m[7]; mo = MONTH_WORDS[m[8].toLowerCase()]; y = m[9] ? +m[9] : now.getFullYear(); }
    const date = new Date(y, mo, d);
    if (date.getMonth() === mo && date.getDate() === d) found.push(date);
  }
  return found;
};

/**
 * Finds the time period in a question (English or Hinglish). Returns null when the sentence names none.
 */
export const periodFromText = (text, now = new Date()) => {
  const t = String(text || '').toLowerCase();
  const dates = datesIn(t, now);
  if (dates.length >= 2) return customRange(dates[0] <= dates[1] ? dates[0] : dates[1], dates[0] <= dates[1] ? dates[1] : dates[0]);
  if (dates.length === 1) return customRange(dates[0]);
  const lastN = t.match(/(?:pichle|pichhle|pichli|last|past|previous)\s+(\d{1,3})\s*(?:din|dino|day|days)/) || t.match(/(\d{1,3})\s*(?:din|dino|days?)\s*(?:me|mein|ke andar|me\b)?/);
  if (lastN) {
    const n = Math.min(Math.max(Number(lastN[1]), 1), 366);
    return make(addDays(startOfDay(now), -(n - 1)), addDays(startOfDay(now), 1), `Pichle ${n} din`);
  }
  if (/\b(parso|day before yesterday)\b/.test(t)) return customRange(addDays(startOfDay(now), -2));
  if (/(pichle|pichhle|pichla|last|previous)\s+(hafte|hafta|week)/.test(t)) return rangeFor('last_week', now);
  if (/(pichle|pichhle|pichla|last|previous)\s+(mahine|mahina|month)/.test(t)) return rangeFor('last_month', now);
  if (/\b(is|iss|this)\s+(hafte|hafta|week)\b|\bweekly\b/.test(t)) return rangeFor('this_week', now);
  if (/\b(is|iss|this)\s+(mahine|mahina|month)\b|\bmonthly\b/.test(t)) return rangeFor('this_month', now);
  if (/\b(kal|yesterday)\b/.test(t)) return rangeFor('yesterday', now);   // "kal" can also mean tomorrow; for a report only the past makes sense
  if (/\b(aaj|aj|today|abhi)\b/.test(t)) return rangeFor('today', now);
  if (/\bweek\b|\bhafte\b|\bhafta\b/.test(t)) return rangeFor('this_week', now);
  if (/\bmonth\b|\bmahine\b|\bmahina\b/.test(t)) return rangeFor('this_month', now);
  return null;
};
