import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { elsewhere } from '../../../../prototype/data/domain-receive.ts';
import { domain as sample } from '../../../../prototype/data/people.ts';
import { routesOf } from '../../../../prototype/receive-screen.ts';
import { receiveScenes } from '../../../../prototype/scenes-domain-receive.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { seedReceive } from '../../../../prototype/seeds-receive.ts';
import { type Action, blank, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { DomainView, type DomainViewProps } from './DomainView.tsx';
import { SizeProvider } from './size.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

function scene(key: string): DomainViewProps {
  const found = receiveScenes.find((s) => s.key === key);
  if (!found) throw new Error(`no scene ${key}`);
  return found.props as unknown as DomainViewProps;
}

const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);

/** Her domain named and its sending records shown, as the screen opens them. */
const named = (name: string) =>
  play(blank, { type: 'domain-name', name }, { type: 'domain-start' });
const start: Action = { type: 'domain-receive-start' };
const check: Action = { type: 'domain-check' };

describe('her own domain receives (C-101): the model', () => {
  it('is off, with the catch-all off, until the team turns each on', () => {
    const page = named(sample.name);
    expect(page.domain.receive).toMatchObject({ status: 'off', way: 'domain', catchAll: false });
    // Checking the sending records never turns receiving on by itself.
    expect(play(page, check).domain.receive.status).toBe('off');
  });

  it('shows the record, and one Check finds it with the sending ones', () => {
    const page = play(named(sample.name), start);
    expect(page.domain.receive.status).toBe('records');
    const checked = play(page, check);
    expect(checked.domain.status).toBe('ready');
    expect(checked.domain.receive.status).toBe('on');
    const all = play(checked, { type: 'domain-receive-catch-all', on: true });
    expect(all.domain.receive.catchAll).toBe(true);
  });

  it('on the slow name: not seen yet, then wrong after the hour, then receiving', () => {
    let page = play(named(sample.slowName), start);
    const seenAs = [] as string[];
    for (let i = 0; i < 3; i++) {
      page = play(page, check);
      seenAs.push(page.domain.receive.status);
    }
    expect(seenAs).toEqual(['waiting', 'wrong', 'on']);
  });

  it('Change goes back to the choices before mail comes in, and not after', () => {
    const page = play(named(sample.name), start);
    expect(play(page, { type: 'domain-receive-change' }).domain.receive.status).toBe('off');
    const on = play(page, check);
    expect(play(on, { type: 'domain-receive-change' }).domain.receive.status).toBe('on');
  });

  it('warns a domain with mail at Google before anything changes, a subdomain picked first', () => {
    const page = named(elsewhere.name);
    expect(page.domain.receive).toMatchObject({ status: 'off', way: 'subdomain' });
    // All of it anyway: the warning comes before the record.
    const warned = play(page, { type: 'domain-receive-way', way: 'domain' }, start);
    expect(warned.domain.receive.status).toBe('elsewhere');
    // Another way goes back to the choices; "Yes, show me the record" shows it.
    expect(
      play(warned, { type: 'domain-receive-way', way: 'subdomain' }).domain.receive.status,
    ).toBe('off');
    const moving = play(warned, { type: 'domain-receive-confirm' });
    expect(moving.domain.receive.status).toBe('records');
    // Google's record is still there at the first look, so mail would still go to Google.
    expect(play(moving, check).domain.receive.status).toBe('wrong');
    expect(play(moving, check, check).domain.receive.status).toBe('on');
  });

  it('a subdomain on Google’s domain is Reach’s alone: no warning, its record at once', () => {
    const page = play(named(elsewhere.name), start);
    expect(page.domain.receive).toMatchObject({ status: 'records', way: 'subdomain' });
    expect(play(page, check).domain.receive.status).toBe('on');
  });

  it('every own address names its owner, a teammate’s included, and Shared has the rest', () => {
    const routes = routesOf(seed('send-as-lines'), 'Shared');
    expect(routes.map((r) => [r.addresses, r.to])).toEqual([
      ['maya@', 'Maya'],
      ['sam@', 'Sam'],
      ['hello@ and support@', 'Shared'],
    ]);
    expect(routes[1]?.face?.name).toBe('Sam Okafor');
    // The team's shared addresses wear the workspace's mark, as the sender list draws them (C-144).
    expect(routes[2]?.mark).toBe('Lumen Notes');
    expect(routes[2]?.face).toBeUndefined();
  });

  it('seeds each named state from the real actions', () => {
    const ready = play(named(sample.name), check);
    const at = (key: Parameters<typeof seedReceive>[0]) => seedReceive(key, ready).domain.receive;
    expect(at('domain-receives-pending').status).toBe('records');
    expect(at('domain-receives-wrong').status).toBe('wrong');
    expect(at('domain-receives-on').status).toBe('on');
    expect(at('domain-receives-catch-all').catchAll).toBe(true);
    expect(at('domain-receives-subdomain-on')).toMatchObject({ status: 'on', way: 'subdomain' });
    expect(at('domain-receives-elsewhere')).toMatchObject({ status: 'off', way: 'subdomain' });
    expect(at('domain-receives-elsewhere-move').status).toBe('elsewhere');
    expect(at('domain-receives-elsewhere-records')).toMatchObject({
      status: 'records',
      way: 'domain',
    });
    expect(at('domain-receives-elsewhere-on')).toMatchObject({ status: 'on', way: 'domain' });
  });
});

