import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ReadyNote } from './DomainRecord.tsx';
import { StatusNote } from './ForwardStep.tsx';
import { RouteRows } from './ReceiveRoutes.tsx';
import { SplitSteps } from './SplitSteps.tsx';
import { ruleStepOf, stillKeyOf } from './split-steps.ts';
import { comingOf, oneLine, useListWords, useMap } from './split-words.ts';

/** Whose steps a provider follows in its admin. */
export type SplitFamily = 'google' | 'microsoft' | 'zoho';

/** Not set up; the steps; the test mail out; it didn't arrive; it came, so free them up; working. */
export type SplitState = 'off' | 'steps' | 'waiting' | 'failed' | 'free' | 'on';

/** One of the team's addresses on the domain: whose it is, and whether it stays at the provider. */
export interface SplitAddress {
  address: string;
  /** A member's first name; a shared address has none, and reads as Shared. */
  owner?: string;
  /** A member's face; a shared address has none. */
  face?: { name: string; hue: number };
  kept: boolean;
}

/**
 * Keep Google Workspace, Microsoft 365 or Zoho for some inboxes (C-117): the domain's mail stays
 * at the provider, which passes on only the addresses that come here to Reach, server to server.
 */
export interface SplitProps {
  state: SplitState;
  /** "Keep … for some inboxes" is the way picked in the choices. */
  chosen: boolean;
  provider: string;
  family: SplitFamily;
  domain: string;
  /** Where the provider sends the addresses that come here: the one host to paste. */
  host: string;
  addresses: readonly SplitAddress[];
  /** The step open, from 0, or none. */
  open: number | null;
  /** The test mail's address: one nobody has, which the route names. */
  test: string;
  /** Why the last test didn't arrive: sent back by the provider, or nothing within the hour. */
  why?: 'returned' | 'silent';
  /** She looked while the test was out, inside the hour, and it wasn't here yet. */
  looked?: boolean;
  /** The words of how to undo it at the provider, open. */
  undo: boolean;
  onPick: () => void;
  onKept: (address: string, kept: boolean) => void;
  onStart: () => void;
  onStep: (step: number) => void;
  onSend: () => void;
  onLook: () => void;
  /** She freed the addresses up at the provider: it works. */
  onFreed: () => void;
  onChange: () => void;
  onUndo: (open: boolean) => void;
  onRemoved: () => void;
}

type Props = SplitProps & {
  /** The page's primary is sending's Check: the test mail waits for sending to be ready. */
  sendHere?: boolean;
  offline?: boolean;
  onCopy?: (text: string) => void;
};

/** Under way: its steps, its test, what to fix, or the addresses to free up. */
export const splitActive = (s?: SplitProps) =>
  s?.state === 'steps' || s?.state === 'waiting' || s?.state === 'failed' || s?.state === 'free';

/** Keeping the provider is the way picked, or it is set up: C-117's own states of the page. */
export const splitKeeping = (s?: SplitProps) => Boolean(s && (s.chosen || s.state !== 'off'));

/** The page's one primary is the split's: picked and not set up yet, or under way. */
export const splitLeads = (s?: SplitProps) => splitKeeping(s) && s?.state !== 'on';

/**
 * How to undo it at the provider: once they were freed up, the addresses put back first, so none
 * bounces. Before that, nothing was freed, so only what she did there; "I've undone it" and "Keep
 * it" are then the page's own actions (`SplitPrimary`, `SplitKeep`).
 */
