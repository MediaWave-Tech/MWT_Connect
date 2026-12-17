const IST_TIMEZONE = 'Asia/Kolkata';
const IST_OFFSET_MS = 330 * 60 * 1000; // UTC+05:30

/**
 * Formats a Date into YYYY-MM-DD in Asia/Kolkata timezone.
 */
export function toISTDateString(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/**
 * Returns { year, month, day } numbers in Asia/Kolkata timezone.
 */
export function getISTParts(date = new Date()) {
  const [year, month, day] = toISTDateString(date).split('-').map(Number);
  return { year, month, day };
}

/**
 * Returns the UTC Date representing 00:00:00.000 in Asia/Kolkata for the given date.
 */
export function startOfDayIST(date = new Date()) {
  const { year, month, day } = getISTParts(date);
  const utcMidnight = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  return new Date(utcMidnight - IST_OFFSET_MS);
}

/**
 * Returns the UTC Date representing 23:59:59.999 in Asia/Kolkata for the given date.
 */
export function endOfDayIST(date = new Date()) {
  const start = startOfDayIST(date);
  return new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1);
}

/**
 * Adds N calendar days to an IST day boundary and returns start/end Date.
 */
export function addDaysIST(date, days) {
  const baseStart = startOfDayIST(date);
  return new Date(baseStart.getTime() + days * 24 * 60 * 60 * 1000);
}

/**
 * Inclusive calendar day difference between two dates in Asia/Kolkata.
 */
export function diffDaysIST(startDate, endDate) {
  const start = startOfDayIST(startDate);
  const end = startOfDayIST(endDate);
  return Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
}

/**
 * Builds the last N months (oldest -> newest) in Asia/Kolkata with key 'YYYY-MM' and label 'Mon YY'.
 */
export function getLastNMonthsIST(count = 12, referenceDate = new Date()) {
  const { year, month } = getISTParts(referenceDate);
  const months = [];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(year, month - 1 - i, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const key = `${y}-${String(m).padStart(2, '0')}`;
    const label = `${monthNames[m - 1]} ${String(y).slice(-2)}`;
    months.push({ key, label, year: y, month: m });
  }

  const oldest = months[0];
  const newest = months[months.length - 1];
  const rangeStart = new Date(Date.UTC(oldest.year, oldest.month - 1, 1, 0, 0, 0, 0) - IST_OFFSET_MS);
  const rangeEnd = new Date(Date.UTC(newest.year, newest.month, 1, 0, 0, 0, 0) - IST_OFFSET_MS - 1);

  return { months, rangeStart, rangeEnd };
}

export { IST_TIMEZONE };
