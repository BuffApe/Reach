import { useT } from '@buffcore/i18n/react';
import { ApprovalCard, type ApprovalCardProps } from './ApprovalCard.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/** The update card as Home shows it, with a check that needs a look, and a text with two choices. */
export function ApprovalCardShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.approval.${key}`);
  const update: ApprovalCardProps = {
    title: word('update'),
    topic: word('topic'),
    from: word('from'),
    fromAddress: word('fromAddress'),
    subject: word('subject'),
    draft: t('design.approval.preview', { name: `{${word('var')}}` }),
    people: word('peopleCount'),
    time: word('when'),
    cost: word('costSample'),
    checks: word('checks'),
    primaryLabel: word('review'),
    onPrimary: noop,
    balance: { label: word('balance'), amount: word('balanceAmount') },
  };
  return (
    <Board title={word('name')}>
      <State caption={t('design.state.approvalUpdate')}>
        <ApprovalCard {...update} />
      </State>
      <State caption={t('design.state.approvalWarn')}>
        <ApprovalCard {...update} checks={word('checksWarn')} checksStatus="warning" />
      </State>
      <State caption={t('design.state.withSecond')}>
        <ApprovalCard
          title={word('title')}
          draft={word('draft')}
          full
          people={word('people')}
          time={t('design.sample.time')}
          cost={t('design.sample.cost')}
          primaryLabel={word('primary')}
          onPrimary={noop}
          secondaryLabel={word('secondary')}
          onSecondary={noop}
        />
      </State>
    </Board>
  );
}
