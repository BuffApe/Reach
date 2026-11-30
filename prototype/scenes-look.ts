// Layouts and signatures (C-088): a layout per domain, a signature per person and line, and one in
// a sample email with the footer. Saving says which addresses it changes; after it she can go back.
// Sample text, in English.
import { LINES } from './data/flows.ts';
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';

/** Her addresses on her domain, from the model: the layout frames each one. */
const lines = new Intl.ListFormat('en-US', { style: 'long', type: 'conjunction' }).format(LINES);
const look = {
  ...shell,
  layouts: [
    {
      id: 'layout-main',
      name: 'Lumen Notes',
      help: `lumennotes.example · ${LINES.length} addresses`,
      style: 'bold',
    },
    {
      id: 'layout-plain',
      name: 'Plain',
      help: 'Your emails until your own address is ready',
      style: 'plain',
    },
  ],
  // Each one line (SEND-16): a person's face, or the workspace's mark for a shared line.
  signatures: [
    { id: 'sig-maya', name: 'Maya Torres', help: 'Maya · Every email you send' },
    {
      id: 'sig-support',
      name: 'support@lumennotes.example',
      help: 'The Lumen Notes team · Ends emails from support@, in place of yours',
      mark: 'Lumen Notes',
    },
  ],
  onOpen: tap,
};
const item = {
  ...shell,
  kind: 'layout',
  name: 'Lumen Notes',
  style: 'bold',
  logo: true,
  logoFrom: 'site',
  logoFile: 'lumen-notes-mark.png',
  brand: 'Lumen Notes',
  signature: 'Maya · Lumen Notes',
  usedBy: `lumennotes.example · ${LINES.length} addresses`,
  // Each explanation one caption (SEND-16).
  saveNote: `Changes every email from ${lines} from now on, scheduled ones too. You can go back.`,
  address: '12 Main Street, Suite 4, Brooklyn, NY 11201',
  changed: false,
  onName: tap,
  onStyle: tap,
  onLogo: tap,
  onLogoFrom: tap,
  onSignature: tap,
  onSave: tap,
  onAddress: tap,
};

export const lookScenes: Scene[] = [
  ...withStates('layouts-and-signatures', 'Layouts and signatures', 'ShellLookView', look),
  one('look-layout', 'Layout · in a sample email', 'ShellLookItemView', item),
  one('look-layout-soft', 'Layout · a soft frame, no logo', 'ShellLookItemView', {
    ...item,
    style: 'soft',
    logo: false,
    changed: true,
  }),
  one('look-logo-file', 'Layout · a logo she picked', 'ShellLookItemView', {
    ...item,
    logoFrom: 'file',
    changed: true,
  }),
  one('look-no-address', 'Layout · her postal address is missing', 'ShellLookItemView', {
    ...item,
    address: '',
  }),
  one('look-signature', "Signature · a shared line's own", 'ShellLookItemView', {
    ...item,
    kind: 'signature',
    name: 'support@lumennotes.example',
    signature: 'The Lumen Notes team\nWe read every reply.',
    usedBy: 'Ends emails from support@lumennotes.example, in place of yours',
    saveNote:
      'Changes how every email from support@lumennotes.example ends, replies too. You can go back.',
  }),
  one('look-saved', 'Layout · saved, with the way back', 'ShellLookItemView', {
    ...item,
    saved: true,
    onUndo: tap,
  }),
  {
    ...one('desktop-look', 'Layout · desktop', 'ShellLookItemView', item),
    frame: 'desktop',
  } as Scene,
];

export const lookFlows = [
  {
    key: 'how-her-emails-look',
    title: 'How her emails look',
    steps: [
      {
        scene: 'layouts-and-signatures',
        caption: 'A layout per domain, and each signature says which emails it ends.',
      },
      {
        scene: 'look-layout',
        caption: 'The addresses it frames, the logo and where it came from, and the footer.',
      },
      { scene: 'look-no-address', caption: 'Without a postal address, the footer says so first.' },
      { scene: 'look-signature', caption: "A shared line's own signature." },
      { scene: 'look-saved', caption: 'Saved for every email from now on, with a way back.' },
    ],
  },
];
