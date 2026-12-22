import type { Event } from '../lib/google-sheets';
import { getWeekdayOccurrence, matchesDay } from './day-utils';

const MONTH_NAME_TO_NUM: Record<string, number> = {
  jan: 1, january: 1, enero: 1, ene: 1,
  feb: 2, february: 2, febrero: 2,
  mar: 3, march: 3, marzo: 3,
  apr: 4, april: 4, abril: 4, abr: 4,
  may: 5, mayo: 5,
  jun: 6, june: 6, junio: 6,
  jul: 7, july: 7, julio: 7,
  aug: 8, august: 8, agosto: 8, ago: 8,
  sep: 9, sept: 9, september: 9, septiembre: 9, setiembre: 9, set: 9,
  oct: 10, october: 10, octubre: 10,
  nov: 11, november: 11, noviembre: 11,
  dec: 12, december: 12, diciembre: 12, dic: 12,
};

const BIWEEKLY_REGEX =
  /\b(?:bi[-\s]?weekly|every\s+other\s+week|every\s+(?:2|two)\s+weeks?|alternating\s+weeks?)\b/i;
const BIMONTHLY_REGEX =
  /\b(?:bi[-\s]?monthly|every\s+other\s+month|every\s+(?:2|two)\s+months?)\b/i;
const EVERY_TWO_MONTHS_REGEX =
  /\b(?:every\s+other\s+month|every\s+(?:2|two)\s+months?)\b/i;
const IRREGULAR_NEXT_DATE_REGEX =
  /^Irregular\s*[—–-]\s*Next:\s*(\d{4})-(\d{2})-(\d{2})\b/i;
const ANCHOR_DATE_REGEX = /\bAnchor:\s*(\d{4})-(\d{2})-(\d{2})\b/gi;
const INACTIVE_STATUS_REGEX =
  /\b(?:irregular|hiatus|paused|cancelled|canceled|on hold|inactive|tbd|not on a fixed week)\b/i;
const UNCERTAIN_CADENCE_REGEX =
  /\b(?:annual(?:ly)?|yearly|quarterly|occasional(?:ly)?|varies|variable|sporadic|unscheduled)\b/i;

const ORDINAL_TOKEN_PATTERN =
  '(?:1st|first|primer[oa]?|2nd|second|segund[oa]|3rd|third|tercer[oa]?|4th|fourth|cuart[oa]|5th|fifth|quint[oa]|last|final|ultimo|últim[oa])';
const WEEKDAY_TOKEN_PATTERN =
  '(?:sun(?:days?|s)?|mon(?:days?|s)?|tue(?:sdays?|s)?|wed(?:nesdays?|s)?|thu(?:rsdays?|rs?|s)?|fri(?:days?|s)?|sat(?:urdays?|s)?)';
const DAY_PAIRED_ORDINAL_REGEX = new RegExp(
  `\\b((?:${ORDINAL_TOKEN_PATTERN})(?:\\s*(?:,\\s*(?:and\\b|&|y\\b)?|&|/|\\band\\b|\\by\\b)\\s*(?:${ORDINAL_TOKEN_PATTERN}))*)\\s+(?:of\\s+)?(${WEEKDAY_TOKEN_PATTERN})\\b`,
  'gi'
);

const ORDINAL_PATTERNS: [RegExp, number][] = [
  [/\b(1st|first|primer[oa]?)\b/i, 1],
  [/\b(2nd|second|segund[oa])\b/i, 2],
  [/\b(3rd|third|tercer[oa]?)\b/i, 3],
  [/\b(4th|fourth|cuart[oa])\b/i, 4],
  [/\b(5th|fifth|quint[oa])\b/i, 5],
  [/\b(last|final|ultimo|últim[oa])\b/i, 0],
];

const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const DAY_SHORT_NAMES = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export type DateOfMonthPattern = {
  isDateOfMonth: boolean;
  days: number[];
  isLastDay: boolean;
};

