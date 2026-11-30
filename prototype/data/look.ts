/**
 * Layouts and signatures (C-088): the brand frame of an email, one per domain, and who signs.
 * Made up, never real. A layout's footer always has the postal address, the unsubscribe or
 * preferences link and "Sent with BuffApe Reach".
 */
export type LookColor = 'bold' | 'soft' | 'plain';
export const LOOK_COLORS: readonly LookColor[] = ['bold', 'soft', 'plain'];

/** Where the logo comes from: her site profile, or a file she picked instead. */
export type LogoFrom = 'site' | 'file';
/** The file she picks when she uses a different logo. */
export const LOGO_FILE = 'lumen-notes-mark.png';

export interface LayoutRec {
  id: string;
  name: string;
  color: LookColor;
  logo: boolean;
  logoFrom: LogoFrom;
  /** The domain it frames, and the lines on it. */
  domain: string;
  lines: string[];
}

export interface SignatureRec {
  id: string;
  /** A person's, or a shared line's own. */
  owner: { kind: 'person' | 'line'; name: string };
  body: string;
}

export const layouts: LayoutRec[] = [
  {
    id: 'layout-main',
    name: 'Lumen Notes',
    color: 'bold',
    logo: true,
    logoFrom: 'site',
    domain: 'lumennotes.example',
    lines: ['hello@lumennotes.example', 'billing@lumennotes.example', 'support@lumennotes.example'],
  },
  {
    id: 'layout-plain',
    name: 'Plain',
    color: 'plain',
    logo: false,
    logoFrom: 'site',
    domain: 'Reach shared address',
    lines: [],
  },
];

export const signatures: SignatureRec[] = [
  { id: 'sig-maya', owner: { kind: 'person', name: 'Maya Torres' }, body: 'Maya\nLumen Notes' },
  {
    id: 'sig-support',
    owner: { kind: 'line', name: 'support@lumennotes.example' },
    body: 'The Lumen Notes team\nWe read every reply.',
  },
];

export const layoutById = (id: string) => layouts.find((x) => x.id === id);
export const signatureById = (id: string) => signatures.find((x) => x.id === id);
