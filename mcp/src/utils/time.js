import { env } from '../config/env.js';

const fmtCache = new Map();
const formatter = (tz) => {
  if (!fmtCache.has(tz)) {
    fmtCache.set(tz, new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }));
  }
  return fmtCache.get(tz);
};

const offsetMs = (date, tz) => {
  const p = Object.fromEntries(formatter(tz).formatToParts(date).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
};

/** 'YYYY-MM-DD' for the given instant, in the business timezone. */
export const dateString = (date = new Date(), tz = env.BUSINESS_TIMEZONE) => {
  const p = Object.fromEntries(formatter(tz).formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
};

/** The instant at which the given calendar day starts in the timezone. */
export const startOfDay = (ymd, tz = env.BUSINESS_TIMEZONE) => {
  const [y, m, d] = ymd.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d);
  let t = guess - offsetMs(new Date(guess), tz);
  t = guess - offsetMs(new Date(t), tz);
  return new Date(t);
};

export const addDays = (ymd, n) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** Half-open range [from, to) covering the calendar days fromYmd..toYmd inclusive. */
export const dayRange = (fromYmd, toYmd = fromYmd, tz = env.BUSINESS_TIMEZONE) => ({
  from: startOfDay(fromYmd, tz),
  to: startOfDay(addDays(toYmd, 1), tz),
});

/** Resolves a reporting period around an anchor day. Weeks run Monday to Sunday. */
export const periodRange = (period, anchorYmd = dateString(), tz = env.BUSINESS_TIMEZONE) => {
  let fromYmd = anchorYmd;
  let toYmd = anchorYmd;
  if (period === 'week') {
    const dow = new Date(`${anchorYmd}T00:00:00Z`).getUTCDay(); // 0 = Sunday
    fromYmd = addDays(anchorYmd, -((dow + 6) % 7));
    toYmd = addDays(fromYmd, 6);
  } else if (period === 'month') {
    fromYmd = `${anchorYmd.slice(0, 7)}-01`;
    const next = new Date(Date.UTC(+anchorYmd.slice(0, 4), +anchorYmd.slice(5, 7), 1));
    toYmd = addDays(next.toISOString().slice(0, 10), -1);
  }
  return { period, fromYmd, toYmd, ...dayRange(fromYmd, toYmd, tz) };
};

/** Mongo condition for a date field between two YYYY-MM-DD days (inclusive, business timezone). */
export const dateCondition = (fromYmd, toYmd) => {
  if (!fromYmd && !toYmd) return null;
  const c = {};
  if (fromYmd) c.$gte = startOfDay(fromYmd);
  if (toYmd) c.$lt = startOfDay(addDays(toYmd, 1));
  return c;
};

export const lastNDaysCondition = (days) => {
  const today = dateString();
  return { $gte: startOfDay(addDays(today, -(days - 1))), $lt: startOfDay(addDays(today, 1)) };
};
