'use client';
import type { FormStatus } from '../lib/submit-form';
import styles from './FormHelpers.module.css';

export function HoneypotField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className={styles.hpField} aria-hidden="true">
      <label htmlFor={id}>Leave this blank</label>
      <input
        id={id}
        name="contact_ref"
        type="text"
        tabIndex={-1}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function FormStatusAlert({
  status,
  spaced = false,
}: {
  status: FormStatus | null;
  spaced?: boolean;
}) {
  if (!status) return null;
  return (
    <div
      className={`${styles.statusAlert} ${spaced ? styles.statusSpaced : ''} ${
        status.success ? styles.statusSuccess : styles.statusError
      }`}
      role="status"
    >
      {status.message}
    </div>
  );
}