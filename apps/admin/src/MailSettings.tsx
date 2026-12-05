import { useT } from '@buffcore/i18n/react';
import { type CSSProperties, Fragment } from 'react';

/**
 * The server's mail settings (C-139), set where its host sets Reach's other settings: whether every
 * email carries "Sent with BuffApe Reach", and the shared domain mail goes from until a workspace
 * has its own. Production requires the shared domain (Reach won't start without it), so it is never
 * missing here. The console only reads them.
 */
export interface MailSettingsProps {
  footer: boolean;
  sharedDomain: string;
  /** Development's own placeholder, used when the host set none: said as such. */
  devDefault?: boolean;
}

const caption: CSSProperties = {
  margin: 0,
  color: 'var(--text-muted)',
  fontSize: 'var(--font-size-label)',
};

/**
 * Facts as label and value, as BuffCore's `KV` draws them, with each label on its value's first
 * baseline: `KV` sets the 12 px label and the 14 px value at one top.
 */
const facts: CSSProperties = {
  margin: 0,
  display: 'grid',
  gridTemplateColumns: 'auto minmax(0, 1fr)',
  alignItems: 'baseline',
  gap: 'var(--space-2) var(--space-4)',
};
const label: CSSProperties = {
  fontSize: 'var(--font-size-caption)',
  lineHeight: 'var(--line-height-caption)',
  fontWeight: 'var(--weight-semibold)',
  color: 'var(--text-muted)',
};
const value: CSSProperties = {
  margin: 0,
  fontSize: 'var(--font-size-body-sm)',
  lineHeight: 'var(--line-height-body-sm)',
  color: 'var(--text-strong)',
  overflowWrap: 'anywhere',
};

/**
 * Under the services, apart from them, two read-only lines: the shared domain and the footer, then
 * the setting each is set by on the server.
 */
export function MailSettings(p: MailSettingsProps) {
  const t = useT();
  const rows: [string, string][] = [
    [
      t('admin.reach.mail.domain'),
      p.devDefault ? t('admin.reach.mail.domain.dev', { domain: p.sharedDomain }) : p.sharedDomain,
    ],
    [t('admin.reach.mail.footer'), t(p.footer ? 'admin.reach.mail.on' : 'admin.reach.mail.off')],
  ];
  return (
    <div style={{ display: 'grid', gap: 'var(--space-3)', paddingTop: 'var(--space-3)' }}>
      <dl style={facts}>
        {rows.map(([k, v]) => (
          <Fragment key={k}>
            <dt style={label}>{k}</dt>
            <dd style={value}>{v}</dd>
          </Fragment>
        ))}
      </dl>
      <p style={caption}>{t('admin.reach.mail.where')}</p>
    </div>
  );
}
