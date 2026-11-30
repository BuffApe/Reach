import type { ColorToken } from '@buffcore/tokens';
import { Icon, type IconName, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Facts, Merge } from '../person/Facts.tsx';
import { Quiet } from '../person/Quiet.tsx';
import { Face } from './Face.tsx';

/** Where a person is in their life with the business. */
export type Stage = 'lead' | 'trial' | 'customer' | 'atRisk' | 'gone';

/** Each stage is a glyph and a word: its own glyph, so it never relies on color alone. */
const LOOK: Record<Stage, { ink: ColorToken; icon: IconName }> = {
  lead: { ink: 'text-muted', icon: 'user-plus' },
  trial: { ink: 'text-muted', icon: 'clock' },
  customer: { ink: 'success-ink', icon: 'circle-check' },
  atRisk: { ink: 'error-ink', icon: 'triangle-alert' },
  gone: { ink: 'text-subtle', icon: 'x' },
};

export interface StageBadgeProps {
  stage: Stage;
  /** The stage in plain words ("Customer", "At risk"), through `t()`. */
  label: string;
}

/** A stage: lead, trial, customer, at risk or gone. A glyph and a word, never a tinted box. */
export function StageBadge({ stage, label }: StageBadgeProps) {
  return (
    <View style={styles.stage}>
      <Icon name={LOOK[stage].icon} size="sm" color={LOOK[stage].ink} />
      <Text variant="label" weight="medium" color="text-body">
        {label}
      </Text>
    </View>
  );
}

export interface ProfileAction {
  id: string;
  label: string;
  icon?: IconName;
  /** It waits (offline): drawn, and not pressable. */
  disabled?: boolean;
}

/** One fact about them, as a label row ("Last call", "Oct 30 · 25 min"). */
export interface ProfileFact {
  label: string;
  value: string;
}

export interface ProfileHeaderProps {
  name: string;
  /** Their face: a hue (drawn from the name when left out), initials or a photo. */
  hue?: number;
  initials?: string;
  photo?: string;
  /** One of the team (a member's page on Team): a solid face, as the team's are. */
  team?: boolean;
  /** What they are to the business and where ("Investor", "Harbor Lane Capital"). */
  kind?: string;
  org?: string;
  /** Where they are; leave out (with `stageLabel`) before stages exist, as when people are first brought in. */
  stage?: Stage;
  stageLabel?: string;
  /** How to reach them, formatted by the caller. Leave out what they have not given. */
  email?: string;
  phone?: string;
  /** Said when there is no email ("No email address"). */
  noEmailLabel?: string;
  /** One quiet line about how long ("Talking since June"). */
  since?: string;
  /** Their open conversation: the line it is on and who holds it ("Sales line · Sam has this"). */
  conversation?: string;
  /** Quiet buttons (Email, Note), then "more" as a glyph when `moreLabel` is given. */
  actions?: readonly ProfileAction[];
  moreLabel?: string;
  /** An action's id, or `more`. */
  onAction?: (id: string) => void;
  /** The facts under the head, under their own quiet head ("About"). */
  factsHead?: string;
  facts?: readonly ProfileFact[];
  tags?: readonly string[];
  /** Said when they asked us to stop ("Asked us to stop. We won't contact them."). */
  optedOut?: string;
  /** A suggestion to merge with another record ("P. Nair may be the same person"). */
  merge?: string;
  mergeLabel?: string;
  onMerge?: () => void;
  /** On its own card (a phone, a page); left out it fills the person panel it sits in. */
  card?: boolean;
  /**
   * `page` leads a person's page on a phone (look C's `phone-person.png`): the face beside the name
   * at `heading-3`, the kind line at `body`, the address at `body-sm` muted, on the canvas, with the
   * quiet buttons on a card's scale under it (`card={false}` keeps the panel's 28 px buttons, for
   * the same head in a desk pane). Left out, the person panel's head.
   */
  size?: 'panel' | 'page';
  /** On a page, the kind line itself (a kind changed in one tap), in place of `kind` and `org`. */
  kindLine?: ReactNode;
}

