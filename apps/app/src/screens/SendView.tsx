import { useT } from '@buffcore/i18n/react';
import { Button, type IconName, Text } from '@buffcore/ui';
import { useState } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { PlaybookRows, PlaybookTile } from '../../../../design/components/PlaybookTile.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { WritingField } from '../../../../design/components/WritingField.tsx';
import { Key } from '../../../../design/parts/Key.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { useSize } from './size.tsx';

/** Where an update stands, as a glyph and a word on its row. */
export type UpdateStatus =
  | 'draft'
  | 'scheduled'
  | 'undone'
  | 'sending'
  | 'retrying'
  | 'held'
  /** Held, and her balance covers it now: it waits for her "Send it now". */
  | 'ready'
  | 'sent';

export interface RecentUpdate {
  id: string;
  subject: string;
  status: UpdateStatus;
  /** Who and when, formatted by the route ("287 people · tomorrow at 10:00 AM"). */
  help: string;
}

/** The rule's words for a pause, or Reach's team's (C-130): never the rule's cause for Reach's. */
const pausedKey = (by: SendViewProps['pausedBy']) =>
  by === 'reach' ? 'app.send.pausedByReach' : 'app.send.paused';

export interface SendViewProps {
  intent: string;
  recent: readonly RecentUpdate[];
  /** Sending is paused: nothing new can be started until it is resumed. */
  paused?: boolean;
  /** Who paused it: the bounce rule (she resumes it on Results) or Reach's team (only they do). */
  pausedBy?: 'rule' | 'reach';
  load?: Load;
  offline?: boolean;
  onRetry?: () => void;
  onIntent: (text: string) => void;
  onDraft: () => void;
  onOpen: (id: string) => void;
  /** The release note she can paste for the draft to be written from. */
  note?: string;
  onNote?: (text: string) => void;
  /** What drafting costs, formatted with `Intl`: said before she taps Draft it. */
  draftCost?: string;
  /** Her balance, for the shell around the screen. */
  balance?: string;
  /** The rule's pause: where its reason is, and the one place to resume. Reach's: Write to us. */
  onPaused?: () => void;
  /** Flows and templates (C-068, C-069): what is running, and what to start from. */
  flows?: { help: string; onOpen: () => void };
  templates?: { onOpen: () => void };
  /** Ready-made playbooks (C-033): how many are on, and the way to the rest. */
  playbooks?: { help: string; onOpen: () => void };
}

/** Each status's glyph, beside its word: no chip. */
const GLYPH: Record<UpdateStatus, IconName> = {
  draft: 'pen-line',
  scheduled: 'clock',
  undone: 'undo-2',
  sending: 'loader-circle',
  retrying: 'refresh-cw',
  held: 'pause',
  ready: 'play',
  sent: 'check',
};

/**
 * One quiet field to say it in, a release note a tap away, named once it holds words, and what
 * drafting costs in one line. Return adds a line in either; on a computer ⌘↵ drafts, as Draft it
 * says beside it (C-134).
 */
function Ask({ p, draft }: { p: SendViewProps; draft?: () => void }) {
  const t = useT();
  const [noteOpen, setNoteOpen] = useState(Boolean(p.note));
  return (
    <View style={styles.ask}>
      {/* No label over it: its words ask, read aloud. */}
      <WritingField
        label=""
        value={p.intent}
        onChange={p.onIntent}
        placeholder={t('app.send.ask')}
        quiet
        onSubmitKey={draft}
      />
      {p.onNote && noteOpen ? (
        <View style={styles.note}>
          {/* Once it holds words its hint is gone: a caption says which box is the note. */}
          {p.note ? (
            <Text variant="caption" color="text-muted">
              {t('app.send.noteLabel')}
            </Text>
          ) : null}
          <WritingField
            label={t('app.send.noteLabel')}
            value={p.note ?? ''}
            onChange={p.onNote}
            placeholder={t('app.send.notePlaceholder')}
            quiet
            onSubmitKey={draft}
          />
        </View>
      ) : null}
      {p.onNote && !noteOpen ? (
        <View style={styles.start}>
          <Button size="sm" variant="ghost" icon="plus" onPress={() => setNoteOpen(true)}>
            {t('app.send.addNote')}
          </Button>
        </View>
      ) : null}
      {p.draftCost ? (
        <Text variant="caption" color="text-muted" tabular>
          {t('app.send.costLine', { cost: p.draftCost })}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * What to tell people (C-013, `/flows/send`, the top of Reaches): what she wants to say (`Ask`),
 * then what runs on its own (playbooks, flows, templates) and her recent updates, as content. Reach
 * picks the people, the line and the time.
 */
export function SendView(p: SendViewProps) {
  const t = useT();
  const desk = useSize() === 'desktop';
  const canDraft = !p.offline && p.intent.trim() !== '';
  const running = [
    p.playbooks
      ? {
          key: 'playbooks',
          icon: 'sprout' as const,
          title: t('app.playbooks.title'),
          ...p.playbooks,
        }
      : null,
    p.flows
      ? { key: 'flows', icon: 'list-checks' as const, title: t('app.flows.title'), ...p.flows }
      : null,
    p.templates
      ? {
          key: 'templates',
          icon: 'file-text' as const,
          title: t('app.tpl.title'),
          help: t('app.flows.templatesHelp'),
          ...p.templates,
        }
      : null,
  ].filter((row) => row !== null);
  return (
    <PageFrame
      top
      title={t('app.send.title')}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        <>
          <Button size="lg" disabled={!canDraft} onPress={p.onDraft}>
            {t('app.send.draft')}
          </Button>
          {desk ? <Key>{t('app.send.draftKey')}</Key> : null}
        </>
      }
    >
      {p.paused ? (
        <StateLine
          tone="held"
          title={t(`${pausedKey(p.pausedBy)}.title`)}
          body={t(`${pausedKey(p.pausedBy)}.body`)}
          action={{ label: t(`${pausedKey(p.pausedBy)}.action`), onPress: p.onPaused }}
        />
      ) : null}
      <Ask p={p} draft={canDraft ? p.onDraft : undefined} />
      {running.length > 0 ? (
        <PlaybookRows>
          {running.map((row, i) => (
            <PlaybookTile
              key={row.key}
              first={i === 0}
              icon={row.icon}
              title={row.title}
              description={row.help}
              onPress={row.onOpen}
            />
          ))}
        </PlaybookRows>
      ) : null}
      <Card title={t('app.send.recent')} flush={p.recent.length > 0}>
        {p.recent.length === 0 ? (
          <Text color="text-muted">{t('app.send.none')}</Text>
        ) : (
          p.recent.map((r, i) => (
            <PlaybookTile
              key={r.id}
              first={i === 0}
              icon={GLYPH[r.status]}
              title={r.subject}
              description={r.help}
              end={t(`app.send.status.${r.status}`)}
              onPress={() => p.onOpen(r.id)}
            />
          ))
        )}
      </Card>
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The field, the note and the cost belong together: closer than the cards under them. */
  ask: { gap: theme.space['space-2'] },
  /** The note's name sits close over its box. */
  note: { gap: theme.space['space-1'] },
  start: { alignItems: 'flex-start' },
}));
