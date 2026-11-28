'use client';
import { isFreePrice } from '../utils';
import { CompassIcon, TagIcon, UsersIcon } from './EventIcons';
import styles from './EventMeta.module.css';

interface EventMetaProps {
  price?: string;
  area?: string;
  age?: string;
  variant?: 'compact' | 'detail';
  className?: string;
}

export default function EventMeta({
  price,
  area,
  age,
  variant = 'compact',
  className,
}: EventMetaProps) {
  if (!price && !area && !age) {
    return null;
  }
  const isFree = isFreePrice(price || '');

  return (
    <div
      className={`${styles.meta} ${
        variant === 'detail' ? styles.metaDetail : styles.metaCompact
      } ${className || ''}`}
    >
      {price && (
        <span
          className={`${styles.price} ${
            isFree ? styles.priceFree : styles.pricePaid
          }`}
        >
          <TagIcon />
          <span>{price}</span>
        </span>
      )}
      {price && (area || age) && <span className={styles.dot} aria-hidden="true" />}
      {area && (
        <span className={styles.area}>
          <CompassIcon />
          <span>{area}</span>
        </span>
      )}
      {area && age && <span className={styles.dot} aria-hidden="true" />}
      {age && (
        <span className={styles.age}>
          <UsersIcon />
          <span>{age}</span>
        </span>
      )}
    </div>
  );
}