// Bigger holidays where regular events are likely to be skipped or moved.
// The banner shows only inside each holiday's window (days before/after).
// Separate lists per country; add a country here when a city there launches.

export type HolidayWindow = {
  name: string;
  // First day of the holiday itself, as a UTC-midnight timestamp.
  date: number;
  showDaysBefore: number;
  showDaysAfter: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function utcDate(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day);
}

// nth weekday of a month. weekday: 0 = Sunday ... 6 = Saturday.
function nthWeekday(
  year: number,
  month: number,
  weekday: number,
  n: number
): number {
  const first = new Date(utcDate(year, month, 1));
  const offset = (weekday - first.getUTCDay() + 7) % 7;
  return utcDate(year, month, 1 + offset + (n - 1) * 7);
}

function lastWeekday(year: number, month: number, weekday: number): number {
  const last = new Date(utcDate(year, month + 1, 0));
  const offset = (last.getUTCDay() - weekday + 7) % 7;
  return utcDate(year, month, last.getUTCDate() - offset);
}

// Western (Gregorian) Easter Sunday, Anonymous Gregorian computus.
function easterSunday(year: number): number {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return utcDate(year, month, day);
}

// Colombia's Ley Emiliani: some holidays move to the following Monday
// when they do not already fall on one.
function mondayObserved(timestamp: number): number {
  const day = new Date(timestamp).getUTCDay();
  if (day === 1) return timestamp;
  return timestamp + ((8 - day) % 7) * DAY_MS;
}

function usHolidays(year: number): HolidayWindow[] {
  return [
    { name: "New Year's Day", date: utcDate(year, 1, 1), showDaysBefore: 1, showDaysAfter: 0 },
    { name: 'Easter', date: easterSunday(year), showDaysBefore: 0, showDaysAfter: 0 },
    { name: "Mother's Day", date: nthWeekday(year, 5, 0, 2), showDaysBefore: 0, showDaysAfter: 0 },
    { name: 'Memorial Day', date: lastWeekday(year, 5, 1), showDaysBefore: 2, showDaysAfter: 0 },
    { name: 'Independence Day', date: utcDate(year, 7, 4), showDaysBefore: 1, showDaysAfter: 1 },
    { name: 'Labor Day', date: nthWeekday(year, 9, 1, 1), showDaysBefore: 2, showDaysAfter: 0 },
    { name: 'Halloween', date: utcDate(year, 10, 31), showDaysBefore: 0, showDaysAfter: 0 },
    { name: 'Thanksgiving', date: nthWeekday(year, 11, 4, 4), showDaysBefore: 1, showDaysAfter: 3 },
    { name: 'Christmas', date: utcDate(year, 12, 25), showDaysBefore: 2, showDaysAfter: 1 },
  ];
}

function colombiaHolidays(year: number): HolidayWindow[] {
  const easter = easterSunday(year);
  return [
    { name: 'Año Nuevo', date: utcDate(year, 1, 1), showDaysBefore: 1, showDaysAfter: 0 },
    { name: 'Reyes Magos', date: mondayObserved(utcDate(year, 1, 6)), showDaysBefore: 2, showDaysAfter: 0 },
    // Maundy Thursday through Easter Sunday.
    { name: 'Semana Santa', date: easter - 3 * DAY_MS, showDaysBefore: 0, showDaysAfter: 3 },
    { name: 'Día del Trabajo', date: utcDate(year, 5, 1), showDaysBefore: 0, showDaysAfter: 0 },
    { name: 'Día de la Madre', date: nthWeekday(year, 5, 0, 2), showDaysBefore: 0, showDaysAfter: 0 },
    { name: 'Independencia', date: utcDate(year, 7, 20), showDaysBefore: 0, showDaysAfter: 0 },
    { name: 'Batalla de Boyacá', date: utcDate(year, 8, 7), showDaysBefore: 0, showDaysAfter: 0 },
    { name: 'Día de las Velitas', date: utcDate(year, 12, 7), showDaysBefore: 0, showDaysAfter: 0 },
    { name: 'Navidad', date: utcDate(year, 12, 25), showDaysBefore: 2, showDaysAfter: 1 },
  ];
}

const HOLIDAYS_BY_COUNTRY: Record<string, (year: number) => HolidayWindow[]> = {
  US: usHolidays,
  CO: colombiaHolidays,
};

// Is `timestamp` (UTC midnight of the local date) inside a holiday window?
export function activeHoliday(
  countryCode: string | undefined,
  timestamp: number
): HolidayWindow | null {
  const holidaysFor = countryCode ? HOLIDAYS_BY_COUNTRY[countryCode] : undefined;
  if (!holidaysFor) return null;
  const year = new Date(timestamp).getUTCFullYear();
  for (const y of [year - 1, year, year + 1]) {
    for (const holiday of holidaysFor(y)) {
      const start = holiday.date - holiday.showDaysBefore * DAY_MS;
      const end = holiday.date + holiday.showDaysAfter * DAY_MS;
      if (timestamp >= start && timestamp <= end) return holiday;
    }
  }
  return null;
}

// Today's date in a timezone, as a UTC-midnight timestamp for comparison.
export function todayInTimeZone(timeZone: string, now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  return utcDate(get('year'), get('month'), get('day'));
}

export function holidayBannerActive(
  countryCode: string | undefined,
  timeZone: string,
  now: Date = new Date()
): boolean {
  return activeHoliday(countryCode, todayInTimeZone(timeZone, now)) !== null;
}
