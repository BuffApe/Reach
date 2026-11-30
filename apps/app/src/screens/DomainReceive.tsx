import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ReceiveChoices, ReceiveWarning, UndoRecord } from './DomainReceiveChoices.tsx';
import { DomainRecord, ReadyNote, type RecordStatus } from './DomainRecord.tsx';
import type { RecordRow } from './DomainView.tsx';
import { StatusNote } from './ForwardStep.tsx';
import { type ReceiveRoute, ReceiveRoutes } from './ReceiveRoutes.tsx';
import { SplitDelivery, type SplitProps, splitKeeping } from './SplitDelivery.tsx';

/** Not receiving; warned first; the record shown; not seen yet; wrong; receiving. */
export type ReceiveState = 'off' | 'elsewhere' | 'records' | 'waiting' | 'wrong' | 'on';

/** All of her domain, or a subdomain that is Reach's alone. */
export type ReceiveWayId = 'domain' | 'subdomain';

export interface ReceiveProps {
  state: ReceiveState;
  way: ReceiveWayId;
  /** Her domain, and where mail comes in for the way she picked (it, or `help.` it). */
  domain: string;
  host: string;
  /** One of her addresses on the subdomain, said on its choice (`maya@help.lumennotes.example`). */
  example: string;
  /** The subdomain's first part, as she types it. */
  sub: string;
  /** Why that name was refused (a name sending already uses), said under the field. */
  subError?: string;
  /** The receiving record (MX), numbered after the sending ones. */
  record: RecordRow;
  n: number;
  /** What the check found in its place, when `state` is `wrong`. */
  found?: string;
  /** The provider her domain gets mail at today, and its record: said before anything changes. */
  today?: { provider: string; value: string; priority: number };
  /** Its other mail records, when it has several (older Google Workspace five, Zoho three): all are replaced and kept. */
  more?: readonly { value: string; priority: number }[];
  /** Where each address lands, from the host and every line, a teammate's own included. */
  routes: readonly ReceiveRoute[];
  catchAll: boolean;
  /** An address nobody made, for the catch-all's words. */
  unknown: string;
  onWay: (way: ReceiveWayId) => void;
  onSub: (value: string) => void;
  onStart: () => void;
  onConfirm: () => void;
  /** Back to the choices, before mail comes in. */
  onChange: () => void;
  onCatchAll: (on: boolean) => void;
  /**
   * Keeping the provider for some inboxes (C-117), when it gets the domain's mail today: its way
   * among the choices, pickable, and once its steps are asked for, in place of the record.
   */
  split?: SplitProps;
}

type Props = ReceiveProps & {
  checking?: boolean;
  /** The page's primary is sending's Check: the test mail is sent from the card instead. */
  sendHere?: boolean;
  offline?: boolean;
  onCopy?: (text: string) => void;
};

/** Where the record stands, from where receiving stands and whether the page is checking now. */
function statusOf(state: ReceiveState, checking: boolean): RecordStatus {
  if (state === 'on') return 'found';
  if (checking) return 'checking';
  return state === 'waiting' || state === 'wrong' ? state : 'new';
}

/** The way she picked, above the record, with Change until mail comes in. */
function Picked(p: Props) {
  const t = useT();
  const words =
    p.way === 'domain'
      ? t('app.domain.receive.picked.domain', { domain: p.domain })
      : t('app.domain.receive.picked.subdomain', { host: p.host });
  return (
    <View style={styles.picked}>
      <View style={styles.grow}>
        <Text variant="body-sm" weight="semibold" color="text-strong">
          {words}
        </Text>
      </View>
      <Button size="sm" variant="ghost" disabled={p.offline} onPress={p.onChange}>
        {t('app.domain.receive.change')}
      </Button>
    </View>
  );
}

