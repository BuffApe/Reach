/**
 * C-124's sample data: Sam opening Maya's invitation. The code we email him, the other address he
 * may be signed in with, and the workspace of his own he may already have. Made up, never real.
 */

/** The six-digit code emailed to the invited address. */
export const JOIN_CODE = '730514';

/** Someone else signed in on the phone Sam opens it on, for "the invitation is for another email". */
export const otherEmail = 'ada.mensah@example.com';

/** The Reach workspace Sam already has of his own, kept when he joins hers. */
export const ownWorkspace = { id: 'workspace-okafor', name: 'Okafor Studio' };

/**
 * What his own sign-up read from his site, weeks before Maya's invitation (C-126): Okafor Studio's
 * Home and More, with his first email sent and nobody in yet.
 */
export const ownProfile = {
  businessName: ownWorkspace.name,
  line: 'Brand and web design for small shops.',
  tone: 'Warm and direct',
  questions: ['How long does a site take?', 'Do you design logos too?'],
  source: 'website' as const,
  edited: false,
};

/** His site, and when his own welcome email went. */
export const ownSite = {
  url: 'https://okaforstudio.example',
  firstEmailAt: '2026-10-30T15:10:00Z',
};
