// The team's desk as sample data, shared by the showcases of the row, the views column, the desk
// and the person (look C, the chosen look). Sample people on example domains only.
// What people wrote is content: it is the scenes' data (design/showcase.ts) and shows as written in
// every language. The interface's words arrive through `t()`; counts and money through `Intl`.
import { formatMoney, formatNumber, type T } from '@buffcore/i18n';
import type { ConversationRowProps } from './ConversationRow.tsx';
import type { FacePerson } from './Face.tsx';
import type { RailGroup, RailMate } from './SideRail.tsx';

interface SamplePerson {
  name: string;
  first: string;
  initials: string;
  hue: number;
}

interface SampleConversation extends SamplePerson {
  /** What they are to the business, by its id (C-115): the word comes through `t()`. */
  kind?: string;
  subject: string;
  snippet: string;
}

export interface DeskSample {
  business: string;
  maya: SamplePerson;
  sam: SamplePerson;
  /** For me, newest first. */
  rows: readonly SampleConversation[];
}

export const DESK: DeskSample = {
  business: 'Lumen Notes',
  maya: { name: 'Maya Torres', first: 'Maya', initials: 'MT', hue: 32 },
  sam: { name: 'Sam Okafor', first: 'Sam', initials: 'SO', hue: 205 },
  rows: [
    {
      name: 'Priya Nair',
      kind: 'investor',
      first: 'Priya',
      initials: 'PN',
      hue: 280,
      subject: 'Re: Lumen Notes, November update',
      snippet:
        'Great progress on retention. Two questions before Thursday: what drove the jump in weekly writers?',
    },
    {
      name: 'Dana Ortiz',
      kind: 'customer',
      first: 'Dana',
      initials: 'DO',
      hue: 150,
      subject: 'CSV export is missing my tags',
      snippet: 'Thanks Sam, that worked for the notes, but the tags column is still empty.',
    },
    {
      name: 'Omar Haddad',
      kind: 'partner',
      first: 'Omar',
      initials: 'OH',
      hue: 15,
      subject: 'Pilot in March?',
      snippet: '"@Maya can you join the call? They asked for the March pilot."',
    },
    {
      name: 'Wen Zhao',
      kind: 'supplier',
      first: 'Wen',
      initials: 'WZ',
      hue: 95,
      subject: 'Contractor agreement, final',
      snippet: 'Attached is the final version with your two changes. Sign whenever you are ready.',
    },
    {
      name: 'Lena Haugen',
      kind: 'new',
      first: 'Lena',
      initials: 'LH',
      hue: 340,
      subject: 'Portfolio and availability',
      snippet: 'You asked to be reminded today.',
    },
    {
      name: 'Tomas Rivera',
      kind: 'customer',
      first: 'Tomas',
      initials: 'TR',
      hue: 190,
      subject: 'Team plan for 8 people?',
      snippet: 'We are a small studio and love it. Is there a price for 8 seats, billed yearly?',
    },
    {
      name: 'Marcus Bell',
      kind: 'press',
      first: 'Marcus',
      initials: 'MB',
      hue: 50,
      subject: 'Quick quote for a piece on note apps',
      snippet: 'Writing about small teams building calm tools. Would you have five minutes?',
    },
  ],
};

/** One of the team as a face. */
export const teamFace = ({ name, initials, hue }: SamplePerson): FacePerson => ({
  name,
  initials,
  hue,
  team: true,
});

/** Each row's time, who holds it, and its state, in the order of `DESK.rows`. */
const STATE = [
  ['time1', 'none', { unread: true, selected: true }],
  ['time2', 'sam', { unread: true, replying: true }],
  ['time3', 'sam', { unread: true, mention: true }],
  ['yesterday', 'maya', {}],
  ['monday', 'maya', { reminder: true }],
  ['monday', 'none', {}],
  ['sunday', 'none', {}],
] as const;

/** The conversations in For me, as rows: each with the hairline above it but the first. */
export function deskRows(t: T, d: DeskSample, density: 'desk' | 'phone' = 'desk') {
  return d.rows.map(({ first: _, kind, ...row }, i): ConversationRowProps => {
    const [time, holder, flags] = STATE[i] ?? STATE[6];
    const prev = STATE[i - 1]?.[2];
    return {
      ...row,
      kind: kind ? t(`app.kind.${kind}`) : undefined,
      time: t(`design.desk.${time}`),
      holder: holder === 'none' ? undefined : teamFace(d[holder]),
      replying: 'replying' in flags ? t('design.desk.replying', { name: d.sam.first }) : undefined,
      // Why it is here, with its glyph, as look C draws it: a mention, a reminder (SYS-17).
      ...('mention' in flags
        ? { lead: t('app.inbox.row.mention', { name: d.sam.first }), leadGlyph: '@' as const }
        : {}),
      ...('reminder' in flags
        ? {
            lead: t('app.inbox.row.noReply', { day: t('design.desk.monday') }),
            leadGlyph: 'bell' as const,
          }
        : {}),
      unread: 'unread' in flags,
      selected: 'selected' in flags,
      divider: i > 0 && !(prev && 'selected' in prev),
      density,
    };
  });
}

/** The views column's groups: the views, the addresses and the folders. */
export function deskGroups(t: T, d: DeskSample, locale: string): RailGroup[] {
  const n = (count: number) => formatNumber(locale, count);
  const w = (key: string) => t(`design.desk.${key}`);
  return [
    {
      key: 'views',
      items: [
        { key: 'for-me', icon: 'user', label: w('forMe'), count: n(4) },
        { key: 'shared', icon: 'users', label: w('shared'), count: n(6) },
        { key: 'everything', icon: 'layers', label: w('everything') },
      ],
    },
    {
      key: 'addresses',
      head: w('addresses'),
      items: [
        { key: 'maya', face: teamFace(d.maya), label: w('mayaAt'), count: n(2) },
        { key: 'sam', face: teamFace(d.sam), label: w('samAt') },
        { key: 'hello', icon: 'mail', label: w('helloAt'), count: n(4) },
        { key: 'support', icon: 'mail', label: w('supportAt'), count: n(2) },
      ],
    },
    {
      key: 'folders',
      items: [
        { key: 'sent', icon: 'arrow-up-right', label: w('sent') },
        { key: 'drafts', icon: 'file-text', label: w('drafts'), count: n(1) },
        { key: 'snoozed', icon: 'clock', label: w('snoozed'), count: n(2) },
        { key: 'done', icon: 'check', label: w('done') },
        { key: 'spam', icon: 'circle-alert', label: w('spam') },
      ],
    },
  ];
}

/** The team at the foot of the views column: Maya is you, Sam is replying to Dana. */
export function deskMates(t: T, d: DeskSample): RailMate[] {
  const dana = d.rows[1]?.first ?? '';
  return [
    {
      key: 'maya',
      ...teamFace(d.maya),
      name: d.maya.first,
      presence: true,
      status: t('design.desk.you'),
    },
    {
      key: 'sam',
      ...teamFace(d.sam),
      name: d.sam.first,
      presence: true,
      replying: true,
      status: t('design.desk.replyingTo', { name: dana }),
    },
  ];
}

/** The balance at the foot, in dollars. */
export const deskBalance = (locale: string) => formatMoney(locale, 1840, 'USD');
