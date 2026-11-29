const DAY_ALIAS_MAP: Record<string, string[]> = {
  sun: ['sun', 'sunday', 'sundays'],
  sunday: ['sun', 'sunday', 'sundays'],
  mon: ['mon', 'monday', 'mondays'],
  monday: ['mon', 'monday', 'mondays'],
  tue: ['tue', 'tues', 'tuesday', 'tuesdays'],
  tuesday: ['tue', 'tues', 'tuesday', 'tuesdays'],
  wed: ['wed', 'weds', 'wednesday', 'wednesdays'],
  wednesday: ['wed', 'weds', 'wednesday', 'wednesdays'],
  thu: ['thu', 'thur', 'thurs', 'thursday', 'thursdays'],
  thursday: ['thu', 'thur', 'thurs', 'thursday', 'thursdays'],
  fri: ['fri', 'friday', 'fridays'],
  friday: ['fri', 'friday', 'fridays'],
  sat: ['sat', 'saturday', 'saturdays'],
  saturday: ['sat', 'saturday', 'saturdays'],
};

const DAY_INDEX: Record<string, number> = {
  sun: 0,
  sunday: 0,
  mon: 1,
  monday: 1,
  tue: 2,
  tues: 2,
  tuesday: 2,
  wed: 3,
  weds: 3,
  wednesday: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  thursday: 4,
  fri: 5,
  friday: 5,
  sat: 6,
  saturday: 6,
};

export const DAY_TOKEN_TO_SHORT: Record<string, string> = {
  sun: 'Sun',
  sunday: 'Sun',
  sundays: 'Sun',
  mon: 'Mon',
  monday: 'Mon',
  mondays: 'Mon',
  tue: 'Tue',
  tues: 'Tue',
  tuesday: 'Tue',
  tuesdays: 'Tue',
  wed: 'Wed',
  weds: 'Wed',
  wednesday: 'Wed',
  wednesdays: 'Wed',
  thu: 'Thu',
  thur: 'Thu',
  thurs: 'Thu',
  thursday: 'Thu',
  thursdays: 'Thu',
  fri: 'Fri',
  friday: 'Fri',
  fridays: 'Fri',
  sat: 'Sat',
  saturday: 'Sat',
  saturdays: 'Sat',
};

export function normalizeDayOfWeek(dayStr: string): string {
  if (!dayStr) return '';
  const trimmed = dayStr.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'varies' || lower.startsWith('varies')) {
    return 'Varies';
  }
  if (
    lower.includes('daily') ||
    lower.includes('everyday') ||
    lower.includes('every day')
  ) {
    return 'Daily';
  }
  const rangeMatch = trimmed.match(
    /^([a-zA-Z]+)\s*(?:[\u2013\u2014\-]|\bto\b)\s*([a-zA-Z]+)$/i
  );
  if (rangeMatch) {
    const startShort = DAY_TOKEN_TO_SHORT[rangeMatch[1].toLowerCase()];
    const endShort = DAY_TOKEN_TO_SHORT[rangeMatch[2].toLowerCase()];
    if (startShort && endShort) {
      return `${startShort}-${endShort}`;
    }
  }
  const tokens = trimmed.split(/[^a-zA-Z]+/).filter(Boolean);
  const normalized: string[] = [];
  for (const token of tokens) {
    const short = DAY_TOKEN_TO_SHORT[token.toLowerCase()];
    if (short && !normalized.includes(short)) {
      normalized.push(short);
    }
  }
  return normalized.length > 0 ? normalized.join(', ') : trimmed;
}

export function matchesDay(eventDays: string, targetDayName: string): boolean {
  if (!eventDays || !targetDayName) return false;
  const targetKey = targetDayName.trim().toLowerCase();
  const targetIndex = DAY_INDEX[targetKey];
  const aliases = DAY_ALIAS_MAP[targetKey] || [targetKey];
  const rawLower = eventDays.toLowerCase();
  if (rawLower.includes('varies')) {
    return false;
  }
  if (
    rawLower.includes('daily') ||
    rawLower.includes('everyday') ||
    rawLower.includes('every day')
  ) {
    return true;
  }
  if (rawLower.includes(targetKey)) {
    return true;
  }
  const tokens = rawLower.split(/[^a-z0-9]+/).filter(Boolean);
  if (tokens.some((token) => aliases.includes(token))) {
    return true;
  }
  const rangeMatch = rawLower.match(/([a-zA-Z]+)\s*(?:[\u2013\u2014\-]|to)\s*([a-zA-Z]+)/);
  if (rangeMatch && targetIndex !== undefined) {
    const d1 = DAY_INDEX[rangeMatch[1].toLowerCase()];
    const d2 = DAY_INDEX[rangeMatch[2].toLowerCase()];
    if (d1 !== undefined && d2 !== undefined) {
      return d1 <= d2
        ? targetIndex >= d1 && targetIndex <= d2
        : targetIndex >= d1 || targetIndex <= d2;
    }
  }
  return false;
}

export function getWeekdayOccurrence(targetDate: Date): {
  occurrence: number;
  isLast: boolean;
} {
  const dayOfMonth = targetDate.getDate();
  const occurrence = Math.ceil(dayOfMonth / 7);
  const daysInMonth = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth() + 1,
    0
  ).getDate();
  return { occurrence, isLast: dayOfMonth + 7 > daysInMonth };
}

export function getCityToday(timeZone: string, now: Date = new Date()): Date {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(now);
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    if (year && month && day) {
      return new Date(year, month - 1, day);
    }
  } catch {
  }
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}