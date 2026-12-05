import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import type { DomainViewProps } from './DomainView.tsx';
import { PageFrame } from './PageFrame.tsx';
import { SenderNames, type SenderRow } from './SenderNames.tsx';

/**
 * The server's email service sends only from its own address (Resend, or a mail server, C-139):
 * which one, and that address once the route knows it.
 */
export interface ServerSends {
  /** "Resend", or the mail server's name ("smtp.mailhost.example"). */
  service: string;
  address?: string;
}

/** Each name her mail carries once, over the address it really goes from: the server's. */
function namesOver(address: string, from: readonly SenderRow[] = []): SenderRow[] {
  const seen = new Set<string>();
  return from.flatMap((r) => {
    if (seen.has(r.name)) return [];
    seen.add(r.name);
    return [{ ...r, address }];
  });
}

/**
 * With Resend or a mail server, her mail never goes from her own address (C-139): it goes from the
 * server's, with her name, and replies come back to her line. Nothing to add, so no record is asked
 * for. The page says so, shows the names as inboxes will, and names the two ways to send as her:
 * the host switches the email service to SES, or, for one business alone, sets its own address to
 * hers: two cards, each with one head. Both ways are for whoever runs Reach, so she can send them.
 */
export function DomainServer(p: DomainViewProps & { server: ServerSends }) {
  const t = useT();
  const names = p.server.address ? namesOver(p.server.address, p.from) : [];
  const vars = { service: p.server.service, name: p.name, sender: p.sender };
  return (
    <PageFrame
      title={t('app.domain.bar')}
      onClose={p.onClose}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        <Button size="lg" fullWidth onPress={p.onDone}>
          {t('app.domain.done')}
        </Button>
      }
      wide
    >
      {/* Where her mail goes from now, as inboxes show it. */}
      <Card title={t('app.domain.server.title')}>
        <Text color="text-muted">{t('app.domain.server.body', vars)}</Text>
        {names.length > 0 ? <SenderNames rows={names} /> : null}
      </Card>
      {/* The two ways to send as her: both are the host's to do. */}
      <Card title={t('app.domain.server.ways', vars)}>
        <Text color="text-body">{t('app.domain.server.ses')}</Text>
        <Text color="text-body">{t('app.domain.server.own', vars)}</Text>
      </Card>
      <View style={styles.quiet}>
        <Button
          variant="ghost"
          icon="share"
          disabled={!p.onShare}
          onPress={() => p.onShare?.(t('app.domain.server.shareText', vars))}
        >
          {t('app.domain.server.share')}
        </Button>
      </View>
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  quiet: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space['space-2'] },
}));
