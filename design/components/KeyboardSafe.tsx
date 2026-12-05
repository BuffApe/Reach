import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/**
 * Holds a screen she writes on (the thread, a new email, a page, the onboarding answers) and keeps
 * the field she is in above the keyboard (C-134). It fills the screen, so React Native's
 * `KeyboardAvoidingView` measures it from the screen's top and pads its foot by the keyboard's
 * height on an iPhone. Android resizes the window for the keyboard (`softwareKeyboardLayoutMode` in
 * app.json), and the web has no keyboard to cover it: there it draws its children unchanged.
 */
export function KeyboardSafe({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'ios') return <>{children}</>;
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      {children}
    </KeyboardAvoidingView>
  );
}

export interface KeyboardSafeSheetProps {
  children: ReactNode;
  /** The sheet's one action ("Save", "Send it to Priya Nair"): it sits under what she writes. */
  action?: ReactNode;
}

/**
 * A bottom sheet she writes in (the investor update, the waitlist's reward): what she writes scrolls
 * inside the sheet, never past the screen, and the sheet's action sits under it. With the keyboard
 * up the body is shorter by the keyboard's height, and on an iPhone its foot rises by that height
 * less what already sits under it (the sheet's padding and the home indicator), so the action sits
 * on the keyboard and the title stays on the screen. A `KeyboardAvoidingView` inside a sheet would
 * measure itself from the sheet's top and rise too little. Android's window resizes on its own.
 * BuffCore's `Sheet` keeps its footer outside the body, under the keyboard, and has no height limit
 * yet (plan/requests/sheet-max-height.md): a sheet with this body leaves `footer` out.
 */
export function KeyboardSafeSheet({ children, action }: KeyboardSafeSheetProps) {
  const { height } = useWindowDimensions();
  return (
    <View style={styles.sheet}>
      <ScrollView style={styles.scroll(height)} contentContainerStyle={styles.body}>
        {children}
      </ScrollView>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create((theme, rt) => ({
  fill: { flex: 1 },
  /** The sheet's own gap between its body and its foot; on an iPhone, risen over the keyboard. */
  sheet: {
    gap: theme.space['space-4'],
    paddingBottom:
      Platform.OS === 'ios'
        ? Math.max(0, rt.insets.ime - theme.space['space-6'] - rt.insets.bottom)
        : 0,
  },
  /**
   * At most the screen less the sheet's head, its foot, the room above it and the keyboard. It
   * reaches a little past the sheet's padding, so a field's focus ring and the scroll bar have room
   * beside the field, and the words keep the sheet's edges.
   */
  scroll: (height: number) => ({
    flexGrow: 0,
    maxHeight: height - 3 * theme.space['space-20'] - rt.insets.ime,
    margin: -theme.space['space-1'],
  }),
  body: { gap: theme.space['space-3'], padding: theme.space['space-1'] },
  /** As BuffCore's sheet draws its footer: at the end, wrapping in a longer language. */
  action: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: theme.space['space-2'],
  },
}));
