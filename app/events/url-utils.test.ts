import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ensureExternalUrl } from './url-utils';

describe('ensureExternalUrl protocol hardening', () => {
  it('blocks dangerous, obfuscated, and unsupported schemes while preserving valid URLs and Google Maps query hashes', () => {
    assert.equal(ensureExternalUrl('javascript:alert(1)'), '');
    assert.equal(ensureExternalUrl('java\tscript:alert(1)'), '');
    assert.equal(ensureExternalUrl('\u0000javascript:alert(1)'), '');
    assert.equal(ensureExternalUrl('data:text/html,<script>alert(1)</script>'), '');
    assert.equal(ensureExternalUrl('vbscript:msgbox(1)'), '');
    assert.equal(ensureExternalUrl('file:///etc/passwd'), '');
    assert.equal(ensureExternalUrl('ftp://example.com/file'), '');
    assert.equal(ensureExternalUrl('http:evil.com'), '');
    assert.equal(ensureExternalUrl('///evil.com'), '');
    assert.equal(ensureExternalUrl('TBD'), '');

    assert.equal(ensureExternalUrl('maxlinebrewing.com/events?tab=1'), 'https://maxlinebrewing.com/events?tab=1');
    assert.equal(ensureExternalUrl('example.com:8080/events'), 'https://example.com:8080/events');
    assert.equal(ensureExternalUrl('//example.com/events?img_index=3'), 'https://example.com/events?img_index=3');
    assert.equal(ensureExternalUrl('https://example.com/path'), 'https://example.com/path');
    assert.equal(ensureExternalUrl('blooddancecompany.com/#calendario'), 'https://blooddancecompany.com/#calendario');
    assert.equal(
      ensureExternalUrl('maps.google.com/?q=I.E.+Marco+Fidel+Suarez+Sede+Cuarta+Brigada%2C+Cra+70+#49-70%2C+Medellin'),
      'https://www.google.com/maps/search/?api=1&query=I.E.+Marco+Fidel+Suarez+Sede+Cuarta+Brigada%2C+Cra+70+%2349-70%2C+Medellin'
    );
    // Legacy maps.google.com links must deep-link to the pin on Android,
    // with or without scheme/www, preserving the query encoding.
    assert.equal(
      ensureExternalUrl('maps.google.com/?q=Mutiny+Information+Cafe%2C+2+S+Broadway%2C+Denver%2C+CO'),
      'https://www.google.com/maps/search/?api=1&query=Mutiny+Information+Cafe%2C+2+S+Broadway%2C+Denver%2C+CO'
    );
    assert.equal(
      ensureExternalUrl('https://maps.google.com/?q=Mutiny+Information+Cafe%2C+Denver'),
      'https://www.google.com/maps/search/?api=1&query=Mutiny+Information+Cafe%2C+Denver'
    );
    assert.equal(
      ensureExternalUrl('http://www.maps.google.com/maps?q=Mutiny+Information+Cafe%2C+Denver'),
      'https://www.google.com/maps/search/?api=1&query=Mutiny+Information+Cafe%2C+Denver'
    );
    // Already-official Maps URLs pass through unchanged.
    assert.equal(
      ensureExternalUrl('google.com/maps/search/?api=1&query=Casa+Kiwi%2C+Medellin'),
      'https://google.com/maps/search/?api=1&query=Casa+Kiwi%2C+Medellin'
    );
    assert.equal(ensureExternalUrl('mailto:info@venue.com'), 'mailto:info@venue.com');
    assert.equal(ensureExternalUrl('tel:+19705551234'), 'tel:+19705551234');
  });
});