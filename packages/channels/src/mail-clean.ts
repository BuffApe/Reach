import { Parser } from 'htmlparser2';
import {
  type CleanMail,
  FORWARD_MARK,
  linkOf,
  MAX_BLOCKS,
  MAX_QUOTED,
  MAX_SOURCE,
  type MailBlock,
  safeText,
  tidy,
  WROTE,
} from './mail-text.ts';

const names = (list: string) => new Set(list.split(' '));

/** Elements that are dropped with everything inside them: they run, load, play or ask for input. */
const DROP = names(
  // A form's own words stay, but never a control the person could fill in (the last row).
  'script style head title noscript template iframe frame frameset object embed applet svg math ' +
    'canvas audio video source track map area dialog link meta base ' +
    'input select textarea button option datalist',
);

/** Elements that end one paragraph and begin another. */
const BREAKS = names(
  'p div section article header footer main aside nav center address figure figcaption details ' +
    'summary fieldset legend form table thead tbody tfoot tr td th caption ul ol li dl dt dd pre ' +
    'hr blockquote',
);

const HEADINGS = names('h1 h2 h3 h4 h5 h6');

/** Style that hides text from the person but not from a machine: used to smuggle words into a mail. */
const HIDDEN =
  /display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?![.\d])|font-size\s*:\s*0(?![.\d%a-z])|max-height\s*:\s*0(?![.\d])|mso-hide\s*:\s*all/i;

/** The classes mail apps give the history a reply repeats. */
const QUOTE_CLASS = /(^|\s)(gmail_quote|yahoo_quoted|moz-cite-prefix|protonmail_quote)(\s|$)/i;

interface Frame {
  name: string;
  dropped: boolean;
  quoted: boolean;
  /** An ordered list counts its items. */
  count: number;
}

/** A picture so small, or so well hidden, that it is there only to tell the sender the mail was opened. */
function isPixel(attribs: Record<string, string>): boolean {
  const small = (v: string | undefined) => v !== undefined && /^\s*[0-2]\s*(px)?\s*$/i.test(v);
  const style = attribs.style ?? '';
  const sized = (name: string) => new RegExp(`(^|;)\\s*${name}\\s*:\\s*[0-2](px)?\\s*(;|$)`, 'i');
  return (
    small(attribs.width) ||
    small(attribs.height) ||
    sized('width').test(style) ||
    sized('height').test(style) ||
    HIDDEN.test(style)
  );
}

/** Collects what the parser says into blocks and the folded history. */
class Cleaner {
  readonly blocks: MailBlock[] = [];
  readonly folded: string[] = [];
  forwarded = false;
  private readonly stack: Frame[] = [];
  private dropped = 0;
  private quoted = 0;
  /** From a forward's marker on, everything is history. */
  private history = false;
  private buffer = '';
  private heading = false;
  private bullet = '';
  private link: { href: string; address: string; text: string } | null = null;
  private pre = 0;

  private get inHistory() {
    return this.quoted > 0 || this.history;
  }

  open(name: string, attribs: Record<string, string>) {
    const hidden = attribs.hidden !== undefined || HIDDEN.test(attribs.style ?? '');
    const drop = DROP.has(name) || hidden;
    const quote = name === 'blockquote' || QUOTE_CLASS.test(attribs.class ?? '');
    const parent = this.stack.at(-1);
    this.stack.push({ name, dropped: drop, quoted: quote, count: 0 });
    if (drop) this.dropped++;
    if (this.dropped > 0) return;
    if (quote) {
      this.flush();
      if (this.quoted === 0) this.startHistory();
      this.quoted++;
    }
    if (name === 'br') this.buffer += '\n';
    else if (BREAKS.has(name)) this.flush();
    if (name === 'pre') this.pre++;
    if (name === 'li') {
      if (parent) parent.count += 1;
      this.bullet = parent?.name === 'ol' ? `${parent.count}. ` : '• ';
    }
    if (HEADINGS.has(name)) {
      this.flush();
      this.heading = true;
    }
    if (name === 'a' && !this.inHistory) this.openLink(attribs.href);
    if (name === 'img') this.picture(attribs);
  }