/** A person: their face and name, what they are, how to reach them, quiet actions, then the facts. */
export function ProfileHeader(p: ProfileHeaderProps) {
  if (p.size === 'page') return <PageHead {...p} />;
  return (
    <View style={styles.box(Boolean(p.card))}>
      <View style={styles.head}>
        <Face name={p.name} hue={p.hue} initials={p.initials} photo={p.photo} size={56} />
        <View style={styles.name}>
          <Text variant="title" color="text-strong">
            {p.name}
          </Text>
        </View>
        <Kind {...p} />
        <Reach {...p} />
        <Actions {...p} />
      </View>
      {p.optedOut ? (
        <View style={styles.line}>
          <Icon name="hand" size="sm" color="error-ink" />
          <View style={styles.fill}>
            <Text variant="label" weight="medium" color="text-strong">
              {p.optedOut}
            </Text>
          </View>
        </View>
      ) : null}
      {p.merge ? <Merge {...p} /> : null}
      <Facts {...p} />
    </View>
  );
}

/** A person's page on a phone: the face beside the name, the kind line and address, then the buttons. */
function PageHead(p: ProfileHeaderProps) {
  return (
    <View style={styles.page}>
      <View style={styles.who}>
        <Face
          name={p.name}
          hue={p.hue}
          initials={p.initials}
          photo={p.photo}
          team={p.team}
          size={56}
        />
        <View style={styles.fill}>
          <Text variant="heading-3" color="text-strong">
            {p.name}
          </Text>
          {p.kindLine ?? <Kind {...p} />}
          <Reach {...p} />
        </View>
      </View>
      <Actions {...p} card={p.card ?? true} />
      {p.optedOut ? (
        <View style={styles.line}>
          <Icon name="hand" size="sm" color="error-ink" />
          <View style={styles.fill}>
            <Text variant="label" weight="medium" color="text-strong">
              {p.optedOut}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** The stage, then what they are and where, joined by a middle dot. */
function Kind({ stage, stageLabel, kind, org, size }: ProfileHeaderProps) {
  const words = [kind, org].filter(Boolean).join(' · ');
  if (!(stage && stageLabel) && !words) return null;
  return (
    <View style={styles.line}>
      {stage && stageLabel ? <StageBadge stage={stage} label={stageLabel} /> : null}
      {stage && stageLabel && words ? <Text color="text-subtle">·</Text> : null}
      {words ? (
        <Text variant={size === 'page' ? 'body' : 'label'} weight="regular" color="text-body">
          {words}
        </Text>
      ) : null}
    </View>
  );
}

/** How to reach them and the quiet lines: each in `text-muted`, a caption (`body-sm` on a page). */
function Reach({ email, noEmailLabel, phone, since, conversation, size }: ProfileHeaderProps) {
  const lines = [email ?? noEmailLabel, phone, since, conversation].filter(Boolean) as string[];
  if (lines.length === 0) return null;
  return (
    <View style={styles.quiet}>
      {lines.map((line) => (
        <Text key={line} variant={size === 'page' ? 'body-sm' : 'caption'} color="text-muted">
          {line}
        </Text>
      ))}
    </View>
  );
}

/** Quiet buttons: a glyph and a word on the pane, a hairline round them; "more" as a glyph alone. */
function Actions({ actions, moreLabel, onAction, optedOut, card }: ProfileHeaderProps) {
  if (!actions?.length && !moreLabel) return null;
  return (
    <View style={styles.actions(Boolean(card))}>
      {actions?.map((a) => (
        <Quiet
          key={a.id}
          label={a.label}
          icon={a.icon}
          disabled={Boolean(a.disabled) || (Boolean(optedOut) && a.id === 'message')}
          card={card}
          onPress={() => onAction?.(a.id)}
        />
      ))}
      {moreLabel ? (
        <Quiet
          label={moreLabel}
          icon="ellipsis"
          alone
          card={card}
          onPress={() => onAction?.('more')}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  box: (card: boolean) => ({
    gap: theme.space['space-6'],
    padding: theme.space['space-6'],
    ...(card
      ? {
          borderRadius: theme.radius['radius-panel'],
          backgroundColor: theme.color['surface-panel'],
          boxShadow: theme.shadow['shadow-panel'],
        }
      : {}),
  }),
  head: { alignItems: 'flex-start', gap: theme.space['space-1'] },
  /** The buttons sit 16 px under the address: this 8, and their own 8 above. */
  page: { gap: theme.space['space-2'] },
  who: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
  /** The face sits 12 px above the name. */
  name: { paddingTop: theme.space['space-2'] },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-2'],
  },
  stage: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  quiet: { alignItems: 'flex-start' },
  /** On the pane the buttons draw 28 px in a 44 px tap area, which holds 8 px of the space above. */
  actions: (card: boolean) => ({
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space['space-2'],
    paddingTop: theme.space[card ? 'space-2' : 'space-1'],
  }),
  fill: { flex: 1, minWidth: 0 },
}));
