import { useT } from '@buffcore/i18n/react';
import { Button, SettingRow, Switch, Text } from '@buffcore/ui';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { FlowFold, FlowSince } from './FlowFold.tsx';
import { FlowRecipe } from './FlowRecipe.tsx';
import { FlowStops } from './FlowStops.tsx';
import { StopsLine, useStopsTarget } from './FlowStopsLine.tsx';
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

/**
 * What stands in its way, each one calm line: changed since it was on (C-135), held sends, events
 * not connected, a twin that is on.
 */
function Notes({ p }: { p: FlowViewProps }) {
  const t = useT();
  return (
    <>
      {p.turnOnAgain && p.state === 'off' ? (
        <StateLine
          tone="held"
          title={t('app.flows.onAgain.title')}
          body={t('app.flows.onAgain.body')}
          action={
            p.connected && !p.offline
              ? { label: t('app.flows.onAgain.action'), onPress: p.onToggle }
              : undefined
          }
        />
      ) : null}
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
          title={p.notConnected?.title ?? t('app.flows.notConnected.title')}
          body={p.notConnected?.body ?? t('app.flows.notConnected.body')}
          action={{
            label: p.notConnected?.action ?? t('app.flows.notConnected.action'),
            onPress: p.onSource,
          }}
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

/** The rest, behind the fold: who, skipped, where from, when they leave, cost. */
function Rest({ p }: { p: FlowViewProps }) {
  const t = useT();
  const a = p.audience;
  return (
    <FlowFold
      label={p.stops ? t('app.flows.more.stops') : undefined}
      facts={[
        { id: 'who', label: t('app.flows.fold.who'), value: a.rule, help: a.counts },
        ...(a.skipped.length > 0
          ? [{ id: 'skipped', label: t('app.flows.fold.skipped'), value: a.skipped.join('\n') }]
          : []),
        { id: 'source', label: t('app.flows.source'), value: p.source, onPress: p.onSource },
        // Stop when… says when they leave, so the fold doesn't say it again (C-138).
        ...(p.stops ? [] : [{ id: 'exit', label: t('app.flows.exit'), value: p.exit }]),
        { id: 'cost', label: t('app.flows.cost.label'), value: p.cost },
      ]}
    />
  );
}

/**
 * One flow's content, in a playbook's frame (SEND-03): one line of who, cost and checks, what
 * stands in its way, the switch, what it did since it went on, the recipe (it only reads while it
 * is on; under what starts it, one line sums up when it stops and leads to "Stop when…"), when it
 * stops for someone (C-138), and the rest behind one fold row. On a phone the frame names it; in a
 * desk pane, the pane's head does, its section heads are labels and the recipe runs between
 * hairlines.
 */
export function FlowBody({ p, desk = false }: { p: FlowViewProps; desk?: boolean }) {
  const t = useT();
  const on = p.state !== 'off';
  const stops = useStopsTarget();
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
        onChoose={p.onChoose}
        onAdd={p.onAdd}
        add={p.add}
        underStart={p.stops ? <StopsLine s={p.stops} onPress={stops.reveal} /> : undefined}
      />
      {p.stops ? <FlowStops s={p.stops} desk={desk} running={on} target={stops.ref} /> : null}
      <Rest p={p} />
    </>
  );
}
