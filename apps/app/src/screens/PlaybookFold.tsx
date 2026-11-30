import { useT } from '@buffcore/i18n/react';
import { Button, Icon, Text } from '@buffcore/ui';
import { type ReactNode, useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { FactRows } from '../../../../design/components/FactRows.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { FaceStack } from '../../../../design/parts/FaceStack.tsx';

/**
 * A section's head on a playbook page: `title` on a phone; in a desk pane `label` 620, under the
 * pane's own 16 px head, so the pane's name stays the biggest words in it (DESIGN.md, Card).
 */
export function Head({ desk, children }: { desk: boolean; children: string }) {
  return desk ? (
    <Text variant="label" weight="bold" color="text-strong">
      {children}
    </Text>
  ) : (
    <Text variant="title">{children}</Text>
  );
}

/** Who it reaches, its words, what it costs and the checks: what the fold opens to. */
export interface FoldFacts {
  who: string;
  words: string;
  cost: string;
  gate: string;
}

/**
 * The rest of a playbook, behind one line until she asks: the words and one chevron at the end,
 * then fact rows in one card.
 */
export function Fold({ f, desk }: { f: FoldFacts; desk: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => styles.fold(pressed)}
      >
        <View style={styles.grow}>
          <Text variant={desk ? 'body-sm' : 'body'} weight="medium" color="text-body">
            {t(open ? 'app.playbook.less' : 'app.playbook.more')}
          </Text>
        </View>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size="sm" color="text-muted" />
      </Pressable>
      {open ? (
        <Card>
          <FactRows
            desk={desk}
            facts={[
              { id: 'who', label: t('app.playbook.who'), value: f.who },
              { id: 'words', label: t('app.playbook.words'), value: f.words },
              { id: 'cost', label: t('app.playbook.cost'), value: f.cost },
              { id: 'gate', label: t('app.playbook.checks'), value: f.gate },
            ]}
          />
        </Card>
      ) : null}
    </>
  );
}

/** What it did since it went on: the counts, what they cost, who is in it, and the way to see who. */
export interface PlaybookNumbers {
  line: string;
  spent: string;
  /** Up to three of the people in it, by name, as faces before "See who". */
  faces?: readonly string[];
}

/**
 * Its numbers as content, never a settings row (tell 2): the counts as one figure line, what they
 * cost under it, then up to three faces and "See who", which opens the flow it runs as.
 */
export function Numbers({
  n,
  title,
  desk,
  onPress,
}: {
  n: PlaybookNumbers;
  title?: string;
  desk: boolean;
  onPress?: () => void;
}) {
  const t = useT();
  const faces = (n.faces ?? []).map((name) => ({ name }));
  const body: ReactNode = (
    <>
      <Figure tone="strong">{n.line}</Figure>
      <Text variant="body-sm" color="text-muted" tabular>
        {n.spent}
      </Text>
      <View style={styles.who}>
        <FaceStack faces={faces} />
        <View style={styles.link(faces.length > 0)}>
          <Button size="sm" variant="ghost" onPress={onPress}>
            {t(faces.length > 0 ? 'app.playbook.numbers.who' : 'app.playbook.numbers.flow')}
          </Button>
        </View>
      </View>
    </>
  );
  return (
    <View style={styles.numbers}>
      {title ? <Head desk={desk}>{title}</Head> : null}
      {desk ? body : <Card>{body}</Card>}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  grow: { flex: 1, minWidth: 0 },
  fold: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed ? theme.color['surface-pressed'] : 'transparent',
  }),
  numbers: { gap: theme.space['space-2'] },
  who: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  /** A ghost button's word keeps the line's start edge when no face leads it. */
  link: (faces: boolean) => ({ marginStart: faces ? 0 : -theme.space['space-3'] }),
}));
