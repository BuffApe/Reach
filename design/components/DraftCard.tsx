import { Button, Icon, IconButton, type IconName, Text } from '@buffcore/ui';
import { Fragment } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Key } from '../parts/Key.tsx';
import { Sep } from '../parts/Sep.tsx';

/**
 * Where the AI's draft stands. `used` went into the composer; `sent` went by itself (Alone, after
 * the dial); `answered`: a teammate replied first, so the draft waits to be put away.
 */
export type DraftState =
  | 'drafting'
  | 'ready'
  | 'unsure'
  | 'edited'
  | 'used'
  | 'sent'
  | 'undone'
  | 'answered';

/** How sure the AI is, as a look: the words come from the caller. */
export type DraftConfidence = 'high' | 'medium' | 'low';

/** The words of the card's states, through the caller's `t()`. */
export interface DraftWords {
  /** "Draft from the AI". */
  title: string;
  drafting: string;
  /** Said when the AI is not sure and leaves it to the person. */
  unsure: string;
  edited: string;
  /** "It's in your reply." */
  used: string;
  sent: string;
  undone: string;
  undo: string;
  /** "Sam answered Kofi 1 minute ago.": who replied first, for `answered`. */
  answered?: string;
  /** The close button's name, read aloud. */
  dismiss?: string;
}

export interface DraftCardProps {
  state: DraftState;
  /** The draft, in full, as the person will read it. */
  draft?: string;
  /** "Very sure". */
  confidenceLabel?: string;
  confidence?: DraftConfidence;
  /** Where it came from ("From your sharing help page"). */
  why?: string;
  /** The writing style it used ("Support: clear and patient"). */
  style?: string;
  /**
   * "Use this draft": it goes into her reply, and she sends it. With the dial (C-075), Ask first
   * names the action and who it reaches ("Send to Ines"). Not for Alone.
   */
  primaryLabel?: string;
  onPrimary?: () => void;
  /** The key that uses it, on a computer ("Tab"): never a key that sends. */
  primaryKey?: string;
  /** "Edit first"; "Write it yourself" when it is not sure; "Put it away" once answered. */
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** One caption under the actions, when it says something of its own (why angry mail waits). */
  note?: string;
  /** After it was used or sent: the undo, while it is open. */
  onUndo?: () => void;
  onDismiss?: () => void;
  /**
   * On a computer: the source beside the title, the body at `body-sm`, and the body and actions
   * under the title, not under the glyph.
   */
  aligned?: boolean;
  words: DraftWords;
}

/** What happened to the draft, as one line with a glyph, for the states that say so. */
const DONE: Partial<Record<DraftState, { icon: IconName; word: keyof DraftWords }>> = {
  used: { icon: 'circle-check', word: 'used' },
  sent: { icon: 'circle-check', word: 'sent' },
  undone: { icon: 'undo-2', word: 'undone' },
};

/**
 * The AI's draft as a card above the composer, in three tiers as look C draws it: the head (a pen
 * glyph, "Draft from the AI", then where it came from and how sure on one caption line), the body
 * in the bubbles' size, and "Use this draft" (the primary) with "Edit first". A caption follows
 * only when it says something of its own. Nothing goes out by it unless the dial is set to Alone,
 * and then it says so, with an undo.
 */
