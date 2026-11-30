/**
 * Topics, the postal address and the public pages (C-059, C-063, C-064), one slice of the
 * prototype's store: the topics she added and changed, the ask about one, the limit on emails a
 * person gets in a week, the address she saved, and what the person on the unsubscribe page chose.
 * Pure like the rest: a journey is these actions applied at once.
 */
import {
  type AddedTopic,
  DEFAULT_LIMIT,
  type Meta,
  type Topic,
  topicById,
  topicsOf,
  visitor,
} from './data/topics.ts';
import type { Screen } from './screen-names.ts';

/** Where the unsubscribe page stands: choosing topics, saved, unsubscribed from everything, expired. */
export type PublicStatus = 'choosing' | 'saved' | 'unsubscribed' | 'expired';

export interface Topics {
  /** The topics she added, oldest first, and how many she has ever made (their ids). */
  added: readonly AddedTopic[];
  made: number;
  /** What she changed about any topic: its name, and the line people read. */
  meta: Meta;
  /** The name and line she is typing for a new topic. */
  draft: string;
  draftAbout: string;
  /** The topic open, and the name and line she is changing. */
  open: string;
  editName: string;
  editAbout: string;
  /** The topic she just removed, kept so she can bring it back. */
  removed: AddedTopic | null;
  /** The topics she asked her people about: it goes tomorrow, and can be taken back until then. */
  asked: readonly string[];
  /** The most emails one person gets in a week. */
  limit: number;
  /** Her postal address as typed, and whether it is saved. */
  address: string;
  addressSaved: boolean;
  /** The topics the person on the public page has turned off. */
  off: readonly string[];
  status: PublicStatus;
}

export const noTopics: Topics = {
  added: [],
  made: 0,
  meta: {},
  draft: '',
  draftAbout: '',
  open: '',
  editName: '',
  editAbout: '',
  removed: null,
  asked: [],
  limit: DEFAULT_LIMIT,
  address: '',
  addressSaved: false,
  off: visitor.off,
  status: 'choosing',
};

export type TopicsAction =
  | { type: 'topics-add' }
  | { type: 'topics-name'; name: string }
  | { type: 'topics-about'; about: string }
  | { type: 'topics-save' }
  | { type: 'topics-open'; id: string }
  | { type: 'topics-edit-name'; name: string }
  | { type: 'topics-edit-about'; about: string }
  | { type: 'topics-edit-save' }
  | { type: 'topics-remove' }
  | { type: 'topics-restore' }
  | { type: 'topics-ask' }
  | { type: 'topics-ask-undo' }
  | { type: 'topics-limits' }
  | { type: 'topics-limit'; limit: number }
  | { type: 'topics-address'; address: string }
  | { type: 'topics-address-save' }
  | { type: 'topics-public' }
  | { type: 'topics-toggle'; id: string }
  | { type: 'topics-public-save' }
  | { type: 'topics-public-all' }
  | { type: 'topics-public-undo' }
  | { type: 'topics-public-expire' }
  | { type: 'topics-confirm' };

/** What the topics are built from: hers, her edits, and how many agreed to email. */
export const inputs = (t: Topics, emailAgreed: number) => ({
  added: t.added,
  meta: t.meta,
  emailAgreed,
});

/** Can this name be added: something typed, and not a topic she already has? */
export function canAdd(t: Topics, emailAgreed: number): boolean {
  const name = t.draft.trim().toLowerCase();
  return (
    name !== '' && !topicsOf(inputs(t, emailAgreed)).some((x) => x.name?.toLowerCase() === name)
  );
}

/** The topics a person can choose on the public page: all of hers. */
export const publicTopics = (t: Topics, emailAgreed: number): Topic[] =>
  topicsOf(inputs(t, emailAgreed));

const without = (m: Meta, id: string): Meta =>
  Object.fromEntries(Object.entries(m).filter(([k]) => k !== id));

