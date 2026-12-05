import { describe, expect, it } from 'vitest';
import { fillSample, templateById, templates } from '../../../../prototype/data/templates.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { type Action, reduce } from '../../../../prototype/store.ts';
import { flowsUsing, lineFor } from '../../../../prototype/templates-facts.ts';
import { allTemplates, changed, heldBy } from '../../../../prototype/templates-store.ts';

const play = (page: ReturnType<typeof seed>, ...actions: Action[]) => actions.reduce(reduce, page);

describe('templates and layouts, as the flow screen reads them (C-069, C-088, C-068)', () => {
  it('has a flow and its template say the same line, and the flows that use a template are found', () => {
    const page = seed('flows-few');
    for (const flow of page.reaches.flows.list) {
      for (const step of flow.steps.filter((s) => s.template)) {
        const tpl = templateById(step.template ?? '');
        expect(tpl && lineFor(page, tpl)).toBe(step.line);
        expect(flowsUsing(page, step.template ?? '').map((f) => f.id)).toContain(flow.id);
      }
    }
    expect(flowsUsing(page, 'monthly')).toEqual([]);
  });

  it('opening a template from a flow shows the saved version the flow sends', () => {
    const page = play(
      seed('template-receipt'),
      { type: 'tpl-body', text: 'Hi {first name}, thanks. You paid {order total}. See you.' },
      { type: 'tpl-save' },
    );
    expect(page.reaches.tpl.justSaved).toBe(true);
    expect(page.reaches.tpl.current.receipt).toBe(3);
    // The flow screen reads its first words from the same version.
    expect(page.reaches.tpl.saved.receipt?.[0]?.body).toContain('See you.');
  });

  it('a word for an empty value un-holds the send, and is kept with the save', () => {
    const held = seed('template-held');
    expect(heldBy(held.reaches.tpl)).toBe('plan name');
    const fallback = seed('template-fallback');
    expect(heldBy(fallback.reaches.tpl)).toBeUndefined();
    expect(changed(fallback.reaches.tpl)).toBe(true);
    const saved = play(fallback, { type: 'tpl-save' });
    expect(saved.reaches.tpl.fallbacks['trial-nudge']).toEqual({ 'plan name': 'current' });
    expect(fillSample('your {plan name} trial', 'current')).toBe('your current trial');
    expect(fillSample('your {plan name} trial')).toBe('your {plan name} trial');
  });

  it('adds a template of her own, names it, and keeps its first save', () => {
    const fresh = seed('template-new');
    expect(fresh.reaches.tpl.drafts).toHaveLength(1);
    expect(allTemplates(fresh.reaches.tpl, templates)).toHaveLength(templates.length + 1);
    const named = play(
      fresh,
      { type: 'tpl-name', text: 'Beta thanks' },
      { type: 'tpl-subject', text: 'Thanks for testing' },
      { type: 'tpl-body', text: 'Hi {first name}, thank you.' },
      { type: 'tpl-save' },
    );
    expect(named.reaches.tpl.drafts[0]?.name).toBe('Beta thanks');
    expect(named.reaches.tpl.current['mine-1']).toBe(2);
    expect(play(fresh, { type: 'tpl-save' }).reaches.tpl.saved).toEqual({});
  });

  it('goes back to the last layout and the last signature', () => {
    const undone = seed('look-undone');
    expect(undone.reaches.look.layouts['layout-main']?.name).toBe('Lumen Notes');
    expect(undone.reaches.look.justSaved).toBe(false);
    const sig = play(
      seed('look-signature'),
      { type: 'look-body', text: 'The team' },
      { type: 'look-save' },
      { type: 'look-undo' },
    );
    expect(sig.reaches.look.signatures['sig-support']).toContain('We read every reply.');
    expect(sig.reaches.look.body).toContain('We read every reply.');
    const logo = play(seed('look-layout'), { type: 'look-logo-from' });
    expect(logo.reaches.look.logoFrom).toBe('file');
    expect(play(logo, { type: 'look-logo-from' }).reaches.look.logoFrom).toBe('site');
  });

  it('opens a layout before her postal address is given', () => {
    const page = seed('look-no-address');
    expect(page.screen).toBe('look-item');
    expect(page.topics.addressSaved).toBe(false);
  });
});