  close(name: string) {
    const frame = this.stack.pop();
    if (!frame || frame.name !== name) return;
    if (frame.dropped) this.dropped--;
    if (this.dropped > 0 || frame.dropped) return;
    if (name === 'a') this.closeLink();
    if (HEADINGS.has(name)) {
      this.flush();
      this.heading = false;
    } else if (BREAKS.has(name)) {
      this.flush();
    }
    if (name === 'pre') this.pre--;
    if (frame.quoted) {
      this.flush();
      this.quoted--;
    }
  }

  text(data: string) {
    if (this.dropped > 0) return;
    const words = this.pre > 0 ? data : data.replace(/\s+/g, ' ');
    if (this.link) this.link.text += words;
    else this.buffer += words;
  }

  /** The mail is over: what is still being written is a paragraph too. */
  end() {
    this.flush();
  }

  private openLink(href: string | undefined) {
    // Only a web address is a link; a `mailto:` or a `tel:` is just its words.
    const found = href ? linkOf(href) : null;
    if (!found) return;
    this.flush();
    this.link = { ...found, text: '' };
  }

  private closeLink() {
    const link = this.link;
    this.link = null;
    if (!link) return;
    const text = tidy(safeText(link.text, 200)) || link.address;
    this.push({ kind: 'link', id: '', text, address: link.address, href: link.href });
  }

  private picture(attribs: Record<string, string>) {
    if (isPixel(attribs)) return;
    const alt = tidy(safeText(attribs.alt ?? '', 200));
    // A picture inside a link is that link's words; one inside the history is not shown again.
    if (this.link) this.link.text += alt ? ` ${alt} ` : '';
    else if (!this.inHistory) {
      this.flush();
      this.push({ kind: 'image', id: '', alt });
    }
  }

  /** What was written since the last break is one paragraph, or one heading. */
  private flush() {
    const text = tidy(safeText(this.buffer));
    this.buffer = '';
    const bullet = this.bullet;
    this.bullet = '';
    if (!text) return;
    if (!this.inHistory && FORWARD_MARK.test(text)) {
      this.forwarded = /forward/i.test(text);
      this.startHistory();
      this.history = true;
      return;
    }
    this.push({ kind: this.heading ? 'heading' : 'para', id: '', text: `${bullet}${text}` });
  }

  /** The line before a history ("On Monday, Dana wrote:") belongs with it, not with the new words. */
  private startHistory() {
    const last = this.blocks.at(-1);
    if (last?.kind === 'para' && last.text.length < 300 && WROTE.test(last.text)) {
      this.blocks.pop();
      this.folded.push(last.text);
    }
  }

  private push(block: MailBlock) {
    if (this.inHistory) {
      if (block.kind === 'image') return;
      this.folded.push(block.text);
    } else if (this.blocks.length < MAX_BLOCKS) {
      this.blocks.push({ ...block, id: `b${this.blocks.length}` });
    }
  }
}

/**
 * What is safe to keep of an email's HTML, as blocks (C-112): text, headings, lists as lines, links
 * with the address they really go to, and the sender's pictures as words only; the history a reply
 * repeats is folded out. Everything else goes: scripts, styles, forms' controls, frames, hidden text,
 * pictures that exist to tell the sender it was opened, and what a block could not say (colors, fonts,
 * sizes, attributes). Nothing in the result is HTML, so nothing in it can run.
 */
export function htmlMail(html: string): CleanMail {
  const cleaner = new Cleaner();
  const parser = new Parser(
    {
      onopentag: (name, attribs) => cleaner.open(name, attribs),
      onclosetag: (name) => cleaner.close(name),
      ontext: (data) => cleaner.text(data),
    },
    { decodeEntities: true },
  );
  parser.write(html.slice(0, MAX_SOURCE));
  parser.end();
  cleaner.end();
  const quoted = cleaner.folded.join('\n\n').slice(0, MAX_QUOTED);
  return {
    blocks: cleaner.blocks,
    ...(quoted ? { quoted } : {}),
    ...(cleaner.forwarded ? { forwarded: true } : {}),
  };
}
