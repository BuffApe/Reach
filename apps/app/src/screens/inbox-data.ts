/**
 * The inbox's data (C-020): the workspace's members, and the places (views, one for each address,
 * Snoozed and Done) with how many each holds, read from `conversations` and `channels`. Mail to one
 * of her own addresses and the shared ones are not told apart yet (C-073): every address shows the
 * mail glyph, and Shared is what nobody holds.
 */
import { useMe, useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { listRights } from '@buffcore/contracts/identity';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { listLines } from 'channels-extension/contract';
import { list, listDrafts } from '../../../../packages/conversations/src/contract.ts';
import type { View } from '../../../../packages/conversations/src/vocabulary.ts';
import type { InboxMate, InboxPlace } from './inbox-types.ts';
import { countOf } from './inbox-words.ts';
import type { Load } from './PageFrame.tsx';
import type { ThreadRole } from './ThreadLines.tsx';
import { roleOf } from './team-data.ts';
import { useWorkspace } from './use-workspace.ts';

/** One conversation as `conversations` lists it. */
export type Listed = RouteOutput<typeof list>['items'][number];

/** The most one read gives; a place that has more says "100+". */
export const PAGE = 100;

/** A member of the workspace, as the inbox names them. */
export interface Member {
  id: string;
  name: string;
  first: string;
  role: ThreadRole;
}

/** The workspace's members, the one looking, and the role they hold here. */
export function useMembers(enabled = true): {
  members: Member[];
  me: Member;
  load: Load;
  retry: () => void;
} {
  const { api } = useShell();
  const t = useT();
  const me = useMe();
  // The workspace open (C-126), and his role in it.
  const { accountId, role: mine } = useWorkspace();
  const rights = useRoute(
    api,
    listRights,
    { params: { accountId } },
    { enabled: enabled && Boolean(accountId) },
  );
  const named = (id: string, name: string | undefined, role: ThreadRole): Member => {
    const full = id === me.user.id ? me.user.name : (name ?? t('app.team.someone'));
    return { id, name: full, first: full.split(' ')[0] ?? full, role };
  };
  const members = (rights.data?.people ?? []).map((p) => named(p.userId, p.name, roleOf(p.role)));
  return {
    members,
    me: members.find((m) => m.id === me.user.id) ?? named(me.user.id, me.user.name, mine),
    load: rights.isError ? 'error' : rights.isPending ? 'loading' : 'ready',
    retry: () => void rights.refetch(),
  };
}

/** The team at the foot of the views column: them, then the others. */
export const teamOf = (members: readonly Member[], me: Member): InboxMate[] =>
  [...members.filter((m) => m.id === me.id), ...members.filter((m) => m.id !== me.id)].map((m) => ({
    key: m.id,
    name: m.name,
    first: m.first,
    team: true,
    you: m.id === me.id,
  }));

/** What one place asks of `conversations`: a view, and an address's own line. */
export function queryOf(key: string): { view: View; lineId?: string } {
  switch (key) {
    case 'for-me':
      return { view: 'mine' };
    case 'shared':
      return { view: 'unassigned' };
    case 'everything':
      return { view: 'open' };
    case 'snoozed':
    case 'done':
    case 'spam':
      return { view: key };
    // Drafts and Sent are not views of conversations (they are read by their own routes).
    case 'drafts':
    case 'sent':
      return { view: 'all' };
    default:
      return { view: 'open', lineId: key };
  }
}

/**
 * Every place with its count: the three views, an address for each line, Snoozed and Done. The
 * counts come from the open and the snoozed conversations, a hundred at most each. Nothing is asked
 * until `enabled` (the rail asks only while the Inbox is open).
 */
export function useInboxPlaces(enabled = true) {
  const { api } = useShell();
  const { locale } = useLocale();
  const { members, me, ...who } = useMembers();
  const open = useRoute(api, list, { query: { view: 'open', limit: PAGE } }, { enabled });
  const snoozed = useRoute(api, list, { query: { view: 'snoozed', limit: PAGE } }, { enabled });
  const spam = useRoute(api, list, { query: { view: 'spam', limit: PAGE } }, { enabled });
  const drafts = useRoute(api, listDrafts, { query: { limit: PAGE } }, { enabled });
  const lines = useRoute(api, listLines, { query: { limit: PAGE } }, { enabled });
  const awake = open.data?.items ?? [];
  const n = (rows: readonly unknown[], more = false) => countOf(locale, rows.length, more);
  const more = Boolean(open.data?.nextCursor);
  const places: InboxPlace[] = [
    {
      key: 'for-me',
      group: 'views',
      // What she holds, and what a teammate's note named her in (C-114).
      count: n(
        awake.filter((x) => x.holder?.memberId === me.id || x.mention),
        more,
      ),
    },
    {
      key: 'shared',
      group: 'views',
      count: n(
        awake.filter((x) => !x.holder),
        more,
      ),
    },
    { key: 'everything', group: 'views', count: n(awake, more) },
    ...(lines.data?.items ?? []).map((line) => ({
      key: line.id,
      group: 'addresses' as const,
      address: `${line.address.split('@')[0]}@`,
      count: n(
        awake.filter((x) => x.lineId === line.id),
        more,
      ),
    })),
    // What she wrote (C-111): Sent has no count, Drafts shows how many are waiting.
    { key: 'sent', group: 'folders' },
    {
      key: 'drafts',
      group: 'folders',
      count: n(drafts.data?.items ?? [], Boolean(drafts.data?.nextCursor)),
    },
    {
      key: 'snoozed',
      group: 'folders',
      count: n(snoozed.data?.items ?? [], Boolean(snoozed.data?.nextCursor)),
    },
    { key: 'done', group: 'folders' },
    {
      key: 'spam',
      group: 'folders',
      count: n(spam.data?.items ?? [], Boolean(spam.data?.nextCursor)),
    },
  ];
  const failed = open.isError || snoozed.isError || lines.isError || who.load === 'error';
  const waiting = open.isPending || lines.isPending;
  return {
    places,
    team: teamOf(members, me),
    members,
    me,
    empty: !waiting && !failed && awake.length === 0 && (snoozed.data?.items.length ?? 0) === 0,
    load: (failed ? 'error' : waiting ? 'loading' : 'ready') as Load,
    onRetry: () => {
      void open.refetch();
      void snoozed.refetch();
      void spam.refetch();
      void drafts.refetch();
      void lines.refetch();
      who.retry();
    },
  };
}
