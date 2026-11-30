// BuffCore's icon set has no "wifi-off" (polish PC-03), so the state line draws Lucide's own here,
// at the icon's size and in a color token, the way `Icon` draws the rest.
import type { ColorToken } from '@buffcore/tokens';
import { useTheme } from '@buffcore/ui';
import Svg, { Path } from 'react-native-svg';

/** Lucide's `wifi-off` (ISC), drawn as `Icon` draws an outline glyph. */
const PATHS = [
  'M12 20h.01',
  'M8.5 16.429a5 5 0 0 1 7 0',
  'M5 12.859a10 10 0 0 1 5.17-2.69',
  'M19 12.859a10 10 0 0 0-2.007-1.523',
  'M2 8.82a15 15 0 0 1 4.177-2.643',
  'M22 8.82a15 15 0 0 0-11.288-3.764',
  'm2 2 20 20',
];

/** No connection: the 20 px `wifi-off` glyph in its ink. */
export function OfflineGlyph({ color }: { color: ColorToken }) {
  const theme = useTheme();
  const side = theme.size['icon-md'];
  return (
    <Svg width={side} height={side} viewBox="0 0 24 24" fill="none" aria-hidden>
      {PATHS.map((d) => (
        <Path
          key={d}
          d={d}
          stroke={theme.color[color]}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}
