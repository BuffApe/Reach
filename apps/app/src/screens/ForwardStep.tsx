import { useLocale } from '@buffcore/i18n/react';
import { IconButton, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Figure } from '../../../../design/components/Figure.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { reachRadius } from '../../../../design/reach-tokens.ts';

/** One of forwarding's three steps: its number, what to do, how, and what it needs under it. */
export function ForwardStep(p: { n: number; title: string; body: string; children?: ReactNode }) {
  const { locale } = useLocale();
  return (
    <View style={styles.step}>
      <View style={styles.top}>
        <View style={styles.lineBox}>
          <View style={styles.number}>
            <Text variant="caption" weight="bold" color="text-muted">
              {new Intl.NumberFormat(locale).format(p.n)}
            </Text>
          </View>
        </View>
        <View style={styles.grow}>
          <Text weight="semibold" color="text-strong">
            {p.title}
          </Text>
          <Text variant="body-sm" color="text-muted">
            {p.body}
          </Text>
        </View>
      </View>
      {p.children ? <View style={styles.under}>{p.children}</View> : null}
    </View>
  );
}

/** How it reads: an address wraps only after its @, and a long code reads in threes. */
export function partsOf(text: string): string[] {
  const at = text.indexOf('@');
  if (at > 0) return [text.slice(0, at + 1), text.slice(at + 1)];
  if (/^\d{6,}$/.test(text) && text.length % 3 === 0)
    return [text.replace(/(\d{3})(?=\d)/g, '$1 ')];
  return [text];
}

/**
 * An address or a code exactly as it is, in a sunken well with a button that copies it; `small`
 * for a long host or route, at caption size on one line cut at the end, as the domain's records
 * are (C-117).
 */
export function CopyWell(p: {
  text: string;
  label: string;
  small?: boolean;
  onCopy?: (text: string) => void;
}) {
  return (
    <View style={styles.well}>
      <View style={[styles.grow, styles.parts]}>
        {(p.small ? [p.text] : partsOf(p.text)).map((part) => (
          <Figure key={part} mono oneLine tone="strong" size={p.small ? 'sm' : 'md'}>
            {part}
          </Figure>
        ))}
      </View>
      <IconButton icon="copy" size="sm" label={p.label} onPress={() => p.onCopy?.(p.text)} />
    </View>
  );
}

/** Where something stands, as the one state line (polish PC-03): never a tinted box. */
const TONE = { done: 'done', waiting: 'waiting', attention: 'low' } as const;

export function StatusNote(p: { tone: keyof typeof TONE; title: string; children?: string }) {
  return <StateLine tone={TONE[p.tone]} title={p.title} body={p.children} />;
}

const styles = StyleSheet.create((theme) => ({
  step: { gap: theme.space['space-2'] },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-2'] },
  /** As tall as the title's first line, so the number sits on it. */
  lineBox: { height: theme.lineHeight['line-height-body'], justifyContent: 'center' },
  number: {
    width: theme.size['icon-md'],
    height: theme.size['icon-md'],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['radius-pill'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-default'],
    backgroundColor: theme.color['surface-sunken'],
  },
  grow: { flex: 1, minWidth: 0 },
  parts: { flexDirection: 'row', flexWrap: 'wrap' },
  /** What a step needs starts under its words, past the number, as the domain's records do. */
  under: {
    gap: theme.space['space-2'],
    marginStart: theme.size['icon-md'] + theme.space['space-2'],
  },
  /** A well inside the card: sunken, a hairline ring, radius 10 and no shadow (DESIGN, depth). */
  well: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    minHeight: theme.size['control-sm'],
    paddingStart: theme.space['space-3'],
    paddingVertical: theme.space['space-1'],
    borderRadius: reachRadius(theme, 'radius-card'),
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-sunken'],
  },
}));
