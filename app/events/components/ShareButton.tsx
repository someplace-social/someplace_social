'use client';
import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Event } from '../../lib/google-sheets';
import { type Lang, ui } from '../../lib/i18n';
import { buildEventInviteText, copyToClipboard } from '../event-helpers';
import { CheckIcon, ShareIcon } from './EventIcons';
import styles from './ShareButton.module.css';

interface ShareButtonProps {
  event: Event;
  citySlug: string;
  lang?: Lang;
  btnClassName: string;
}

export default function ShareButton({
  event,
  citySlug,
  lang = 'en',
  btnClassName,
}: ShareButtonProps) {
  const t = ui(lang);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inviteText = useMemo(
    () => buildEventInviteText(event, citySlug, lang),
    [event, citySlug, lang]
  );

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyInvite = useCallback(async () => {
    const ok = await copyToClipboard(inviteText);
    if (!ok) return;
    setCopied(true);
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
  }, [inviteText]);

  return (
    <div className={styles.shareWrapper}>
      <button
        type="button"
        className={`${btnClassName} ${copied ? styles.copied : ''}`}
        onClick={handleCopyInvite}
        title={copied ? t.copiedInviteTitle : t.copyInviteTitle}
        aria-label={copied ? t.copiedAria(event.title) : t.shareAria(event.title)}
      >
        {copied ? <CheckIcon /> : <ShareIcon />}
        {copied ? t.copied : t.share}
      </button>
      <span className={styles.srOnly} role="status" aria-live="polite">
        {copied ? t.inviteCopiedSr : ''}
      </span>
    </div>
  );
}