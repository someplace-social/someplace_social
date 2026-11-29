'use client';
import { getTagStyle } from '../event-filter';
import { isFreePrice } from '../price-utils';
import { CompassIcon, TagIcon, UsersIcon } from './EventIcons';
import styles from './EventMeta.module.css';

interface EventMetaProps {
  price?: string;
  area?: string;
  age?: string;
  activities?: string[];
  variant?: 'compact' | 'detail';
  className?: string;
}

export default function EventMeta({
  price,
  area,
  age,
  activities = [],
  variant = 'compact',
  className,
}: EventMetaProps) {
  if (!price && !area && !age && activities.length === 0) {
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
      {(price || area || age) && activities.length > 0 && (
        <span className={`${styles.dot} ${styles.sep2}`} aria-hidden="true" />
      )}
      {activities.length > 0 && (
        <div className={styles.tags}>
          {activities.map((tag) => {
            const customStyle = getTagStyle(tag);
            return (
              <span
                key={tag}
                className={styles.tag}
                style={{
                  color: customStyle.color,
                  backgroundColor: customStyle.background,
                }}
              >
                {tag}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}