import { openPage } from './open-page.ts';

/**
 * Write to Reach's team (C-130): a mail to the address the host sets as `settings.reach.supportEmail`, which the
 * app is given with the pause it is about (Home's tile, the Send tab, the card, Results). The app has no support
 * screen; with no address there is nothing to open.
 */
export const writeToUs = (support: string): void => {
  if (support) openPage(`mailto:${support}`);
};
