import { TextField, useTheme } from '@buffcore/ui';
import { useState } from 'react';
import { type LayoutChangeEvent, Platform, View } from 'react-native';
import { linesFor } from '../writing/lines.ts';

export interface WritingFieldProps {
  /** What it is, read aloud. Drawn over the field unless it is quiet; "" when its hint says it. */
  label: string;
  value: string;
  onChange?: (value: string) => void;
  /** The words in the empty field. While it is empty their lines count, so a long hint shows whole. */
  placeholder?: string;
  help?: string;
  error?: string;
  /** No box and no label drawn: the composer or card around it is its edge. */
  quiet?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  /** The lines it starts at: 3 in a form (the default), 2 for the docked reply. */
  minLines?: number;
  /**
   * The lines it grows to, then it scrolls inside: 12 for an email (the default), 8 for a reply.
   * On a page that scrolls and shows the whole email, `Infinity`: the page scrolls, never the field.
   */
  maxLines?: number;
  /**
   * ⌘↵ (Ctrl+Enter) on a computer's keyboard: the button's own action (Draft it, Send), where the
   * button says so. Return alone still adds a line. Left out while the button waits.
   */
  onSubmitKey?: () => void;
  testID?: string;
}

/**
 * ⌘↵ or Ctrl+Enter, on the web: a phone's keyboard has neither. Heard as it goes down to the field,
 * since React Native Web's field keeps its keys from rising.
 */
function submitKeyOf(onSubmitKey?: () => void) {
  if (Platform.OS !== 'web' || !onSubmitKey) return {};
  return {
    onKeyDownCapture: (e: {
      key: string;
      metaKey: boolean;
      ctrlKey: boolean;
      preventDefault(): void;
    }) => {
      if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return;
      e.preventDefault();
      onSubmitKey();
    },
  };
}

/**
 * The one place long text is typed (C-134): a multi-line field that looks like a place to write from
 * the start, grows with her words and never hides a line. Its rows are the real line breaks plus the
 * lines the words wrap to at its measured width and the theme's body size (`linesFor`), and one empty
 * line under them, between `minLines` and `maxLines`. Return adds a line; sending is a button's job, so it has
 * no submit, only the computer's ⌘↵ for the button. Never a pill.
 */
export function WritingField(p: WritingFieldProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  // The field's padding at the start and the end, and its two borders, hold no words: none when
  // quiet, else as thick as they draw while she writes in it.
  const border = p.quiet ? 0 : theme.border['border-width-selected'];
  const inset = 2 * (theme.space['space-3'] + border);
  const rows = linesFor({
    text: p.value,
    hint: p.placeholder,
    width: width > 0 ? width - inset : 0,
    fontSize: theme.fontSize['font-size-body'],
    minLines: p.minLines ?? 3,
    maxLines: p.maxLines ?? 12,
  });
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      {...submitKeyOf(p.onSubmitKey)}
    >
      <TextField
        label={p.label}
        value={p.value}
        onChange={p.onChange}
        placeholder={p.placeholder}
        help={p.help}
        error={p.error}
        variant={p.quiet ? 'quiet' : undefined}
        multiline
        rows={rows}
        disabled={p.disabled}
        autoFocus={p.autoFocus}
        testID={p.testID}
      />
    </View>
  );
}
