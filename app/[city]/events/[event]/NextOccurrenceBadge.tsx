'use client';
import { useSyncExternalStore } from 'react';
import { Event } from '../../../lib/google-sheets';
import { type Lang, ui } from '../../../lib/i18n';
import { getCertainNextEventOccurrence } from '../../../events/event-helpers';
const emptySubscribe = () => () => {};
interface NextOccurrenceBadgeProps {
  event: Event;
  lang?: Lang;
  timeZone: string;
  initialLabel: string | null;
  className: string;
  todayClassName?: string;
}
export default function NextOccurrenceBadge({
  event,
  lang = 'en',
  timeZone,
  initialLabel,
  className,
  todayClassName,
}: NextOccurrenceBadgeProps) {
  const label = useSyncExternalStore(
    emptySubscribe,
    () =>
      getCertainNextEventOccurrence(event, timeZone, 90, new Date(), lang)
        ?.label ?? null,
    () => initialLabel
  );
  if (!label) return null;
  const isToday = label === ui(lang).today;
  return (
    <span className={`${className} ${isToday && todayClassName ? todayClassName : ''}`}>
      {label}
    </span>
  );
}