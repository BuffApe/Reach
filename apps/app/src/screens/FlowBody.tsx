import { useT } from '@buffcore/i18n/react';
import { Button, SettingRow, Switch, Text } from '@buffcore/ui';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { FlowFold, FlowSince } from './FlowFold.tsx';
import { FlowRecipe } from './FlowRecipe.tsx';
import type { FlowViewProps } from './FlowView.tsx';
import { Head } from './PlaybookFold.tsx';

/** The switch: says on or off once, with what off means for the people in it under it. */
function OnOff({ p }: { p: FlowViewProps }) {
  const t = useT();
  const on = p.state !== 'off';
  const label = t(`app.flows.switch.${on ? 'on' : 'off'}`);
  return (
    <SettingRow first label={label} help={on ? p.startedBy : p.offNote}>
      <Switch on={on} disabled={!p.connected && !on} label={label} onChange={p.onToggle} />
    </SettingRow>
  );
}

/** What stands in its way, each one calm line: held sends, events not connected, a twin that is on. */
function Notes({ p }: { p: FlowViewProps }) {
  const t = useT();
  return (
    <>
      {p.hold ? (
        <StateLine
          tone="held"
          icon="clock"
          title={t('app.flows.hold.title')}
          body={p.hold}
          action={p.onFix ? { label: t('app.flows.hold.fix'), onPress: p.onFix } : undefined}
        />
      ) : null}
      {p.connected ? null : (
        <StateLine
          tone="low"
          icon="circle-alert"
          title={t('app.flows.notConnected.title')}
          body={t('app.flows.notConnected.body')}
          action={{ label: t('app.flows.notConnected.action'), onPress: p.onSource }}
        />
      )}
      {p.duplicate ? (
        <StateLine
          tone="low"
          icon="info"
          title={t('app.flows.duplicate.title', { name: p.duplicate })}
          body={t('app.flows.duplicate.body')}
        />
      ) : null}
    </>
  );
}

/**
 * One flow's content, in a playbook's frame (SEND-03): one line of who, cost and checks, what
 * stands in its way, the switch, what it did since it went on, the recipe (it only reads while it
 * is on), and the rest behind one fold row. On a phone the frame names it; in a desk pane, the
 * pane's head does, its section heads are labels and the recipe runs between hairlines.
 */
export function FlowBody({ p, desk = false }: { p: FlowViewProps; desk?: boolean }) {
  const t = useT();
  const on = p.state !== 'off';
  const a = p.audience;
  return (
    <>
      <Text variant="body-sm" color="text-muted">
        {p.summary}
      </Text>
      <Notes p={p} />
      <OnOff p={p} />
      <FlowSince counts={p.counts} on={on} desk={desk} onPeople={p.onPeople} />
      <Head desk={desk}>{t('app.flows.recipe')}</Head>
      {p.managed ? (
        <Button variant="ghost" onPress={p.onPlaybook}>
          {t(p.managed === 'welcome' ? 'app.welcome.openPlaybook' : 'app.nudge.openPlaybook')}
        </Button>
      ) : on ? (
        <Text variant="body-sm" color="text-muted">
          {t('app.playbook.locked')}
        </Text>
      ) : null}
      <FlowRecipe
        steps={p.steps}
        editing={p.editing}
        edited={p.edited}
        locked={on || Boolean(p.managed)}
        flat={desk}
        onStep={p.onStep}
        onCloseStep={p.onCloseStep}
        onPreview={p.onPreview}
        onMove={p.onMove}
        onRemove={p.onRemove}
        onAdd={p.onAdd}
      />
      <FlowFold
        facts={[
          { id: 'who', label: t('app.flows.fold.who'), value: a.rule, help: a.counts },
          ...(a.skipped.length > 0
            ? [{ id: 'skipped', label: t('app.flows.fold.skipped'), value: a.skipped.join('\n') }]
            : []),
          { id: 'source', label: t('app.flows.source'), value: p.source, onPress: p.onSource },
          { id: 'exit', label: t('app.flows.exit'), value: p.exit },
          { id: 'cost', label: t('app.flows.cost.label'), value: p.cost },
        ]}
      />
    </>
  );
}
