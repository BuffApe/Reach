/**
 * What a flow's start brings to its emails (C-136), in C-135's variable picker: the template's
 * flows' starts (a payment's plan and what it came to; a waitlist place, the list's name and who
 * referred them), each
 * group headed by the start's own words, each name over its example and whose it is. The names
 * read in words (`order_total` is {order total}).
 */
import type { VariableGroup } from '../apps/app/src/screens/TemplateView.tsx';
import type { FlowRec } from './data/flow-types.ts';
import { lastEvents } from './data/product-data.ts';
import { startById, startExample, waitlister } from './data/start-flows.ts';
import { startFirst, startGroupOf } from './product-data-props.ts';
import type { Common } from './screen-common.ts';
import { flowStart, inWords, startLabel } from './start-props.ts';
import type { Page } from './store.ts';

/**
 * One property's example, through `Intl`: "Pro · from Tomas Rivera", "249 · from Priya". Who
 * referred them says it is empty when nobody did, so an email using it wants a fallback.
 */
function exampleOf(name: string, c: Common): string {
  const x = startExample(name, c.locale);
  if (name === 'referred_by') return c.t('app.tpl.picker.referred', { example: x?.value ?? '' });
  const value = name === 'position' ? c.fmt(waitlister.place) : (x?.value ?? '');
  return c.t('app.tpl.picker.fromStart', { example: value, who: x?.who ?? '' });
}

/** The flows that send this template. */
const sending = (flows: readonly FlowRec[], template: string) =>
  flows.filter((f) => f.steps.some((s) => s.act === 'send' && s.template === template));

/**
 * The picker's group for each start that sends this template and brings something: one of her
 * product's events brings what it carried in her product's last events (C-135).
 */
export function startPicker(page: Page, c: Common, template: string): VariableGroup[] {
  const ids = [...new Set(sending(page.reaches.flows.list, template).map(flowStart))];
  return ids.flatMap((id) => {
    const s = startById(id);
    if (s?.from === 'product' && s.event) return [startGroupOf(c, lastEvents, s.event)];
    if (!s || s.brings.length === 0) return [];
    return [
      {
        id: 'start' as const,
        label: startLabel(s, c),
        items: s.brings.map((name) => ({ name: inWords(name), example: exampleOf(name, c) })),
      },
    ];
  });
}

/**
 * The whole picker for a template: what its flows' starts bring first, then the rest, leaving out
 * a name the start already offers, so {plan} is said once, as Stripe's; what her product sent in
 * other events comes last, under the line that the start doesn't send it (C-135).
 */
export function pickerFor(
  page: Page,
  c: Common,
  template: string,
  rest: readonly VariableGroup[],
): VariableGroup[] {
  return startFirst(c, startPicker(page, c, template), rest);
}
