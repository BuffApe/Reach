import { Button, Icon, Text } from '@buffcore/ui';
import { useState } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { reachRadius } from '../reach-tokens.ts';
import { Figure } from './Figure.tsx';
import { CHECK_LOOK, type CheckStatus } from './GateRow.tsx';

export interface ApprovalCardProps {
  /** What is waiting, as the card's quiet head ("Update to send"). */
  title: string;
  /** Its topic, at the end of the head ("Product updates"). */
  topic?: string;
  /** Who it is from: the business ("Lumen Notes") and the address it goes out from. */
  from?: string;
  fromAddress?: string;
  /** An email's subject line; leave out for a text. */
  subject?: string;
  /** The email's words. `{first name}` marks a variable, drawn as a chip. */
  draft: string;
  /** Show every line of the draft, not its first few (a first email she reads in full). */
  full?: boolean;
  /** Who gets it ("287 people"), formatted by the caller; and an address beside it, optional. */
  people: string;
  peopleDetail?: string;
  /** When it goes out ("tomorrow 10 AM their time"), formatted with `Intl`. */
  time: string;
  /** What it costs ("$0.03"), formatted with `Intl`. */
  cost: string;
  /** What the checks found ("all checks pass"), with its glyph. */
  checks?: string;
  checksStatus?: CheckStatus;
  /** The one primary button ("Review"); left out when the screen's action bar holds it. */
  primaryLabel?: string;
  onPrimary?: () => void;
  /** A quiet second choice ("Change it"); optional. */
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** The balance it is paid from, at the end of the foot ("Balance", "$18.40"). */
  balance?: { label: string; amount: string };
}

/** Under this width (a phone) the preview shows three lines, as look C's does; wider, two. */
const PHONE_UNDER = 480;

/**
 * The draft's words, with each `{variable}` drawn as a chip. Cut short, its line breaks fold into
 * spaces (PLAY-04), so the preview shows what it says, not a greeting and a blank line.
 */
function Words({ draft, full, lines }: { draft: string; full?: boolean; lines: number }) {
  const words = full ? draft : draft.replace(/\s*\n+\s*/g, ' ');
  return (
    <Text variant="body-sm" color="text-body" numberOfLines={full ? undefined : lines}>
      {words.split(/(\{[^}]+\})/).map((piece, i) =>
        i % 2 === 1 ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: the pieces never move.
          <View key={i} style={styles.chip}>
            <Text variant="body-sm" weight="semibold" color="text-strong">
              {piece.slice(1, -1)}
            </Text>
          </View>
        ) : (
          piece
        ),
      )}
    </Text>
  );
}

/** A no-break space: it holds each dot to the word before it. */
const GLUE = '\u00A0';

/**
 * The quiet dot between two parts, held to the word before it (PLAY-16): when the line wraps, it
 * breaks after a dot, so a line ends with one and never starts with one.
 */
function Dot() {
  return (
    <Text variant="caption" color="text-subtle" aria-hidden>
      {`${GLUE}\u00B7 `}
    </Text>
  );
}

/** One summary line: who, when, the cost and what the checks found, with quiet dots between. */
function Summary(p: ApprovalCardProps) {
  const look = CHECK_LOOK[p.checksStatus ?? 'pass'];
  return (
    <Text variant="body-sm" color="text-body">
      {p.people}
      {p.peopleDetail ? <Figure tone="muted">{` ${p.peopleDetail}`}</Figure> : null}
      <Dot />
      <Figure>{p.time}</Figure>
      <Dot />
      <Figure tone="strong">{p.cost}</Figure>
      {p.checks ? (
        <>
          <Dot />
          <View style={styles.glyph}>
            <Icon name={look.icon} size="sm" color={look.ink} />
          </View>
          {`${GLUE}${p.checks}`}
        </>
      ) : null}
    </Text>
  );
}

/**
 * An update waiting for a yes, in its compact form (a playbook's update, the first email). The
 * email's preview is the hero: who it is from, the subject and its first lines with their variables
 * (three on a phone, two wider). Then one summary line (who, when, the cost, the checks), then one
 * button. The update's own card (`UpdateCardView`) is the full form: look C's rows and Send.
 */
export function ApprovalCard(p: ApprovalCardProps) {
  const [width, setWidth] = useState(0);
  return (
    <View style={styles.card} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.head}>
        <Text variant="label" weight="bold" color="text-strong">
          {p.title}
        </Text>
        {p.topic ? (
          <Text variant="caption" color="text-muted">
            {p.topic}
          </Text>
        ) : null}
      </View>
      <View style={styles.mail}>
        {p.from ? (
          <View style={styles.from}>
            <View style={styles.mark}>
              <Text variant="caption" weight="bold" color="text-inverse">
                {Array.from(p.from)[0] ?? ''}
              </Text>
            </View>
            <Text variant="caption" weight="semibold" color="text-body">
              {p.from}
            </Text>
            {p.fromAddress ? (
              <Text variant="caption" color="text-muted">
                {p.fromAddress}
              </Text>
            ) : null}
          </View>
        ) : null}
        {p.subject ? <Text variant="title">{p.subject}</Text> : null}
        <Words draft={p.draft} full={p.full} lines={width < PHONE_UNDER ? 3 : 2} />
      </View>
      <Summary {...p} />
      {/* With no button of its own, the screen's action bar holds the one primary (START-22). */}
      {/* A sent one keeps only its secondary way ("Read what went"): that alone draws the foot. */}
      {p.primaryLabel || p.secondaryLabel || p.balance ? (
        <View style={styles.foot}>
          <View style={styles.actions}>
            {p.primaryLabel ? (
              <Button size="md" onPress={p.onPrimary}>
                {p.primaryLabel}
              </Button>
            ) : null}
            {p.secondaryLabel ? (
              <Button size="md" variant="secondary" onPress={p.onSecondary}>
                {p.secondaryLabel}
              </Button>
            ) : null}
          </View>
          {p.balance ? (
            <View style={styles.actions}>
              <Text variant="caption" color="text-muted">
                {p.balance.label}
              </Text>
              <Figure size="sm">{p.balance.amount}</Figure>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  card: {
    gap: theme.space['space-3'],
    padding: theme.space['space-4'],
    borderRadius: theme.radius['radius-panel'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-panel'],
  },
  head: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space['space-2'],
  },
  mail: {
    gap: theme.space['space-2'],
    padding: theme.space['space-3'],
    borderRadius: reachRadius(theme, 'radius-card'),
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-sunken'],
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'], minWidth: 0 },
  /** The checks' glyph, inline in the summary's words, sitting on their line. */
  glyph: { marginBottom: -theme.space['space-1'] / 2 },
  from: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: theme.space['space-2'],
  },
  mark: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['radius-sm'],
    backgroundColor: theme.color['surface-inverse'],
  },
  chip: {
    paddingHorizontal: theme.space['space-1'],
    borderRadius: reachRadius(theme, 'radius-key'),
    backgroundColor: theme.tokens['ink-wash'],
  },
  foot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space['space-3'],
  },
}));
