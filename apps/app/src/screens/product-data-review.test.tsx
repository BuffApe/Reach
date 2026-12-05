// Your product's data in every email (C-135), as the review asked: the email that waits said in the
// present tense with the way it goes, an empty variable drawn with its glyph, punctuation held to
// its chip, a template not saved yet with no versions and no test, the picker with what starts the
// email first, the Send step as one choice, Sources leading with what her product sent (faces, a
// link on one line, an email that waits), and her product's one email in Sent with nothing to hold.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Words } from '../../../../design/recipe/Words.tsx';
import { lastEvents, lastEventsHeld } from '../../../../prototype/data/product-data.ts';
import { productWeek } from '../../../../prototype/data/product-sends.ts';
import { byName } from '../../../../prototype/data/roster.ts';
import { sources, w, writing } from '../../../../prototype/product-data-scene-props.ts';
import { productDataScenes } from '../../../../prototype/scenes-product-data-in-emails.ts';
import { sentScene } from '../../../../prototype/send-one-sent-scene.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { EventsView } from './EventsView.tsx';
import { propertyRows } from './events-example.ts';
import { FlowView, type FlowViewProps } from './FlowView.tsx';
import { ShellInboxView } from './shell-inbox-views.tsx';
import { type Size, SizeProvider } from './size.tsx';
import { TemplateView, type TemplateViewProps } from './TemplateView.tsx';

function show(ui: ReactNode, size: Size = 'phone') {
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}
const scene = (key: string) =>
  productDataScenes.find((s) => s.key === `product-data-in-emails${key}`)?.props ?? {};
const before = (a: HTMLElement, b: HTMLElement) =>
  expect(a.compareDocumentPosition(b)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
const EMPTY = 'plan: No value, so sends wait';

describe('chips in running words (C-135)', () => {
  it('holds punctuation to its chip, and draws an empty one with its glyph', () => {
    show(
      <Words
        text="Thanks for upgrading to {plan}, {first name}. Your receipt"
        held={{ plan: { state: 'empty', label: 'No value, so sends wait' } }}
      />,
    );
    expect(screen.getByText(',').parentElement?.textContent).toBe('plan,');
    expect(screen.getByText('.').parentElement?.textContent).toBe('first name.');
    expect(screen.getByLabelText(EMPTY)).toBeTruthy();
    expect(screen.queryByLabelText(/^first name:/)).toBeNull();
  });
});

describe('the email that waits (C-135)', () => {
  it('says it waits now, names Wen, and says it goes once plan has a fallback', () => {
    show(<TemplateView {...(scene('-held') as unknown as TemplateViewProps)} />);
    expect(screen.getByText('That email waits')).toBeTruthy();
    expect(screen.queryByText('A send would be held')).toBeNull();
    expect(
      screen.getByText(/^“plan” was empty in Wen Zhao’s “upgraded” at 4:18\sAM\. Give it/),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Live for Thanks for upgrading as soon as you save. Wen Zhao’s email goes once “plan” has a fallback or your product sends it. You can go back.',
      ),
    ).toBeTruthy();
    // The preview's subject and body, and the Variables card: the empty plan wears its glyph.
    expect(screen.getAllByLabelText(EMPTY)).toHaveLength(3);
  });

  it('shows no versions and no test before its first save', () => {
    show(<TemplateView {...({ ...writing(lastEvents), onBack: vi.fn() } as TemplateViewProps)} />);
    expect(screen.queryByText('Versions')).toBeNull();
    expect(screen.queryByText('In use')).toBeNull();
    const test = screen.getByRole('button', { name: 'Send a test to me' });
    expect(test.getAttribute('aria-disabled')).toBe('true');
    expect(
      screen.getByText('Save it first, and then you can send a test to yourself.'),
    ).toBeTruthy();
  });

  it('says where each variable comes from in a few words', () => {
    show(<TemplateView {...(scene('-preview') as unknown as TemplateViewProps)} />, 'desktop');
    expect(screen.getByText('In “upgraded” · Pro')).toBeTruthy();
  });
});

describe('the Send step (C-135)', () => {
  it('is one choice: her templates first, then the emails Reach wrote', () => {
    show(<FlowView {...(scene('-send') as unknown as FlowViewProps)} onBack={vi.fn()} />);
    before(screen.getByText('Your templates'), screen.getByText('Written by Reach'));
    const chosen = screen.getByRole('radio', { name: 'Thanks for upgrading' });
    expect(chosen.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: 'Welcome' }).getAttribute('aria-checked')).toBe(
      'false',
    );
    before(chosen, screen.getByRole('radio', { name: 'Welcome' }));
    expect(screen.queryByText(/ready-made/)).toBeNull();
  });
});

describe('Sources leads with what her product sent (C-135)', () => {
  it('on a phone: the events first, with faces, and the code behind one button', () => {
    show(<EventsView {...sources(lastEvents, false)} onBack={vi.fn()} onClose={vi.fn()} />);
    before(screen.getByText('The last events'), screen.getByText('Your key'));
    before(screen.getByText('What each event starts'), screen.getByText('An event to copy'));
    expect(screen.getAllByText('Show the code')).toHaveLength(1);
    expect(screen.getAllByLabelText('Priya Nair').length).toBeGreaterThan(0);
  });

  it('on a computer: the key and the code first, as they were', () => {
    show(
      <EventsView {...sources(lastEvents, false)} onBack={vi.fn()} onClose={vi.fn()} />,
      'desktop',
    );
    before(screen.getByText('Your key'), screen.getByText('The last events'));
    expect(screen.queryByText('Show the code')).toBeNull();
  });

  it('says on Wen’s upgrade that its email waits, and opens the template', () => {
    const onTemplate = vi.fn();
    show(
      <EventsView
        {...sources(lastEventsHeld, true)}
        onBack={vi.fn()}
        onClose={vi.fn()}
        onTemplate={onTemplate}
      />,
    );
    // Only Wen's, which came after her flow went on without a plan.
    expect(screen.getAllByText(/waits: no/)).toHaveLength(1);
    fireEvent.click(screen.getByRole('link', { name: 'Thanks for upgrading waits: no plan' }));
    expect(onTemplate).toHaveBeenCalledWith('upgrade');
  });

  it('marks a link, so it keeps one line', () => {
    const rows = propertyRows(w.t, 'en', { plan: 'Pro', link: 'https://lumennotes.example/a' });
    expect(rows.map((r) => Boolean(r.link))).toEqual([false, true]);
  });
});

describe('her product’s one email in Sent (C-137)', () => {
  it('has no holder, no Done and no Reply box until someone replies', () => {
    const tomas = byName('Tomas Rivera')?.id ?? '';
    const { props } = sentScene('sent', 'Sent', productWeek, tomas);
    const p = props as Parameters<typeof ShellInboxView>[0];
    expect(p.thread?.fromProduct).toBe(true);
    show(<ShellInboxView {...p} />, 'desktop');
    expect(screen.getAllByText('Reset your password').length).toBeGreaterThan(1);
    expect(screen.queryByText('No one has this yet')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
    expect(screen.queryByPlaceholderText(/^Reply to/)).toBeNull();
  });
});
