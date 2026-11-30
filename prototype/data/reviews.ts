/**
 * What each way of bringing people in brought (C-008 to C-010), counted from the list: her beta
 * file, her Stripe customers and the people who signed up in her app. The review before an import
 * and the counts after it read these, so they match the people themselves. Made up, never real.
 */
import type { Review } from './people.ts';
import { consentOf, countsOf, from, paying } from './roster.ts';

const csv = from('spreadsheet');
const csvEmail = countsOf(csv, 'email');

/** Her beta file: two people were in it twice, and two rows had no email address. */
export const csvReview: Review = {
  rows: csv.length + 4,
  people: csv.length,
  merged: 2,
  unusable: [
    { row: 17, reason: 'noEmail' },
    { row: 203, reason: 'noEmail' },
  ],
  said: csvEmail.agreed,
  blank: csvEmail.unknown,
  textAgreed: countsOf(csv, 'text').agreed,
  counts: consentOf(csv),
};

/**
 * An older export of the same beta list, with columns we can't match on our own and no column
 * about email: the same people, some rows unreadable, and nobody has said yes in it.
 */
export const oldListReview: Review = {
  rows: csv.length + 2 + 5,
  people: csv.length,
  merged: 2,
  unusable: [
    { row: 9, reason: 'notAnEmail' },
    { row: 31, reason: 'noEmail' },
    { row: 58, reason: 'noEmail' },
    { row: 112, reason: 'notAnEmail' },
    { row: 240, reason: 'noEmail' },
  ],
  said: 0,
  blank: csv.length,
  textAgreed: 0,
};

/** Stripe customers with no email can't come in: they are named, as Stripe names them. */
export const stripeNoEmail = ['Kai Ventures LLC', 'R. Osei'];

const fromStripe = from('stripe');

/**
 * Her Stripe customers: most were already in her list (their records get Stripe's details), a few
 * are new, and two have no email. Stripe says nothing about email, so the new ones haven't answered.
 */
export const stripeReview: Review = {
  rows: paying().length + stripeNoEmail.length,
  people: fromStripe.length,
  merged: paying().length - fromStripe.length,
  unusable: stripeNoEmail.map((name, i) => ({ row: i + 1, reason: 'noEmail', name })),
  said: 0,
  blank: countsOf(fromStripe, 'email').unknown,
  textAgreed: 0,
  counts: consentOf(fromStripe),
};

const signups = from('events');

/** The people who signed up in her app since her workspace began: their signup said what they chose. */
export const signupsReview: Review = {
  rows: signups.length,
  people: signups.length,
  merged: 0,
  unusable: [],
  said: countsOf(signups, 'email').agreed,
  blank: countsOf(signups, 'email').unknown,
  textAgreed: countsOf(signups, 'text').agreed,
  counts: consentOf(signups),
};
