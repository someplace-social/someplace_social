'use client';
import { useState } from 'react';
import { FormStatusAlert, HoneypotField } from '../../components/FormHelpers';
import { submitForm, type FormStatus } from '../../lib/submit-form';
import styles from '../Contact.module.css';

interface ContactMessageFormProps {
  cityName?: string;
}

export default function ContactMessageForm({ cityName }: ContactMessageFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [hp, setHp] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<FormStatus | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    const messageLines = [
      cityName ? `City Page: ${cityName}` : null,
      `Name: ${name}`,
      `Email Address: ${email}`,
      'Message:',
      message,
    ].filter((line): line is string => line !== null);

    const result = await submitForm({
      formType: cityName ? `Question / Message (${cityName})` : 'Question / Message',
      message: messageLines.join('\n'),
      hp,
      successMessage:
        'Thank you! Your message has been sent. We will get back to you soon.',
      fallbackError: 'Failed to send message. Please try again.',
    });
    setStatus(result);
    if (result.success) {
      setName('');
      setEmail('');
      setMessage('');
      setHp('');
    }
    setLoading(false);
  };

  return (
    <form
      id="panel-question"
      role="tabpanel"
      aria-labelledby="tab-question"
      onSubmit={handleSubmit}
    >
      <HoneypotField id="q-contact-ref" value={hp} onChange={setHp} />
      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Question? Comment? Suggestion?</legend>
        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor="q-name" className={styles.label}>
              Name *
            </label>
            <input
              id="q-name"
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. John Doe"
              className={styles.input}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="q-email" className={styles.label}>
              Email *
            </label>
            <input
              id="q-email"
              type="email"
              required
              maxLength={160}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. john@doe.com"
              className={styles.input}
            />
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor="q-message" className={styles.label}>
            Message *
          </label>
          <textarea
            id="q-message"
            required
            maxLength={5000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Enter your message…"
            className={styles.textarea}
          />
        </div>
      </fieldset>
      <button type="submit" className={styles.submitBtn} disabled={loading}>
        {loading ? 'Sending message...' : 'Send Message'}
      </button>
      <FormStatusAlert status={status} spaced />
    </form>
  );
}