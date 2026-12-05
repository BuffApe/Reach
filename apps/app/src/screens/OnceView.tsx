import { Button, Icon, type IconName, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import {
  ApprovalCard,
  type ApprovalCardProps,
} from '../../../../design/components/ApprovalCard.tsx';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { ListDetail, PaneHead } from '../../../../design/components/ListDetail.tsx';
import { OnceSheet, type OnceSheetProps } from './OnceSheet.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { PaneBody } from './PeopleSection.tsx';
import { Fold } from './PlaybookFold.tsx';
import { type PlaybookListProps, PlaybooksPane } from './PlaybookList.tsx';
import { type PlaybookWhen, PlaybookWhenChips } from './PlaybookWhen.tsx';
import { useSize } from './size.tsx';

export type { OnceSheetProps } from './OnceSheet.tsx';

/** Where it stands, said once above the card, with the one way forward when there is one. */
export interface OnceNote {
  icon: IconName;
  tone?: 'attention';
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}

export interface OnceViewProps {
  name: string;
  line: string;
  /** How it asks, when it can ask two ways (Beta feedback: everyone now, or each one who joins). */
  when?: PlaybookWhen;
  note?: OnceNote;
  /**
   * The update as it would go: from, subject, words, who, when, the cost, the checks, its button.
   * Left out when there is nobody to send it to: no line says who and what it costs.
   */
  card?: Omit<ApprovalCardProps, 'title'> & { title: string };
  /** The one way forward when there is no card ("Open your people"): the bar's whole width. */
  primary?: { label: string; onPress: () => void };
  /** Who gets it by name: one email each for the investor update. */
  people?: { title: string; rows: readonly { id: string; name: string; email: string }[] };
  /** The investor update's numbers, from Stripe and Reach, and where they come from. */
  numbers?: {
    title: string;
    from: string;
    rows: readonly { id: string; label: string; value: string; change: string }[];
  };
  /** Who it reaches, its words, the cost and the checks, behind one line. */
  who: string;
  words: string;
  cost: string;
  gate: string;
  sheet?: OnceSheetProps;
  list?: PlaybookListProps;
  error?: string;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
}

function Note({ n }: { n: OnceNote }) {
  return (
    <View style={styles.line}>
      <Icon
        name={n.icon}
        size="md"
        color={n.tone === 'attention' ? 'attention-ink' : 'text-muted'}
      />
      <View style={styles.text}>
        <Text weight="semibold" color="text-strong">
          {n.title}
        </Text>
        {n.body ? (
          <Text variant="body-sm" color="text-muted">
            {n.body}
          </Text>
        ) : null}
        {n.action ? (
          <View style={styles.start}>
            <Button size="sm" variant="secondary" onPress={n.action.onPress}>
              {n.action.label}
            </Button>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The page's content: where it stands, the update as it would go, who by name, the numbers. */
function Body({ p, desk = false }: { p: OnceViewProps; desk?: boolean }) {
  return (
    <>
      {/* A phone's frame names it, and a desk pane's head. */}
      <Text color="text-muted">{p.line}</Text>
      {p.when ? <PlaybookWhenChips w={p.when} /> : null}
      {p.error ? <Text color="attention-ink">{p.error}</Text> : null}
      {p.note ? <Note n={p.note} /> : null}
      {p.card ? <ApprovalCard {...p.card} /> : null}
      {p.people ? (
        <Card title={p.people.title} flush>
          {p.people.rows.map((r, i) => (
            <View key={r.id} style={styles.row(i === 0)}>
              <Face name={r.name} size={32} />
              <View style={styles.text}>
                <Text variant="label" weight="semibold" color="text-strong">
                  {r.name}
                </Text>
                <Text variant="caption" color="text-muted">
                  {r.email}
                </Text>
              </View>
            </View>
          ))}
        </Card>
      ) : null}
      {p.numbers ? (
        <Card title={p.numbers.title} meta={p.numbers.from}>
          {p.numbers.rows.map((r) => (
            <View key={r.id} style={styles.number}>
              <Text variant="body-sm" color="text-muted">
                {r.label}
              </Text>
              <View style={styles.end}>
                <Figure tone="strong">{r.value}</Figure>
                <Figure size="sm" tone="muted">
                  {r.change}
                </Figure>
              </View>
            </View>
          ))}
        </Card>
      ) : null}
      <Fold f={p} desk={desk} />
      {p.sheet ? <OnceSheet s={p.sheet} /> : null}
    </>
  );
}

/**
 * An update sent once (C-036, `/flows/playbooks/launch`, `/investor`, `/beta-feedback`): the update
 * as it would go, with who gets it, when, what it costs and what the checks found, before anything
 * starts. The launch and the beta ask open the update (C-013) with it all filled in; the investor
 * update is read whole and goes one email each from her own address. On a tablet or a computer it
 * is the desk's detail, beside the playbooks.
 */
export function OnceView(p: OnceViewProps) {
  const size = useSize();
  if (size !== 'phone' && p.list) {
    return (
      <ListDetail
        size={size}
        list={<PlaybooksPane p={p.list} />}
        detail={
          <PaneBody
            padded
            head={<PaneHead title={p.name} detail />}
            title={p.name}
            load={p.load}
            offline={p.offline}
            onRetry={p.onRetry}
          >
            <Body p={p} desk />
            {p.primary ? (
              <View style={styles.foot}>
                <Button size="lg" fullWidth disabled={p.offline} onPress={p.primary.onPress}>
                  {p.primary.label}
                </Button>
              </View>
            ) : null}
          </PaneBody>
        }
        hint=""
      />
    );
  }
  return (
    <PageFrame
      title={p.name}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      wide
      primary={
        p.primary ? (
          <Button size="lg" fullWidth disabled={p.offline} onPress={p.primary.onPress}>
            {p.primary.label}
          </Button>
        ) : undefined
      }
    >
      <Body p={p} />
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  text: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  start: { alignItems: 'flex-start' },
  end: { alignItems: 'flex-end' },
  /** On a tablet or a computer the button ends the column, never a column-wide slab (SEND-13). */
  foot: { width: '50%', alignSelf: 'flex-end' },
  number: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space['space-3'],
  },
  row: (first: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    paddingVertical: theme.space['space-3'],
    paddingHorizontal: theme.space['space-4'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
}));
