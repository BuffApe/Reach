import { useT } from '@buffcore/i18n/react';
import { Button, Text, TextField } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { ReceiveProps, ReceiveWayId } from './DomainReceive.tsx';
import { RecordWell } from './DomainRecord.tsx';
import { DomainWays, type Way } from './DomainWays.tsx';
import { StatusNote } from './ForwardStep.tsx';
import { SplitKept } from './SplitKept.tsx';

/**
 * Before anything changes: which way mail comes in. A new domain is recommended whole; one that
 * gets mail elsewhere today is told so first. Keeping that provider for some inboxes (C-117) is
 * recommended for it once it can be picked, and asks which addresses stay there; until then it
 * shows marked "Coming soon", and a subdomain is recommended.
 */
export function ReceiveChoices(p: ReceiveProps & { offline?: boolean; sendHere?: boolean }) {
  const t = useT();
  const provider = p.today?.provider;
  const vars = { domain: p.domain, provider, example: p.example };
  const recommended = t('app.domain.receive.mark.recommended');
  // Keeping the provider can be picked once its steps exist (C-117); it is then the one to pick.
  const keep = p.split;
  const keeping = Boolean(keep?.chosen);
  const ways: Way[] = [
    {
      id: 'domain',
      label: t('app.domain.receive.way.domain', vars),
      sub: t(
        provider ? 'app.domain.receive.way.domain.moves' : 'app.domain.receive.way.domain.new',
        vars,
      ),
      mark: provider ? undefined : recommended,
    },
    {
      id: 'subdomain',
      label: t('app.domain.receive.way.subdomain'),
      sub: t(
        provider
          ? 'app.domain.receive.way.subdomain.today'
          : 'app.domain.receive.way.subdomain.sub',
        vars,
      ),
      mark: provider && !keep ? recommended : undefined,
    },
    ...(provider
      ? [
          {
            id: 'keep',
            label: t('app.domain.receive.way.keep', vars),
            sub: t(keep ? 'app.split.way' : 'app.domain.receive.way.keep.sub', vars),
            mark: keep ? recommended : t('app.domain.receive.mark.soon'),
            soon: !keep,
          },
        ]
      : []),
  ];
  return (
    <>
      {p.today ? (
        <StatusNote tone="attention" title={t('app.domain.receive.today.title', vars)}>
          {t(keep ? 'app.split.today' : 'app.domain.receive.today.body')}
        </StatusNote>
      ) : null}
      <DomainWays
        label={t('app.domain.receive.choose')}
        ways={ways}
        selected={keeping ? 'keep' : p.way}
        onSelect={(id) => (id === 'keep' ? keep?.onPick() : p.onWay(id as ReceiveWayId))}
      />
      {keep && keeping ? <SplitKept {...keep} sendHere={p.sendHere} offline={p.offline} /> : null}
      {keeping ? null : p.way === 'subdomain' ? (
        <TextField
          label={t('app.domain.receive.sub')}
          value={p.sub}
          onChange={p.onSub}
          onSubmit={p.onStart}
          help={t('app.domain.receive.subHelp', { host: p.host })}
          error={p.subError}
        />
      ) : null}
      {keeping ? null : (
        <View style={styles.start}>
          <Button
            variant="secondary"
            disabled={p.offline || (p.way === 'subdomain' && !p.sub.trim())}
            onPress={p.onStart}
          >
            {t('app.domain.receive.start')}
          </Button>
        </View>
      )}
    </>
  );
}

/**
 * Her present provider's record as it is today, in the same well as Reach's: what to put back to
 * undo, kept on the page from the warning until mail comes in and after.
 */
export function UndoRecord(p: ReceiveProps & { onCopy?: (text: string) => void }) {
  const t = useT();
  if (!p.today) return null;
  const more = p.more ?? [];
  const vars = { domain: p.domain, provider: p.today.provider, count: 1 + more.length };
  return (
    <View style={styles.undo}>
      <Text variant="body-sm" color="text-muted">
        {t('app.domain.receive.undo', vars)}
      </Text>
      <RecordWell
        type="MX"
        name={p.domain}
        value={p.today.value}
        priority={p.today.priority}
        nameLabel={t('app.domain.receive.undoName', vars)}
        valueLabel={t('app.domain.receive.undoValue', vars)}
        onCopy={p.onCopy}
      />
      {more.map((record, i) => (
        <RecordWell
          key={record.value}
          type="MX"
          name={p.domain}
          value={record.value}
          priority={record.priority}
          nameLabel={t('app.domain.receive.undoNameN', { ...vars, n: i + 2 })}
          valueLabel={t('app.domain.receive.undoValueN', { ...vars, n: i + 2 })}
          onCopy={p.onCopy}
        />
      ))}
    </View>
  );
}

/** Before mail leaves her provider: what changes, and the undo; then show the record, or go back. */
export function ReceiveWarning(p: ReceiveProps & { onCopy?: (text: string) => void }) {
  const t = useT();
  const vars = { domain: p.domain, provider: p.today?.provider ?? '' };
  return (
    <>
      <StatusNote tone="attention" title={t('app.domain.receive.warn.title', vars)}>
        {t('app.domain.receive.warn.body', vars)}
      </StatusNote>
      <UndoRecord {...p} />
      <View style={styles.row}>
        <Button variant="secondary" onPress={p.onConfirm}>
          {t('app.domain.receive.confirm')}
        </Button>
        <Button variant="ghost" onPress={() => p.onWay('subdomain')}>
          {t('app.domain.receive.other')}
        </Button>
      </View>
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  start: { alignItems: 'flex-start' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space['space-2'] },
  undo: { gap: theme.space['space-2'] },
}));
