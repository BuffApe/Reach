/**
 * The templates slice (C-069): the one open, its working words, a preview with sample data, a test
 * send to herself, and its versions: each save is a version, and she can go back to an earlier one.
 * A word to use when a variable has no value, and templates she adds herself, live here too.
 */
import {
  type Purpose,
  type TemplateRec,
  templateById,
  type VersionRec,
  variablesOf,
} from './data/templates.ts';
import type { Screen } from './screen-names.ts';

export interface Tpl {
  open: string;
  subject: string;
  body: string;
  /** The word to use when a variable has no value, while she is editing; and the ones she saved. */
  fallback: string;
  fallbacks: Record<string, string>;
  preview: boolean;
  tested: boolean;
  /** She just saved: say what went live and offer the way back. */
  justSaved: boolean;
  /** Versions she saved, by template; the one a flow or update uses; a send is held while a variable is empty. */
  saved: Record<string, VersionRec[]>;
  current: Record<string, number>;
  /** Templates she added herself. */
  drafts: TemplateRec[];
  /** The address she picked for a template no flow sends. */
  lines: Record<string, string>;
}

export const noTpl: Tpl = {
  open: '',
  subject: '',
  body: '',
  fallback: '',
  fallbacks: {},
  preview: false,
  tested: false,
  justSaved: false,
  saved: {},
  current: {},
  drafts: [],
  lines: {},
};

export type TplAction =
  | { type: 'tpl-open'; id: string }
  | { type: 'tpl-new' }
  | { type: 'tpl-name'; text: string }
  | { type: 'tpl-purpose'; purpose: Purpose }
  | { type: 'tpl-line'; line: string }
  | { type: 'tpl-subject'; text: string }
  | { type: 'tpl-body'; text: string }
  | { type: 'tpl-fallback'; text: string }
  | { type: 'tpl-preview' }
  | { type: 'tpl-test' }
  | { type: 'tpl-save' }
  | { type: 'tpl-use'; n: number };

/** A template, the sample ones and the ones she added. */
export const findTemplate = (s: Tpl, id: string): TemplateRec | undefined =>
  templateById(id) ?? s.drafts.find((x) => x.id === id);

/** All templates in the order she sees them: the sample ones, then hers. */
export const allTemplates = (s: Tpl, sample: readonly TemplateRec[]): TemplateRec[] => [
  ...sample,
  ...s.drafts,
];

/** All versions of a template, newest last: the first one and what she saved after it. */
export const versionsOf = (s: Tpl, id: string): VersionRec[] => [
  ...(findTemplate(s, id)?.versions ?? []),
  ...(s.saved[id] ?? []),
];

/** The number of the version in use. */
export const currentOf = (s: Tpl, id: string): number =>
  s.current[id] ?? versionsOf(s, id).at(-1)?.n ?? 1;

const versionNow = (s: Tpl, id: string) => versionsOf(s, id).find((v) => v.n === currentOf(s, id));

/** Her words, or her word for an empty value, differ from what is live. */
export const changed = (s: Tpl): boolean => {
  const v = versionNow(s, s.open);
  return (
    !v || v.subject !== s.subject || v.body !== s.body || s.fallback !== (s.fallbacks[s.open] ?? '')
  );
};

/** The variable that would hold a send: one with no value and no word to use instead, or an unknown one. */
export const heldBy = (s: Tpl): string | undefined =>
  variablesOf(`${s.subject} ${s.body}`).find(
    (v) => v.state === 'unknown' || (v.state === 'empty' && s.fallback.trim() === ''),
  )?.name;

export function reduceTpl(s: Tpl, a: TplAction): Tpl {
  switch (a.type) {
    case 'tpl-open': {
      const v = versionNow(s, a.id);
      return {
        ...s,
        open: a.id,
        subject: v?.subject ?? '',
        body: v?.body ?? '',
        fallback: s.fallbacks[a.id] ?? '',
        preview: false,
        tested: false,
        justSaved: false,
      };
    }
    case 'tpl-new': {
      const id = `mine-${s.drafts.length + 1}`;
      const made: TemplateRec = {
        id,
        purpose: 'updates',
        name: '',
        line: 'hello@lumennotes.example',
        versions: [{ n: 1, at: '2026-11-18T17:00:00Z', subject: '', body: '' }],
      };
      return {
        ...s,
        drafts: [...s.drafts, made],
        open: id,
        subject: '',
        body: '',
        fallback: '',
        preview: false,
        tested: false,
        justSaved: false,
      };
    }
    case 'tpl-name':
      return {
        ...s,
        drafts: s.drafts.map((x) => (x.id === s.open ? { ...x, name: a.text } : x)),
      };
    case 'tpl-purpose':
      return {
        ...s,
        drafts: s.drafts.map((x) => (x.id === s.open ? { ...x, purpose: a.purpose } : x)),
      };
    case 'tpl-line':
      return { ...s, lines: { ...s.lines, [s.open]: a.line } };
    case 'tpl-subject':
      return { ...s, subject: a.text, tested: false, justSaved: false };
    case 'tpl-body':
      return { ...s, body: a.text, tested: false, justSaved: false };
    case 'tpl-fallback':
      return { ...s, fallback: a.text, tested: false, justSaved: false };
    case 'tpl-preview':
      return { ...s, preview: !s.preview };
    case 'tpl-test':
      // She can send a test to herself while a variable has no value: it shows what would be held.
      return s.open ? { ...s, tested: true } : s;
    case 'tpl-save': {
      if (!s.open || !changed(s) || s.body.trim() === '') return s;
      const n = (versionsOf(s, s.open).at(-1)?.n ?? 0) + 1;
      const v: VersionRec = { n, subject: s.subject, body: s.body, at: '2026-11-18T17:00:00Z' };
      return {
        ...s,
        saved: { ...s.saved, [s.open]: [...(s.saved[s.open] ?? []), v] },
        current: { ...s.current, [s.open]: n },
        fallbacks: { ...s.fallbacks, [s.open]: s.fallback },
        justSaved: true,
      };
    }
    case 'tpl-use': {
      const v = versionsOf(s, s.open).find((x) => x.n === a.n);
      return v
        ? {
            ...s,
            current: { ...s.current, [s.open]: a.n },
            subject: v.subject,
            body: v.body,
            justSaved: false,
          }
        : s;
    }
  }
}

export function tplScreen(a: TplAction): Screen | undefined {
  return a.type === 'tpl-open' || a.type === 'tpl-new' ? 'template' : undefined;
}
