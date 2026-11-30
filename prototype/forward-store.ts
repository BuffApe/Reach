/**
 * Keep using Gmail or Outlook (C-099): the provider she chose, the mailbox it forwards from, Gmail's
 * confirmation caught at her Reach address, the test email, and the line kept. Nothing here holds a
 * password: forwarding is set in her mailbox. Pure like the rest.
 */
import { type Provider, providerOf } from './data/forward.ts';
import type { Screen } from './store.ts';

export interface Forward {
  provider: Provider | null;
  /** The address she forwards from, as she typed it. */
  from: string;
  /** Gmail's confirmation email reached her Reach address, so its code shows. */
  code: boolean;
  /** The test email she sent: back in Reach, or not back yet. */
  test: 'none' | 'arrived' | 'missing';
  /** Kept as a line: "Forwarded from maya@…". */
  kept: boolean;
}

export const noForward: Forward = {
  provider: null,
  from: '',
  code: false,
  test: 'none',
  kept: false,
};

export type ForwardAction =
  | { type: 'forward-provider'; provider: Provider | null }
  | { type: 'forward-from'; from: string }
  /** The world: the provider's confirmation email lands at her Reach address. */
  | { type: 'forward-confirmation' }
  | { type: 'forward-test' }
  | { type: 'forward-keep' };

/** Something that reads as an email address: what the test goes to and the line is named for. */
export const isMailbox = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

/**
 * The test goes to her mailbox and comes back through forwarding: it comes back unless Gmail is
 * still waiting for its code. Offline nothing is sent, and a line is kept only once the test is back.
 * A kept line stays the mailbox and provider that were tested: neither changes after.
 */
export function reduceForward(f: Forward, a: ForwardAction, offline: boolean): Forward {
  switch (a.type) {
    case 'forward-provider':
      return f.kept ? f : { ...noForward, provider: a.provider, from: f.from };
    case 'forward-from':
      return f.kept ? f : { ...f, from: a.from, test: 'none' };
    case 'forward-confirmation':
      return providerOf(f.provider)?.confirms ? { ...f, code: true } : f;
    case 'forward-test': {
      if (offline || !f.provider || !isMailbox(f.from)) return f;
      const waiting = providerOf(f.provider)?.confirms && !f.code;
      return { ...f, test: waiting ? 'missing' : 'arrived' };
    }
    case 'forward-keep':
      return f.test === 'arrived' && !offline ? { ...f, kept: true } : f;
  }
}

/** Keeping the line goes back to Lines, where its row now shows. */
export const forwardScreen = (a: ForwardAction, next: Forward): Screen | undefined =>
  a.type === 'forward-keep' && next.kept ? 'lines' : undefined;
