'use client';
import type { ReactNode } from 'react';
import styles from './SuggestEditModal.module.css';

export interface EditFormValues {
  title: string;
  age: string;
  organization: string;
  organizerUrl: string;
  venue: string;
  venueUrl: string;
  location: string;
  area: string;
  map: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  frequency: string;
  frequencyNotes: string;
  price: string;
  preRegistration: string;
  registrationUrl: string;
}

export const FIELD_LABELS: Record<keyof EditFormValues, string> = {
  title: 'Event Title',
  age: 'Age',
  organization: 'Organizer / Host',
  organizerUrl: 'Organizer URL',
  venue: 'Venue',
  venueUrl: 'Venue URL',
  location: 'Address / Location',
  area: 'Neighborhood / Area',
  map: 'Google Maps Link',
  dayOfWeek: 'Day of Week',
  startTime: 'Start Time',
  endTime: 'End Time',
  frequency: 'Frequency',
  frequencyNotes: 'Frequency Notes',
  price: 'Price',
  preRegistration: 'Pre-Registration',
  registrationUrl: 'Registration URL',
};

function EditSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.section}>
      <div className={styles.sectionHeader}>
        <span className={styles.sectionTitle}>{title}</span>
        <div className={styles.sectionLine} aria-hidden="true" />
      </div>
      {children}
    </div>
  );
}

function EditField({
  id,
  label,
  value,
  changed,
  placeholder,
  maxLength = 300,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  changed: boolean;
  placeholder?: string;
  maxLength?: number;
  onChange: (val: string) => void;
}) {
  return (
    <div className={styles.field}>
      <div className={styles.fieldHeader}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        {changed && <span className={styles.changedBadge}>Edited</span>}
      </div>
      <input
        id={id}
        type="text"
        maxLength={maxLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${styles.input} ${changed ? styles.inputChanged : ''}`}
      />
    </div>
  );
}

export default function SuggestEditFields({
  values,
  isFieldChanged,
  onChange,
  notes,
  onNotesChange,
  email,
  onEmailChange,
}: {
  values: EditFormValues;
  isFieldChanged: (key: keyof EditFormValues) => boolean;
  onChange: (key: keyof EditFormValues, val: string) => void;
  notes: string;
  onNotesChange: (val: string) => void;
  email: string;
  onEmailChange: (val: string) => void;
}) {
  return (
    <>
      <EditSection title="Event Info">
        <div className={styles.gridRow}>
          <EditField
            id="edit-title"
            label="Event Title"
            value={values.title}
            changed={isFieldChanged('title')}
            onChange={(v) => onChange('title', v)}
          />
          <EditField
            id="edit-age"
            label="Age"
            value={values.age}
            changed={isFieldChanged('age')}
            placeholder="e.g. All ages, 18+, 21+"
            onChange={(v) => onChange('age', v)}
          />
        </div>
        <div className={styles.gridRow}>
          <EditField
            id="edit-org"
            label="Organizer / Host"
            value={values.organization}
            changed={isFieldChanged('organization')}
            onChange={(v) => onChange('organization', v)}
          />
          <EditField
            id="edit-org-url"
            label="Organizer URL"
            value={values.organizerUrl}
            changed={isFieldChanged('organizerUrl')}
            placeholder="Website or social profile"
            maxLength={500}
            onChange={(v) => onChange('organizerUrl', v)}
          />
        </div>
      </EditSection>

      <EditSection title="Venue & Location">
        <div className={styles.gridRow}>
          <EditField
            id="edit-venue"
            label="Venue"
            value={values.venue}
            changed={isFieldChanged('venue')}
            onChange={(v) => onChange('venue', v)}
          />
          <EditField
            id="edit-venue-url"
            label="Venue URL"
            value={values.venueUrl}
            changed={isFieldChanged('venueUrl')}
            placeholder="Website or social profile"
            maxLength={500}
            onChange={(v) => onChange('venueUrl', v)}
          />
        </div>
        <div className={styles.gridRow}>
          <EditField
            id="edit-area"
            label="Neighborhood / Area"
            value={values.area}
            changed={isFieldChanged('area')}
            onChange={(v) => onChange('area', v)}
          />
          <EditField
            id="edit-map"
            label="Google Maps Link"
            value={values.map}
            changed={isFieldChanged('map')}
            maxLength={500}
            onChange={(v) => onChange('map', v)}
          />
        </div>
        <EditField
          id="edit-location"
          label="Address / Full Location"
          value={values.location}
          changed={isFieldChanged('location')}
          onChange={(v) => onChange('location', v)}
        />
      </EditSection>

      <EditSection title="Time & Schedule">
        <div className={styles.gridRow3}>
          <EditField
            id="edit-day"
            label="Day of Week"
            value={values.dayOfWeek}
            changed={isFieldChanged('dayOfWeek')}
            onChange={(v) => onChange('dayOfWeek', v)}
          />
          <EditField
            id="edit-start"
            label="Start Time"
            value={values.startTime}
            changed={isFieldChanged('startTime')}
            onChange={(v) => onChange('startTime', v)}
          />
          <EditField
            id="edit-end"
            label="End Time"
            value={values.endTime}
            changed={isFieldChanged('endTime')}
            onChange={(v) => onChange('endTime', v)}
          />
        </div>
        <div className={styles.gridRow}>
          <EditField
            id="edit-freq"
            label="Frequency"
            value={values.frequency}
            changed={isFieldChanged('frequency')}
            onChange={(v) => onChange('frequency', v)}
          />
          <EditField
            id="edit-freq-notes"
            label="Frequency Notes"
            value={values.frequencyNotes}
            changed={isFieldChanged('frequencyNotes')}
            placeholder="e.g. Even weeks, May-Sep"
            onChange={(v) => onChange('frequencyNotes', v)}
          />
        </div>
      </EditSection>

      <EditSection title="Price & Registration">
        <div className={styles.gridRow}>
          <EditField
            id="edit-price"
            label="Price"
            value={values.price}
            changed={isFieldChanged('price')}
            onChange={(v) => onChange('price', v)}
          />
          <EditField
            id="edit-prereg"
            label="Pre-Registration / RSVP"
            value={values.preRegistration}
            changed={isFieldChanged('preRegistration')}
            onChange={(v) => onChange('preRegistration', v)}
          />
        </div>
        <EditField
          id="edit-reg-url"
          label="Registration URL"
          value={values.registrationUrl}
          changed={isFieldChanged('registrationUrl')}
          placeholder="Only if registration is required or recommended"
          maxLength={500}
          onChange={(v) => onChange('registrationUrl', v)}
        />
      </EditSection>

      <EditSection title="Notes & Submitter Info">
        <div className={styles.field}>
          <label htmlFor="edit-notes" className={styles.label}>
            What changed or needs updating? (optional)
          </label>
          <textarea
            id="edit-notes"
            maxLength={4000}
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Explain reason for changes or provide additional links..."
            className={styles.textarea}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="edit-email" className={styles.label}>
            Your Email (optional)
          </label>
          <input
            id="edit-email"
            type="email"
            maxLength={160}
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            placeholder="name@example.com"
            className={styles.input}
          />
        </div>
      </EditSection>
    </>
  );
}