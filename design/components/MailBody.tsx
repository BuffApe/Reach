import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Block } from '../mail/Blocks.tsx';
import { MailFiles } from '../mail/Files.tsx';
import {
  Clipped,
  ImagesLine,
  ImagesNote,
  Quoted,
  QuotedCaption,
  Unconfirmed,
} from '../mail/Lines.tsx';
import type { MailBodyProps } from '../mail/types.ts';

export type {
  MailBlock,
  MailBodyProps,
  MailBodyWords,
  MailFile,
  MailImages,
} from '../mail/types.ts';

const waiting = (p: MailBodyProps) => p.images === 'waiting' || p.images === 'offline';

/** A phone's one line about the pictures that wait, above the mail's card; nothing when none do. */
export function MailImagesNote(p: MailBodyProps) {
  return waiting(p) ? <ImagesNote {...p} /> : null;
}

/** Mail laid out as a page (pictures, headings, links, a doubtful sender, too big): never a bubble. */
export const laidOut = (p: Pick<MailBodyProps, 'blocks' | 'images' | 'unconfirmed' | 'clipAt'>) =>
  p.images !== undefined ||
  Boolean(p.unconfirmed) ||
  (p.clipAt !== undefined && p.clipAt < p.blocks.length) ||
  p.blocks.some((b) => b.kind !== 'para');

/**
 * What a plain mail carries under its bubble on a phone, on the bubble's side (`end` for ours): the
 * history it repeats as a caption that opens it, then its files as raised rows. Nothing when it has
 * neither.
 */
export function MailUnder(p: MailBodyProps & { end?: boolean }) {
  if (!p.quoted && !p.files?.length) return null;
  return (
    <View style={styles.under}>
      {p.quoted ? <QuotedCaption {...p} quoted={p.quoted} /> : null}
      {p.files?.length ? <MailFiles files={p.files} onFile={p.onFile} raised /> : null}
    </View>
  );
}

/**
 * One email as it reads in Reach (C-112): what was safe to keep of its HTML, in the theme's type at
 * the reading width. Above it, a sender who couldn't be confirmed, and pictures that wait for a tap
 * when the sender has never been written to. Under it, the history it repeats, folded; the
 * attachments; and, for a mail too big to show whole, the way to see the rest. Every word is a prop.
 * On a phone the pictures' line is one line above the mail's card (`MailImagesNote`).
 */
export function MailBody(p: MailBodyProps) {
  const clipped = p.clipAt !== undefined && p.clipAt < p.blocks.length;
  const blocks = clipped ? p.blocks.slice(0, p.clipAt) : p.blocks;
  return (
    <View style={styles.body}>
      {p.unconfirmed ? <Unconfirmed words={p.unconfirmed} /> : null}
      {waiting(p) && !p.imagesAbove ? <ImagesLine {...p} /> : null}
      <View style={styles.blocks}>
        {blocks.map((block) => (
          <Block
            key={block.id}
            block={block}
            images={p.images}
            size={p.size}
            onLink={p.onLink}
            words={p.words}
          />
        ))}
      </View>
      {clipped ? <Clipped {...p} /> : null}
      {p.quoted ? <Quoted {...p} quoted={p.quoted} /> : null}
      {p.files?.length ? <MailFiles files={p.files} onFile={p.onFile} /> : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  body: { gap: theme.space['space-3'], maxWidth: 640, minWidth: 0 },
  blocks: { gap: theme.space['space-3'] },
  under: { gap: theme.space['space-2'], minWidth: 0 },
}));
