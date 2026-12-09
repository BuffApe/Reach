import { adminCatalog } from '@buffcore/admin-shell/catalogs';
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { hostMail } from '../../../prototype/data/mail-from-you.ts';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { MailSettings } from './MailSettings.tsx';
import { ProvidersView } from './ProvidersView.tsx';

const show = (ui: ReactNode, locale = 'en') =>
  render(
    <I18nProvider translator={createI18n({ catalogs: [adminCatalog, { en, es }], locale })}>
      {ui}
    </I18nProvider>,
  );

const base = {
  rows: [],
  checkedAt: '2026-11-18T09:19:00Z',
  now: '2026-11-18T09:20:00Z',
  onOpenErrors: () => {},
  onOpenStatus: () => {},
};

describe('the server’s mail settings on the providers panel (C-139)', () => {
  it('reads our cloud’s: the shared domain, the footer on every email, and the settings by name', () => {
    show(<MailSettings {...hostMail.cloud} />);
    expect(screen.getByText('Shared domain')).toBeTruthy();
    expect(screen.getByText('send.reach.example')).toBeTruthy();
    expect(screen.getByText('“Sent with BuffApe Reach” on every email')).toBeTruthy();
    // Each line's setting is named, the footer's as the shared domain's.
    expect(
      screen.getByText(
        'Set on the server, not here: settings.reach.sharedDomain and settings.reach.footer.',
      ),
    ).toBeTruthy();
    // Read only: nothing here changes them, and nothing warns.
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('reads a self-hosted server’s own domain with the footer off', () => {
    show(<MailSettings {...hostMail.selfHosted} />);
    expect(screen.getByText('mail.mailhost.example')).toBeTruthy();
    expect(screen.getByText('Off')).toBeTruthy();
  });

  it('sets each label on its value’s baseline', () => {
    show(<MailSettings {...hostMail.cloud} />);
    const list = screen.getByText('Shared domain').parentElement;
    expect(list?.tagName).toBe('DL');
    expect(list?.style.alignItems).toBe('baseline');
  });

  it('says development’s default as such, plainly', () => {
    show(<ProvidersView {...base} mail={hostMail.development} />);
    expect(screen.getByText('mail.reach.example, the development default')).toBeTruthy();
  });

  it('says it in Spanish', () => {
    show(<MailSettings {...hostMail.development} />, 'es');
    expect(screen.getByText('Dominio compartido')).toBeTruthy();
    expect(screen.getByText('mail.reach.example, el predeterminado de desarrollo')).toBeTruthy();
  });

  it('sits under the services only when the route gives it', () => {
    show(<ProvidersView {...base} />);
    expect(screen.queryByText('Shared domain')).toBeNull();
  });
});