function UndoWords(p: Props) {
  const t = useT();
  const list = useListWords();
  const coming = comingOf(p.addresses);
  const vars = {
    provider: p.provider,
    domain: p.domain,
    coming: list(coming),
    count: coming.length,
  };
  if (p.state !== 'on') {
    return (
      <Text variant="body-sm" color="text-body">
        {t(`app.split.undoLine.${p.family}`, vars)}
      </Text>
    );
  }
  return (
    <View style={styles.undo}>
      <Text variant="body-sm" color="text-body">
        {t(`app.split.undo.${p.family}`, vars)}
      </Text>
      <View style={styles.row}>
        <Button variant="secondary" disabled={p.offline} onPress={p.onRemoved}>
          {t('app.split.removed')}
        </Button>
        <Button variant="ghost" disabled={p.offline} onPress={() => p.onUndo(false)}>
          {t('app.split.keep')}
        </Button>
      </View>
    </View>
  );
}

/** Working: where each address lands, how to bring another here, and Undo. */
function Working(p: Props) {
  const t = useT();
  const list = useListWords();
  const vars = { provider: p.provider, coming: list(comingOf(p.addresses)) };
  return (
    <>
      <ReadyNote title={t('app.split.on.title', vars)} />
      <RouteRows routes={useMap(p, true)} />
      <Text variant="body-sm" color="text-muted">
        {t('app.split.on.more', vars)}
      </Text>
      {p.undo ? (
        <UndoWords {...p} />
      ) : (
        <View style={styles.start}>
          <Button variant="ghost" disabled={p.offline} onPress={() => p.onUndo(true)}>
            {t('app.split.undo')}
          </Button>
        </View>
      )}
    </>
  );
}

/** The way she picked, with Change. */
function Picked(p: Props) {
  const t = useT();
  return (
    <View style={styles.picked}>
      <View style={styles.grow}>
        <Text variant="body-sm" weight="semibold" color="text-strong">
          {t('app.split.picked', { provider: p.provider })}
        </Text>
      </View>
      <Button size="sm" variant="ghost" disabled={p.offline} onPress={p.onChange}>
        {t('app.domain.receive.change')}
      </Button>
    </View>
  );
}

/**
 * Under way: where hello@ stands right now, the test's news, the steps with one open, and how to
 * undo what she did at the provider. Once the test came through, the last step frees them up.
 */
function UnderWay(p: Props) {
  const t = useT();
  const list = useListWords();
  const coming = comingOf(p.addresses);
  const vars = {
    provider: p.provider,
    domain: p.domain,
    test: oneLine(p.test),
    coming: list(coming),
    count: coming.length,
  };
  const n = (p.open ?? 0) + 1;
  const before = p.state !== 'free';
  return (
    <>
      <Picked {...p} />
      {before ? (
        <Text variant="body-sm" color="text-muted">
          {t(stillKeyOf(p.family), { ...vars, rule: ruleStepOf(p.family) })}
        </Text>
      ) : null}
      {p.state === 'waiting' ? (
        <StatusNote tone="waiting" title={t('app.split.waiting.title')}>
          {t(p.looked ? 'app.split.waiting.yet' : 'app.split.waiting.body', vars)}
        </StatusNote>
      ) : null}
      {p.state === 'failed' && p.why ? (
        <StatusNote tone="attention" title={t('app.split.failed.title')}>
          {t(`app.split.failed.${p.why}`, { ...vars, n })}
        </StatusNote>
      ) : null}
      {p.state === 'free' ? <ReadyNote title={t('app.split.came', vars)} /> : null}
      {p.undo ? <UndoWords {...p} /> : <SplitSteps {...p} />}
      {before ? (
        <Text variant="body-sm" color="text-muted">
          {t(`app.split.undoLine.${p.family}`, vars)}
        </Text>
      ) : null}
    </>
  );
}

/**
 * Keeping the provider for some inboxes, once the steps are asked for: inside "Receive mail here",
 * in place of the record, as each of its states.
 */
export function SplitDelivery(p: Props) {
  return p.state === 'on' ? <Working {...p} /> : <UnderWay {...p} />;
}

const styles = StyleSheet.create((theme) => ({
  picked: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  grow: { flex: 1, minWidth: 0 },
  start: { alignItems: 'flex-start' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space['space-2'] },
  undo: { gap: theme.space['space-2'] },
}));
