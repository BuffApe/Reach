import { useT } from '@buffcore/i18n/react';
import { Button, Text, TextField } from '@buffcore/ui';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { EmailPreview } from './EmailPreview.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export interface PostalViewProps {
  address: string;
  /** It is saved: it goes at the bottom of every marketing email. */
  saved?: boolean;
  /** The business and how it signs, for the sample email's footer. */
  business: string;
  signature: string;
  /** Her marketing flows that wait until it is saved, by name, formatted by the route. */
  waits: string;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onAddress: (address: string) => void;
  onSave: () => void;
  /** Opens her layouts, where the footer sits in every email. */
  onLook?: () => void;
}

/**
 * Your postal address (C-063): asked once, with the reason in one line, before the first marketing
 * email goes; what waits for it is one calm line, then the field.
 */
export function PostalView(p: PostalViewProps) {
  const t = useT();
  return (
    <PageFrame
      title={t('app.postal.title')}
      intro={t('app.postal.why')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        // Once saved it goes quiet, until she changes the address again.
        p.saved ? (
          <Button size="lg" variant="secondary" icon="circle-check" disabled onPress={p.onSave}>
            {t('app.postal.savedButton')}
          </Button>
        ) : (
          <Button size="lg" disabled={p.offline || p.address.trim() === ''} onPress={p.onSave}>
            {t('app.postal.save')}
          </Button>
        )
      }
    >
      {/* Why, in one line under the title (SEND-16): no second paragraph before the field. */}
      {p.saved ? (
        <StateLine
          tone="done"
          title={t('app.postal.saved.title')}
          body={t('app.postal.saved.body')}
        />
      ) : (
        <StateLine
          tone="held"
          icon="clock"
          title={t('app.postal.waits.title')}
          body={t('app.postal.waits.body', { flows: p.waits })}
        />
      )}
      <TextField
        label={t('app.postal.label')}
        value={p.address}
        onChange={p.onAddress}
        multiline
        rows={3}
        placeholder={t('app.postal.placeholder')}
        help={t('app.postal.help')}
      />
      <Text variant="title">{t('app.postal.preview')}</Text>
      <EmailPreview
        name={p.business}
        style="soft"
        logo={false}
        body={t('app.look.sampleBody')}
        signature={p.signature}
        address={p.address.trim() || t('app.look.addressMissing')}
        unsubscribe={t('app.look.unsubscribe')}
        host={t('app.look.host')}
      />
      {p.onLook ? (
        <Button variant="secondary" onPress={p.onLook}>
          {t('app.postal.look')}
        </Button>
      ) : null}
    </PageFrame>
  );
}