/** The record out there to find: what to do with it, it, and where it stands. */
function Pending(p: Props) {
  const t = useT();
  const replacing = Boolean(p.today) && p.way === 'domain';
  // What is still seen at the host, counted by its hosts: the words follow one record or several.
  const seen = p.found ? p.found.split(', ').length : 1;
  const vars = {
    domain: p.domain,
    host: p.host,
    provider: p.today?.provider ?? '',
    count: replacing ? 1 + (p.more?.length ?? 0) : 1,
  };
  // What her provider wants as the name: said from the start, the commonest way this goes wrong.
  const tip =
    p.way === 'subdomain'
      ? t('app.domain.wrong.tip', { first: p.sub.trim() })
      : t('app.domain.receive.rootTip', { domain: p.domain });
  const wrong = p.state === 'wrong';
  return (
    <>
      <Picked {...p} />
      <Text color="text-muted">
        {t(replacing ? 'app.domain.receive.replace' : 'app.domain.receive.record', vars)}
      </Text>
      <DomainRecord
        n={p.n}
        purpose={p.record.purpose}
        type={p.record.type}
        name={p.record.name}
        value={p.record.value}
        priority={p.record.priority}
        status={statusOf(p.state, Boolean(p.checking))}
        tip={wrong ? undefined : tip}
        onCopy={p.onCopy}
      />
      {p.state === 'waiting' ? (
        <StatusNote tone="waiting" title={t('app.domain.receive.waiting.title')}>
          {p.found
            ? t('app.domain.receive.waiting.still', { ...vars, found: p.found, count: seen })
            : t('app.domain.receive.waiting.body')}
        </StatusNote>
      ) : null}
      {wrong ? (
        <>
          <StatusNote tone="attention" title={t('app.domain.receive.wrong.title')}>
            {t(replacing ? 'app.domain.receive.wrong.provider' : 'app.domain.receive.wrong.body', {
              ...vars,
              found: p.found ?? '',
              count: seen,
            })}
          </StatusNote>
          <Text variant="body-sm" color="text-muted">
            {tip}
          </Text>
        </>
      ) : null}
      {replacing ? <UndoRecord {...p} /> : null}
    </>
  );
}

/** Mail comes in: the record found, where each address lands, the catch-all, and how to stop. */
function Receiving(p: Props) {
  const t = useT();
  const vars = { domain: p.domain, host: p.host };
  return (
    <>
      <DomainRecord
        n={p.n}
        purpose={p.record.purpose}
        type={p.record.type}
        name={p.record.name}
        status="found"
      />
      <ReadyNote
        title={t('app.domain.receive.on.title', vars)}
        body={t(
          p.way === 'subdomain' ? 'app.domain.receive.on.subdomain' : 'app.domain.receive.on.body',
          vars,
        )}
      />
      <ReceiveRoutes
        routes={p.routes}
        catchAll={p.catchAll}
        unknown={p.unknown}
        offline={p.offline}
        onCatchAll={p.onCatchAll}
      />
      {/* How to stop: put back the record from before, or, with none, delete this one. */}
      {p.today && p.way === 'domain' ? (
        <UndoRecord {...p} />
      ) : (
        <Text variant="body-sm" color="text-muted">
          {t('app.domain.receive.stop', vars)}
        </Text>
      )}
    </>
  );
}

/**
 * "Receive mail here" (C-101), under the sending records: which way mail comes in, the receiving
 * record with the same Copy and the page's same Check, where it stands, and once it is in, where
 * each address lands and "Catch everything else". Keeping the provider for some inboxes (C-117)
 * takes the record's place once its steps are asked for.
 */
export function DomainReceive(p: Props) {
  const t = useT();
  return (
    <Card title={t('app.domain.receive.title')}>
      <Text variant="body-sm" color="text-muted">
        {/* Keeping the provider, mail comes through it, not straight here (C-117). */}
        {splitKeeping(p.split)
          ? t('app.split.why', { provider: p.today?.provider ?? '' })
          : t('app.domain.receive.why')}
      </Text>
      {p.state === 'off' && p.split && p.split.state !== 'off' ? (
        <SplitDelivery {...p.split} sendHere={p.sendHere} offline={p.offline} onCopy={p.onCopy} />
      ) : p.state === 'off' ? (
        <ReceiveChoices {...p} />
      ) : p.state === 'elsewhere' ? (
        <ReceiveWarning {...p} />
      ) : p.state === 'on' ? (
        <Receiving {...p} />
      ) : (
        <Pending {...p} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  picked: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  grow: { flex: 1, minWidth: 0 },
}));
