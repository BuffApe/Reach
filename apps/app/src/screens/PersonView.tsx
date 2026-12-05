import { useT } from '@buffcore/i18n/react';
import { AppFrame, Page, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { Consent } from '../../../../design/components/ConsentChip.tsx';
import type { ConsentGridProps } from '../../../../design/components/ConsentGrid.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { FactRows } from '../../../../design/components/FactRows.tsx';
import { ProfileHeader } from '../../../../design/components/ProfileHeader.tsx';
import { ToastHost, type ToastItem } from '../../../../design/components/Toast.tsx';
import { Quiet } from '../../../../design/person/Quiet.tsx';
import { AgreedTo } from './AgreedTo.tsx';
import {
  KindLine,
  type KindProps,
  KindSheet,
  KindSuggestion,
  type PersonKind,
} from './KindPicker.tsx';
import { NetBanner } from './NetBanner.tsx';
import { PageBar, UnderBar } from './PageBar.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { PaneBody, Section, useDesk } from './PeopleSection.tsx';
import { PersonRecent, type PersonRecentProps } from './PersonRecent.tsx';

export interface ConsentRow {
  /** "Email", "Texts" or "Push alerts", through `t()`. */
  channel: string;
  consent: Consent;
  consentLabel: string;
  /** Where we heard it and when, one plain line ("Signup form, Oct 3"). */
  source: string;
}

export interface PersonViewProps {
  name: string;
  /** Their face's hue, the same on every screen; left out, it is drawn from their name. */
  hue?: number;
  email: string;
  /** Not everyone has one. */
  phone?: string;
  /** Their tags: the line under their kind. */
  tags: readonly string[];
  /** What they are to the business (C-115): the chip under their name, changed in one tap. */
  kind?: PersonKind;
  /** Where they came from, one plain line. */
  origin: string;
  /** Their time zone, and where we got it (Q8): from your file, a US area code, or your own. */
  zone: string;
  zoneFrom: string;
  /** How long they have been talking, under the address ("Talking since October"). */
  since?: string;
  /** Their newest conversations (PEOPLE-06); none before they have written. */
  recent?: PersonRecentProps;
  consent: readonly ConsentRow[];
  /** Consent by channel and topic (C-059): when given, it takes the place of the plain rows. */
  grid?: Pick<ConsentGridProps, 'channels' | 'rows' | 'askLabel' | 'onAsk'>;
  /** Another record that may be the same person, and its address (dropped from sends once merged). */
  mergeWith?: string;
  /** That record's name alone, for its face and its row ("P. Nair"). */
  mergeName?: string;
  mergeEmail?: string;
  merged?: boolean;
  load?: Load;
  offline?: boolean;
  /** A Watcher reads (C-125): no kind picker, no suggestion to answer, no Merge them, no Ask. */
  readOnly?: boolean;
  /** A change that didn't go through, in one toast; the page stays as it was. */
  failed?: string;
  onFailedDismiss?: () => void;
  /** A pushed screen's back to People (a phone); beside the list on a tablet there is none. */
  onBack?: () => void;
  /** Quiet buttons under their name; each shows only where it leads somewhere. */
  onEmail?: () => void;
  onNote?: () => void;
  onRetry?: () => void;
  onMerge: () => void;
  onUndoMerge: () => void;
  onKindPick?: (open: boolean) => void;
  onKind?: (kind: string) => void;
  onKindDecline?: (id: string) => void;
  onKindUndo?: () => void;
}

const noop = () => {};

/** The kind's parts, from the screen's props: none until the route gives a kind. */
function kindOf(p: PersonViewProps): KindProps | undefined {
  if (!p.kind) return undefined;
  return {
    name: p.name,
    kind: p.kind,
    offline: p.offline,
    readOnly: p.readOnly,
    onPick: p.onKindPick ?? noop,
    onKind: p.onKind ?? noop,
    onDecline: p.onKindDecline ?? noop,
  };
}

/**
 * One person (C-006, C-007, C-059), in look C: their face and name, what they are, how to reach
 * them and since when, a record that may be the same person, then "Agreed to" (topics by channel),
 * what happened with them lately ("Recent"), then where they came from. On a phone, a page with back
 * to People and white cards; on a tablet or computer, the desk's pane beside the list. What a tap
 * changed (a kind, a merge) and what did not go through is a toast over the page, above the tabs,
 * so the cards never move (PEOPLE-22).
 */
export function PersonView(p: PersonViewProps) {
  const t = useT();
  const kind = kindOf(p);
  const desk = useDesk();
  return (
    <Frame p={p}>
      <Head {...p} />
      {kind ? <KindSuggestion {...kind} /> : null}
      <MergeRow {...p} />
      <AgreedTo {...p} />
      {p.recent ? <PersonRecent {...p.recent} /> : null}
      <Section title={t('app.person.about')}>
        <FactRows
          desk={desk}
          facts={[
            { id: 'zone', label: t('app.person.zone'), value: p.zone, help: p.zoneFrom },
            { id: 'origin', label: t('app.person.origin'), value: p.origin },
          ]}
        />
      </Section>
      {kind && !p.readOnly ? <KindSheet {...kind} /> : null}
    </Frame>
  );
}

/**
 * What changed and what did not go through, as toasts over the page: above the tabs on a phone, at
 * the pane's end on the desk. A kind changed and a merge keep their Undo while they can be undone.
 */
function Toasts(p: PersonViewProps) {
  const t = useT();
  const desk = useDesk();
  const toasts: ToastItem[] = [
    ...(p.failed ? [{ id: 'failed', message: p.failed, tone: 'error' as const, duration: 0 }] : []),
    ...(p.kind?.changed
      ? [
          {
            id: 'kind',
            message: t('app.kind.changed', { kind: p.kind.changed }),
            actionLabel: t('app.kind.undo'),
            onAction: p.onKindUndo,
            duration: 0,
          },
        ]
      : []),
    ...(p.merged
      ? [
          {
            id: 'merged',
            message: t('app.person.merged.message', {
              email: p.email,
              other: p.mergeEmail ?? p.mergeWith ?? '',
            }),
            actionLabel: t('app.person.merged.undo'),
            onAction: p.onUndoMerge,
            duration: 0,
          },
        ]
      : []),
  ];
  if (toasts.length === 0) return null;
  return (
    <ToastHost
      toasts={toasts}
      dismissLabel={p.failed ? t('app.people.dismiss') : undefined}
      onDismiss={(id) => (id === 'failed' ? p.onFailedDismiss?.() : undefined)}
      placement={desk ? 'end' : 'bottom'}
      aboveTabs={!desk}
    />
  );
}

/**
 * On a phone, the canvas with back to People at the top (while it loads or failed, the shared frame
 * says so); on the desk, the person's pane, padded 24 px. The toasts float over either.
 */
function Frame({ p, children }: { p: PersonViewProps; children: ReactNode }) {
  const t = useT();
  if (useDesk()) {
    return (
      <>
        <PaneBody padded title={p.name} load={p.load} offline={p.offline} onRetry={p.onRetry}>
          {children}
        </PaneBody>
        <Toasts {...p} />
      </>
    );
  }
  if ((p.load ?? 'ready') !== 'ready') {
    return (
      <PageFrame
        title={p.name}
        onBack={p.onBack}
        backTo={t('app.person.back')}
        load={p.load}
        offline={p.offline}
        onRetry={p.onRetry}
      >
        {children}
      </PageFrame>
    );
  }
  // The one Back (PC-04), with where it goes: "‹ People", as look C's person page has it.
  const back = p.onBack ? (
    <PageBar
      back={{ label: t('app.person.backLabel'), to: t('app.person.back'), onPress: p.onBack }}
    />
  ) : undefined;
  return (
    <>
      <AppFrame topBar={back} banner={<NetBanner offline={p.offline} />}>
        <Page width="narrow" gap="space-4">
          {back ? <UnderBar gap="space-4">{children}</UnderBar> : children}
        </Page>
      </AppFrame>
      <Toasts {...p} />
    </>
  );
}

/**
 * Their face and name (the largest words here), what they are, how to reach them, quiet buttons:
 * the person page's head (`ProfileHeader size="page"`), its kind changed in one tap.
 */
function Head(p: PersonViewProps) {
  const t = useT();
  const tags = p.tags.join(' · ');
  const kind = kindOf(p);
  const desk = useDesk();
  const press: Record<string, (() => void) | undefined> = { email: p.onEmail, note: p.onNote };
  return (
    <ProfileHeader
      size="page"
      card={!desk}
      name={p.name}
      hue={p.hue}
      email={p.email}
      phone={p.phone}
      since={p.since}
      kindLine={kind || tags ? <KindLine kind={kind} rest={tags} /> : null}
      // Offline, Email and Note wait: nothing they open could be written (PEOPLE-22).
      actions={[
        ...(p.onEmail
          ? [{ id: 'email', label: t('app.person.email'), icon: 'mail' as const }]
          : []),
        ...(p.onNote ? [{ id: 'note', label: t('app.person.note'), icon: 'pencil' as const }] : []),
      ].map((a) => ({ ...a, disabled: p.offline }))}
      onAction={(id) => press[id]?.()}
    />
  );
}

/** A record that may be the same person: a row with its face, its address, and "Merge them". */
function MergeRow(p: PersonViewProps) {
  const t = useT();
  const desk = useDesk();
  if (!p.mergeWith || p.merged) return null;
  const name = p.mergeName ?? p.mergeWith;
  return (
    <Section title={t('app.person.merge.title')}>
      <View style={styles.who}>
        <Face name={name} size={40} />
        <View style={styles.fill}>
          <Text variant="body-sm" weight="semibold" color="text-strong" numberOfLines={1}>
            {name}
          </Text>
          {p.mergeName && p.mergeEmail ? (
            <Text variant="caption" color="text-muted" numberOfLines={1}>
              {p.mergeEmail}
            </Text>
          ) : null}
        </View>
        {p.offline || p.readOnly ? null : (
          <Quiet card={!desk} label={t('app.person.merge.action')} onPress={p.onMerge} />
        )}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create((theme) => ({
  who: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
  fill: { flex: 1, minWidth: 0 },
}));