describe('her own domain receives (C-101): the screen', () => {
  it('has one leader, "Your address", with sending and receiving as card heads', () => {
    show(<DomainView {...scene('domain-receives')} />);
    expect(screen.getByText('Your address')).toBeTruthy();
    expect(screen.getByText('Send from your own address')).toBeTruthy();
    expect(screen.getByText('Receive mail here')).toBeTruthy();
    expect(screen.getByText(/Receiving is free\./)).toBeTruthy();
  });

  it('offers the two ways, the whole domain recommended for a new one', () => {
    show(<DomainView {...scene('domain-receives')} />);
    expect(
      screen.getByRole('radio', { name: 'All of lumennotes.example, Recommended' }),
    ).toBeTruthy();
    expect(screen.getByText('A subdomain')).toBeTruthy();
    expect(
      screen.getByText(
        'Your addresses become maya@help.lumennotes.example. You still send from lumennotes.example, and replies come here.',
      ),
    ).toBeTruthy();
  });

  it('numbers the receiving record after the six, its priority apart, and shares it', () => {
    const onShare = vi.fn();
    const onCopy = vi.fn();
    show(<DomainView {...scene('domain-receives-pending')} onShare={onShare} onCopy={onCopy} />);
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText('Receiving all of lumennotes.example')).toBeTruthy();
    expect(screen.getByText('Change')).toBeTruthy();
    // Priority shows apart, for record 4 (C-097's bounces) and record 7, and is never copied.
    expect(screen.getAllByText('Priority 10')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Copy the value of record 7' }));
    expect(onCopy).toHaveBeenCalledWith('inbound-smtp.us-east-1.amazonaws.com');
    // The @ tip comes with the record from the start.
    expect(screen.getByText(/want @ as the name/)).toBeTruthy();
    fireEvent.click(screen.getByText('Send these to someone'));
    expect(onShare.mock.calls[0]?.[0]).toContain('these 7 records');
    expect(onShare.mock.calls[0]?.[0]).toContain('Priority 10');
  });

  it('keeps Check on the page while the record is out, and says only sending is ready', () => {
    show(<DomainView {...scene('domain-receives-waiting')} />);
    expect(screen.getByText("We haven't seen it yet")).toBeTruthy();
    expect(screen.getByText('Sending is ready.')).toBeTruthy();
    expect(screen.queryByText('Done, your domain is ready.')).toBeNull();
    expect(screen.getByText('Check again')).toBeTruthy();
    expect(screen.queryByText('Done')).toBeNull();
  });

  it('after an hour, says what it found first, then what to type as the name', () => {
    show(<DomainView {...scene('domain-receives-wrong')} />);
    const note = screen.getByText(/still points to mx\.parked-domains\.example/);
    const tip = screen.getByText(/want @ as the name/);
    expect(note.compareDocumentPosition(tip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('marks keeping Google "Coming soon", and it cannot be picked', () => {
    const onWay = vi.fn();
    const p = scene('domain-receives-elsewhere');
    show(<DomainView {...p} receive={p.receive && { ...p.receive, onWay }} />);
    expect(
      screen.getByText('lumenhq.example gets its mail at Google Workspace today'),
    ).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'A subdomain, Recommended' })).toBeTruthy();
    const keep = screen.getByRole('radio', {
      name: 'Keep Google Workspace for some inboxes, Coming soon',
    });
    fireEvent.click(keep);
    expect(onWay).not.toHaveBeenCalled();
  });

  it('before mail leaves Google: no Done, the confirmation says what it does, the undo is there', () => {
    show(<DomainView {...scene('domain-receives-elsewhere-move')} />);
    expect(screen.getByText('Mail will stop going to Google Workspace')).toBeTruthy();
    expect(screen.queryByText(/keep Google Workspace for some inboxes/)).toBeNull();
    expect(screen.queryByText('Done')).toBeNull();
    expect(screen.getByText('Yes, show me the record')).toBeTruthy();
    expect(screen.getByText('Pick another way')).toBeTruthy();
    expect(screen.getByText('smtp.google.com')).toBeTruthy();
    expect(screen.getByText('Priority 1')).toBeTruthy();
  });

  it('moving all of it replaces Google’s record, and keeps it on the page as the undo', () => {
    for (const key of [
      'domain-receives-elsewhere-records',
      'domain-receives-elsewhere-wrong',
      'domain-receives-elsewhere-on',
    ]) {
      const view = show(<DomainView {...scene(key)} />);
      expect(screen.getByText(/Keep a copy of Google Workspace's record/)).toBeTruthy();
      expect(
        screen.getByRole('button', { name: "Copy the value of Google Workspace's record" }),
      ).toBeTruthy();
      view.unmount();
    }
    show(<DomainView {...scene('domain-receives-elsewhere-records')} />);
    expect(screen.getByText(/replace Google Workspace's mail record with this one/)).toBeTruthy();
  });

  it('"Not right" names Google’s record while it is still there', () => {
    show(<DomainView {...scene('domain-receives-elsewhere-wrong')} />);
    expect(
      screen.getByText(/still has Google Workspace's record \(smtp\.google\.com\)/),
    ).toBeTruthy();
  });

  it('once receiving, each address lands with its owner, and the page says how to stop', () => {
    show(<DomainView {...scene('domain-receives-on')} />);
    expect(screen.getByText('Mail to lumennotes.example now comes here')).toBeTruthy();
    expect(screen.getByText('sam@')).toBeTruthy();
    // His face where his mail lands, and beside his address in the sender list above (C-139).
    expect(screen.getAllByRole('img', { name: 'Sam Okafor' })).toHaveLength(2);
    expect(screen.getByText('sam@lumennotes.example')).toBeTruthy();
    expect(screen.getByText('hello@ and support@')).toBeTruthy();
    expect(screen.getByText('Back to the sender')).toBeTruthy();
    expect(screen.getByText(/^Off: mail to an address nobody made, like jobs@/)).toBeTruthy();
    expect(screen.getByText(/^To stop, delete this record/)).toBeTruthy();
    expect(screen.queryByText('Change')).toBeNull();
    expect(screen.getByText('Done')).toBeTruthy();
  });

  it('on a subdomain, its addresses land on it, and sending stays on the domain', () => {
    show(<DomainView {...scene('domain-receives-subdomain-on')} />);
    expect(screen.getByText('Mail to help.lumennotes.example now comes here')).toBeTruthy();
    expect(
      screen.getByText(/You still send from lumennotes\.example, and replies come here/),
    ).toBeTruthy();
    expect(screen.getByText(/Mail to help\.lumennotes\.example then goes back/)).toBeTruthy();
  });

  it('with the catch-all on, the rest lands in Shared, in Spanish too', () => {
    show(<DomainView {...scene('domain-receives-catch-all')} />, 'es');
    expect(screen.getByText('Recibir todo lo demás')).toBeTruthy();
    expect(screen.getByText(/^Activado: el correo a una dirección que nadie creó/)).toBeTruthy();
    // Any other address now lands in Shared (the scene's own routes are its English props).
    expect(screen.getByText('Cualquier otra dirección')).toBeTruthy();
    expect(screen.getByText('Compartido')).toBeTruthy();
    // Shared, and what the catch-all sends there, each with the workspace's mark (C-144): one
    // more mark than with the catch-all off, where any other address goes back with none.
    const caught = screen.getAllByText('L').length;
    cleanup();
    show(<DomainView {...scene('domain-receives-on')} />, 'es');
    expect(screen.getAllByText('L').length).toBe(caught - 1);
  });
});
