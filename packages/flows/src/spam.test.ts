// The spam rules (C-063): fixed, pure, and each one a signal the owner can fix. Made-up words only.
import { describe, expect, it } from 'vitest';
import { spamSignals } from './spam.ts';

const none = { subject: false, words: false, links: false };

describe('spam signals', () => {
  it('finds nothing in a plain email', () => {
    expect(spamSignals('Dark mode is here', 'Try it today. https://example.com/dark')).toEqual(
      none,
    );
    expect(spamSignals('', '')).toEqual(none);
  });

  it('hears shouting in the subject: a long word in capitals, or !!', () => {
    expect(spamSignals('NEWS for you', '').subject).toBe(true);
    expect(spamSignals('Dark mode is here!!', '').subject).toBe(true);
    expect(spamSignals('Dark mode is here!', '').subject).toBe(false);
    // Short words in capitals are fine, and so are numbers.
    expect(spamSignals('Our FAQ, now in the USA', '').subject).toBe(false);
    expect(spamSignals('Your 2026 plan', '').subject).toBe(false);
    // The words are not the subject: shouting in them is not this signal.
    expect(spamSignals('Hello', 'READ THIS NOW').subject).toBe(false);
  });

  it('finds the phrases inboxes dislike, in the subject or the words, in any case', () => {
    expect(spamSignals('Free money for you', '').words).toBe(true);
    expect(spamSignals('Hello', 'Please ACT NOW to keep it').words).toBe(true);
    expect(spamSignals('Hello', 'You are a winner').words).toBe(true);
    expect(spamSignals('Hello', 'This is 100% free for a month').words).toBe(true);
    // Only the whole phrase counts.
    expect(spamSignals('Hello', 'We reactivated the winners circle').words).toBe(false);
  });

  it('finds a link that goes through a shortener', () => {
    expect(spamSignals('Hi', 'Read https://bit.ly/abc123 now').links).toBe(true);
    expect(spamSignals('Hi', 'Read http://www.TinyURL.com/x and more').links).toBe(true);
    expect(spamSignals('Hi', 'Read https://t.co:443/x').links).toBe(true);
    expect(spamSignals('Hi', 'Read https://example.com/bit.ly').links).toBe(false);
    expect(spamSignals('Hi', 'Read https://not-bit.ly.example.com/x').links).toBe(false);
    expect(spamSignals('Hi', 'No links here, only bit.ly written as text').links).toBe(false);
  });

  it('says every signal it finds', () => {
    expect(spamSignals('FREE MONEY!!', 'Act now: https://goo.gl/x')).toEqual({
      subject: true,
      words: true,
      links: true,
    });
  });
});
