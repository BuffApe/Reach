/**
 * The sample files people come in from (C-008, C-009) and her domain (C-011): invented,
 * never real. Moved out of `people.ts` whole, so each file keeps one job.
 */
import type { Column } from './people.ts';

/** Her beta list, with two duplicates and two rows without an email. */
export const sheet = {
  file: 'beta-users.csv',
  columns: [
    { header: 'E-mail', sample: 'priya.nair@example.com', field: 'email' },
    { header: 'Full name', sample: 'Priya Nair', field: 'name' },
    { header: 'Mobile no.', sample: '+1 415 555 0114', field: 'phone' },
    { header: 'Joined', sample: '2026-10-03', field: 'none' },
    /** "yes", or blank: matched to email consent, so the review only asks about the blanks. */
    { header: 'Newsletter', sample: 'yes', field: 'consent' },
  ] as readonly Column[],
};

/** An older list whose columns we can't match on our own; its review is `oldListReview`. */
export const badSheet = {
  file: 'old-list.xlsx',
  columns: [
    { header: 'Contact', sample: 'Priya Nair <priya.nair@example.com>', field: 'none' },
    { header: 'Who', sample: 'Beta', field: 'none' },
    { header: 'When', sample: '2026-10-03', field: 'none' },
  ] as readonly Column[],
};

/**
 * Her own domain, and the one whose records show up late, then one is wrong, so the waiting branch
 * is playable. What to add comes from the email service (`domain-records.ts`, C-097).
 */
export const domain = {
  name: 'lumennotes.example',
  slowName: 'notyet.example',
};
