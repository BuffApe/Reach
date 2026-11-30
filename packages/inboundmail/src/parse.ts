import PostalMime from 'postal-mime';
import type { Parsed } from './payload.ts';

/**
 * Read a raw mail once: who wrote it, its words, its HTML and what it attached. The parser is the only
 * place that knows the MIME format. Null for bytes that are not a mail it can read, so one broken mail
 * is passed over instead of failing the provider's post again and again.
 */
export async function parseMail(raw: Uint8Array): Promise<Parsed | null> {
  try {
    const mail = await PostalMime.parse(raw, { attachmentEncoding: 'arraybuffer' });
    return {
      from: mail.from?.address ?? null,
      subject: mail.subject ?? '',
      text: mail.text ?? '',
      html: mail.html ?? null,
      attachments: mail.attachments.map((file) => ({
        name: file.filename ?? null,
        type: file.mimeType,
        inline: file.disposition === 'inline' && Boolean(file.contentId),
        bytes: typeof file.content === 'string' ? file.content.length : file.content.byteLength,
      })),
    };
  } catch {
    return null;
  }
}
