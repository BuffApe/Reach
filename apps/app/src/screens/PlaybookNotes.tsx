import { useT } from '@buffcore/i18n/react';
import { Button, IconButton, SettingRow, Sheet, Text, TextField } from '@buffcore/ui';
import { useState } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';

/** What a playbook is missing before it can turn on, said plainly, with the one way to fix it. */
export interface PlaybookNeed {
  title: string;
  body: string;
  action: string;
  onAction: () => void;
}

/**
 * An event her app doesn't send yet (C-037's first note): its name, kept out of the page's words and
 * shown only in "How to send it", in mono beside the button that copies it.
 */
export interface PlaybookEvent {
  name: string;
  copied?: boolean;
  onCopy: (() => void) | (() => boolean | Promise<boolean>);
}

/** A playbook another founder shared: who, and what Reach changed so it fits her business. */
export interface PlaybookShared {
  by: string;
  title: string;
  changes: readonly string[];
}

/** The link a shared playbook comes by, asked for before it opens. */
export interface PlaybookLink {
  value: string;
  onChange: (value: string) => void;
}

/** What can start a playbook, asked for when Reach can't read her sentence. */
export interface PlaybookTriggers {
  options: readonly { id: string; label: string }[];
  onPick: (id: string) => void;
}

export interface PlaybookNotesProps {
  need?: PlaybookNeed;
  /** With `need`: the event her app should send, behind "How to send it". */
  event?: PlaybookEvent;
  shared?: PlaybookShared;
  /** It comes after the first release: its steps are there to read. */
  later?: boolean;
}

/**
 * What a playbook needs said before its recipe (C-033): what is missing before it can turn on,
 * that it comes after the first release, or whose playbook a shared one was and what changed.
 */
export function PlaybookNotes({ need, event, shared, later }: PlaybookNotesProps) {
  const t = useT();
  return (
    <>
      {need ? (
        <View style={styles.need}>
          <StateLine
            tone="low"
            icon="circle-alert"
            title={need.title}
            body={need.body}
            action={{ label: need.action, onPress: need.onAction }}
          />
          {event ? <EventHow event={event} /> : null}
        </View>
      ) : null}
      {later ? (
        <StateLine
          tone="waiting"
          icon="info"
          title={t('app.playbook.later.title')}
          body={t('app.playbook.later.body')}
        />
      ) : null}
      {shared ? (
        <Card>
          <View style={styles.row}>
            <Face name={shared.by} size={32} />
            <View style={styles.text}>
              <Text weight="semibold" color="text-strong">
                {shared.title}
              </Text>
              {shared.changes.map((c) => (
                <Text key={c} variant="body-sm" color="text-muted">
                  {c}
                </Text>
              ))}
            </View>
          </View>
        </Card>
      ) : null}
    </>
  );
}

/** "How to send it": the event's name for whoever builds her app, in mono, with its copy button. */
function EventHow({ event }: { event: PlaybookEvent }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [tapped, setTapped] = useState(false);
  const copied = tapped || event.copied;
  return (
    <>
      <View style={styles.how}>
        <Button size="sm" variant="ghost" onPress={() => setOpen(true)}>
          {t('app.nudge.event.how')}
        </Button>
      </View>
      <Sheet
        open={open}
        title={t('app.nudge.event.how')}
        onClose={() => setOpen(false)}
        closeLabel={t('app.close')}
        placement="auto"
        width={480}
      >
        <View style={styles.text}>
          <Text color="text-body">{t('app.nudge.event.sheet')}</Text>
          <View style={styles.copy}>
            <View style={styles.text}>
              <Text variant="caption" color="text-muted">
                {t(copied ? 'app.nudge.event.copied' : 'app.nudge.event.name')}
              </Text>
              <Text mono selectable variant="body-sm" color="text-strong" numberOfLines={1}>
                {event.name}
              </Text>
            </View>
            <IconButton
              icon={copied ? 'check' : 'copy'}
              label={t('app.nudge.event.copy')}
              onPress={() => {
                const result = event.onCopy();
                if (result === undefined || typeof result === 'boolean')
                  setTapped(result !== false);
                else void result.then(setTapped);
              }}
            />
          </View>
        </View>
      </Sheet>
    </>
  );
}

/** Before a shared playbook opens: the link another founder sent. */
export function LinkAsk({ link }: { link: PlaybookLink }) {
  const t = useT();
  return (
    <>
      <Text>{t('app.playbook.link.body')}</Text>
      <TextField label={t('app.playbook.link.label')} value={link.value} onChange={link.onChange} />
    </>
  );
}

/** A sentence Reach couldn't read: it asks what starts it (J4). */
export function TriggerAsk({ triggers }: { triggers: PlaybookTriggers }) {
  const t = useT();
  return (
    <View style={styles.text}>
      <Text variant="body-sm" color="text-muted">
        {t('app.playbook.trigger.body')}
      </Text>
      {triggers.options.map((o, i) => (
        <SettingRow
          key={o.id}
          first={i === 0}
          icon="play"
          label={o.label}
          onPress={() => triggers.onPick(o.id)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  need: { gap: theme.space['space-1'] },
  /** Under the line's words: the glyph's 20 px and its 12 px gap, less a ghost button's padding. */
  how: { alignItems: 'flex-start', marginStart: theme.size['icon-md'] },
  copy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    padding: theme.space['space-3'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  text: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
}));
