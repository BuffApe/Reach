// Your product's data in every email (C-135): the event to copy, what each event carried and what
// it starts, any variable with its own fallback and the picker, and a flow changed after it was on;
// drawn from the scenes' own props, and played on the prototype's store.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { lastEvents, lastEventsHeld } from '../../../../prototype/data/product-data.ts';
import { exampleOf } from '../../../../prototype/product-data-props.ts';
import {
  sources,
  thanksTemplate,
  upgradeFlow,
  w,
} from '../../../../prototype/product-data-scene-props.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { type Action, reduce } from '../../../../prototype/store.ts';
import { fillWith, varsOf } from '../../../../prototype/template-vars.ts';
import { changed, heldBy } from '../../../../prototype/templates-store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { EventsView } from './EventsView.tsx';
import { exampleCode, propertyRows } from './events-example.ts';
import { FlowView, type FlowViewProps } from './FlowView.tsx';
import { SizeProvider } from './size.tsx';
import { TemplateView, type TemplateViewProps } from './TemplateView.tsx';

function show(ui: ReactNode) {
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}
const tap = (words: string) => fireEvent.click(screen.getByText(words));
const play = (page: ReturnType<typeof seed>, ...actions: Action[]) => actions.reduce(reduce, page);

const ADDRESS = 'https://api.reach.example/v1/ext/contacts/events';
const event = {
  name: 'upgraded',
  person: { name: 'Priya Nair', email: 'priya.nair@example.com' },
  properties: { plan: 'Pro', order_total: '$24.00', seats: 4 },
};

describe('the event to copy (C-135)', () => {
  it('posts the key, the name, the person and the properties, in curl and from her app', () => {
    const curl = exampleCode('curl', ADDRESS, 'rn_key', event);
    expect(curl.split('\n')[0]).toBe(`curl -X POST ${ADDRESS} \\`);
    const body = JSON.parse(curl.slice(curl.indexOf("'") + 1, curl.lastIndexOf("'")));
    expect(body).toEqual({ key: 'rn_key', ...event });
    const fetch = exampleCode('fetch', ADDRESS, 'rn_key', event);
    const json = fetch.slice(fetch.indexOf('JSON.stringify(') + 15, fetch.lastIndexOf('),'));
    expect(JSON.parse(json)).toEqual({ key: 'rn_key', ...event });
    // A quote in a value can't end the shell's quotes early.
    const quoted = exampleCode('curl', ADDRESS, 'k', { ...event, properties: { note: "it's" } });
    expect(quoted).toContain(`"it'\\''s"`);
  });

  it('says each property in words, a number in her language and yes or no', () => {
    const t = createI18n({ catalogs: [{ en, es }], locale: 'es' }).forLocale('es');
    expect(propertyRows(t, 'es', { order_total: '$24.00', seats: 1200, paid: true })).toEqual([
      { name: 'order total', value: '$24.00' },
      { name: 'seats', value: '1200' },
      { name: 'paid', value: 'sí' },
    ]);
  });
});

