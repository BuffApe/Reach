import { z } from 'zod';

/** What an attachment is: images and PDFs open in the app's viewer; the others are saved. */
export const FILE_KINDS = ['pdf', 'image', 'sheet', 'video', 'file'] as const;

/** A link goes only where a web address goes: the app opens it, so nothing else is let in. */
const href = z
  .string()
  .max(2_000)
  .regex(/^https?:\/\//i);

/**
 * One part of a cleaned mail (C-112): only what Reach's mail view can draw. Channels cleans an
 * email's HTML into these; nothing in them is HTML, so nothing in them can run.
 */
export const mailBlock = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('heading'), id: z.string().max(20), text: z.string().max(5_000) }),
  z.object({ kind: z.literal('para'), id: z.string().max(20), text: z.string().max(5_000) }),
  z.object({ kind: z.literal('image'), id: z.string().max(20), alt: z.string().max(200) }),
  z.object({
    kind: z.literal('link'),
    id: z.string().max(20),
    text: z.string().max(200),
    address: z.string().max(200),
    href,
  }),
]);

/** One attachment: its name, kind and size. Its content stays with the provider. */
export const mailFile = z.object({
  id: z.string().max(20),
  name: z.string().max(200),
  kind: z.enum(FILE_KINDS),
  bytes: z.number().int().min(0),
});

/** How one email reads when there is more to it than its words. */
export const mail = z.object({
  blocks: z.array(mailBlock).max(400),
  /** The earlier mail it repeats, as plain paragraphs, folded until someone opens it. */
  quoted: z.string().max(20_000).optional(),
  /** What `quoted` holds is a mail that was forwarded. */
  forwarded: z.boolean().optional(),
  files: z.array(mailFile).max(50).optional(),
  /** The domain the provider could not confirm the mail came from. */
  unconfirmed: z.string().max(255).optional(),
});

export type Mail = z.infer<typeof mail>;
