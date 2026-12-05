import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { receiveScenes } from '../../../../prototype/scenes-domain-receive.ts';
import { mailFromYouScenes } from '../../../../prototype/scenes-mail-that-comes-from-you.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { DomainView, type DomainViewProps } from './DomainView.tsx';
import { HomeView, type HomeViewProps } from './HomeView.tsx';
import type { MoreViewProps } from './MoreView.tsx';
import { moreGroups } from './more-rows.ts';
import { type Size, SizeProvider } from './size.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en', size: Size = 'phone') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

/** One of C-139's scenes' props, as the prototype draws it. */
function props<P>(key: string): P {
  const found = mailFromYouScenes.find((s) => s.key === key);
  if (!found) throw new Error(`no scene ${key}`);
  return found.props as unknown as P;
}
const scene = (key: string) => props<DomainViewProps>(key);

/** The part before the @ of every address a sender list or a route names. */
const localsOf = (text: string) => (text.match(/[\w.+-]+@/g) ?? []).sort();

describe('mail that comes from her (C-139)', () => {
  it('when ready, names every line on her domain: the business for the shared ones', () => {
    show(<DomainView {...scene('mail-that-comes-from-you')} />);
    expect(screen.getByText('Mail now goes from hello@lumennotes.example.')).toBeTruthy();
    for (const a of ['hello', 'support', 'maya', 'sam'])
      expect(screen.getByText(`${a}@lumennotes.example`)).toBeTruthy();
    expect(screen.getAllByText('Lumen Notes')).toHaveLength(2);
    for (const name of ['Maya Torres', 'Sam Okafor']) expect(screen.getByText(name)).toBeTruthy();
    // Each person wears their face, the shared address the workspace's mark: never a grey glyph.
    expect(screen.getByRole('img', { name: 'Sam Okafor' })).toBeTruthy();
    expect(screen.queryByRole('img', { name: 'Lumen Notes' })).toBeNull();
  });

  it('with Resend, never says mail goes from her address, asks for no record, and names the two ways', () => {
    const onShare = vi.fn();
    show(<DomainView {...scene('mail-that-comes-from-you-resend')} onShare={onShare} />);
    expect(screen.queryByText(/Mail now goes from/)).toBeNull();
    expect(screen.getByText('Your mail goes from this server’s address')).toBeTruthy();
    expect(
      screen.getByText(/sends through Resend, which sends only from its own address/),
    ).toBeTruthy();
    expect(screen.getByText(/replies come back to your line in Reach/)).toBeTruthy();
    // Her name, over the address it really goes from.
    expect(screen.getByText('Lumen Notes')).toBeTruthy();
    expect(screen.getAllByText('reach@mail.mailhost.example')).toHaveLength(2);
    // No record to add, and nobody sent to a provider's help.
    for (const type of ['TXT', 'CNAME', 'MX']) expect(screen.queryByText(type)).toBeNull();
    expect(screen.queryByText(/help/)).toBeNull();
    expect(screen.queryByText('Check them')).toBeNull();
    expect(screen.getByText('To send from lumennotes.example')).toBeTruthy();
    expect(screen.getByText(/switches its email service to Amazon SES/)).toBeTruthy();
    expect(screen.getByText(/own address to hello@lumennotes\.example/)).toBeTruthy();
    fireEvent.click(screen.getByText('Send this to whoever runs Reach'));
    expect(onShare.mock.calls[0]?.[0]).toContain('Resend');
  });

  it('says the Resend page in Spanish too', () => {
    show(<DomainView {...scene('mail-that-comes-from-you-resend')} />, 'es');
    expect(screen.getByText('Tu correo sale de la dirección de este servidor')).toBeTruthy();
    expect(screen.getByText('Para enviar desde lumennotes.example')).toBeTruthy();
  });

  it('leads her to the new records from More and from Home', () => {
    const t = createI18n({ catalogs: [{ en, es }], locale: 'en' }).forLocale('en');
    const more = props<MoreViewProps>('mail-that-comes-from-you-more');
    const address = moreGroups(t, more)
      .flatMap((g) => g.items)
      .find((i) => i.id === 'address');
    expect(address?.status).toEqual({ word: 'Needs new records', done: false });
    show(<HomeView {...props<HomeViewProps>('mail-that-comes-from-you-home')} />);
    expect(screen.getByText('Next: add your domain’s new records')).toBeTruthy();
    expect(screen.getByText('See the records')).toBeTruthy();
    // Not connected while they wait.
    expect(screen.queryByText(/address connected/)).toBeNull();
  });

  it('after a change of service, asks for the records again and says where mail goes meanwhile', () => {
    show(<DomainView {...scene('mail-that-comes-from-you-again')} />);
    expect(screen.getByText('Your domain needs new records')).toBeTruthy();
    expect(
      screen.getByText(
        'We changed how we send your mail. It still goes out, from your Reach address, until these are found.',
      ),
    ).toBeTruthy();
    expect(screen.getAllByText('CNAME')).toHaveLength(3);
    expect(screen.getByText('Check them')).toBeTruthy();
  });

  it('says it in Spanish too', () => {
    show(<DomainView {...scene('mail-that-comes-from-you-again')} state="ready" />, 'es');
    expect(screen.getByText('Tu correo ya sale de hello@lumennotes.example.')).toBeTruthy();
    expect(screen.getByText('En las bandejas, cada dirección se ve con su nombre.')).toBeTruthy();
    // Ready, the records are found: the line about new ones has gone.
    expect(screen.queryByText('Tu dominio necesita registros nuevos')).toBeNull();
  });

  it('without the names, says only where mail goes from', () => {
    show(<DomainView {...scene('mail-that-comes-from-you-again')} state="ready" from={[]} />);
    expect(screen.getByText('Mail now goes from hello@lumennotes.example.')).toBeTruthy();
    expect(screen.queryByText('Inboxes show each address with its name.')).toBeNull();
  });

  it('draws the faces at 40 px on a phone and 32 px on a computer', () => {
    const sizeOf = () => {
      const face = screen.getByRole('img', { name: 'Maya Torres' });
      return getComputedStyle(face).width || face.style.width;
    };
    const { unmount } = show(<DomainView {...scene('mail-that-comes-from-you')} />);
    expect(sizeOf()).toBe('40px');
    unmount();
    show(<DomainView {...scene('mail-that-comes-from-you')} />, 'en', 'desktop');
    expect(sizeOf()).toBe('32px');
  });
});

describe('the sender list and the receiving routes agree (C-139 invariant)', () => {
  const both = receiveScenes.flatMap((s) => {
    const p = (s.props as { task?: DomainViewProps } & DomainViewProps).task ?? s.props;
    const d = p as DomainViewProps;
    return d.from && d.receive ? [{ key: s.key, from: d.from, routes: d.receive.routes }] : [];
  });

  it('is checked on every receive page', () => {
    expect(both.length).toBeGreaterThanOrEqual(15);
  });

  it.each(both)('$key names the same addresses in both lists', ({ from, routes }) => {
    const senders = localsOf(from.map((r) => r.address).join(' '));
    const routed = localsOf(routes.map((r) => r.addresses).join(' '));
    expect(senders).toEqual(routed);
    // The shared ones are drawn one way: the business's name and mark, never a face.
    for (const r of from) expect(Boolean(r.shared)).toBe(r.hue === undefined);
  });
});