function parseValidLocalDate(year: number, month: number, day: number): Date | null {
  if (year < 2020 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const probe = new Date(year, month - 1, day);
  if (
    probe.getFullYear() !== year ||
    probe.getMonth() + 1 !== month ||
    probe.getDate() !== day
  ) {
    return null;
  }
  return probe;
}

export function extractAnchorDate(frequencyNotes?: string): {
  anchorDate: Date | null;
  cleanedNotes: string;
} {
  if (!frequencyNotes) {
    return { anchorDate: null, cleanedNotes: '' };
  }
  let anchorDate: Date | null = null;
  const withSentinel = frequencyNotes.replace(
    ANCHOR_DATE_REGEX,
    (_full, y: string, m: string, d: string) => {
      if (!anchorDate) {
        anchorDate = parseValidLocalDate(Number(y), Number(m), Number(d));
      }
      return '\u0000';
    }
  );
  if (!withSentinel.includes('\u0000')) {
    return { anchorDate: null, cleanedNotes: frequencyNotes.trim() };
  }
  const cleanedNotes = withSentinel
    .replace(/([;,|·•—–-])\s*\u0000\s*[;,|·•—–-]+/g, '$1 ')
    .replace(
      /^\s*[;,|·•—–-]*\s*\u0000\s*[;,|·•—–-]*\s*|\s*[;,|·•—–-]*\s*\u0000\s*[;,|·•—–-]*\s*$/g,
      ''
    )
    .replace(/\s*[;,|·•—–-]+\s*\u0000\s*/g, ' ')
    .replace(/\s*\u0000\s*/g, ' ')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return { anchorDate, cleanedNotes };
}

export function parseIrregularNextDate(
  frequencyNotes?: string
): { year: number; month: number; day: number } | null {
  const { cleanedNotes } = extractAnchorDate(frequencyNotes);
  const match = cleanedNotes ? cleanedNotes.match(IRREGULAR_NEXT_DATE_REGEX) : null;
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return parseValidLocalDate(year, month, day) ? { year, month, day } : null;
}

export function parseDateOfMonthPattern(
  frequency?: string,
  frequencyNotes?: string
): DateOfMonthPattern {
  const { cleanedNotes } = extractAnchorDate(frequencyNotes);
  const combined = [frequency, cleanedNotes].filter(Boolean).join(' ').trim();
  if (!combined || new RegExp(`\\b${WEEKDAY_TOKEN_PATTERN}\\b`, 'i').test(combined)) {
    return { isDateOfMonth: false, days: [], isLastDay: false };
  }
  const isMonthlyStyle =
    /\b(?:monthly|every\s+month|once\s+(?:a|per)\s+month|cada\s+mes|mensual)\b/i.test(
      combined
    );
  const isLastDay = /\b(?:last|final|ultimo|último)\s+day\b/i.test(combined);
  const days: number[] = [];
  for (const m of combined.matchAll(/\b([1-9]|[12]\d|3[01])(?:st|nd|rd|th)?\b/gi)) {
    const num = parseInt(m[1], 10);
    if (num >= 1 && num <= 31 && !days.includes(num)) {
      days.push(num);
    }
  }
  return { isDateOfMonth: isMonthlyStyle || isLastDay || days.length > 0, days, isLastDay };
}

export function isDateRecurringEvent(
  event: Pick<Event, 'dayOfWeek' | 'frequency' | 'frequencyNotes'>
): boolean {
  const dayStr = (event.dayOfWeek || '').trim().toLowerCase();
  if (dayStr === 'varies' || dayStr.startsWith('varies')) return true;
  return (
    dayStr === '' &&
    parseDateOfMonthPattern(event.frequency, event.frequencyNotes).isDateOfMonth
  );
}

function parseOrdinals(text: string, numericWeeks?: Set<number>): Set<number> {
  const flags = new Set<number>(numericWeeks);
  for (const [regex, value] of ORDINAL_PATTERNS) {
    if (regex.test(text)) flags.add(value);
  }
  return flags;
}

function extractOrdinalSignals(combinedText: string): {
  dayRules: Map<string, Set<number>>;
  globalFlags: Set<number>;
} {
  const dayRules = new Map<string, Set<number>>();
  for (const match of combinedText.matchAll(DAY_PAIRED_ORDINAL_REGEX)) {
    const dayKey = match[2].slice(0, 3).toLowerCase();
    const flags = parseOrdinals(match[1]);
    const existing = dayRules.get(dayKey);
    if (existing) {
      for (const flag of flags) existing.add(flag);
    } else {
      dayRules.set(dayKey, flags);
    }
  }

  const weekNumMatches = new Set<number>();
  for (const m of combinedText.matchAll(
    /\b(?:weeks?|wks?|occurrences?)\s+(?:#\s*)?([1-5](?:\s*(?:,\s*(?:and\b|&|y\b)?|&|\/|\band\b|\by\b)\s*[1-5])*)\b/gi
  )) {
    for (const d of m[1].match(/[1-5]/g) || []) weekNumMatches.add(Number(d));
  }
  for (const m of combinedText.matchAll(
    /(?:^|[\s,(|])([1-5](?:\s*(?:,\s*(?:and\b|&|y\b)?|&|\/|\band\b|\by\b)\s*[1-5])+)(?![\d:/-])/gi
  )) {
    for (const d of m[1].match(/[1-5]/g) || []) weekNumMatches.add(Number(d));
  }

  const globalFlags = parseOrdinals(combinedText, weekNumMatches);
  return { dayRules, globalFlags };
}

function matchesOrdinals(
  flags: Set<number>,
  occurrence: number,
  isLast: boolean
): boolean {
  return flags.has(occurrence) || (isLast && flags.has(0));
}

export function isMonthActive(
  frequencyNotes?: string,
  targetDate: Date = new Date()
): boolean {
  const { cleanedNotes } = extractAnchorDate(frequencyNotes);
  if (!cleanedNotes) return true;
  if (INACTIVE_STATUS_REGEX.test(cleanedNotes)) return false;

  const targetMonth = targetDate.getMonth() + 1;
  const exceptMatch = cleanedNotes.match(
    /\b(?:except|excluding|no meetings? in|off in)\s+([a-zA-Z]+)(?:\s*(?:and|&|,)\s*([a-zA-Z]+))?\b/i
  );
  if (exceptMatch) {
    const m1 = MONTH_NAME_TO_NUM[exceptMatch[1].toLowerCase()];
    const m2 = exceptMatch[2] ? MONTH_NAME_TO_NUM[exceptMatch[2].toLowerCase()] : null;
    if ((m1 && targetMonth === m1) || (m2 && targetMonth === m2)) return false;
  }

  const ranges: [number, number][] = [];
  for (const rangeMatch of cleanedNotes.matchAll(
    /\b([a-zA-Z]{3,10})\s*(?:[\u2013\u2014\-]|--|\bto\b|\bthrough\b|\bthru\b|\ba\b)\s*([a-zA-Z]{3,10})\b/gi
  )) {
    const startMonth = MONTH_NAME_TO_NUM[rangeMatch[1].toLowerCase()];
    const endMonth = MONTH_NAME_TO_NUM[rangeMatch[2].toLowerCase()];
    if (startMonth && endMonth) ranges.push([startMonth, endMonth]);
  }

  if (ranges.length > 0) {
    const inRange = ranges.some(([start, end]) =>
      start <= end
        ? targetMonth >= start && targetMonth <= end
        : targetMonth >= start || targetMonth <= end
    );
    if (!inRange) return false;
  } else {
    const singleMonthMatch = cleanedNotes.match(/\b([a-zA-Z]{3,10})\s+only\b/i);
    const m = singleMonthMatch
      ? MONTH_NAME_TO_NUM[singleMonthMatch[1].toLowerCase()]
      : null;
    if (m && targetMonth !== m) return false;
  }

  if (/\bsummer\b/i.test(cleanedNotes) && (targetMonth < 6 || targetMonth > 8)) return false;
  if (/\bwinter\b/i.test(cleanedNotes) && targetMonth !== 12 && targetMonth > 2) return false;
  if (/\bspring\b/i.test(cleanedNotes) && (targetMonth < 3 || targetMonth > 5)) return false;
  if (/\b(?:fall|autumn)\b/i.test(cleanedNotes) && (targetMonth < 9 || targetMonth > 11)) {
    return false;
  }

  const hasEven = /\b(?:even\s*months?|months?[\s,]+even|meses\s*pares)\b/i.test(cleanedNotes);
  const hasOdd = /\b(?:odd\s*months?|months?[\s,]+odd|meses\s*impares)\b/i.test(cleanedNotes);
  if (hasEven && !hasOdd) return targetMonth % 2 === 0;
  if (hasOdd && !hasEven) return targetMonth % 2 !== 0;
  if (!hasEven && !hasOdd && EVERY_TWO_MONTHS_REGEX.test(cleanedNotes)) {
    return targetMonth % 2 === 0;
  }
  return true;
}

function getWeekNumber(d: Date): number {
  const target = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function getMondayWeekStartEpochDay(d: Date): number {
  const epochDay = Math.floor(
    Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000
  );
  return epochDay - ((d.getDay() + 6) % 7);
}

export function parseOneTimeDate(
  date?: string
): { year: number; month: number; day: number } | null {
  const match = (date || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return parseValidLocalDate(year, month, day) ? { year, month, day } : null;
}

export function hasCertainOccurrenceSchedule(
  event: Pick<Event, 'dayOfWeek' | 'frequency' | 'frequencyNotes'> &
    Partial<Pick<Event, 'date'>>
): boolean {
  if (parseOneTimeDate(event.date)) {
    return true;
  }
  const { anchorDate, cleanedNotes } = extractAnchorDate(event.frequencyNotes);
  if (parseIrregularNextDate(cleanedNotes)) {
    return true;
  }

  const combinedText = [event.frequency, cleanedNotes]
    .map((s) => (s || '').trim())
    .filter(Boolean)
    .join(' | ');

  if (INACTIVE_STATUS_REGEX.test(combinedText) || UNCERTAIN_CADENCE_REGEX.test(combinedText)) {
    return false;
  }

  if (isDateRecurringEvent({ ...event, frequencyNotes: cleanedNotes })) {
    const pattern = parseDateOfMonthPattern(event.frequency, cleanedNotes);
    return pattern.days.length > 0 || pattern.isLastDay;
  }

  const daySpec =
    (event.dayOfWeek || '').trim() || (event.frequency || '').trim() || cleanedNotes;
  if (!DAY_NAMES.some((day) => matchesDay(daySpec, day))) {
    return false;
  }

  const hasEvenWeeks = /\b(?:even\s*weeks?|weeks?[\s,]+even)\b/i.test(combinedText);
  const hasOddWeeks = /\b(?:odd\s*weeks?|weeks?[\s,]+odd)\b/i.test(combinedText);
  if (hasEvenWeeks !== hasOddWeeks) {
    return true;
  }

  const { dayRules, globalFlags } = extractOrdinalSignals(combinedText);
  if (dayRules.size > 0 || globalFlags.size > 0) {
    return true;
  }

  if (BIWEEKLY_REGEX.test(combinedText)) {
    return anchorDate !== null;
  }

  if (
    BIMONTHLY_REGEX.test(combinedText) ||
    /\b(?:twice|semi)[-\s]?monthly\b/i.test(combinedText) ||
    /\b(?:monthly|once\s+a\s+month|every\s+month|cada\s+mes|mensual)\b/i.test(combinedText)
  ) {
    return false;
  }

  return true;
}

export function isEventActiveOnDate(event: Event, targetDate: Date): boolean {
  const oneTime = parseOneTimeDate(event.date);
  if (oneTime) {
    return (
      targetDate.getFullYear() === oneTime.year &&
      targetDate.getMonth() + 1 === oneTime.month &&
      targetDate.getDate() === oneTime.day
    );
  }

  const { anchorDate, cleanedNotes } = extractAnchorDate(event.frequencyNotes);
  const nextIrregular = parseIrregularNextDate(cleanedNotes);
  if (nextIrregular) {
    return (
      targetDate.getFullYear() === nextIrregular.year &&
      targetDate.getMonth() + 1 === nextIrregular.month &&
      targetDate.getDate() === nextIrregular.day
    );
  }

  const combinedText = [event.frequency, cleanedNotes]
    .map((s) => (s || '').trim())
    .filter(Boolean)
    .join(' | ');
  if (INACTIVE_STATUS_REGEX.test(combinedText) || !isMonthActive(combinedText, targetDate)) {
    return false;
  }

  if (isDateRecurringEvent({ ...event, frequencyNotes: cleanedNotes })) {
    const pattern = parseDateOfMonthPattern(event.frequency, cleanedNotes);
    if (!pattern.isDateOfMonth) return false;
    const dayNum = targetDate.getDate();
    const daysInMonth = new Date(
      targetDate.getFullYear(),
      targetDate.getMonth() + 1,
      0
    ).getDate();
    return pattern.days.includes(dayNum) || (pattern.isLastDay && dayNum === daysInMonth);
  }

  const dayIdx = targetDate.getDay();
  const daySpec =
    (event.dayOfWeek || '').trim() || (event.frequency || '').trim() || cleanedNotes;
  if (!matchesDay(daySpec, DAY_NAMES[dayIdx])) {
    return false;
  }

  const hasEvenWeeks = /\b(?:even\s*weeks?|weeks?[\s,]+even)\b/i.test(combinedText);
  const hasOddWeeks = /\b(?:odd\s*weeks?|weeks?[\s,]+odd)\b/i.test(combinedText);
  if (hasEvenWeeks !== hasOddWeeks) {
    const weekNum = getWeekNumber(targetDate);
    return hasEvenWeeks ? weekNum % 2 === 0 : weekNum % 2 !== 0;
  }

  const { occurrence, isLast } = getWeekdayOccurrence(targetDate);
  const { dayRules, globalFlags } = extractOrdinalSignals(combinedText);
  const pairedRule = dayRules.get(DAY_SHORT_NAMES[dayIdx]);
  if (pairedRule) {
    return matchesOrdinals(pairedRule, occurrence, isLast);
  }

  if (globalFlags.size > 0) {
    return matchesOrdinals(globalFlags, occurrence, isLast);
  }

  if (anchorDate && BIWEEKLY_REGEX.test(combinedText)) {
    const weeksDiff = Math.round(
      (getMondayWeekStartEpochDay(targetDate) - getMondayWeekStartEpochDay(anchorDate)) / 7
    );
    return Math.abs(weeksDiff) % 2 === 0;
  }

  const isPlainMonthly =
    !BIMONTHLY_REGEX.test(combinedText) &&
    !/\b(?:twice|semi)[-\s]?monthly\b/i.test(combinedText) &&
    /\b(?:monthly|once\s+a\s+month|every\s+month)\b/i.test(combinedText);
  return !isPlainMonthly;
}