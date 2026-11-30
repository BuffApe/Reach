/** Maya's sample data: made up, never a real person. `ape prototype data` reads it. */
export const maya = {
  id: '01928c6e-7000-7000-8000-000000000001',
  name: 'Maya Torres',
  firstName: 'Maya',
  /** Her face's hue on the color wheel: warm orange, as in look C. */
  hue: 32,
  email: 'maya@example.com',
  code: '482913',
};

/** Her workspace: the business Reach made for her when she signed in (C-001). */
export const workspace = {
  id: '01928c6e-7000-7000-8000-000000000010',
  name: 'Lumen Notes',
  language: 'en',
  timeZone: 'America/New_York',
};

/** Her product's website, as she pastes it. */
export const site = {
  url: 'https://lumennotes.example',
  unreadableUrl: 'https://unreadable.example',
};

/** What the AI understood from the site (C-002); `source` is where it came from. */
export const siteProfile = {
  id: '01928c6e-7000-7000-8000-000000000020',
  businessName: 'Lumen Notes',
  line: 'Notes that sort themselves, so you find things by asking.',
  tone: 'Friendly and plain',
  questions: ['Does it work offline?', 'Can I export my notes?', 'How much does it cost?'],
  source: 'website' as const,
  edited: false,
};

/** The three questions, answered, for a site that can't be read or no site at all. */
export const answers = {
  name: 'Lumen Notes',
  what: 'A notes app that sorts itself.',
  who: 'People who keep too many notes.',
  voice: 'Friendly and plain',
};

/** The welcome email, sent to herself (C-004). */
export const firstEmail = {
  id: '01928c6e-7000-7000-8000-000000000030',
  sentAt: '2026-11-14T14:02:00Z',
  /** First sends to your own address need no balance (Q1). */
  costCents: 0,
  freeSendsLeft: 5,
};

/** The prepaid balance a new workspace starts with: $2.00 (Q1). */
export const starterBalanceCents = 200;

/** What reading her site draws from that credit: a flat 1¢ per read (C-002), covered by it (Q1). */
export const siteReadCostCents = 1;