export function DraftCard(p: DraftCardProps) {
  const { state } = p;
  const showDraft = p.draft && (state === 'ready' || state === 'edited' || state === 'sent');
  const acting = state === 'ready' || state === 'edited';
  const asks = acting || state === 'unsure' || state === 'answered';
  const done = DONE[state];
  return (
    <View style={styles.card}>
      <Head {...p} />
      <View style={styles.rest(Boolean(p.aligned))}>
        {state === 'drafting' ? <Line icon="loader-circle" text={p.words.drafting} /> : null}
        {state === 'unsure' ? (
          <Line icon="circle-help" ink="attention-ink" text={p.words.unsure} />
        ) : null}
        {state === 'answered' ? <Line icon="users" text={p.words.answered ?? ''} /> : null}
        {showDraft ? <Text variant={p.aligned ? 'body-sm' : 'body'}>{p.draft}</Text> : null}
        {done ? (
          <View style={styles.row}>
            <Line
              icon={done.icon}
              ink={state === 'undone' ? 'text-muted' : 'success-solid'}
              text={p.words[done.word] ?? ''}
            />
            {state !== 'undone' && p.onUndo ? (
              <Button size="sm" variant="ghost" onPress={p.onUndo}>
                {p.words.undo}
              </Button>
            ) : null}
          </View>
        ) : null}
        {asks ? <Actions {...p} acting={acting} /> : null}
        {asks && p.note ? (
          <Text variant="caption" color="text-muted">
            {p.note}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** "Use this draft" (with its key on a computer), the second action, and a quiet third. */
function Actions(p: DraftCardProps & { acting: boolean }) {
  return (
    <View style={styles.row}>
      {p.acting && p.primaryLabel ? (
        <Button size="md" onPress={p.onPrimary}>
          {p.primaryLabel}
        </Button>
      ) : null}
      {p.acting && p.primaryLabel && p.primaryKey ? <Key>{p.primaryKey}</Key> : null}
      {p.secondaryLabel ? (
        <Button
          size="md"
          variant="secondary"
          icon={p.state === 'answered' ? undefined : 'pen-line'}
          onPress={p.onSecondary}
        >
          {p.secondaryLabel}
        </Button>
      ) : null}
    </View>
  );
}

/**
 * The pen glyph, the title, then where it came from and how sure, and the close. On a phone the
 * title is at the body's size with the caption under it; on a computer (`aligned`) the caption
 * sits beside the title, as the desk draws it.
 */
function Head(p: DraftCardProps) {
  // How sure it is says something only while there is a draft to judge.
  const sure = p.state === 'ready' || p.state === 'edited' || p.state === 'sent';
  const confidence = sure ? p.confidenceLabel : undefined;
  const bits: Bit[] = [p.why, p.style]
    .filter((x): x is string => Boolean(x))
    .map((text) => ({ text, ink: 'text-muted' }));
  if (confidence) {
    bits.push({ text: confidence, ink: p.confidence === 'low' ? 'attention-ink' : 'text-muted' });
  }
  if (p.state === 'edited') bits.push({ text: p.words.edited, ink: 'text-body', strong: true });
  return (
    <View style={styles.head}>
      <View style={styles.glyph}>
        <Icon name="pen-line" size="sm" color="text-body" />
      </View>
      <View style={p.aligned ? styles.beside : styles.grow}>
        <Text
          variant={p.aligned ? 'label' : 'body'}
          weight={p.aligned ? 'bold' : 'semibold'}
          color="text-strong"
        >
          {p.words.title}
        </Text>
        {bits.length > 0 ? <Caption bits={bits} /> : null}
      </View>
      {p.onDismiss && p.words.dismiss ? (
        <View style={styles.close}>
          <IconButton icon="x" label={p.words.dismiss} size="sm" onPress={p.onDismiss} />
        </View>
      ) : null}
    </View>
  );
}

type Ink = 'text-muted' | 'attention-ink' | 'success-solid' | 'text-body';
type Bit = { text: string; ink: Ink; strong?: boolean };

/**
 * The head's caption line as one run of text, so it wraps inside the card at any width and in any
 * language. Each dot is bound to the word before it (a no-break space), so a wrapped line never
 * starts with "·".
 */
function Caption({ bits }: { bits: readonly Bit[] }) {
  return (
    <View style={styles.words}>
      <Text variant="caption" color="text-muted">
        {bits.map((b, i) => (
          <Fragment key={b.text}>
            {i > 0 ? ' ' : null}
            {i > 0 ? <Sep /> : null}
            {i > 0 ? ' ' : null}
            <Text variant="caption" weight={b.strong ? 'semibold' : 'regular'} color={b.ink}>
              {b.text}
            </Text>
          </Fragment>
        ))}
      </Text>
    </View>
  );
}

/** A glyph and a few words: drafting, not sure, answered, used, sent, undone. Never a tinted box. */
function Line({ icon, ink = 'text-muted', text }: { icon: IconName; ink?: Ink; text: string }) {
  // The words wrap beside the glyph: a longer language never runs past the card.
  return (
    <View style={styles.line}>
      <Icon name={icon} size="sm" color={ink} />
      <View style={styles.words}>
        <Text variant="body-sm" color="text-body">
          {text}
        </Text>
      </View>
    </View>
  );
}

/** The glyph's width: the body starts this far in, plus the head's gap, when it is aligned. */
const GLYPH = 24;

const styles = StyleSheet.create((theme) => ({
  card: {
    gap: theme.space['space-3'],
    paddingVertical: theme.space['space-3'],
    paddingHorizontal: theme.space['space-4'],
    borderRadius: theme.radius['radius-panel'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-overlay'],
  },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-2'] },
  /** On the title's line: its 44 px tap overhangs the head, so no band opens under the title. */
  close: { marginVertical: -theme.space['space-3'], marginEnd: -theme.space['space-2'] },
  glyph: {
    width: GLYPH,
    height: GLYPH,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['radius-sm'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-sunken'],
  },
  grow: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  rest: (aligned: boolean) => ({
    gap: theme.space['space-3'],
    paddingStart: aligned ? GLYPH + theme.space['space-2'] : 0,
  }),
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: theme.space['space-2'],
    rowGap: theme.space['space-1'],
  },
  // On a computer the caption sits beside the title, and wraps under it when it can't.
  beside: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: theme.space['space-2'],
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    flexShrink: 1,
    minWidth: 0,
  },
  words: { flexShrink: 1, minWidth: 0 },
}));
