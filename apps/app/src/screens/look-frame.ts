/**
 * The email as it arrives (C-088): her layout (the one on the domain of the address it goes from), the
 * signature of that address (else its owner's) and the one footer rule. The layout screen and a template's
 * preview both read it here, so a receipt, a flow's email and a test end the same way.
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { getLook } from 'flows-extension/look-contract';
import type { EmailPreviewProps } from './EmailPreview.tsx';

export type LookData = RouteOutput<typeof getLook>;
export type LayoutItem = LookData['layouts'][number];
export type SignatureItem = LookData['signatures'][number];

/** A signature on one line, the way the preview prints it. */
export const oneLine = (text: string): string =>
  text
    .split('\n')
    .filter((part) => part.trim() !== '')
    .join(' · ');

/** The layout that frames an address: the one on its domain, else the first domain's, else the shared one. */
export function layoutFor(look: LookData | undefined, address: string | undefined) {
  const all = look?.layouts ?? [];
  return (
    all.find((one) => address !== undefined && one.lines.includes(address)) ?? all[1] ?? all[0]
  );
}

/** The words that end an email from an address: its own signature, else its owner's; none when neither is saved. */
export function signatureFor(
  look: LookData | undefined,
  address: string | undefined,
  ownerId: string | null | undefined,
): string {
  const saved = (look?.signatures ?? []).filter((one) => one.saved);
  const own = saved.find((one) => one.kind === 'line' && one.name === address);
  const owner = saved.find((one) => one.kind === 'person' && one.id === ownerId);
  return (own ?? owner)?.body ?? '';
}

/**
 * The frame, signature and footer of an email from one address. A receipt, a code or a reset (a
 * transactional one) carries a link to preferences; every other email, an unsubscribe link.
 */
export function emailFrame(
  t: (key: string) => string,
  look: LookData | undefined,
  from: { address: string | undefined; ownerId: string | null | undefined },
  options: { transactional: boolean; postal: string; business: string },
): Omit<EmailPreviewProps, 'body' | 'subject' | 'from'> {
  const layout = layoutFor(look, from.address);
  return {
    name: layout?.name ?? options.business,
    style: layout?.style ?? 'plain',
    logo: layout?.logo ?? false,
    ...(layout?.logo && layout.logoFrom === 'file' && layout.logoFile
      ? { logoLabel: layout.logoFile }
      : {}),
    signature: oneLine(signatureFor(look, from.address, from.ownerId)),
    address: options.postal || t('app.look.addressMissing'),
    unsubscribe: t(options.transactional ? 'app.look.preferences' : 'app.look.unsubscribe'),
    host: t('app.look.host'),
  };
}
