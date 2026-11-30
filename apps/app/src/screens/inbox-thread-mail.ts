/**
 * What a thread does about its mail (C-112): the pictures she shows (this mail's, or "Always show
 * from this sender", which `conversations` remembers), the history she opens, the whole of a long
 * mail, the file open in the viewer, a link's tap, and "Not spam". Nothing here loads a picture: the
 * view draws where a picture goes, so showing one tells the sender nothing.
 */
import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { useT } from '@buffcore/i18n/react';
import { useAction } from '@buffcore/sdk/react';
import { useState } from 'react';
import {
  getThread,
  list,
  notSpam,
  showImages,
} from '../../../../packages/conversations/src/contract.ts';
import { hrefOf, type MailState, sizeOf } from './inbox-mail.ts';
import type { FileView, InboxToastProps, MailActions } from './inbox-types.ts';
import { openLink } from './open-link.ts';

type Read = RouteOutput<typeof getThread>;

interface Options {
  id: string;
  read: Read | undefined;
  /** The sender's first name: the toasts say it. */
  first: string;
  locale: string;
  tell: (toast: InboxToastProps) => void;
  /** Ask `conversations`; a refusal is said in the toast. */
  act: <T>(run: () => Promise<T>, then: (answer: T) => void) => Promise<void>;
}

const adding = (id: string) => (set: ReadonlySet<string>) => new Set(set).add(id);
const toggling = (id: string) => (set: ReadonlySet<string>) => {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
};

/** The mail's state and taps for one thread, and its Spam line's "Not spam". */
export function useThreadMail(o: Options) {
  const { api } = useShell();
  const t = useT();
  const paths = [getThread.path, list.path];
  const doTrust = useAction(api, showImages, paths);
  const doNotSpam = useAction(api, notSpam, paths);
  const [images, setImages] = useState<ReadonlySet<string>>(new Set());
  const [whole, setWhole] = useState<ReadonlySet<string>>(new Set());
  const [quoted, setQuoted] = useState<ReadonlySet<string>>(new Set());
  const [file, setFile] = useState<MailState['file']>();
  const items = o.read?.items ?? [];

  // The team has written to this sender, or chose "Always show": pictures show without a tap.
  const trusted =
    Boolean(o.read?.thread.showImages) ||
    items.some((i) => i.kind === 'message' && i.direction === 'out');
  const state: MailState = { trusted, images, whole, quoted, ...(file ? { file } : {}) };

  const actions: MailActions = {
    onImages: (message) => setImages(adding(message)),
    onTrust: () =>
      void o.act(
        () => doTrust.mutateAsync({ params: { id: o.id }, body: {} }),
        () => o.tell({ kind: 'trusted', name: o.first }),
      ),
    onWhole: (message) => setWhole(adding(message)),
    onQuoted: (message) => setQuoted(toggling(message)),
    onFile: (message, id) => {
      const kind = items.find((i) => i.id === message)?.mail?.files?.find((f) => f.id === id)?.kind;
      // Images and PDFs open in the viewer; the others are saved, which needs the file itself (C-098).
      if (kind === 'pdf' || kind === 'image') setFile({ message, file: id });
    },
    onLink: (message, link) => {
      const href = hrefOf(
        items.find((i) => i.id === message),
        link,
      );
      if (href) openLink(href);
    },
  };

  const open = items
    .find((i) => i.id === file?.message)
    ?.mail?.files?.find((f) => f.id === file?.file);
  const viewing: FileView | undefined =
    open && (open.kind === 'pdf' || open.kind === 'image')
      ? {
          name: open.name,
          kind: open.kind,
          size: t('app.mail.fileMeta', {
            kind: t(`app.mail.kind.${open.kind}`),
            size: sizeOf(o.locale, open.bytes),
          }),
        }
      : undefined;

  return {
    mail: actions,
    spam: o.read?.thread.spam ? true : undefined,
    file: viewing,
    state,
    onFileClose: () => setFile(undefined),
    onNotSpam: () =>
      void o.act(
        () => doNotSpam.mutateAsync({ params: { id: o.id }, body: {} }),
        () => o.tell({ kind: 'not-spam', count: 1, name: o.first }),
      ),
  };
}
