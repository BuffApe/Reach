/**
 * What a thread shows from what `conversations` holds (C-020): its emails and the team's private
 * notes, oldest first, in her words and her time, and the person it is with. A call or a voicemail
 * she may not hear has no words, so it is left out; what the AI did is the AI's record (C-032).
 */

import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import type { getThread } from '../../../../packages/conversations/src/contract.ts';
import type { Member } from './inbox-data.ts';
import { type MailState, mailOf } from './inbox-mail.ts';
import type { Holding, ThreadEntry, ThreadPerson } from './inbox-types.ts';
import { clockOf, dayOf, entryTime } from './inbox-words.ts';

type Read = RouteOutput<typeof getThread>;

/** What an entry needs to say who and when. */
interface Words {
  t: T;
  locale: string;
  now: number;
  members: readonly Member[];
  /** Whose own address the conversation is on, when it is someone's (C-113): "Sent by Sam as Maya". */
  addressOf?: string | null;
}

/** An address as a thread names it: the part before the "@", then "@" ("hello@"). */
export const localOf = (address: string | null): string =>
  address ? `${address.split('@')[0]}@` : '';

/** Someone on the team, as a face. */
export const faceOfMember = (m: Member): FacePerson => ({ name: m.name, team: true });

/** Who has the conversation, from where she stands: nobody, her, or a teammate. */
export const holdingOf = (holder: Member | undefined, meId: string): Holding =>
  !holder
    ? { kind: 'nobody' }
    : holder.id === meId
      ? { kind: 'me', who: faceOfMember(holder) }
      : { kind: 'mate', who: faceOfMember(holder), first: holder.first };

/** The emails and notes, oldest first, as a thread draws them. */
export function entriesOf(
  read: Read,
  who: FacePerson,
  words: Words,
  mail?: MailState,
): ThreadEntry[] {
  const { thread, items } = read;
  const holder = words.members.find((m) => m.id === thread.holder?.memberId);
  const team: FacePerson = holder
    ? faceOfMember(holder)
    : { name: words.t('app.inbox.team'), team: true };
  return items.flatMap((item): ThreadEntry[] => {
    const time = entryTime(words.locale, item.at, words.now);
    if (item.kind === 'note') {
      const author = words.members.find((m) => m.id === item.authorId);
      return [
        {
          kind: 'note',
          id: item.id,
          who: author ? faceOfMember(author) : team,
          first: author?.first,
          body: item.body,
          time,
          clock: clockOf(words.locale, item.at),
          day: dayOf(words.locale, item.at),
        },
      ];
    }
    if ((item.kind !== 'message' && item.kind !== 'voicemail') || item.hidden) return [];
    const theirs = item.direction === 'in';
    // An email a member wrote: who sent it, as whom when it went from a teammate's own address.
    const by = words.members.find((m) => m.id === item.authorId);
    const owner = words.members.find((m) => m.id === words.addressOf);
    return [
      {
        kind: 'message',
        id: item.id,
        from: theirs ? 'them' : 'team',
        who: theirs ? who : by ? faceOfMember(by) : team,
        body: item.body,
        time,
        day: dayOf(words.locale, item.at),
        address: localOf(thread.lineAddress),
        ...(item.cc.length
          ? { cc: new Intl.ListFormat(words.locale, { type: 'conjunction' }).format(item.cc) }
          : {}),
        ...(by && owner && by.id !== owner.id ? { sentAs: { by: by.first, as: owner.first } } : {}),
        mail: mail ? mailOf(item, thread.peer, mail, words.locale) : undefined,
      },
    ];
  });
}

/**
 * The person beside the thread: who they are, where to reach them, since when and what they said.
 * Talking since counts from their first conversation (`firstAt`, when their others are read), else
 * this one's first email (C-144); what her product sent them is no conversation, so never counts.
 */
export function personOf(
  read: Read | undefined,
  more: { conversations?: string; consent?: string; kind?: string; firstAt?: string },
  words: Words,
): ThreadPerson {
  const { firstAt, ...rest } = more;
  const thread = read?.thread;
  const name = thread?.name ?? thread?.peer ?? '';
  const here = (read?.items.find((i) => i.direction === 'in') ?? read?.items[0])?.at;
  const first = [here, firstAt].filter((at): at is string => Boolean(at)).sort()[0];
  return {
    name,
    first: thread?.name ? (name.split(' ')[0] ?? name) : name,
    email: thread?.peer,
    since: first ? dayOf(words.locale, first) : undefined,
    ...rest,
  };
}
