/**
 * BuffApe's own workspace (C-087), as its seed makes it: customer zero's shape on Reach, its lines
 * on two domains and a team of four. Made up: never BuffApe's real addresses, people or accounts
 * (which of those it uses is the founder's question). `ape prototype data` reads it.
 */
import type { Hours, Purpose } from './lines.ts';
import type { Member } from './team.ts';

/** The workspace: its name, and the part before the @ of Reach's shared address it starts on. */
export const bxWorkspace = {
  id: '01928c6e-7000-7000-8000-0000000000b1',
  name: 'BuffApe',
  shared: 'buffape',
};

/** BuffApe's site, as its owner pasted it, and when its first email went. */
export const bxSite = { url: 'https://buffape.example', firstEmailAt: '2026-11-20T15:10:00Z' };

/** What the AI understood from the site (C-002). */
export const bxProfile = {
  id: '01928c6e-7000-7000-8000-0000000000b2',
  businessName: 'BuffApe',
  line: 'Reach: a small team’s own email, with the AI in the middle.',
  tone: 'Warm and plain',
  questions: ['Is the app free?', 'Can my co-founder answer for me?'],
  source: 'website' as const,
  edited: false,
};

/**
 * Its two domains: the company's, and its product's, where Reach's founders hear from it. Each
 * keeps the email service its records came from (`channels_domain`'s service, C-139): our cloud's.
 */
export const bxDomains = [
  { id: 'bx-company', name: 'buffape.example', service: 'ses' },
  { id: 'bx-product', name: 'buffapereach.example', service: 'ses' },
] as const;
export type BxDomainId = (typeof bxDomains)[number]['id'];

/** The domain a record can break on in the prototype: its product's (`page.domain` is this one). */
export const bxProduct = bxDomains[1];

/** One team: the owner, the support and the sales teammates, and an advisor who watches. */
export const bxTeam: readonly Member[] = [
  { id: 'bx-dalia', name: 'Dalia Vale', email: 'dalia.vale@example.com', role: 'owner' },
  { id: 'bx-nia', name: 'Nia Bell', email: 'nia.bell@example.com', role: 'teammate' },
  { id: 'bx-marco', name: 'Marco Silva', email: 'marco.silva@example.com', role: 'teammate' },
  { id: 'bx-helen', name: 'Helen Ruiz', email: 'helen.ruiz@example.com', role: 'watcher' },
];

/**
 * Each one's face hue as the app draws it (`hueOfMember`: an owner's is the owner's warm orange,
 * anyone else's comes from the name), so a scene and the store agree; a test holds them to it.
 */
export const bxHues: Readonly<Record<string, number>> = {
  'bx-dalia': 32,
  'bx-nia': 125,
  'bx-marco': 51,
  'bx-helen': 260,
};

export interface BxLine {
  id: string;
  /** The part before the @. */
  local: string;
  domain: BxDomainId;
  purpose: Purpose;
  hours: Hours;
  /** Used for login codes: only the owner of the workspace sees the codes it receives. */
  loginCodes?: boolean;
  /** One member's own address, by member id; left out, the team's. */
  owner?: string;
  /** The name a shared address signs with when it signs as itself (C-113). */
  signs?: string;
}

const any: Hours = { kind: 'any' };

/**
 * Its lines, email only: the team's shared addresses first, then each sender's own. A watcher never
 * sends, so the advisor has none.
 */
export const bxLines: readonly BxLine[] = [
  {
    id: 'bx-hello',
    local: 'hello',
    domain: 'bx-product',
    purpose: 'sales',
    hours: any,
    signs: 'BuffApe',
  },
  {
    id: 'bx-support',
    local: 'support',
    domain: 'bx-product',
    purpose: 'support',
    hours: { kind: 'weekdays', from: '09:00', to: '17:00' },
    signs: 'BuffApe Support',
  },
  {
    id: 'bx-sales',
    local: 'sales',
    domain: 'bx-company',
    purpose: 'sales',
    hours: any,
    signs: 'BuffApe',
  },
  {
    id: 'bx-signup',
    local: 'signup',
    domain: 'bx-company',
    purpose: 'signups',
    hours: any,
    loginCodes: true,
    signs: 'BuffApe',
  },
  {
    id: 'bx-dalia',
    local: 'dalia',
    domain: 'bx-company',
    purpose: 'own',
    hours: any,
    owner: 'bx-dalia',
  },
  { id: 'bx-nia', local: 'nia', domain: 'bx-company', purpose: 'own', hours: any, owner: 'bx-nia' },
  {
    id: 'bx-marco',
    local: 'marco',
    domain: 'bx-company',
    purpose: 'own',
    hours: any,
    owner: 'bx-marco',
  },
];

/** The one more address "Add an address" offers on the company's domain: news@, for updates. */
export const bxAddable: readonly BxLine[] = [
  {
    id: 'bx-news',
    local: 'news',
    domain: 'bx-company',
    purpose: 'sales',
    hours: any,
    signs: 'BuffApe',
  },
];
