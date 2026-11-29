import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeContactText,
  parseContactWithLinks,
  parseTextWithLinks,
} from './linkify';

describe('linkify Contact and URL text', () => {
  it('normalizes empty and x placeholder values', () => {
    assert.equal(normalizeContactText(''), '');
    assert.equal(normalizeContactText('   '), '');
    assert.equal(normalizeContactText('x'), '');
    assert.equal(normalizeContactText('X'), '');
    assert.equal(normalizeContactText('  info@venue.com  '), 'info@venue.com');
  });

  it('links bare URLs, protocols, emails, query params, multi-part TLDs, curly quotes, and ignores non-URLs', () => {
    const mixed = parseTextWithLinks(
      '(See https://www.example.com/events?id=1, or maxlinebrewing.com.) Email info@venue.com at 7:30 p.m. e.g. $12.50.'
    );
    assert.deepEqual(mixed, [
      { type: 'text', text: '(See ' },
      {
        type: 'link',
        text: 'https://www.example.com/events?id=1',
        href: 'https://www.example.com/events?id=1',
      },
      { type: 'text', text: ', or ' },
      {
        type: 'link',
        text: 'maxlinebrewing.com',
        href: 'https://maxlinebrewing.com',
      },
      { type: 'text', text: '.) Email ' },
      {
        type: 'link',
        text: 'info@venue.com',
        href: 'mailto:info@venue.com',
      },
      { type: 'text', text: ' at 7:30 p.m. e.g. $12.50.' },
    ]);

    const extra = parseTextWithLinks(
      'Check “sub.example.com.co” and maxlinebrewing.com?tab=events.'
    );
    assert.deepEqual(extra, [
      { type: 'text', text: 'Check “' },
      {
        type: 'link',
        text: 'sub.example.com.co',
        href: 'https://sub.example.com.co',
      },
      { type: 'text', text: '” and ' },
      {
        type: 'link',
        text: 'maxlinebrewing.com?tab=events',
        href: 'https://maxlinebrewing.com?tab=events',
      },
      { type: 'text', text: '.' },
    ]);

    const wiki = parseTextWithLinks('Look at en.wikipedia.org/wiki/Pub_quiz_(game).');
    assert.deepEqual(wiki, [
      { type: 'text', text: 'Look at ' },
      {
        type: 'link',
        text: 'en.wikipedia.org/wiki/Pub_quiz_(game)',
        href: 'https://en.wikipedia.org/wiki/Pub_quiz_(game)',
      },
      { type: 'text', text: '.' },
    ]);

    const unsafe = parseTextWithLinks('Try javascript:alert(1) or javascript:evil.com');
    assert.deepEqual(unsafe, [
      { type: 'text', text: 'Try javascript:alert(1) or javascript:evil.com' },
    ]);
  });

  it('links emails, short-form contact URLs across TLDs, phone numbers, and mixed contact strings safely', () => {
    assert.deepEqual(parseContactWithLinks('x'), []);
    assert.deepEqual(parseContactWithLinks('mailto:hello@venue.com'), [
      { type: 'link', text: 'hello@venue.com', href: 'mailto:hello@venue.com' },
    ]);
    assert.deepEqual(parseContactWithLinks('venue.com/contact?ref=1'), [
      { type: 'link', text: 'venue.com/contact?ref=1', href: 'https://venue.com/contact?ref=1' },
    ]);
    assert.deepEqual(parseContactWithLinks('lu.ma'), [
      { type: 'link', text: 'lu.ma', href: 'https://lu.ma' },
    ]);
    assert.deepEqual(parseContactWithLinks('someclub.photography'), [
      { type: 'link', text: 'someclub.photography', href: 'https://someclub.photography' },
    ]);
    assert.deepEqual(parseContactWithLinks('wa.me/573001234567'), [
      { type: 'link', text: 'wa.me/573001234567', href: 'https://wa.me/573001234567' },
    ]);
    assert.deepEqual(parseContactWithLinks('tel:+1-970-555-1234'), [
      { type: 'link', text: '+1-970-555-1234', href: 'tel:+19705551234' },
    ]);
    assert.deepEqual(
      parseContactWithLinks('WhatsApp +57 300 123 4567 or info@venue.com'),
      [
        { type: 'text', text: 'WhatsApp ' },
        { type: 'link', text: '+57 300 123 4567', href: 'tel:+573001234567' },
        { type: 'text', text: ' or ' },
        { type: 'link', text: 'info@venue.com', href: 'mailto:info@venue.com' },
      ]
    );
    assert.deepEqual(parseContactWithLinks('(970) 555-1234'), [
      { type: 'link', text: '(970) 555-1234', href: 'tel:9705551234' },
    ]);
    assert.deepEqual(parseContactWithLinks('https://wa.me/573001234567'), [
      { type: 'link', text: 'https://wa.me/573001234567', href: 'https://wa.me/573001234567' },
    ]);
    assert.deepEqual(parseContactWithLinks('DM @club on Instagram'), [
      { type: 'text', text: 'DM @club on Instagram' },
    ]);
    assert.deepEqual(parseContactWithLinks('Updated 2026-01-15'), [
      { type: 'text', text: 'Updated 2026-01-15' },
    ]);
  });
});