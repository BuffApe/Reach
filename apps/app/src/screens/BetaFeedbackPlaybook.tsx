import { useT } from '@buffcore/i18n/react';
import { useEffect, useState } from 'react';
import { MarketingPlaybook } from './OncePlaybook.tsx';
import type { OnceGo } from './once-update-data.ts';
import { PlaybookView } from './PlaybookView.tsx';
import type { PlaybookWhen } from './PlaybookWhen.tsx';
import { usePlaybookPage } from './playbooks-data.ts';
import type { PlaybooksGo } from './playbooks-list-data.ts';
import { useWorkspace } from './use-workspace.ts';
import { readBetaWhen, writeBetaWhen } from './workspace-choice.ts';

type Go = PlaybooksGo & OnceGo;

function Joined({ go, when }: { go: Go; when: PlaybookWhen }) {
  const t = useT();
  const view = usePlaybookPage('beta-feedback', go);
  const { role } = useWorkspace();
  return (
    <PlaybookView
      {...view}
      when={when}
      turnOnHint={t('app.once.joins.hint')}
      noToggle={role === 'watcher'}
    />
  );
}

export function BetaFeedbackPlaybook({ go }: { go: Go }) {
  const t = useT();
  const { accountId } = useWorkspace();
  const [choice, setChoice] = useState<{ account: string; joins: boolean }>();
  useEffect(() => {
    let active = true;
    void readBetaWhen(accountId).then((joins) => {
      if (active)
        setChoice((value) =>
          value?.account === accountId ? value : { account: accountId, joins },
        );
    });
    return () => {
      active = false;
    };
  }, [accountId]);
  const joins = choice?.account === accountId && choice.joins;
  const when: PlaybookWhen = {
    label: t('app.once.when.label'),
    options: (['now', 'joins'] as const).map((id) => ({
      id,
      label: t(`app.once.when.${id}`),
      sub: t(`app.once.when.${id}.sub`),
    })),
    selected: joins ? 'joins' : 'now',
    onSelect: (id) => {
      const joins = id === 'joins';
      setChoice({ account: accountId, joins });
      void writeBetaWhen(accountId, joins);
    },
  };
  return joins ? (
    <Joined go={go} when={when} />
  ) : (
    <MarketingPlaybook playbook="beta-feedback" go={go} when={when} />
  );
}
