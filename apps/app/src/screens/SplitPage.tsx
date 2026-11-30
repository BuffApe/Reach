import { useT } from '@buffcore/i18n/react';
import { Button } from '@buffcore/ui';
import { Card } from '../../../../design/components/Card.tsx';
import { ReadyNote } from './DomainRecord.tsx';
import type { SplitProps } from './SplitDelivery.tsx';
import { testStepOf } from './split-steps.ts';
import { comingOf } from './split-words.ts';

/** The primary's words and what it does, for where keeping the provider stands. */
function primaryOf(s: SplitProps, coming: number) {
  const open = s.open ?? 0;
  // Change, once the test came through: undoing it is the one thing to do; "Keep it" sits beside it.
  if (s.undo) return { key: 'app.split.removed', onPress: s.onRemoved };
  switch (s.state) {
    case 'off':
      return { key: 'app.split.start', onPress: s.onStart, none: coming === 0 };
    case 'steps':
      return open < testStepOf(s.family)
        ? { key: 'app.split.next', onPress: () => s.onStep(open + 1) }
        : { key: 'app.split.send', onPress: s.onSend };
    case 'waiting':
      return { key: 'app.split.look', onPress: s.onLook };
    case 'failed':
      return { key: 'app.split.sendAgain', onPress: s.onSend };
    default:
      return { key: 'app.split.freed', onPress: s.onFreed };
  }
}

/**
 * The page's one primary while keeping the provider is picked or under way (C-117): it follows the
 * step. Show me the steps; Next step until the route is whole; then send the test mail, look for
 * it again, or send another; once it came through, the addresses are freed up.
 */
export function SplitPrimary(p: { split: SplitProps; offline?: boolean }) {
  const t = useT();
  const coming = comingOf(p.split.addresses).length;
  const a = primaryOf(p.split, coming);
  return (
    <Button size="lg" fullWidth disabled={p.offline || a.none} onPress={a.onPress}>
      {t(a.key, { count: coming })}
    </Button>
  );
}

/** Beside "I've undone it" while Change is open: "Keep it" closes the undo's words. */
export function SplitKeep(p: { split: SplitProps; offline?: boolean }) {
  const t = useT();
  return (
    <Button
      size="lg"
      variant="secondary"
      disabled={p.offline}
      onPress={() => p.split.onUndo(false)}
    >
      {t('app.split.keep')}
    </Button>
  );
}

/**
 * Sending is ready, folded to one line while she keeps her provider, so this work is the first
 * screen. The card keeps its head, and "See the records" in it opens the card again, so the
 * address has the whole width.
 */
export function SendFolded(p: { sender: string; onOpen: () => void }) {
  const t = useT();
  return (
    <Card title={t('app.domain.title')} meta={t('app.split.records')} onMeta={p.onOpen}>
      <ReadyNote title={t('app.domain.sendReady')} body={p.sender} oneLine />
    </Card>
  );
}
