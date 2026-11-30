// Helpers for milestone 2's scenes: a screen's ready scene with its loading, error and offline
// versions made from the same props. Sample text is the view's props, in English.
import type { SceneInput } from '@buffcore/config';
import type * as admin from '../apps/admin/src/prototype/views.ts';
import type * as app from '../apps/app/src/prototype/views.ts';
import { BALANCE, usd } from './data/facts.ts';
import { workspace } from './data/maya.ts';

type Views = { app: typeof app; admin: typeof admin };
export type Scene = SceneInput<Views>;
export type ViewName = keyof typeof app;

/** Taps do nothing in a scene; the prototype's app is where they act. */
export const tap = () => {};
const back = { onBack: tap, onClose: tap, onRetry: tap };

/**
 * What the tab bar or side rail around a section needs in a scene: Maya's workspace heads the rail,
 * with no chevron, since it is her only one (C-126).
 */
export const shell = { balance: usd(BALANCE), workspace: { name: workspace.name }, onSelect: tap };

/** A screen's ready scene and its loading, error and offline versions. */
export function withStates(
  key: string,
  title: string,
  view: ViewName,
  props: Record<string, unknown>,
): Scene[] {
  const make = (suffix: string, label: string, extra: Record<string, unknown>) =>
    ({
      key: suffix ? `${key}-${suffix}` : key,
      title: label ? `${title} · ${label}` : title,
      surface: 'app',
      view,
      props: { ...back, ...props, ...extra },
    }) as Scene;
  return [
    make('', '', {}),
    make('loading', 'loading', { load: 'loading' }),
    make('error', "didn't load", { load: 'error' }),
    make('offline', 'offline', { offline: true }),
  ];
}

/** One scene with no extra states. */
export const one = (
  key: string,
  title: string,
  view: ViewName,
  props: Record<string, unknown>,
): Scene => ({ key, title, surface: 'app', view, props: { ...back, ...props } }) as Scene;
