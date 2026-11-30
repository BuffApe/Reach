/**
 * The email as it arrives (C-069, C-088): her layout, the signature of the line it goes from, and the
 * one footer rule. The layout screen, a template's preview and the update card all read it here, so
 * a receipt, a flow's email and an update end the same way.
 */
import type { EmailPreviewProps } from '../apps/app/src/screens/EmailPreview.tsx';
import { layoutNow, signatureNow } from './look-store.ts';
import type { Common } from './screen-common.ts';
import type { Page } from './store.ts';

/** Her postal address on one line, or empty when she has not given it (C-063). */
export const addressLine = (page: Page): string =>
  page.topics.addressSaved ? page.topics.address.split('\n').join(', ') : '';

/** A signature on one line, the way the preview prints it. */
export const oneLine = (text: string): string => text.split('\n').join(' · ');

/**
 * The frame, signature and footer of an email from one line. A receipt, a code or a reset (a
 * transactional one) carries a link to preferences; every other email, an unsubscribe link.
 */
export function emailParts(
  page: Page,
  c: Common,
  line: string,
  transactional: boolean,
): Omit<EmailPreviewProps, 'body' | 'subject' | 'from'> {
  const look = page.reaches.look;
  const layout = layoutNow(look, 'layout-main');
  const sig = line.startsWith('support@') ? 'sig-support' : 'sig-maya';
  return {
    name: layout?.name ?? '',
    style: layout?.color ?? 'bold',
    logo: layout?.logo ?? false,
    signature: oneLine(signatureNow(look, sig) ?? ''),
    address: addressLine(page) || c.t('app.look.addressMissing'),
    unsubscribe: c.t(transactional ? 'app.look.preferences' : 'app.look.unsubscribe'),
    host: c.t('app.look.host'),
  };
}
