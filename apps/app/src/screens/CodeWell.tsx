import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Segments } from '../../../../design/parts/Segments.tsx';
import { reachRadius } from '../../../../design/reach-tokens.ts';
import type { EventExample } from './EventsView.tsx';
import { CopyButton } from './RecordLines.tsx';

export interface CodeWellProps {
  examples: readonly EventExample[];
  /** Which way of sending shows first; curl when left out. */
  first?: EventExample['id'];
  /** Read aloud: the ways of sending, and Copy. */
  label: string;
  copyLabel: string;
  onCopy?: (text: string) => void;
}

/**
 * Code to copy (C-135, C-137): curl, or `fetch` for her server, as look C's segmented control, Copy
 * at the end; the code exactly as it is pasted, in mono at caption size, in a well. What her key
 * is, and the way to a new one, is the card's line under it.
 */
export function CodeWell(p: CodeWellProps) {
  const t = useT();
  const [kind, setKind] = useState<EventExample['id']>(p.first ?? p.examples[0]?.id ?? 'curl');
  const code = p.examples.find((x) => x.id === kind) ?? p.examples[0];
  if (!code) return null;
  return (
    <View style={styles.well}>
      <View style={styles.head}>
        <Segments
          label={p.label}
          options={p.examples.map((x) => ({ id: x.id, label: t(`app.events.example.${x.id}`) }))}
          selected={code.id}
          onSelect={setKind}
        />
        <CopyButton label={p.copyLabel} onPress={() => p.onCopy?.(code.copied)} />
      </View>
      <Code text={code.shown} />
    </View>
  );
}

/**
 * Code as it is typed, mono at caption size, marked as data on the web (`translate="no"`, as
 * `Face` does): it is never words, so neither a translator nor the `en-XA` check reads it as such.
 * Its lines never wrap: an address stays whole, and the well scrolls sideways on a phone.
 */
function Code({ text }: { text: string }) {
  const ref = useRef<View>(null);
  useEffect(() => {
    (ref.current as unknown as Partial<Element> | null)?.setAttribute?.('translate', 'no');
  }, []);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View ref={ref}>
        <Text variant="caption" mono color="text-strong">
          {text}
        </Text>
      </View>
    </ScrollView>
  );
}

/**
 * Code that waits behind one quiet "Show the code" (C-135, a phone's Sources), so the page leads
 * with what her product sent; open, it is the code as it was. Left unfolded, it is only the code.
 */
export function Folded({ folded, children }: { folded?: boolean; children: ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(!folded);
  if (open) return <>{children}</>;
  return (
    <View style={styles.show}>
      <Button variant="ghost" size="sm" icon="chevron-down" onPress={() => setOpen(true)}>
        {t('app.events.example.show')}
      </Button>
    </View>
  );
}

/** Code to read rather than copy (what Reach answers), each part under its label, in one well. */
export function CodeLines({ parts }: { parts: readonly { label: string; code: string }[] }) {
  return (
    <View style={styles.well}>
      {parts.map((x) => (
        <View key={x.label} style={styles.part}>
          <Text variant="caption" color="text-muted">
            {x.label}
          </Text>
          <Code text={x.code} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** A well inside the card: sunken, a hairline ring, radius 10 and no shadow (DESIGN, depth). */
  well: {
    gap: theme.space['space-3'],
    padding: theme.space['space-3'],
    borderRadius: reachRadius(theme, 'radius-card'),
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-sunken'],
  },
  /** The ways of sending at the start, Copy at the end, on one line. */
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space['space-2'],
  },
  /** A label over its code, close to it. */
  part: { gap: theme.space['space-1'] },
  /** The ghost button's glyph keeps the text's start edge; its 44 px tap reaches past it. */
  show: { alignItems: 'flex-start', marginStart: -theme.space['space-3'] },
}));
