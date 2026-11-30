import { useT } from '@buffcore/i18n/react';
import { type CheckStatus, type GateCheck, GateRow } from './GateRow.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/** Every state of the gate row, light and dark: one line when clear, open on a warning or a block. */
export function GateRowShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.gate.${key}`);
  const check = (id: string, status: CheckStatus): GateCheck => ({
    id,
    status,
    label: word(id),
    detail: status === 'pass' ? undefined : word(`${id}.${status}`),
    fixLabel: status === 'pass' ? undefined : word(`${id}.fix`),
    onFix: noop,
  });
  const clear = ['consent', 'quiet', 'unsubscribe'].map((id) => check(id, 'pass'));
  const common = {
    reached: word('reached'),
    skipped: word('skippedShort'),
    cost: word('costSample'),
    words: {
      clear: word('clear'),
      warning: word('warning'),
      blocked: word('blocked'),
      checking: word('checking'),
      notEnough: word('notEnough'),
      topUp: word('topUp'),
    },
  };
  return (
    <Board title={word('name')}>
      <State caption={t('design.state.gateClear')}>
        <GateRow {...common} checks={clear} />
      </State>
      <State caption={t('design.state.gateWarning')}>
        <GateRow
          {...common}
          checks={[
            check('consent', 'pass'),
            check('quiet', 'warning'),
            check('unsubscribe', 'pass'),
          ]}
        />
      </State>
      <State caption={t('design.state.gateBlocked')}>
        <GateRow
          {...common}
          checks={[
            check('consent', 'pass'),
            check('quiet', 'warning'),
            check('unsubscribe', 'blocked'),
          ]}
        />
      </State>
      <State caption={t('design.state.gateBalance')}>
        <GateRow {...common} checks={clear} notEnough onTopUp={noop} />
      </State>
      <State caption={t('design.state.gateChecking')}>
        <GateRow {...common} checks={clear} checking />
      </State>
    </Board>
  );
}
