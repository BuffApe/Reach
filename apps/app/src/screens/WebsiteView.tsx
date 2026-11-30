import { useT } from '@buffcore/i18n/react';
import {
  AppFrame,
  Button,
  IconButton,
  Page,
  StepPath,
  Text,
  TextField,
  TopBar,
} from '@buffcore/ui';
import { ColumnActionBar } from './ColumnActionBar.tsx';
import { NetBanner } from './NetBanner.tsx';

export interface WebsiteViewProps {
  url: string;
  /** We are reading the site now: the button shows it is working. */
  reading?: boolean;
  offline?: boolean;
  onUrl: (value: string) => void;
  onRead: () => void;
  /** "I don't have a website": the three questions instead. */
  onNoWebsite: () => void;
  /** Reading again from More › Your business: a way out, back to it. */
  onClose?: () => void;
}

/** Paste your website (C-002, J1 step 2): the one thing to do, then a quiet way out. */
export function WebsiteView(p: WebsiteViewProps) {
  const t = useT();
  return (
    <AppFrame
      topBar={
        <TopBar
          width="narrow"
          title={t('app.name')}
          leading={
            p.onClose ? (
              <IconButton icon="x" label={t('app.close')} onPress={p.onClose} />
            ) : undefined
          }
        />
      }
      banner={<NetBanner offline={p.offline} />}
      actionBar={
        <ColumnActionBar
          primary={
            <Button size="lg" loading={p.reading} disabled={p.offline || !p.url} onPress={p.onRead}>
              {t('app.website.read')}
            </Button>
          }
          status={p.reading ? t('app.website.reading') : undefined}
          fullWidth
        />
      }
    >
      <Page width="narrow">
        <StepPath total={4} current={0} label={t('app.step.label', { n: 1, total: 4 })} />
        <Text variant="heading-1">{t('app.website.title')}</Text>
        <Text color="text-muted">{t('app.website.body')}</Text>
        <TextField
          label={t('app.website.label')}
          type="text"
          value={p.url}
          onChange={p.onUrl}
          onSubmit={p.onRead}
          placeholder={t('app.website.placeholder')}
          help={t('app.website.help')}
        />
        <Button variant="ghost" size="lg" onPress={p.onNoWebsite}>
          {t('app.website.none')}
        </Button>
      </Page>
    </AppFrame>
  );
}