export function reduceTopics(t: Topics, a: TopicsAction, emailAgreed: number): Topics {
  switch (a.type) {
    case 'topics-add':
      return { ...t, draft: '', draftAbout: '' };
    case 'topics-name':
      return { ...t, draft: a.name };
    case 'topics-about':
      return { ...t, draftAbout: a.about };
    case 'topics-save': {
      if (!canAdd(t, emailAgreed)) return t;
      const made = t.made + 1;
      const next = { id: `topic-${made}`, name: t.draft.trim(), about: t.draftAbout.trim() };
      return {
        ...t,
        added: [...t.added, next],
        made,
        draft: '',
        draftAbout: '',
        open: next.id,
        editName: next.name,
        editAbout: next.about,
        removed: null,
      };
    }
    case 'topics-open': {
      const x = topicById(inputs(t, emailAgreed), a.id);
      return {
        ...t,
        open: a.id,
        editName: x?.name ?? '',
        editAbout: x?.about ?? '',
        removed: null,
      };
    }
    case 'topics-edit-name':
      return { ...t, editName: a.name };
    case 'topics-edit-about':
      return { ...t, editAbout: a.about };
    case 'topics-edit-save': {
      const name = t.editName.trim();
      const added = t.added.some((x) => x.id === t.open);
      // An added topic always has a name; a starter with none keeps the one it came with.
      if (name === '' && added) return t;
      const rest = { ...(t.meta[t.open] ?? {}), about: t.editAbout.trim() || undefined };
      return {
        ...t,
        meta: { ...t.meta, [t.open]: name === '' ? rest : { ...rest, name } },
      };
    }
    case 'topics-remove': {
      const gone = t.added.find((x) => x.id === t.open);
      if (!gone) return t;
      return {
        ...t,
        added: t.added.filter((x) => x.id !== gone.id),
        meta: without(t.meta, gone.id),
        asked: t.asked.filter((id) => id !== gone.id),
        removed: { ...gone, ...t.meta[gone.id] } as AddedTopic,
        open: '',
      };
    }
    case 'topics-restore':
      return t.removed
        ? { ...t, added: [...t.added, t.removed], open: t.removed.id, removed: null }
        : t;
    case 'topics-ask':
      return t.open === '' || t.asked.includes(t.open) ? t : { ...t, asked: [...t.asked, t.open] };
    case 'topics-ask-undo':
      return { ...t, asked: t.asked.filter((id) => id !== t.open) };
    case 'topics-limits':
      return t;
    case 'topics-limit':
      return { ...t, limit: a.limit };
    case 'topics-address':
      return { ...t, address: a.address, addressSaved: false };
    case 'topics-address-save':
      return t.address.trim() === '' ? t : { ...t, addressSaved: true };
    case 'topics-public':
      return { ...t, status: 'choosing', off: visitor.off };
    case 'topics-toggle':
      return {
        ...t,
        status: 'choosing',
        off: t.off.includes(a.id) ? t.off.filter((id) => id !== a.id) : [...t.off, a.id],
      };
    case 'topics-public-save':
      return { ...t, status: 'saved' };
    case 'topics-public-all':
      return { ...t, status: 'unsubscribed' };
    case 'topics-public-undo':
      return { ...t, status: 'choosing' };
    case 'topics-public-expire':
      return { ...t, status: 'expired' };
    case 'topics-confirm':
      return t;
  }
}

/** The screen an action lands on: topics open their own screen; the public pages are their own. */
export function topicsScreen(a: TopicsAction, t: Topics, emailAgreed: number): Screen | undefined {
  switch (a.type) {
    case 'topics-add':
      return 'topic-add';
    case 'topics-save':
      return canAdd(t, emailAgreed) ? 'topic' : undefined;
    case 'topics-open':
      return 'topic';
    case 'topics-remove':
      return t.added.some((x) => x.id === t.open) ? 'topics' : undefined;
    case 'topics-limits':
      return 'limits';
    case 'topics-public':
    case 'topics-public-expire':
      return 'public-preferences';
    case 'topics-confirm':
      return 'public-confirmed';
    default:
      return undefined;
  }
}
