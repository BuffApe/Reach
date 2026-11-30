// Reach's own token names, declared to BuffCore (F51, 0.8.23) so they are typed everywhere: a color
// `Text` takes by name (`on-us`, the words in our bubbles), a key's cap, a card inside a pane, a phone
// bubble, and a control raised a little. design/theme.ts gives their values.
import type { NativeTheme } from '@buffcore/tokens';

export const REACH_TOKEN_NAMES = {
  'on-us': 'color',
  'radius-key': 'radius',
  'radius-card': 'radius',
  'radius-bubble': 'radius',
  'shadow-raised': 'shadow',
} as const;

type ReachTokenNames = typeof REACH_TOKEN_NAMES;

declare module '@buffcore/tokens' {
  interface ThemeTokenNames extends ReachTokenNames {}
}

export type ReachRadius = 'radius-key' | 'radius-card' | 'radius-bubble';
export type ReachShadow = 'shadow-raised';

/** One of Reach's radii, in px. */
export const reachRadius = (theme: NativeTheme, name: ReachRadius): number =>
  theme.radius[name] ?? theme.radius['radius-md'];

/** One of Reach's shadows, as a CSS box-shadow. */
export const reachShadow = (theme: NativeTheme, name: ReachShadow): string =>
  theme.shadow[name] ?? theme.shadow['shadow-panel'];
