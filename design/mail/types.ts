// A mail's shapes, as `MailBody` (design/components/) draws them: what was safe to keep of an
// email's HTML, as blocks of already-clean data, its attachments, and the words around them.
import type { IconName } from '@buffcore/ui';

/** One part of a cleaned mail. Nothing in it can run: no scripts, no forms, no tracking. */
export type MailBlock =
  | { kind: 'heading'; id: string; text: string }
  | { kind: 'para'; id: string; text: string }
  /** A picture from the sender's server: it waits for a tap when they could see it was opened. */
  | { kind: 'image'; id: string; alt: string }
  /** A link, with the real address it goes to beside its words. */
  | { kind: 'link'; id: string; text: string; address: string };

/** One attachment: its name, kind and size in words, and what a tap does. */
export interface MailFile {
  id: string;
  name: string;
  /** Its kind and size, formatted by the caller ("PDF · 248 KB"). */
  meta: string;
  icon: IconName;
  /** "Open" (an image or a PDF, in the app's viewer) or "Save" (any other file). */
  action: string;
  /** It is the one open in the viewer now. */
  open?: boolean;
}

/** How the sender's pictures are: shown, waiting for a tap, or waiting for the network. */
export type MailImages = 'shown' | 'waiting' | 'offline';

/** The words around a mail, through the caller's `t()`. */
export interface MailBodyWords {
  /** Why the pictures wait ("Pictures are off, so the sender can't tell you opened this."). */
  imagesWaiting: string;
  showImages: string;
  alwaysShow: string;
  /** A phone's one line about them, short: "Pictures are off", and "Always show". */
  imagesShort?: string;
  alwaysShort?: string;
  /** Said once for every picture while there is no network. */
  imagesOffline: string;
  /** In a waiting picture's place. */
  imageWaiting: string;
  /** The history a reply repeats, folded: "Show earlier", and "Hide earlier" once open. */
  earlier: string;
  hideEarlier: string;
  /** A mail too big to show whole: what is said, and the way to see the rest. */
  clipped: string;
  whole: string;
}

export interface MailBodyProps {
  /** The sender could not be confirmed: said plainly, above the message, in the caller's words. */
  unconfirmed?: string;
  /** The mail itself; a plain mail is its paragraphs, in Reach's type. */
  blocks: readonly MailBlock[];
  /** Left out when the mail has no pictures from the sender's server. */
  images?: MailImages;
  /** Too big to show whole: only this many blocks show, until "Show the whole message". */
  clipAt?: number;
  /** The earlier mail it repeats under its own words, folded to one line until she opens it. */
  quoted?: string;
  quotedOpen?: boolean;
  files?: readonly MailFile[];
  /** `body` on a phone, `body-sm` in a computer's mail block. */
  size?: 'body' | 'body-sm';
  /**
   * On a phone the pictures' line sits above the mail's card, one line (`MailImagesNote`, drawn by
   * the caller), so the mail itself leaves it out.
   */
  imagesAbove?: boolean;
  onShowImages?: () => void;
  onAlwaysShow?: () => void;
  onWhole?: () => void;
  onQuoted?: () => void;
  onFile?: (id: string) => void;
  onLink?: (id: string) => void;
  words: MailBodyWords;
}
