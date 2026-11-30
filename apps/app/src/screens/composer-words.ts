import { useT } from '@buffcore/i18n/react';
import type { ComposerWords } from '../../../../design/components/Composer.tsx';

/**
 * The composer's own words, as a reply on a thread has them (C-020, C-116); the new email
 * (`WriteDock`) and a note change only the few that differ.
 */
export function useComposerWords(): ComposerWords {
  const t = useT();
  return {
    reply: t('app.thread.reply'),
    note: t('app.thread.note'),
    from: t('app.thread.fromWord'),
    to: t('app.thread.toWord'),
    private: t('app.thread.private'),
    attach: t('app.thread.attach'),
    remove: t('app.thread.remove'),
    later: t('app.thread.later'),
    remind: t('app.remind.title'),
    more: t('app.thread.addTo'),
    close: t('app.close'),
    copies: t('app.write.copies'),
    copiesShort: t('app.write.copiesShort'),
    send: t('app.thread.send'),
    sending: t('app.thread.sending'),
    sent: t('app.thread.sent'),
    undo: t('app.thread.undo'),
    failed: t('app.thread.failed'),
    offline: t('app.thread.offline'),
  };
}
