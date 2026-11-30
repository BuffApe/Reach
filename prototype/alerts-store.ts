/**
 * The alerts slice of the prototype's store (C-024): which events buzz her phone, all of them off
 * at once, quiet hours, and whether the phone lets Reach notify at all. Pure like the rest.
 */
import { type AlertKind, QUIET_HOURS } from './data/alerts.ts';

export interface Alerts {
  /** The kinds she turned off; every other kind buzzes. */
  off: readonly AlertKind[];
  /** Her phone buzzes for nothing at all, whatever each kind says. */
  none: boolean;
  /** Whether this phone lets Reach notify: asked once, then the phone's own setting. */
  phone: 'allowed' | 'blocked';
  quiet: { on: boolean; from: string; to: string };
}

export const noAlerts: Alerts = {
  off: [],
  none: false,
  phone: 'allowed',
  quiet: { on: true, ...QUIET_HOURS },
};

export type AlertsAction =
  | { type: 'alerts-kind'; kind: AlertKind; on: boolean }
  | { type: 'alerts-all'; on: boolean }
  | { type: 'alerts-quiet'; on: boolean }
  | { type: 'alerts-quiet-from'; time: string }
  | { type: 'alerts-quiet-to'; time: string }
  | { type: 'alerts-phone'; phone: Alerts['phone'] };

/** Whether one kind buzzes her phone now: the phone allows it, all are on, and this one is. */
export const buzzes = (a: Alerts, kind: AlertKind): boolean =>
  a.phone === 'allowed' && !a.none && !a.off.includes(kind);

export function reduceAlerts(a: Alerts, x: AlertsAction): Alerts {
  switch (x.type) {
    case 'alerts-kind':
      return {
        ...a,
        off: x.on
          ? a.off.filter((k) => k !== x.kind)
          : [...a.off.filter((k) => k !== x.kind), x.kind],
      };
    case 'alerts-all':
      return { ...a, none: !x.on };
    case 'alerts-quiet':
      return { ...a, quiet: { ...a.quiet, on: x.on } };
    case 'alerts-quiet-from':
      return { ...a, quiet: { ...a.quiet, from: x.time } };
    case 'alerts-quiet-to':
      return { ...a, quiet: { ...a.quiet, to: x.time } };
    case 'alerts-phone':
      return { ...a, phone: x.phone };
  }
}
