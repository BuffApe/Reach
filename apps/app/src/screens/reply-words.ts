import { useT } from '@buffcore/i18n/react';
import type { ComposerAttachment } from '../../../../design/components/Composer.tsx';
import type { CheckStatus } from '../../../../design/components/GateRow.tsx';
import type { ThreadComposerProps } from './reply-types.ts';

/** What the reply's quiet line says the checks found: a file holding it, an opt-out, or all clear. */
export function useReplyChecks(p: ThreadComposerProps): { words: string; status: CheckStatus } {
  const t = useT();
  if (p.held === 'too-big') return { words: t('app.write.checks.tooBig'), status: 'blocked' };
  if (p.held === 'uploading') return { words: t('app.write.checks.uploading'), status: 'warning' };
  if (p.optedOut) return { words: t('app.thread.checks.optedOut'), status: 'warning' };
  return { words: t('app.thread.checks.pass'), status: 'pass' };
}

/** Her files' states in words: going up, or over the limit. */
export function useReplyFiles(p: ThreadComposerProps, limit: string): ComposerAttachment[] {
  const t = useT();
  return p.files.map((f) => ({
    ...f,
    note:
      f.state === 'uploading'
        ? t('app.write.file.uploading')
        : f.state === 'too-big'
          ? t('app.write.file.tooBig', { size: f.size ?? '', limit })
          : undefined,
  }));
}

/** How the From line names where it goes from: the address, and as whom when it is theirs. */
export function useFromLabel(p: ThreadComposerProps): string {
  const t = useT();
  return p.fromAs ? t('app.thread.fromAs', { address: p.from, name: p.fromAs }) : p.from;
}
