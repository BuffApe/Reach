import { useT } from '@buffcore/i18n/react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import {
  ConversationRow,
  type ConversationRowProps,
  type LeadGlyph,
  useFaceLane,
} from '../../../../design/components/ConversationRow.tsx';
import {
  SelectableList,
  type SelectableListProps,
  SelectionBar,
  selectionBarOf,
} from '../../../../design/components/SelectableList.tsx';
import type { InboxRow } from './inbox-types.ts';

export interface InboxRowsProps {
  /** Which view these are: its empty state says what lands there. */
  view: string;
  /** An address's view: its empty state names it. */
  address?: string;
  rows: readonly InboxRow[];
  /** The thread open beside the list: its row is selected. */
  open?: string;
  selected: readonly string[];
  /** The teammate "Hand to" hands to, by first name; left out for a watcher, who acts on nothing. */
  handTo?: string;
  density: 'desk' | 'phone';
  onOpen: (id: string) => void;
  onSelect: (ids: string[]) => void;
  onBulk: (action: InboxBulk, ids: string[]) => void;
}

/** What the chosen rows can have done at once: in Spam, only Not spam (C-112). */
export type InboxBulk = 'done' | 'hand' | 'snooze' | 'not-spam';

/** The views whose empty state has words of its own; an address says where its mail lands. */
const OWN_EMPTY = new Set([
  'for-me',
  'shared',
  'everything',
  'sent',
  'drafts',
  'snoozed',
  'done',
  'spam',
]);

/**
 * A view's conversations as rows a person can choose in bulk (C-020): on a phone a long press, on
 * a computer the face, which turns into its checkbox on hover (SYS-12). The chosen ones are done,
 * handed over or snoozed at once.
 */
export function InboxRows(p: InboxRowsProps) {
  return (
    <View style={styles.rows(p.density === 'desk')}>
      <SelectableList {...useListProps(p)} />
    </View>
  );
}

/** On a phone, the chosen rows' bar: docked in the screen's action bar, in thumb reach (INBOX-14). */
export function InboxBar(p: InboxRowsProps) {
  return <SelectionBar {...selectionBarOf(useListProps(p))} />;
}

/** The list's rows, the bulk actions this view allows, and its words. */
function useListProps(p: InboxRowsProps): SelectableListProps {
  const t = useT();
  const row = useRowProps();
  const lane = useFaceLane(p.density);
  const empty = OWN_EMPTY.has(p.view) ? p.view : 'address';
  const actions =
    !p.handTo || p.view === 'sent' || p.view === 'drafts'
      ? []
      : p.view === 'spam'
        ? [{ id: 'not-spam', label: t('app.mail.notSpam') }]
        : [
            { id: 'done', label: t('app.inbox.done') },
            { id: 'hand', label: t('app.inbox.handTo', { name: p.handTo }) },
            { id: 'snooze', label: t('app.inbox.snooze') },
          ];
  const desk = p.density === 'desk';
  const items = p.rows.map((r, i) => ({
    id: r.id,
    label: [r.name, r.subject].join('. '),
    content: (check: boolean) => (
      <ConversationRow
        {...row(r, p.density)}
        density={p.density}
        selected={desk && r.id === p.open}
        divider={i > 0 && p.rows[i - 1]?.id !== p.open}
        faceHidden={check}
      />
    ),
  }));
  return {
    items,
    selected: p.selected,
    onSelect: p.onSelect,
    onOpen: p.onOpen,
    // On a computer the face is the checkbox; a list nobody can act on has none (SYS-12).
    checks: desk && actions.length > 0 ? 'face' : undefined,
    faceLane: lane,
    barAt: desk ? 'top' : 'docked',
    actions,
    onAction: (id, ids) => p.onBulk(id as InboxBulk, ids),
    countLabel: (count) => t('app.inbox.selected', { count }),
    selectAllLabel: t('app.inbox.selectAll'),
    clearLabel: t('app.inbox.clear'),
    status: p.rows.length === 0 ? 'empty' : 'ready',
    emptyIcon: 'message-square-text',
    words: {
      loading: t('app.load.title'),
      loadingBody: t('app.load.body'),
      emptyTitle: t(`app.inbox.empty.${empty}.title`),
      emptyBody: t(`app.inbox.empty.${empty}.body`, { address: p.address ?? '' }),
      errorTitle: t('app.load.error.title'),
      errorBody: t('app.load.error.body'),
      retry: t('app.load.retry'),
    },
  };
}

/**
 * Why it is here, in the app's words, before what was written, with its glyph: a mention, a
 * reminder, a snooze, who sent it (Sent: her own sends say nothing, INBOX-04), or where a draft was
 * started and when it goes (Drafts).
 */
function leadOf(t: ReturnType<typeof useT>, r: InboxRow): [string, LeadGlyph?] | undefined {
  if (r.mention) return [t('app.inbox.row.mention', { name: r.mention.by }), '@'];
  if (r.noReplySince) return [t('app.inbox.row.noReply', { day: r.noReplySince }), 'bell'];
  if (r.backAt) return [t('app.inbox.row.back', { when: r.backAt }), 'clock'];
  if (r.product) return [t('app.person.recent.product', { template: r.product }), 'sprout'];
  if (r.sentBy && !(r.sentBy.you && !r.sentBy.as)) {
    const key = `app.inbox.row.sent${r.sentBy.you ? 'You' : 'By'}${r.sentBy.as ? 'As' : ''}`;
    return [t(key, { name: r.sentBy.name, as: r.sentBy.as ?? '' }), 'users'];
  }
  if (r.draft?.sendAt) return [t('app.inbox.row.goes', { when: r.draft.sendAt }), 'clock'];
  if (r.draft) return [t(`app.inbox.row.started.${r.draft.started}`), 'pencil'];
  const ai = aiLeadOf(t, r.sort);
  return ai ? [ai] : undefined;
}

/**
 * The AI's word on a row (C-022): it thinks it's hers, its sort, or what it filed, so in Spam the
 * mail the AI filed reads apart from what the provider filed.
 */
function aiLeadOf(t: ReturnType<typeof useT>, s: InboxRow['sort']): string | undefined {
  if (!s) return undefined;
  if (s.forYou) return t('app.ai.row.forYou');
  if (s.filed) return t(s.kind === 'spam' ? 'app.ai.row.filedSpam' : 'app.ai.row.filed');
  return s.unsure ? t('app.ai.row.unsure') : t(`app.ai.sort.${s.kind}`);
}

/**
 * One row's words: "Sam is replying", why a mention makes it yours, a reminder, a snooze. On a
 * phone a stand-in subject (the address) gives line two to the first words instead.
 */
export function useRowProps() {
  const t = useT();
  return (r: InboxRow, density: 'desk' | 'phone' = 'desk'): ConversationRowProps => {
    const [lead, leadGlyph] = leadOf(t, r) ?? [];
    return {
      name: r.name,
      hue: r.hue,
      kind: r.kind,
      subject: r.standIn && density === 'phone' ? undefined : r.subject,
      time: r.time,
      holder: r.holder,
      unread: r.unread,
      replying: r.replying ? t('app.inbox.replying', { name: r.replying }) : undefined,
      lead,
      leadGlyph,
      snippet: r.mention ? r.mention.words : r.snippet,
    };
  };
}

const styles = StyleSheet.create((theme) => ({
  /** On the desk the rows sit 4 px in from the pane's sides, as in the comp. */
  rows: (desk: boolean) => ({
    paddingHorizontal: desk ? theme.space['space-1'] : 0,
  }),
}));
