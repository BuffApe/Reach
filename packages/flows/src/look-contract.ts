import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import {
  LAYOUT_NAME_MAX,
  LOGO_FILE_MAX,
  LOGO_FROM,
  SIGNATURE_KINDS,
  SIGNATURE_MAX,
  STYLES,
} from './look-vocabulary.ts';

/** Who may change how emails look: the signed-in member in the app; never a machine or the AI. */
const CLOSED =
  'How her emails look is chosen by the owner in the app; machines and the AI do not change it';

/**
 * One layout: the frame of the emails sent from the lines on a domain. `id` is the domain's ID, or
 * `shared` for the shared address used until her own is ready. A domain she has not changed has the
 * default (`saved` false): her business's name, a plain frame.
 */
export const layoutRow = z.object({
  id: z.string(),
  domainId: zId.nullable(),
  /** The domain's name; none for the shared address. */
  domain: z.string().nullable(),
  name: z.string(),
  style: z.enum(STYLES),
  logo: z.boolean(),
  logoFrom: z.enum(LOGO_FROM),
  /** The file she picked, by name; none until she has. */
  logoFile: z.string().nullable(),
  /** The addresses it frames. */
  lines: z.array(z.string()),
  saved: z.boolean(),
});

/**
 * One signature: the caller's own, or a line's. `id` is the person's or the line's ID. Until it is
 * saved the words are a suggestion (`saved` false) and no email ends with them.
 */
export const signatureRow = z.object({
  id: zId,
  kind: z.enum(SIGNATURE_KINDS),
  /** The person's name, or the line's address. */
  name: z.string(),
  body: z.string(),
  saved: z.boolean(),
});

export const look = z.object({
  layouts: z.array(layoutRow),
  signatures: z.array(signatureRow),
});

export const getLook = route({
  method: 'GET',
  path: '/v1/ext/flows/look',
  response: look,
  name: 'get_look',
  description:
    'Read how the workspace’s emails look: a layout for the shared address and one for each domain (the default drawn from the site profile until the owner changes it), with the addresses each frames, and the signatures: the caller’s own and one for each email line.',
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const saveLayout = route({
  method: 'PUT',
  path: '/v1/ext/flows/look/layout',
  body: z.object({
    /** One of the workspace’s own domains; none for the shared address. */
    domainId: zId.nullable(),
    name: z.string().trim().min(1).max(LAYOUT_NAME_MAX),
    style: z.enum(STYLES),
    logo: z.boolean(),
    logoFrom: z.enum(LOGO_FROM),
    logoFile: z.string().trim().min(1).max(LOGO_FILE_MAX).nullable().default(null),
  }),
  response: layoutRow,
  name: 'save_layout',
  action: { risk: 'low' },
  description:
    'Save the layout of a domain (or of the shared address with no domain): its name, how bold the frame is, and the logo. Every email sent from a line on it ends with the footer from then on. Answers 400 for a domain that is not one of the workspace’s own.',
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const saveSignature = route({
  method: 'PUT',
  path: '/v1/ext/flows/look/signature',
  body: z.object({
    kind: z.enum(SIGNATURE_KINDS),
    /** The caller’s own ID for a person (nobody signs for another), or one of the workspace’s own lines. */
    ownerId: zId,
    body: z.string().trim().min(1).max(SIGNATURE_MAX),
  }),
  response: signatureRow,
  name: 'save_signature',
  action: { risk: 'low' },
  description:
    'Save the words that end an email: the caller’s own, or a line’s (which wins on that line). Answers 403 for another person’s signature and 400 for a line that is not one of the workspace’s own.',
  carries: ['content', 'contact'],
  closedBecause: CLOSED,
});

export const frameEmail = route({
  method: 'POST',
  path: '/v1/ext/flows/look/frame',
  body: z.object({
    /** The line the email goes from: one of the workspace’s own. */
    lineId: zId,
    /** What the email says. */
    body: z.string().max(200_000),
    /** The link at its foot, already made for this person and message (contacts.preference_link). */
    footer: z.string().max(2000).optional(),
  }),
  response: z.object({ body: z.string() }),
  name: 'frame_email',
  action: { risk: 'low' },
  description:
    'Put the frame around an email before it goes: after its words, the signature of the line it is sent from (else its owner’s), the business’s postal address and the footer link the sender made. Every email on every line passes this, so a composed email ends like a flow’s. Answers 400 for a line that is not one of the workspace’s own.',
  carries: ['content', 'contact'],
  closedBecause: 'Other packages ask through `useAction`; machines and the AI do not reach it',
});
