import { useT } from '@buffcore/i18n/react';
import { Button, Sheet } from '@buffcore/ui';
import { View } from 'react-native';
import type { ThreadViewProps } from './thread-view-types.ts';
import { Who, type WhoProps } from './WriteFields.tsx';
import { LaterSheet, Pick } from './WriteSheets.tsx';

/** Cc and Bcc on a reply, as the new email's lines: who is on each, and whom she might mean. */
function CopiesSheet({ p }: { p: ThreadViewProps }) {
  const t = useT();
  const x = p.composer.copies;
  const lines: WhoProps = {
    to: [],
    cc: x.cc,
    bcc: x.bcc,
    field: x.field,
    typed: x.typed,
    suggestions: x.suggestions,
    onType: x.onType,
    onAdd: x.onAdd,
    onRemove: (field, who) => (field === 'to' ? undefined : x.onRemove(field, who)),
    onField: (field) => (field === 'to' ? undefined : x.onField(field)),
  };
  const done = (
    <Button size="md" onPress={() => p.onSheet(null)}>
      {t('app.thread.copiesDone')}
    </Button>
  );
  return (
    <Sheet
      open={p.sheet === 'copies'}
      title={t('app.write.copies')}
      onClose={() => p.onSheet(null)}
      closeLabel={t('app.close')}
      placement="auto"
      footer={done}
    >
      <View>
        <Who {...lines} line="cc" first />
        <Who {...lines} line="bcc" />
      </View>
    </Sheet>
  );
}

/**
 * What a reply's "+" and its From line open (C-111, J10 step 3): Cc and Bcc, a file of hers (with
 * the limit one email carries), and Send later, with "Send now" once a time is set.
 */
export function ReplySheets({ p }: { p: ThreadViewProps }) {
  const t = useT();
  const close = () => p.onSheet(null);
  return (
    <>
      <CopiesSheet p={p} />
      <Pick
        open={p.sheet === 'attach'}
        title={t('app.write.attach.title')}
        body={t('app.write.attach.body', { limit: p.limit })}
        choices={p.attachChoices}
        onPick={p.onAttachFile}
        onClose={close}
      />
      <LaterSheet
        open={p.sheet === 'later'}
        choices={p.laterChoices}
        days={p.laterDays}
        set={Boolean(p.composer.sendAt)}
        onPick={p.onLaterAt}
        onClose={close}
      />
    </>
  );
}
