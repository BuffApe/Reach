import {
  type CleanMail,
  FORWARD_MARK,
  MAX_BLOCKS,
  MAX_QUOTED,
  MAX_SOURCE,
  safeText,
  tidy,
  WROTE,
} from './mail-text.ts';

const QUOTE_MARK = /^(\s*>)+ ?/;

/** Paragraphs from lines: a blank line ends one. */
const paragraphs = (lines: readonly string[]) =>
  lines
    .join('\n')
    .split(/\n\s*\n/)
    .map(tidy)
    .filter(Boolean);

/**
 * A plain-text mail as blocks, in Reach's own type: its paragraphs, with the lines it quotes ("> ...")
 * and everything after a forward's marker folded out as history, and the line that introduces a quote
 * ("On Monday, Dana wrote:") folded with it.
 */
export function plainMail(text: string): CleanMail {
  const own: string[] = [];
  const history: string[] = [];
  let forwarded = false;
  let folding = false;
  for (const line of safeText(text, MAX_SOURCE).replace(/\r\n?/g, '\n').split('\n')) {
    if (!folding && FORWARD_MARK.test(line.trim())) {
      folding = true;
      forwarded = /forward/i.test(line);
    } else if (folding) {
      history.push(line.replace(QUOTE_MARK, ''));
    } else if (QUOTE_MARK.test(line) && line.trim().startsWith('>')) {
      const at = own.findLastIndex((one) => one.trim() !== '');
      const intro = own[at];
      if (intro !== undefined && WROTE.test(intro.trim())) {
        own.length = at;
        history.push(intro);
      }
      history.push(line.replace(QUOTE_MARK, ''));
    } else {
      own.push(line);
    }
  }
  const quoted = paragraphs(history).join('\n\n').slice(0, MAX_QUOTED);
  return {
    blocks: paragraphs(own)
      .slice(0, MAX_BLOCKS)
      .map((text, i) => ({ kind: 'para', id: `b${i}`, text })),
    ...(quoted ? { quoted } : {}),
    ...(forwarded ? { forwarded: true } : {}),
  };
}
