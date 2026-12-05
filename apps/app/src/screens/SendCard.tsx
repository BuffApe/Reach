import { useT } from '@buffcore/i18n/react';
import { Text } from '@buffcore/ui';
import { Card } from '../../../../design/components/Card.tsx';
import { CodeLines, CodeWell, type CodeWellProps, Folded } from './CodeWell.tsx';
import { KeyLine } from './NewKeySheet.tsx';
import { SEND_ANSWER, SEND_STATUS, SEND_STATUS_BODY, YOUR_KEY } from './send-example.ts';

export interface SendCardProps extends Omit<CodeWellProps, 'label' | 'copyLabel'> {
  title: string;
  /** One line before the code: what one call sends, from where, and what each email costs. */
  lead: string;
  /** On a template a flow already sends: that flow, and to call it only for what it doesn't cover. */
  flowLine?: string;
  /** Her whole key is in the call: she just made it. Left out, it says `YOUR_KEY`. */
  whole?: boolean;
  /** A phone's Sources (C-135): the code waits behind "Show the code". */
  folded?: boolean;
  offline?: boolean;
  /**
   * Makes a new key, once she said yes in the sheet. Offered under the call only where no key card
   * is on the page (a template's), for a key she lost.
   */
  onNewKey?: () => void;
}

/**
 * Send one email from her product (C-137): on a template a flow sends, first the line that names
 * the flow; then one line of what the call sends and costs, the call to copy, one line of which key
 * goes in it (with "Make a new key" for a lost one, which asks first), and what Reach answers, each
 * part under its label, as code in a well of its own (code is mono, never words).
 */
export function SendCard(p: SendCardProps) {
  const { title, lead, flowLine, whole, folded, offline, onNewKey, ...well } = p;
  const t = useT();
  return (
    <Card title={title}>
      {flowLine ? <Text color="text-body">{flowLine}</Text> : null}
      <Text variant="body-sm" color="text-muted">
        {lead}
      </Text>
      <Folded folded={folded}>
        <CodeWell {...well} label={t('app.events.example.how')} copyLabel={t('app.sendOne.copy')} />
        <KeyLine
          text={
            whole
              ? t('app.sendOne.whole')
              : t(onNewKey ? 'app.sendOne.key.lost' : 'app.sendOne.key', { placeholder: YOUR_KEY })
          }
          offline={offline}
          onNewKey={whole ? undefined : onNewKey}
        />
        <CodeLines
          parts={[
            { label: t('app.sendOne.answer'), code: SEND_ANSWER },
            { label: t('app.sendOne.status'), code: `POST ${SEND_STATUS}\n${SEND_STATUS_BODY}` },
          ]}
        />
      </Folded>
    </Card>
  );
}
