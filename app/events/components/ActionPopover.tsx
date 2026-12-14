'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { type Lang, ui } from '../../lib/i18n';
import { copyToClipboard } from '../event-helpers';
import { CheckIcon, CloseIcon, CopyIcon } from './EventIcons';
import styles from './ActionPopover.module.css';

interface ActionPopoverProps {
  lang?: Lang;
  triggerLabel: string;
  triggerIcon: React.ReactNode;
  btnClassName: string;
  btnActiveClassName: string;
  wrapperClassName?: string;
  dialogLabel: string;
  headerLabel: string;
  align?: 'left' | 'right';
  children: (close: () => void) => React.ReactNode;
}

interface PopoverCopyRowProps {
  text: string;
  copyValue?: string;
  copyLabel: string;
  lang?: Lang;
  wrap?: boolean;
}

export function PopoverCopyRow({
  text,
  copyValue,
  copyLabel,
  lang = 'en',
  wrap = false,
}: PopoverCopyRowProps) {
  const t = ui(lang);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const valueToCopy = copyValue ?? text;

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(async () => {
    const ok = await copyToClipboard(valueToCopy);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => setCopied(false), 2000);
  }, [valueToCopy]);

  return (
    <div className={styles.popoverInlineRow}>
      <span
        className={`${styles.popoverHeaderValue} ${
          wrap ? styles.popoverHeaderValueWrap : ''
        }`}
        title={text}
      >
        {text}
      </span>
      <button
        type="button"
        className={`${styles.copyIconBtn} ${
          copied ? styles.copyIconBtnCopied : ''
        }`}
        onClick={handleCopy}
        title={copied ? t.copiedToClipboard : copyLabel}
        aria-label={copied ? t.copiedToClipboard : copyLabel}
      >
        {copied ? <CheckIcon size={15} strokeWidth={2.6} /> : <CopyIcon />}
      </button>
    </div>
  );
}

export default function ActionPopover({
  lang = 'en',
  triggerLabel,
  triggerIcon,
  btnClassName,
  btnActiveClassName,
  wrapperClassName,
  dialogLabel,
  headerLabel,
  align = 'right',
  children,
}: ActionPopoverProps) {
  const t = ui(lang);
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    function handlePointerDown(e: PointerEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div
      className={`${styles.popoverWrapper} ${wrapperClassName || ''}`}
      ref={popoverRef}
    >
      <button
        type="button"
        className={`${btnClassName} ${isOpen ? btnActiveClassName : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        {triggerIcon}
        {triggerLabel}
      </button>
      {isOpen && (
        <div
          className={`${styles.popover} ${
            align === 'left' ? styles.popoverAlignLeft : ''
          }`}
          role="dialog"
          aria-label={dialogLabel}
        >
          <div className={styles.popoverHeader}>
            <div className={styles.popoverHeaderTop}>
              <span className={styles.popoverHeaderLabel}>{headerLabel}</span>
              <button
                type="button"
                className={styles.popoverCloseBtn}
                onClick={close}
                aria-label={t.closeLabel(headerLabel)}
              >
                <CloseIcon />
              </button>
            </div>
          </div>
          {children(close)}
        </div>
      )}
    </div>
  );
}