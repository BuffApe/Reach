import { useT } from '@buffcore/i18n/react';
import { Button, Sheet, Text } from '@buffcore/ui';
import { type ReactNode, useState } from 'react';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import type { LaterDay, WriteChoice, WriteFrom, WriteViewProps } from './write-types.ts';

/** One sheet over the composer: its title, a line of what it does, the choices, and its foot. */
export function Pick(p: {
  open: boolean;
  title: string;
  body?: string;
  choices: readonly WriteChoice[];
  selected?: string;
  onPick: (id: string) => void;
  onClose: () => void;
  footer?: ReactNode;
}) {
  const t = useT();
  return (
    <Sheet
      open={p.open}
      title={p.title}
      onClose={p.onClose}
      closeLabel={t('app.close')}
      placement="auto"
      footer={p.footer}
    >
      {p.body ? <Text color="text-muted">{p.body}</Text> : null}
      {/* A kept choice (From) has its radio; the rest act at once and close the sheet. */}
      <ChoiceRows
        label={p.title}
        options={p.choices}
        selected={p.selected}
        tap={p.selected ? 'pick' : 'do'}
        onSelect={p.onPick}
      />
    </Sheet>
  );
}

/** Her addresses in words: her own, a shared one, or a teammate's with his yes until a time. */
function useFromChoice() {
  const t = useT();
  return (f: WriteFrom): WriteChoice => ({
    id: f.id,
    label: f.address,
    sub:
      f.kind === 'as'
        ? t('app.write.from.as', { name: f.owner ?? '', until: f.until ?? 'none' })
        : t(`app.write.from.${f.kind}`),
  });
}

/** The reminder (C-116): only she hears from it, and only if nobody answered by then. */
export function RemindSheet(p: {
  open: boolean;
  name: string;
  choices: readonly WriteChoice[];
  dates: readonly WriteChoice[];
  set: boolean;
  onPick: (at: string | null) => void;
  onClose: () => void;
}) {
  const t = useT();
  const none = p.set ? (
    <Button size="md" variant="ghost" onPress={() => p.onPick(null)}>
      {t('app.remind.none')}
    </Button>
  ) : undefined;
  return (
    <Sheet
      open={p.open}
      title={t('app.remind.title')}
      onClose={p.onClose}
      closeLabel={t('app.close')}
      placement="auto"
      footer={none}
    >
      <Text color="text-muted">{t('app.remind.body', { name: p.name })}</Text>
      <ChoiceRows label={t('app.remind.title')} options={p.choices} tap="do" onSelect={p.onPick} />
      <Text variant="label" weight="semibold" color="text-strong">
        {t('app.remind.onDate')}
      </Text>
      {/* Each date on one line ("Tue, Nov 24"), two to a row, never broken in two (INBOX-08). */}
      <ChoiceRows
        label={t('app.remind.onDate')}
        options={p.dates}
        tap="do"
        columns={2}
        onSelect={p.onPick}
      />
    </Sheet>
  );
}

/** The row that opens "Pick a time"; no moment has this id. */
const PICK = 'pick';

/**
 * Send later (C-111): the quick times, one tap each, and "Pick a time", which asks the day and then
 * the hour, each in two columns of one line. "Clear the time" once one is set.
 */
export function LaterSheet(p: {
  open: boolean;
  choices: readonly WriteChoice[];
  days?: readonly LaterDay[];
  set: boolean;
  onPick: (at: string | null) => void;
  onClose: () => void;
}) {
  const t = useT();
  // Where she is in "Pick a time": the quick times, the days, or one day's hours.
  const [step, setStep] = useState<'quick' | 'days' | string>('quick');
  const day = p.days?.find((d) => d.id === step);
  const leave = (then: () => void) => {
    setStep('quick');
    then();
  };
  const foot =
    step !== 'quick' ? (
      <Button size="md" variant="ghost" onPress={() => setStep(day ? 'days' : 'quick')}>
        {t('app.back')}
      </Button>
    ) : p.set ? (
      <Button size="md" variant="ghost" onPress={() => leave(() => p.onPick(null))}>
        {t('app.later.now')}
      </Button>
    ) : undefined;
  const pick = (at: string) => leave(() => p.onPick(at));
  return (
    <Sheet
      open={p.open}
      title={t('app.later.title')}
      onClose={() => leave(p.onClose)}
      closeLabel={t('app.close')}
      placement="auto"
      footer={foot}
    >
      {day ? (
        <>
          <Text color="text-muted">{t('app.later.hour', { day: day.label })}</Text>
          <ChoiceRows
            label={t('app.later.hour', { day: day.label })}
            options={day.times}
            tap="do"
            columns={2}
            onSelect={pick}
          />
        </>
      ) : step === 'days' ? (
        <>
          <Text color="text-muted">{t('app.later.day')}</Text>
          <ChoiceRows
            label={t('app.later.day')}
            options={p.days ?? []}
            tap="do"
            columns={2}
            onSelect={setStep}
          />
        </>
      ) : (
        <>
          <Text color="text-muted">{t('app.later.body')}</Text>
          <ChoiceRows
            label={t('app.later.title')}
            options={
              p.days?.length ? [...p.choices, { id: PICK, label: t('app.later.pick') }] : p.choices
            }
            tap="do"
            onSelect={(id) => (id === PICK ? setStep('days') : pick(id))}
          />
        </>
      )}
    </Sheet>
  );
}

/** The new email's sheets: From, Send later, Add a file and the reminder. */
export function WriteSheets(p: WriteViewProps) {
  const t = useT();
  const close = () => p.onSheet(null);
  const fromChoice = useFromChoice();
  return (
    <>
      <Pick
        open={p.sheet === 'from'}
        title={t('app.write.from.title')}
        choices={p.fromChoices.map(fromChoice)}
        selected={p.from.id}
        onPick={p.onFrom}
        onClose={close}
      />
      <LaterSheet
        open={p.sheet === 'later'}
        choices={p.laterChoices}
        days={p.laterDays}
        set={Boolean(p.sendAt)}
        onPick={p.onLater}
        onClose={close}
      />
      <Pick
        open={p.sheet === 'attach'}
        title={t('app.write.attach.title')}
        body={t('app.write.attach.body', { limit: p.limit })}
        choices={p.attachChoices}
        onPick={p.onAttach}
        onClose={close}
      />
      <RemindSheet
        open={p.sheet === 'remind'}
        name={p.to[0]?.label.split(' ')[0] ?? t('app.remind.them')}
        choices={p.remindChoices}
        dates={p.remindDates}
        set={Boolean(p.remindOn)}
        onPick={p.onRemind}
        onClose={close}
      />
    </>
  );
}
