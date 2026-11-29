'use client';
import { useState, useMemo, useEffect, useRef } from 'react';
import { FormStatusAlert, HoneypotField } from '../../components/FormHelpers';
import type { Event } from '../../lib/google-sheets';
import { submitForm, type FormStatus } from '../../lib/submit-form';
import SuggestEditFields, {
  FIELD_LABELS,
  type EditFormValues,
} from './SuggestEditFields';
import styles from './SuggestEditModal.module.css';

interface SuggestEditModalProps {
  event: Event;
  cityName: string;
  onClose: () => void;
}

export default function SuggestEditModal({
  event,
  cityName,
  onClose,
}: SuggestEditModalProps) {
  const initialValues: EditFormValues = useMemo(
    () => ({
      title: event.title || '',
      age: event.age || '',
      organization: event.organization || '',
      organizerUrl: event.organizerUrl || '',
      venue: event.venue || '',
      venueUrl: event.venueUrl || '',
      location: event.location || '',
      area: event.area || '',
      map: event.map || '',
      dayOfWeek: event.dayOfWeek || '',
      startTime: event.startTime || '',
      endTime: event.endTime || '',
      frequency: event.frequency || '',
      frequencyNotes: event.frequencyNotes || '',
      price: event.price || '',
      preRegistration: event.preRegistration || '',
      registrationUrl: event.registrationUrl || '',
    }),
    [event]
  );

  const [values, setValues] = useState<EditFormValues>(initialValues);
  const [notes, setNotes] = useState('');
  const [email, setEmail] = useState('');
  const [hp, setHp] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<FormStatus | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    const originalTouchAction = document.body.style.touchAction;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      document.body.style.overflow = originalOverflow;
      document.body.style.touchAction = originalTouchAction;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, isSubmitting]);

  const handleChange = (key: keyof EditFormValues, val: string) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  const isFieldChanged = (key: keyof EditFormValues) =>
    (initialValues[key] || '').trim() !== (values[key] || '').trim();

  const changedFields = useMemo(() => {
    return (Object.keys(initialValues) as (keyof EditFormValues)[])
      .map((key) => ({
        key,
        label: FIELD_LABELS[key],
        original: (initialValues[key] || '').trim() || '(empty)',
        updated: (values[key] || '').trim() || '(cleared)',
        changed: (initialValues[key] || '').trim() !== (values[key] || '').trim(),
      }))
      .filter((item) => item.changed);
  }, [initialValues, values]);

  const hasChanges = changedFields.length > 0 || notes.trim().length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges) return;
    setIsSubmitting(true);
    setStatus(null);

    const messageLines: string[] = [
      `Event: ${event.title}`,
      `City: ${cityName}`,
      `Submitter Email: ${email.trim() || 'Not provided'}`,
      '',
    ];
    if (changedFields.length > 0) {
      messageLines.push(`EDITED FIELDS (${changedFields.length}):`);
      messageLines.push('────────────────────────────────────────');
      changedFields.forEach((diff) => {
        messageLines.push(`• ${diff.label}:`);
        messageLines.push(`    Original: ${diff.original}`);
        messageLines.push(`    Updated:  ${diff.updated}`);
      });
      messageLines.push('────────────────────────────────────────');
    } else {
      messageLines.push('No individual field changes detected.');
    }
    if (notes.trim()) {
      messageLines.push('', 'Additional Notes / Context:', notes.trim());
    }

    const result = await submitForm({
      formType: `Edit a Listing (${cityName})`,
      message: messageLines.join('\n'),
      hp,
      successMessage: 'Thank you! Your suggested edits have been sent for review.',
      fallbackError: 'Failed to send edit. Please try again.',
    });

    setStatus(result);
    if (result.success) {
      setHp('');
      closeTimerRef.current = setTimeout(onClose, 1800);
    }
    setIsSubmitting(false);
  };

  return (
    <div className={styles.modalBackdrop} onClick={onClose}>
      <div
        className={styles.modalContent}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="suggest-edit-title"
      >
        <div className={styles.modalHeader}>
          <div className={styles.modalTitleGroup}>
            <h2 id="suggest-edit-title" className={styles.modalTitle}>
              Suggest Edit
            </h2>
            <div className={styles.modalSubtitle}>
              {event.title} · {cityName}
            </div>
          </div>
          <button
            type="button"
            className={styles.modalCloseBtn}
            onClick={onClose}
            aria-label="Close modal"
            disabled={isSubmitting}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.modalForm}>
          <HoneypotField id="edit-contact-ref" value={hp} onChange={setHp} />
          <div className={styles.modalScrollArea}>
            <SuggestEditFields
              values={values}
              isFieldChanged={isFieldChanged}
              onChange={handleChange}
              notes={notes}
              onNotesChange={setNotes}
              email={email}
              onEmailChange={setEmail}
            />
            <FormStatusAlert status={status} />
          </div>
          <div className={styles.modalFooter}>
            <div
              className={`${styles.changeSummary} ${
                changedFields.length > 0 ? styles.changeSummaryActive : ''
              }`}
            >
              {changedFields.length === 0
                ? notes.trim()
                  ? 'Note only'
                  : 'No changes made yet'
                : `${changedFields.length} field${changedFields.length === 1 ? '' : 's'} modified`}
            </div>
            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.modalCancelBtn}
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.modalSubmitBtn}
                disabled={isSubmitting || !hasChanges}
              >
                {isSubmitting
                  ? 'Sending...'
                  : changedFields.length > 0
                  ? `Send ${changedFields.length} Edit${changedFields.length === 1 ? '' : 's'}`
                  : 'Send Edit'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}