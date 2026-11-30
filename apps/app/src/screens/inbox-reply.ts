/**
 * What a reply carries besides its words (C-111, J10 step 3): whom she copied (Cc and Bcc), the
 * files, Reply all, and Forward. A plain reply goes through `conversations.reply`; one with copies
 * or files, and a reply all, goes through `conversations.write`, from the address the mail came to.
 */
import type { RouteOutput } from '@buffcore/contracts';
import { useLocale } from '@buffcore/i18n/react';
import { useEffect, useState } from 'react';
import type { ComposerAttachment } from '../../../../design/components/Composer.tsx';
import type { getThread } from '../../../../packages/conversations/src/contract.ts';
import { sizeOf } from './inbox-mail.ts';
import { dayOf } from './inbox-words.ts';
import type { ReplyCopies } from './reply-types.ts';
import { recipientOf, useSuggestions } from './write-data.ts';
import { pickAnyFile } from './write-pick.ts';
import {
  added,
  blank,
  type Field,
  tooBig,
  type Who,
  type Work,
  type WorkFile,
} from './write-work.ts';

type Read = RouteOutput<typeof getThread>;

/** Who else was on the newest email the team sent here: Reply all answers them too. */
export const othersOn = (read: Read | undefined): string[] => {
  const newest = [...(read?.items ?? [])].reverse().find((x) => x.kind === 'message');
  return newest?.cc ?? [];
};

/** "Re: Our update" for the newest subject a conversation has; none when it has none. */
export function replySubject(read: Read | undefined): string {
  const newest = [...(read?.items ?? [])].reverse().find((x) => x.subject);
  return newest?.subject ? `Re: ${newest.subject.replace(/^Re:\s*/iu, '')}` : '';
}

/** "Fwd: Our update" for the newest subject a conversation has; none when it has none. */
export function forwardSubject(read: Read | undefined): string {
  const newest = [...(read?.items ?? [])].reverse().find((x) => x.subject);
  return newest?.subject ? `Fwd: ${newest.subject.replace(/^(Re|Fwd):\s*/iu, '')}` : '';
}

/**
 * A reply with copies or files, or a reply all, as the `write` that sends it: from the address the
 * mail came to, to the person and to whom she copied. None for a conversation with no person yet.
 */
export function replyAsWrite(
  read: Read | undefined,
  extras: { cc: Who[]; bcc: Who[]; files: WorkFile[] },
  body: string,
  stopOk: boolean,
  remindAt: string | null,
) {
  const thread = read?.thread;
  if (!thread?.personId) return null;
  return {
    remindAt,
    lineId: thread.lineId,
    to: [{ address: thread.peer, personId: thread.personId, name: thread.name }],
    cc: extras.cc,
    bcc: extras.bcc,
    subject: replySubject(read),
    body,
    files: extras.files,
    threadId: thread.id,
    stopOk,
  };
}

/**
 * Forward the newest email: a new email from the address it came to when it is hers to use, with
 * its files kept and the subject "Fwd: …"; it starts a conversation with whoever it goes to,
 * linked to this one. `from` is the first conversation's person, named on the forward.
 */
export function forwardOf(
  read: Read | undefined,
  line: { personal?: boolean; ownerId?: string | null } | undefined,
  meId: string,
  from: { name: string; locale: string },
): { work: Work; forwarding: { name: string; day: string; files: number } } | null {
  const thread = read?.thread;
  const newest = [...(read?.items ?? [])].reverse().find((x) => x.kind === 'message');
  if (!thread || !newest) return null;
  const files = (newest.mail?.files ?? []).map((f) => ({ id: f.id, name: f.name, bytes: f.bytes }));
  const mine = !line?.personal || line.ownerId === meId;
  return {
    work: {
      ...blank('phone', mine ? thread.lineId : null),
      forwardOf: thread.id,
      subject: forwardSubject(read),
      files,
    },
    forwarding: { name: from.name, day: dayOf(from.locale, newest.at), files: files.length },
  };
}

export function useReplyExtras(key: string, read: Read | undefined, onCopies: () => void) {
  const { locale } = useLocale();
  const [cc, setCc] = useState<Who[]>([]);
  const [bcc, setBcc] = useState<Who[]>([]);
  const [files, setFiles] = useState<WorkFile[]>([]);
  const [field, setField] = useState<'cc' | 'bcc'>('cc');
  const [typed, setTyped] = useState('');
  const [all, setAll] = useState(false);
  const suggested = useSuggestions(
    typed,
    [...cc, ...bcc].map((one) => one.address),
  );
  const others = othersOn(read);

  // Another conversation starts clean: what she copied here is not copied there.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the conversation changing resets it
  useEffect(() => {
    setCc([]);
    setBcc([]);
    setFiles([]);
    setTyped('');
    setAll(false);
  }, [key]);

  const names = [...cc, ...bcc].map((one) => one.name ?? one.address);
  const copies: ReplyCopies = {
    cc: cc.map(recipientOf),
    bcc: bcc.map(recipientOf),
    names: names.length
      ? new Intl.ListFormat(locale, { type: 'conjunction' }).format(names)
      : undefined,
    field,
    typed,
    suggestions: suggested.map(recipientOf),
    onField: setField,
    onType: setTyped,
    onAdd: (who) => {
      const one = suggested.find((x) => x.address === who) ?? {
        address: who.trim().toLowerCase(),
        name: null,
        personId: null,
      };
      (field === 'cc' ? setCc : setBcc)((list) => added(list, one));
      setTyped('');
    },
    onRemove: (from: Field, who) =>
      (from === 'bcc' ? setBcc : setCc)((list) => list.filter((one) => one.address !== who)),
  };
  const shown: ComposerAttachment[] = files.map((f) => ({
    id: f.id,
    name: f.name,
    size: sizeOf(locale, f.bytes),
    state: tooBig({ files }) ? 'too-big' : undefined,
  }));
  return {
    copies,
    cc,
    bcc,
    files,
    shown,
    held: tooBig({ files }) ? ('too-big' as const) : undefined,
    /** Anything beyond her words: the reply goes through `write`. */
    extra: cc.length + bcc.length + files.length > 0 || all,
    others: others.length
      ? new Intl.ListFormat(locale, { type: 'conjunction' }).format(others)
      : undefined,
    replyAll: all,
    /** "Reply all" copies the others on the newest email; "Reply to one" takes them off again. */
    onReplyAll: () => {
      setCc((list) =>
        all
          ? list.filter((one) => !others.includes(one.address))
          : others.reduce(
              (now, address) => added(now, { address, name: null, personId: null }),
              list,
            ),
      );
      setAll(!all);
    },
    onAttach: async () => {
      const file = await pickAnyFile();
      if (file) {
        setFiles((list) => [
          ...list,
          { id: `${list.length + 1}-${file.name}`, name: file.name, bytes: file.bytes },
        ]);
      }
    },
    onUnattach: (id: string) => setFiles((list) => list.filter((f) => f.id !== id)),
    onCopies,
    clear: () => {
      setCc([]);
      setBcc([]);
      setFiles([]);
      setAll(false);
    },
  };
}
