import { useT } from '@buffcore/i18n/react';
import { Button, Sheet, Text } from '@buffcore/ui';

/** Asks before a task closes with something that would be lost (a picked file, typed words). */
export function LeaveSheet({
  open,
  onStay,
  onLeave,
}: {
  open: boolean;
  onStay: () => void;
  onLeave: () => void;
}) {
  const t = useT();
  return (
    <Sheet
      open={open}
      title={t('app.leave.title')}
      onClose={onStay}
      closeLabel={t('app.leave.stay')}
      placement="dialog"
      footer={
        <>
          <Button variant="ghost" size="lg" onPress={onLeave}>
            {t('app.leave.leave')}
          </Button>
          <Button size="lg" onPress={onStay}>
            {t('app.leave.stay')}
          </Button>
        </>
      }
    >
      <Text color="text-muted">{t('app.leave.body')}</Text>
    </Sheet>
  );
}
