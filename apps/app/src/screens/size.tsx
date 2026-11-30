import { createContext, type ReactNode, useContext, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { SPLIT_FROM } from '../../../../design/components/ListDetail.tsx';

/** How wide the app is: a phone, a tablet (side rail), or a computer (wide side rail). */
export type Size = 'phone' | 'tablet' | 'desktop';

/** From here the side rail is wide, with the name on top and the balance at the bottom. */
export const DESKTOP_FROM = 1200;

const SizeContext = createContext<Size | null>(null);
const WidthContext = createContext<number | null>(null);

/** Fix the size (a test, or a screen that must show one layout); without it the app's width decides. */
export function SizeProvider({ size, children }: { size: Size; children: ReactNode }) {
  return <SizeContext.Provider value={size}>{children}</SizeContext.Provider>;
}

/**
 * Measures the room the app really has and gives it to `useSize` and `useWidth` inside (SYS-14):
 * beside the prototype's panel, or in any frame narrower than the window, the layout follows the
 * app's own width, not the window's. Until it is measured, the window's width stands in.
 */
export function SizeRoot({ children }: { children: ReactNode }) {
  const outer = useContext(WidthContext);
  const [width, setWidth] = useState<number | null>(null);
  return (
    <View style={styles.fill} onLayout={(e) => setWidth(e.nativeEvent.layout.width || null)}>
      <WidthContext.Provider value={width ?? outer}>{children}</WidthContext.Provider>
    </View>
  );
}

/** How wide the app is, in px: its measured room inside a `SizeRoot`, or the window's. */
export function useWidth(): number {
  const measured = useContext(WidthContext);
  const { width } = useWindowDimensions();
  return measured ?? width;
}

/** The layout for the app's width: phone under 768 px, tablet to 1199, computer from 1200. */
export function useSize(): Size {
  const forced = useContext(SizeContext);
  const width = useWidth();
  if (forced) return forced;
  return width >= DESKTOP_FROM ? 'desktop' : width >= SPLIT_FROM ? 'tablet' : 'phone';
}

const styles = StyleSheet.create(() => ({
  fill: { flex: 1, minWidth: 0, minHeight: 0 },
}));