describe('Sources with her product’s data (C-135)', () => {
  it('shows the example with YOUR_KEY, since Reach keeps only a hash, in curl or for her server', () => {
    const onCopy = vi.fn();
    show(
      <EventsView
        {...sources(lastEvents, false)}
        onBack={vi.fn()}
        onClose={vi.fn()}
        onCopy={onCopy}
      />,
    );
    expect(screen.getByText('An event to copy')).toBeTruthy();
    // On a phone the code waits behind one quiet button, so the page leads with the events.
    expect(screen.queryByText(/"key": "YOUR_KEY"/)).toBeNull();
    tap('Show the code');
    expect(screen.getByText(/"key": "YOUR_KEY"/)).toBeTruthy();
    expect(screen.queryByText(/rn_test_/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Copy the example' }));
    expect(onCopy.mock.calls[0]?.[0]).toContain('"key": "YOUR_KEY"');
    expect(onCopy.mock.calls[0]?.[0]).toMatch(/^curl /);
    tap('Your server');
    expect(screen.getByText(/await fetch\(/)).toBeTruthy();
  });

  it('carries her whole key right after she made it, and says nothing of YOUR_KEY', () => {
    const onCopy = vi.fn();
    const key = 'rn_test_sample_key_3f9a';
    show(
      <EventsView
        {...sources(lastEvents, false)}
        example={exampleOf(key)}
        newKey={key}
        onBack={vi.fn()}
        onClose={vi.fn()}
        onCopy={onCopy}
      />,
    );
    tap('Show the code');
    fireEvent.click(screen.getByRole('button', { name: 'Copy the example' }));
    expect(onCopy.mock.calls[0]?.[0]).toContain(`"key": "${key}"`);
    expect(screen.queryByText(/in place of YOUR_KEY/)).toBeNull();
  });

  it('shows what each event carried, and that upgraded starts nothing yet', () => {
    show(<EventsView {...sources(lastEvents, false)} onBack={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getAllByText('order total').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Pro').length).toBe(1);
    expect(screen.getByText('What each event starts')).toBeTruthy();
    expect(screen.getAllByText('Nothing yet').length).toBeGreaterThan(0);
  });

  it('once her flow is on, upgraded starts it, and its row opens it', () => {
    const onFlow = vi.fn();
    show(
      <EventsView
        {...sources(lastEventsHeld, true)}
        onBack={vi.fn()}
        onClose={vi.fn()}
        onFlow={onFlow}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'upgraded, Thanks for upgrading' }));
    expect(onFlow).toHaveBeenCalledWith('upgrade');
  });
});

describe('a template with her product’s data (C-135)', () => {
  const tpl = { ...thanksTemplate(lastEvents), onBack: vi.fn() } as TemplateViewProps;

  it('fills the preview from her product’s last upgrade, and says whose', () => {
    show(<TemplateView {...tpl} />);
    expect(screen.getByText(/^Filled in from Priya Nair’s “upgraded” at 4:16\sAM\.$/)).toBeTruthy();
    expect(screen.getAllByText('Pro').length).toBeGreaterThan(0);
    expect(screen.queryByText('Dana')).toBeNull();
  });

  it('keeps a fallback for each variable, and says a send waits without one', () => {
    const onVariableFallback = vi.fn();
    show(<TemplateView {...tpl} onVariableFallback={onVariableFallback} />);
    expect(screen.getAllByText('If it’s empty')).toHaveLength(4);
    expect(screen.getByDisplayValue('there')).toBeTruthy();
    const none = screen.getAllByPlaceholderText('Nothing, so the email waits');
    expect(none).toHaveLength(4);
    fireEvent.change(none[0] as HTMLElement, { target: { value: 'your new plan' } });
    expect(onVariableFallback).toHaveBeenCalledWith('plan', 'your new plan');
    expect(screen.queryByPlaceholderText('If it is empty, use this word')).toBeNull();
  });

  it('offers what upgraded carries first, then the person, and the rest under why it would wait', () => {
    const onInsert = vi.fn();
    show(<TemplateView {...tpl} onInsert={onInsert} />);
    tap('Add a variable');
    const heads = [
      'When your product sends upgraded',
      'About the person',
      'Your business',
      'From your product',
    ].map((x) => screen.getByText(x));
    for (const [i, head] of heads.slice(1).entries()) {
      expect(heads[i]?.compareDocumentPosition(head)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }
    expect(screen.getByText('priya.nair@example.com')).toBeTruthy();
    expect(screen.getByText('$24.00 · from Priya Nair')).toBeTruthy();
    // What other events carry is said once, after the line that an email using it would wait.
    expect(
      screen.getByText(
        'What starts this email doesn’t send these, so an email that uses one would wait.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('A-1042 · in “order paid”')).toBeTruthy();
    expect(screen.queryByText('Pro · in “upgraded”')).toBeNull();
    tap('Pro · from Priya Nair');
    expect(onInsert).toHaveBeenCalledWith('plan');
  });

  it('holds an upgrade with no plan, and names the variable and the person', () => {
    show(
      <TemplateView
        {...({ ...thanksTemplate(lastEventsHeld), onBack: vi.fn() } as TemplateViewProps)}
        heldText="“plan” was empty in Wen Zhao’s."
      />,
    );
    expect(screen.getByText('A send would be held')).toBeTruthy();
    expect(screen.getByText('“plan” was empty in Wen Zhao’s.')).toBeTruthy();
  });
});

describe('a flow changed after it was on (C-135)', () => {
  const flow = { ...upgradeFlow, onBack: vi.fn() } as FlowViewProps;

  it('asks to be turned on again, with the button that does it', () => {
    const onToggle = vi.fn();
    show(<FlowView {...flow} edited turnOnAgain onToggle={onToggle} />);
    expect(screen.getByText('Turn it on again to use your changes')).toBeTruthy();
    tap('Turn it on again');
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it('says nothing of it once it is on', () => {
    show(<FlowView {...flow} state="running" turnOnAgain />);
    expect(screen.queryByText('Turn it on again to use your changes')).toBeNull();
  });
});

describe('her product’s data in the prototype’s app (C-135)', () => {
  it('allows any variable: what her product sent fills, anything else waits', () => {
    expect(varsOf('{plan} {coupon} {first name}').map((v) => [v.name, v.state, v.value])).toEqual([
      ['plan', 'filled', 'Pro'],
      ['coupon', 'empty', ''],
      ['first name', 'filled', 'Dana'],
    ]);
    expect(fillWith('{coupon} off', { coupon: '10%' })).toBe('10% off');
  });

  it('keeps a fallback for each variable, and holds only for one without', () => {
    const page = play(seed('template-new'), { type: 'tpl-body', text: '{coupon} and {code word}' });
    expect(heldBy(page.reaches.tpl)).toBe('coupon');
    const one = play(page, { type: 'tpl-fallback', name: 'coupon', text: '10%' });
    expect(heldBy(one.reaches.tpl)).toBe('code word');
    expect(changed(one.reaches.tpl)).toBe(true);
    const both = play(one, { type: 'tpl-fallback', name: 'code word', text: 'thanks' });
    expect(heldBy(both.reaches.tpl)).toBeUndefined();
    const saved = play(both, { type: 'tpl-save' });
    expect(saved.reaches.tpl.fallbacks['mine-1']).toEqual({ coupon: '10%', 'code word': 'thanks' });
  });

  it('asks for a flow that was on to be turned on again once she changes it', () => {
    const off = play(seed('flow-running'), { type: 'flows-off' });
    expect(off.reaches.flows.wasOn).toBe('welcome');
    const edited = play(off, { type: 'flows-set', step: 'mail', key: 'line', value: 'x' });
    expect(edited.reaches.flows.edited).toBe(true);
    expect(play(edited, { type: 'flows-on' }).reaches.flows.wasOn).toBeNull();
    // One that was off from the start never was on.
    expect(play(seed('flow-unconnected'), { type: 'flows-off' }).reaches.flows.wasOn).toBeNull();
  });

  it('builds the scenes’ words in English', () => {
    expect(w.t('app.events.starts.none')).toBe('Nothing yet');
  });
});
