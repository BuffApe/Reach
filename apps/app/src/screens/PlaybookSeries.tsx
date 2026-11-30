import { useT } from '@buffcore/i18n/react';
import type { ColorToken } from '@buffcore/tokens';
import { Button, Icon, type IconName, Sheet, Text } from '@buffcore/ui';
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { Head } from './PlaybookFold.tsx';

/** One email of a series: its name, when it goes, and once it runs, how it did. */
export interface SeriesEmail {
  id: string;
  name: string;
  when: string;
  /** "9 sent · 7 opened", formatted with `Intl` by the route. */
  numbers: string;
}

/** Someone whose next email is due: who, which email and when in their time, and why it waits. */
export interface SeriesNext {
  id: string;
  name: string;
  what: string;
  wait?: string;
}

/**
 * A series of emails' own part (C-034), around the playbook's recipe: what waits on the balance,
 * the flow it takes over from, what a person costs before it is on, and once it runs, how each
 * email did, who never opened, and who is next by name with what it costs.
 */
export interface PlaybookSeriesProps {
  /** The next emails can't be paid for: they wait whole. Add money is the owner's. */
  short?: {
    title: string;
    body: string;
    action?: { label: string; onPress: () => void };
    only?: string;
  };
  /** Who it takes over from (before it is on), or that it did. */
  takeover?: string;
  /** Before it is on: what one person costs over the whole series. */
  cost?: string;
  /** Running: each email, in order. */
  emailsTitle?: string;
  emails?: readonly SeriesEmail[];
  /** Who never opened and gets no more, and who signed up without a yes. */
  counted?: readonly string[];
  /** Who she was told about at the end (C-037), and the way to see who. */
  told?: {
    text: string;
    action: string;
    onPress?: () => void;
    people?: readonly { id: string; name: string }[];
  };
  /** Running: who is next, what it costs, by name. */
  next?: { title: string; cost: string; rows: readonly SeriesNext[] };
}

/** A glyph and its words: status is never a tinted box. */
function Line({ icon, ink, children }: { icon: IconName; ink: ColorToken; children: ReactNode }) {
  return (
    <View style={styles.line}>
      <Icon name={icon} size="md" color={ink} />
      <View style={styles.text}>{children}</View>
    </View>
  );
}

/** Rows in one card on a phone; between hairlines in a desk pane, which is already a card. */
function Rows({ desk, children }: { desk: boolean; children: ReactNode }) {
  return desk ? <View>{children}</View> : <Card flush>{children}</Card>;
}

function Short({ s }: { s: NonNullable<PlaybookSeriesProps['short']> }) {
  return (
    <Line icon="pause" ink="attention-ink">
      <Text weight="semibold" color="text-strong">
        {s.title}
      </Text>
      <Text variant="body-sm" color="text-muted">
        {s.body}
      </Text>
      {s.action ? (
        <View style={styles.start}>
          <Button size="sm" variant="secondary" onPress={s.action.onPress}>
            {s.action.label}
          </Button>
        </View>
      ) : null}
      {s.only ? (
        <Text variant="body-sm" color="text-muted">
          {s.only}
        </Text>
      ) : null}
    </Line>
  );
}

function Told({ told }: { told: NonNullable<PlaybookSeriesProps['told']> }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <Line icon="bell" ink="text-muted">
      <Text variant="body-sm" color="text-body">
        {told.text}
      </Text>
      <View style={styles.link}>
        <Button size="sm" variant="ghost" onPress={told.onPress ?? (() => setOpen(true))}>
          {told.action}
        </Button>
      </View>
      {told.people ? (
        <Sheet
          open={open}
          title={told.text}
          closeLabel={t('app.close')}
          onClose={() => setOpen(false)}
        >
          {told.people.map((person, i) => (
            <View key={person.id} style={styles.row(i === 0)}>
              <Face name={person.name} size={32} />
              <Text variant="body-sm" color="text-body">
                {person.name}
              </Text>
            </View>
          ))}
        </Sheet>
      ) : null}
    </Line>
  );
}

export function PlaybookSeries({ s, desk = false }: { s: PlaybookSeriesProps; desk?: boolean }) {
  return (
    <>
      {s.short ? <Short s={s.short} /> : null}
      {s.takeover ? (
        <Line icon="info" ink="text-muted">
          <Text variant="body-sm" color="text-body">
            {s.takeover}
          </Text>
        </Line>
      ) : null}
      {s.cost ? (
        <Text variant="body-sm" color="text-muted">
          {s.cost}
        </Text>
      ) : null}
      {s.emails && s.emailsTitle ? (
        <>
          <Head desk={desk}>{s.emailsTitle}</Head>
          <Rows desk={desk}>
            {s.emails.map((e, i) => (
              <View key={e.id} style={styles.row(i === 0)}>
                <View style={styles.text}>
                  <Text variant="caption" color="text-muted">
                    {e.when}
                  </Text>
                  <Text weight="semibold" color="text-strong">
                    {e.name}
                  </Text>
                </View>
                <Text variant="caption" color="text-body" tabular>
                  {e.numbers}
                </Text>
              </View>
            ))}
          </Rows>
        </>
      ) : null}
      {(s.counted ?? []).map((line) => (
        <Text key={line} variant="body-sm" color="text-muted">
          {line}
        </Text>
      ))}
      {s.told ? <Told told={s.told} /> : null}
      {s.next ? (
        <>
          <View style={styles.text}>
            <Head desk={desk}>{s.next.title}</Head>
            <Text variant="body-sm" color="text-muted" tabular>
              {s.next.cost}
            </Text>
          </View>
          <Rows desk={desk}>
            {s.next.rows.map((n, i) => (
              <View key={n.id} style={styles.row(i === 0)}>
                <Face name={n.name} size={32} />
                <View style={styles.text}>
                  <Text variant="label" weight="semibold" color="text-strong">
                    {n.name}
                  </Text>
                  <Text variant="caption" color="text-muted" tabular>
                    {n.what}
                  </Text>
                  {n.wait ? (
                    <View style={styles.wait}>
                      <Icon name="clock" size="sm" color="attention-ink" />
                      <Text variant="caption" weight="semibold" color="attention-ink">
                        {n.wait}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ))}
          </Rows>
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  text: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  start: { alignItems: 'flex-start' },
  /** A ghost button's word keeps the text's start edge; its 44 px tap reaches past it. */
  link: { alignItems: 'flex-start', marginStart: -theme.space['space-3'] },
  wait: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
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
