import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getEventSlug, resolveEventBySlug, slugifyText } from './slug-utils';
import { makeEvent } from './test-fixtures';

describe('slug generation and event resolution', () => {
  it('strips accents, emojis, punctuation, and formats clean slugs', () => {
    assert.equal(slugifyText("Café & Español! 🎉 Game's Nite"), 'cafe-espanol-games-nite');
    assert.equal(
      getEventSlug(makeEvent({ id: '14', title: 'Verb & Vibe Game Nite' })),
      'verb-vibe-game-nite-14'
    );
    assert.equal(
      getEventSlug(makeEvent({ id: '', title: 'Café Revolución Meetup' })),
      'cafe-revolucion-meetup'
    );
    assert.equal(getEventSlug(makeEvent({ id: '9', title: '🎉✨' })), 'event-9');
  });

  it('resolves exact, renamed-title ID, bare ID, missing-ID fallback, split IDs, and rejects deleted IDs', () => {
    const events = [
      makeEvent({ id: '14', title: 'Verb & Vibe Game Nite' }),
      makeEvent({ id: '', title: 'Open Air Sketching' }),
      makeEvent({ id: 'FOCO0024-mon', title: 'Weekly Karaoke Night', dayOfWeek: 'Mon' }),
      makeEvent({ id: 'FOCO0024-wed', title: 'Weekly Karaoke Night', dayOfWeek: 'Wed' }),
    ];
    const exact = resolveEventBySlug(events, 'verb-vibe-game-nite-14');
    assert.ok(exact);
    assert.equal(exact.event.id, '14');
    assert.equal(exact.isCanonical, true);

    const renamed = resolveEventBySlug(events, 'old-title-here-14');
    assert.ok(renamed);
    assert.equal(renamed.event.id, '14');
    assert.equal(renamed.canonicalSlug, 'verb-vibe-game-nite-14');
    assert.equal(renamed.isCanonical, false);

    const bareId = resolveEventBySlug(events, '14');
    assert.ok(bareId);
    assert.equal(bareId.event.id, '14');
    assert.equal(bareId.isCanonical, false);

    const splitWed = resolveEventBySlug(events, 'weekly-karaoke-night-foco0024-wed');
    assert.ok(splitWed);
    assert.equal(splitWed.event.id, 'FOCO0024-wed');
    assert.equal(splitWed.isCanonical, true);

    const legacyUnsplit = resolveEventBySlug(events, 'weekly-karaoke-night-foco0024');
    assert.ok(legacyUnsplit);
    assert.equal(legacyUnsplit.event.id, 'FOCO0024-mon');
    assert.equal(legacyUnsplit.canonicalSlug, 'weekly-karaoke-night-foco0024-mon');
    assert.equal(legacyUnsplit.isCanonical, false);

    const missingId = resolveEventBySlug(events, 'open-air-sketching');
    assert.ok(missingId);
    assert.equal(missingId.event.title, 'Open Air Sketching');
    assert.equal(missingId.isCanonical, true);

    const deletedId = resolveEventBySlug(events, 'verb-vibe-game-nite-999');
    assert.equal(deletedId, null);
  });
});