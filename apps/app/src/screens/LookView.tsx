import { useT } from '@buffcore/i18n/react';
import { focusRing, Icon, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { Mark } from '../../../../design/parts/Mark.tsx';
import type { LookStyle } from './LookItemView.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export interface LookRow {
  id: string;
  name: string;
  /** For a layout: which domain and lines use it. For a signature: its first line. One line. */
  help: string;
  /** A layout's frame, drawn as a small picture of its band (SEND-16). */
  style?: LookStyle;
  /** A shared line's signature wears the workspace's mark, by this name; a person's, their face. */
  mark?: string;
}

export interface LookViewProps {
  layouts: readonly LookRow[];
  signatures: readonly LookRow[];
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onOpen: (id: string) => void;
}

interface Press {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/** A layout's band in small: 40 px wide, its top bar bold, soft or a plain line, as the email's. */
function Band({ style }: { style: LookStyle }) {
  return (
    <View style={styles.thumb}>
      <View style={styles.bar(style)} />
      <View style={styles.lines}>
        <View style={styles.line(1)} />
        <View style={styles.line(0.6)} />
      </View>
    </View>
  );
}

/** One row: its picture, the name semibold over one muted line cut at its end, and a chevron. */
function Row({
  lead,
  r,
  first,
  onOpen,
}: {
  lead: ReactNode;
  r: LookRow;
  first: boolean;
  onOpen: (id: string) => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${r.name}, ${r.help}`}
      onPress={() => onOpen(r.id)}
      style={(s: Press) => [
        styles.row(first, s.pressed || Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      {lead}
      <View style={styles.words}>
        <Text weight="semibold" color="text-strong" numberOfLines={1} ellipsizeMode="middle">
          {r.name}
        </Text>
        <Text variant="body-sm" color="text-muted" numberOfLines={1}>
          {r.help}
        </Text>
      </View>
      <Icon name="chevron-right" size="sm" color="text-subtle" />
    </Pressable>
  );
}

/**
 * Layouts and signatures (C-088, `/more/look`): the frame of her emails, one per domain, and who
 * signs them, each one line (SEND-16). A layout's row shows its band in small; a signature's, the
 * person's face, or the workspace's mark for a shared line. Each group is one card.
 */
export function LookView(p: LookViewProps) {
  const t = useT();
  return (
    <PageFrame
      title={t('app.look.title')}
      intro={t('app.look.note')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
    >
      <Card title={t('app.look.layouts')} flush>
        {p.layouts.map((r, i) => (
          <Row
            key={r.id}
            r={r}
            first={i === 0}
            onOpen={p.onOpen}
            lead={<Band style={r.style ?? 'plain'} />}
          />
        ))}
      </Card>
      <Card title={t('app.look.signatures')} flush>
        {p.signatures.map((r, i) => (
          <Row
            key={r.id}
            r={r}
            first={i === 0}
            onOpen={p.onOpen}
            lead={r.mark ? <Mark name={r.mark} size={32} /> : <Face name={r.name} team size={32} />}
          />
        ))}
      </Card>
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: (first: boolean, pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target + theme.space['space-3'],
    paddingVertical: theme.space['space-3'],
    paddingHorizontal: theme.space['space-4'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
    backgroundColor: pressed ? theme.color['surface-pressed'] : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  words: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  /** 40 px wide: a sheet of the email with its band across the top. */
  thumb: {
    width: theme.space['space-10'],
    height: theme.space['space-8'],
    overflow: 'hidden',
    borderRadius: theme.radius['radius-sm'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-default'],
    backgroundColor: theme.color['surface-panel'],
  },
  // The frame draws in ink until her brand color is data, as the email's preview does.
  bar: (style: LookStyle) => ({
    height: style === 'plain' ? theme.border['border-width-panel'] : theme.space['space-1'],
    backgroundColor:
      theme.color[
        style === 'bold' ? 'text-strong' : style === 'soft' ? 'surface-selected' : 'border-default'
      ],
  }),
  lines: { gap: theme.space['space-1'], padding: theme.space['space-1'] },
  line: (share: number) => ({
    width: `${share * 100}%`,
    height: theme.border['border-width-control'],
    borderRadius: theme.radius['radius-pill'],
    backgroundColor: theme.color['border-default'],
  }),
}));
