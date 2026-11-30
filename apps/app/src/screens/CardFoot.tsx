import { useT } from '@buffcore/i18n/react';
import type { ColorToken } from '@buffcore/tokens';
import { Button, Icon, type IconName, Page, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { UpdateCardViewProps } from './UpdateCardView.tsx';

export type CardFootProps = Pick<
  UpdateCardViewProps,
  | 'delivery'
  | 'tooMany'
  | 'notEnough'
  | 'now'
  | 'offline'
  | 'onLater'
  | 'onNow'
  | 'onAsk'
  | 'onUndo'
  | 'onEdit'
  | 'onTopUp'
  | 'topUpBy'
  | 'onRelease'
  | 'onResults'
> & {
  facts: Record<string, string> | undefined;
  /** A check blocks it: Send waits. */
  blocked: boolean;
  /** A phone's: a sheet's edge across the screen. Elsewhere it ends the centered column. */
  sheet: boolean;
};

/** Where it stands, as a glyph, a title and one or two short sentences: never a tinted box. */
interface Status {
  icon: IconName;
  ink: ColorToken;
  title: string;
  body?: string;
}

/** What the foot holds: where it stands, the buttons for what to do next, and a quiet hint. */
interface Foot {
  status?: Status;
  actions?: ReactNode;
  hint?: string;
}

type T = ReturnType<typeof useT>;

/**
 * The update card's foot (C-014, C-015, look C): before she decides, the full-width Send with "You
 * can undo until it goes." under it, or what to do when it can't go; after, where it stands
 * (scheduled, undone, sending, trying again, held for balance, sent) and the buttons for what's next.
 */
export function CardFoot(p: CardFootProps) {
  const t = useT();
  const decided = p.delivery !== 'draft' && p.delivery !== 'undone';
  const foot = decided ? after(p, t) : before(p, t);
  const status = foot.status ? <StatusLine {...foot.status} /> : null;
  const act = (
    <>
      {foot.actions}
      {foot.hint ? (
        <Text variant="caption" color="text-muted" align="center">
          {foot.hint}
        </Text>
      ) : null}
    </>
  );
  if (p.sheet) {
    return (
      <View style={styles.sheet}>
        {status}
        {act}
      </View>
    );
  }
  // On a tablet or computer the buttons end the column, never a column-wide slab (SEND-13).
  return (
    <Page width="narrow" density="compact" gap="space-3">
      {status}
      <View style={styles.end}>{act}</View>
    </Page>
  );
}

/** One full-width button. */
function Wide(p: { label: string; onPress?: () => void; quiet?: boolean; disabled?: boolean }) {
  return (
    <Button
      size="lg"
      fullWidth
      variant={p.quiet ? 'secondary' : 'primary'}
      disabled={p.disabled}
      onPress={p.onPress}
    >
      {p.label}
    </Button>
  );
}

/** Before she decides: Send, or what to do when nobody can get it. */
function before(p: CardFootProps, t: T): Foot {
  const f = p.facts;
  if (p.tooMany) {
    return {
      status: {
        icon: 'circle-alert',
        ink: 'error-ink',
        title: t('app.card.tooMany.title'),
        body: f ? t('app.card.tooMany.body', f) : undefined,
      },
      actions: <Wide quiet label={t('app.card.tooMany.ask')} onPress={p.onAsk} />,
    };
  }
  return {
    status:
      p.delivery === 'undone'
        ? {
            icon: 'undo-2',
            ink: 'text-muted',
            title: t('app.card.undone.title'),
          }
        : undefined,
    actions: (
      <Wide
        label={t(p.now ? 'app.card.now' : 'app.card.later')}
        disabled={p.blocked || p.offline}
        onPress={p.now ? p.onNow : p.onLater}
      />
    ),
    hint: t(p.blocked ? 'app.card.hint.blocked' : 'app.card.hint.undo'),
  };
}

const DONE = { icon: 'circle-check', ink: 'success-solid' } as const;

/** After she decides: where it stands, and the buttons for what is next. */
function after(p: CardFootProps, t: T): Foot {
  const f = p.facts;
  const undo = <UndoEdit onUndo={p.onUndo} onEdit={p.onEdit} t={t} />;
  switch (p.delivery) {
    case 'scheduled':
      return { status: { ...DONE, ...scheduled(p, t) }, actions: undo };
    // Still going out: how far it has got, and Undo for anyone it hasn't reached (SEND-11).
    case 'sending':
      return {
        status: {
          icon: 'loader-circle',
          ink: 'text-muted',
          title: f?.reached ? t('app.card.sending.progress', f) : t('app.card.sending.title'),
          body: t('app.card.scheduled.bodyNow'),
        },
        actions: <UndoEdit onUndo={p.onUndo} t={t} />,
      };
    case 'retrying':
      return {
        status: {
          icon: 'triangle-alert',
          ink: 'attention-ink',
          title: t('app.card.retrying.title'),
          body: t('app.card.retrying.body'),
        },
        actions: undo,
      };
    case 'held':
      return held(p, t);
    default:
      return {
        status: { ...DONE, title: t('app.card.sent.title'), body: t('app.card.sent.body') },
        actions: <Wide quiet label={t('app.card.sent.action')} onPress={p.onResults} />,
      };
  }
}

/** Held whole for balance, then ready once the money covers it: it waits for her "Send it now". */
function held(p: CardFootProps, t: T): Foot {
  const f = p.facts;
  return p.notEnough
    ? {
        status: { icon: 'pause', ink: 'attention-ink', title: t('app.card.held.title', f ?? {}) },
        // Only the Owner adds money (C-125): anyone else is told who does.
        actions: p.onTopUp ? (
          <Wide label={t('design.gate.topUp')} onPress={p.onTopUp} />
        ) : undefined,
        hint: p.topUpBy ? t('app.balance.ownerAdds', { first: p.topUpBy }) : undefined,
      }
    : {
        status: { ...DONE, title: t('app.card.held.ready') },
        actions: <Wide label={t('app.card.held.send', f ?? {})} onPress={p.onRelease} />,
        hint: t('app.card.hint.undo'),
      };
}

/**
 * Scheduled: when it goes, in her time, in one line ("Goes out tomorrow, 5:00 AM to 1:00 PM your
 * time."); going out now: that Undo still stops it for anyone it hasn't reached.
 */
function scheduled(p: CardFootProps, t: T): Pick<Status, 'title' | 'body'> {
  if (p.now) return { title: t('app.card.scheduled.now'), body: t('app.card.scheduled.bodyNow') };
  const f = p.facts;
  return {
    title: f?.first && f.last ? t('app.card.scheduled.span', f) : t('app.card.scheduled.title'),
  };
}

/** Undo, and Edit beside it: each half the width. */
function UndoEdit(p: { onUndo: () => void; onEdit?: () => void; t: T }) {
  return (
    <View style={styles.pair}>
      <View style={styles.half}>
        <Wide quiet label={p.t('app.card.undo')} onPress={p.onUndo} />
      </View>
      {p.onEdit ? (
        <View style={styles.half}>
          <Wide quiet label={p.t('app.card.edit')} onPress={p.onEdit} />
        </View>
      ) : null}
    </View>
  );
}

function StatusLine(s: Status) {
  return (
    <View style={styles.status}>
      <Icon name={s.icon} size="md" color={s.ink} />
      <View style={styles.words}>
        <Text variant="label" weight="semibold" color="text-strong">
          {s.title}
        </Text>
        {s.body ? (
          <Text variant="body-sm" color="text-muted">
            {s.body}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  sheet: {
    gap: theme.space['space-3'],
    paddingTop: theme.space['space-3'],
    paddingBottom: theme.space['space-4'],
    paddingHorizontal: theme.space['space-4'],
    borderTopStartRadius: theme.radius['radius-overlay'],
    borderTopEndRadius: theme.radius['radius-overlay'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-overlay'],
  },
  status: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  words: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  /** The column's end half: Send (or Undo and Edit) and its hint, at the column's end. */
  end: { width: '50%', alignSelf: 'flex-end', gap: theme.space['space-3'] },
  pair: { flexDirection: 'row', gap: theme.space['space-2'] },
  half: { flex: 1, minWidth: 0 },
}));
