import { Text, TextField, useTheme } from '@buffcore/ui';
import { useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Files } from './Files.tsx';
import { Foot, type FootProps } from './Foot.tsx';

/** The fewest lines the body shows, when the sheet has little room left. */
const LEAST_LINES = 4;
/** How wide one character of the body is, against its size: Inter's, with room to spare. */
const CHAR_EM = 0.54;

/** The lines words take at so many characters a line, each paragraph starting its own. */
const linesAt = (words: string, per: number) =>
  words.split('\n').reduce((n, para) => n + Math.max(1, Math.ceil(para.length / per)), 0);

/**
 * On a page that scrolls (an update's draft, in its task), the body grows with its words instead:
 * every line shows, with one spare to write into, and the page scrolls, never the field.
 */
function Grown(p: FootProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  // The field's padding at the start and the end, and its two borders, hold no words.
  const words = width - 2 * (theme.space['space-3'] + theme.border['border-width-control']);
  const per = Math.floor(words / (theme.fontSize['font-size-body'] * CHAR_EM));
  const rows =
    per > 0
      ? Math.max(LEAST_LINES, linesAt(p.body || p.bodyHint, per) + 1)
      : (p.bodyRows ?? LEAST_LINES);
  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      <TextField
        label=""
        value={p.body}
        onChange={p.onBody}
        placeholder={p.bodyHint}
        multiline
        rows={rows}
        variant="quiet"
        disabled={p.locked}
      />
    </View>
  );
}

/**
 * The body fills the room the sheet has left. The field is pinned inside that room, so the room's
 * height never depends on the field, and the lines it shows are as many as fit.
 */
function Body(p: FootProps) {
  const theme = useTheme();
  const line = theme.lineHeight['line-height-body'];
  // The field's padding above and below, the gap under its empty label, and its two borders.
  const frame = 3 * theme.space['space-2'] + 2 * theme.border['border-width-control'];
  const [rows, setRows] = useState(p.bodyRows ?? LEAST_LINES);
  const fit = (e: LayoutChangeEvent) => {
    const next = Math.max(LEAST_LINES, Math.floor((e.nativeEvent.layout.height - frame) / line));
    if (next !== rows) setRows(next);
  };
  return (
    <View style={styles.room(LEAST_LINES * line + frame)} onLayout={fit}>
      <View style={styles.pin}>
        <TextField
          label=""
          value={p.body}
          onChange={p.onBody}
          placeholder={p.bodyHint}
          multiline
          rows={rows}
          variant="quiet"
          disabled={p.locked}
        />
      </View>
    </View>
  );
}

/**
 * The composer a new email's sheet holds: no panel of its own. The subject is a line between
 * hairlines, the body fills the rest, the signature is under it as it will arrive, and the quiet
 * line and Send sit at the foot (or the question that sending waits on, in their place). On a page
 * that scrolls, the body shows every line and the page's bar holds Send.
 */
export function Open(p: FootProps) {
  return (
    <View style={p.inPage ? styles.page : styles.open}>
      {p.onSubject ? (
        <View style={styles.subject}>
          <TextField
            label=""
            value={p.subject ?? ''}
            onChange={p.onSubject}
            placeholder={p.subjectHint}
            variant="quiet"
            disabled={p.locked}
          />
        </View>
      ) : null}
      {p.inPage ? <Grown {...p} /> : <Body {...p} />}
      {p.signature ? (
        <Text variant="caption" color="text-muted">
          {p.signature}
        </Text>
      ) : null}
      <Files {...p} />
      {p.inPage ? null : (p.ask ?? <Foot {...p} />)}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  open: { flex: 1, gap: theme.space['space-3'] },
  /** On a page that scrolls, it is as tall as its words. */
  page: { gap: theme.space['space-3'] },
  /** The subject is one of the sheet's lines: a hairline above it and under it. */
  subject: {
    paddingVertical: theme.space['space-2'],
    borderTopWidth: theme.border['border-width-hairline'],
    borderBottomWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-hairline'],
  },
  room: (least: number) => ({ flex: 1, minHeight: least }),
  pin: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 },
}));
