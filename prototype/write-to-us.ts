// Write to us (C-130): a mail to Reach's support address, the host's setting
// (`settings.reach.supportEmail`; the app gets it with Home's tile). The prototype's sample address.
import { openPage } from '../apps/app/src/screens/open-page.ts';
import { SUPPORT_EMAIL } from './data/console-sending.ts';

export const writeToUs = () => openPage(`mailto:${SUPPORT_EMAIL}`);
