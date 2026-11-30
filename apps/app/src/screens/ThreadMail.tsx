import { useT } from '@buffcore/i18n/react';
import type { IconName } from '@buffcore/ui';
import {
  MailBody,
  type MailBodyProps,
  MailImagesNote,
  MailUnder,
} from '../../../../design/components/MailBody.tsx';
import type { FileKind, ThreadMail as Mail, MailActions } from './inbox-types.ts';

/** Each kind's glyph. */
const ICON: Record<FileKind, IconName> = {
  pdf: 'file-text',
  image: 'image',
  sheet: 'file-text',
  video: 'play',
  file: 'file-text',
};

interface ThreadMailProps {
  id: string;
  mail: Mail;
  size: 'body' | 'body-sm';
  actions: MailActions;
  /** On a phone the pictures' line is one line above the mail's card, not in it. */
  phone?: boolean;
}

/** The mail's props in her words: pictures, history, files, a doubtful sender, and their taps. */
function useMail(p: ThreadMailProps): MailBodyProps {
  const t = useT();
  const m = p.mail;
  const opens = (k: FileKind) => k === 'pdf' || k === 'image';
  return {
    blocks: m.blocks,
    images: m.images,
    imagesAbove: p.phone,
    clipAt: m.clipAt,
    quoted: m.quoted,
    quotedOpen: m.quotedOpen,
    unconfirmed: m.unconfirmed ? t('app.mail.unconfirmed', { domain: m.unconfirmed }) : undefined,
    files: m.files?.map((f) => ({
      id: f.id,
      name: f.name,
      meta: t('app.mail.fileMeta', { kind: t(`app.mail.kind.${f.kind}`), size: f.size }),
      icon: ICON[f.kind],
      action: t(opens(f.kind) ? 'app.mail.open' : 'app.mail.save'),
      open: f.open,
    })),
    size: p.size,
    onShowImages: () => p.actions.onImages(p.id),
    onAlwaysShow: () => p.actions.onTrust(m.sender),
    onWhole: () => p.actions.onWhole(p.id),
    onQuoted: () => p.actions.onQuoted(p.id),
    onFile: (file) => p.actions.onFile(p.id, file),
    onLink: (link) => p.actions.onLink?.(p.id, link),
    words: {
      imagesWaiting: t('app.mail.imagesWaiting'),
      showImages: t('app.mail.showImages'),
      alwaysShow: t('app.mail.alwaysShow'),
      imagesShort: t('app.mail.imagesShort'),
      alwaysShort: t('app.mail.alwaysShort'),
      imagesOffline: t('app.mail.imagesOffline'),
      imageWaiting: t('app.mail.imageWaiting'),
      earlier: t(m.forwarded ? 'app.mail.forwarded' : 'app.mail.earlier'),
      hideEarlier: t(m.forwarded ? 'app.mail.hideForwarded' : 'app.mail.hideEarlier'),
      clipped: t('app.mail.clipped'),
      whole: t('app.mail.whole'),
    },
  };
}

/**
 * One email as it reads in a thread (C-112), in her words: pictures that wait and why, the history
 * it repeats folded, its files with what a tap does, and a sender who couldn't be confirmed.
 */
export function ThreadMail(p: ThreadMailProps) {
  return <MailBody {...useMail(p)} />;
}

/** A phone's one line over the mail: its pictures wait, with "Show images" and "Always show". */
export function ThreadMailNote(p: ThreadMailProps) {
  return <MailImagesNote {...useMail(p)} />;
}

/** Under a plain mail's bubble on a phone, on its side: its history as a caption, its files. */
export function ThreadMailUnder(p: ThreadMailProps & { end: boolean }) {
  return <MailUnder {...useMail(p)} end={p.end} />;
}
