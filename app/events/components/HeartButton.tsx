'use client';
import { type Lang, ui } from '../../lib/i18n';
import { isLiked, toggleLike, useLikes } from '../../lib/likes';
import styles from './HeartButton.module.css';

interface HeartButtonProps {
  citySlug: string;
  eventId: string;
  eventTitle: string;
  lang?: Lang;
  large?: boolean;
}

export default function HeartButton({
  citySlug,
  eventId,
  eventTitle,
  lang = 'en',
  large = false,
}: HeartButtonProps) {
  const t = ui(lang);
  const likes = useLikes();
  const liked = isLiked(likes, citySlug, eventId);
  return (
    <button
      type="button"
      className={`${styles.heart} ${liked ? styles.liked : ''} ${
        large ? styles.large : ''
      }`}
      aria-pressed={liked}
      aria-label={
        liked ? t.unlikeEvent(eventTitle) : t.likeEvent(eventTitle)
      }
      title={liked ? t.likedLabel : t.likeLabel}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        toggleLike(citySlug, eventId);
      }}
    >
      <svg
        width={large ? 24 : 19}
        height={large ? 24 : 19}
        viewBox="0 0 24 24"
        fill={liked ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </svg>
    </button>
  );
}
