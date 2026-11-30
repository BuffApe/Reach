/**
 * The look slice (C-088): the layout or signature open, its working words, and what she saved. A
 * layout frames every email on its domain; a signature belongs to a person or a shared line. What
 * was there before a save is kept, so she can go back.
 */
import { type LogoFrom, type LookColor, layoutById, signatureById } from './data/look.ts';
import type { Screen } from './screen-names.ts';

export interface LayoutDraft {
  name: string;
  color: LookColor;
  logo: boolean;
  logoFrom: LogoFrom;
}

export interface LookSlice {
  open: string;
  name: string;
  color: LookColor;
  logo: boolean;
  logoFrom: LogoFrom;
  body: string;
  /** Saved changes, by id. */
  layouts: Record<string, LayoutDraft>;
  signatures: Record<string, string>;
  /** What each was before its last save: the way back. */
  before: { layouts: Record<string, LayoutDraft>; signatures: Record<string, string> };
  justSaved: boolean;
}

export const noLook: LookSlice = {
  open: '',
  name: '',
  color: 'bold',
  logo: true,
  logoFrom: 'site',
  body: '',
  layouts: {},
  signatures: {},
  before: { layouts: {}, signatures: {} },
  justSaved: false,
};

export type LookAction =
  | { type: 'look-open'; id: string }
  | { type: 'look-name'; text: string }
  | { type: 'look-color'; color: LookColor }
  | { type: 'look-logo' }
  | { type: 'look-logo-from' }
  | { type: 'look-body'; text: string }
  | { type: 'look-save' }
  | { type: 'look-undo' };

/** The layout as she has it now: her saved changes over the sample. */
export function layoutNow(s: LookSlice, id: string) {
  const base = layoutById(id);
  return base ? { ...base, ...s.layouts[id] } : undefined;
}

export const signatureNow = (s: LookSlice, id: string): string | undefined =>
  s.signatures[id] ?? signatureById(id)?.body;

/** The working fields, set from what is saved. */
function fieldsOf(s: LookSlice, id: string) {
  const layout = layoutNow(s, id);
  return {
    name: layout?.name ?? '',
    color: layout?.color ?? ('bold' as LookColor),
    logo: layout?.logo ?? true,
    logoFrom: layout?.logoFrom ?? ('site' as LogoFrom),
    body: signatureNow(s, id) ?? '',
  };
}

export function reduceLook(s: LookSlice, a: LookAction): LookSlice {
  switch (a.type) {
    case 'look-open':
      return { ...s, ...fieldsOf(s, a.id), open: a.id, justSaved: false };
    case 'look-name':
      return { ...s, name: a.text, justSaved: false };
    case 'look-color':
      return { ...s, color: a.color, justSaved: false };
    case 'look-logo':
      return { ...s, logo: !s.logo, justSaved: false };
    case 'look-logo-from':
      return { ...s, logoFrom: s.logoFrom === 'site' ? 'file' : 'site', justSaved: false };
    case 'look-body':
      return { ...s, body: a.text, justSaved: false };
    case 'look-save':
      if (layoutById(s.open)) {
        if (s.name.trim() === '') return s;
        const was = layoutNow(s, s.open);
        const prior = was
          ? { name: was.name, color: was.color, logo: was.logo, logoFrom: was.logoFrom }
          : undefined;
        return {
          ...s,
          justSaved: true,
          layouts: {
            ...s.layouts,
            [s.open]: { name: s.name.trim(), color: s.color, logo: s.logo, logoFrom: s.logoFrom },
          },
          before: prior
            ? { ...s.before, layouts: { ...s.before.layouts, [s.open]: prior } }
            : s.before,
        };
      }
      if (!signatureById(s.open) || s.body.trim() === '') return s;
      return {
        ...s,
        justSaved: true,
        signatures: { ...s.signatures, [s.open]: s.body },
        before: {
          ...s.before,
          signatures: { ...s.before.signatures, [s.open]: signatureNow(s, s.open) ?? '' },
        },
      };
    case 'look-undo': {
      const layout = s.before.layouts[s.open];
      const sig = s.before.signatures[s.open];
      const next = {
        ...s,
        justSaved: false,
        layouts: layout ? { ...s.layouts, [s.open]: layout } : s.layouts,
        signatures: sig !== undefined ? { ...s.signatures, [s.open]: sig } : s.signatures,
      };
      return { ...next, ...fieldsOf(next, s.open) };
    }
  }
}

export function lookScreen(a: LookAction): Screen | undefined {
  return a.type === 'look-open' ? 'look-item' : undefined;
}
