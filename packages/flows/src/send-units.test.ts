// @vitest-environment node
// One email from her product (C-137), its parts alone: the data rules, what a try keeps, the worker's
// job when a template is gone or nobody may act, what the route refuses before it keeps anything, and
// the lists built from rows. `contacts`, `channels` and the send step are stand-ins; no database.

import { AppError } from '@buffcore/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type SendRequest, SendRequestEntity } from './send-entity.ts';
import { TemplateEntity, TemplateVersionEntity } from './template-entity.ts';

const stand = vi.hoisted(() => ({
  step: vi.fn(),
  sender: vi.fn(),
  enqueue: vi.fn(),
  answers: {} as Record<string, unknown>,
}));
vi.mock('@buffcore/server', async (original) => ({
  ...(await original<typeof import('@buffcore/server')>()),
  enqueue: stand.enqueue,
}));
vi.mock('./flow-send.ts', () => ({ sendStep: stand.step }));
vi.mock('./flow-system.ts', () => ({ productContext: (ctx: unknown) => ctx }));
vi.mock('./send-hook.ts', () => ({ onProductSender: { call: stand.sender } }));
vi.mock('./flow-step.ts', () => ({
  want: async (_ctx: unknown, key: string) =>
    key in stand.answers ? { done: stand.answers[key] } : { missing: key.split('.')[0] },
}));

const { forgetSendsJob, keep, SEND_ONE_JOB, sendDue, sendOne, sendOneJob } = await import(
  './send-job.ts'
);
const { requestOf, takeSend } = await import('./send-take.ts');
const { productSends, whyOf } = await import('./send-list.ts');
const { sentFromTemplate } = await import('./template-sent.ts');
const { isDataName, isDataText } = await import('./send-vocabulary.ts');

const ACCOUNT = '0b6a1f0e-0000-4000-8000-0000000000a1';
const TEMPLATE = '0b6a1f0e-0000-4000-8000-0000000000b1';
const PERSON = '0b6a1f0e-0000-4000-8000-0000000000c1';
const now = new Date('2026-12-03T14:00:00Z');

const request = (over: Partial<SendRequest> = {}) =>
  ({
    id: '0b6a1f0e-0000-4000-8000-0000000000d1',
    accountId: ACCOUNT,
    sourceId: '0b6a1f0e-0000-4000-8000-0000000000e1',
    keyBy: null,
    idempotencyKey: 'reset-1',
    templateId: TEMPLATE,
    version: 1,
    personId: PERSON,
    data: {},
    status: 'queued',
    reason: null,
    detail: null,
    messageId: null,
    nextAt: now,
    createdAt: now,
    sentAt: null,
    ...over,
  }) as SendRequest;

/** A database of a few rows, answered by entity; enough for what each part asks. */
const db = {
  find: new Map<unknown, unknown[]>(),
  one: new Map<unknown, unknown>(),
  count: 0,
  rows: [] as unknown[],
};
const em = {
  find: vi.fn(async (entity: unknown) => db.find.get(entity) ?? []),
  findOne: vi.fn(async (entity: unknown) => db.one.get(entity) ?? null),
  count: vi.fn(async () => db.count),
  flush: vi.fn(async () => undefined),
  execute: vi.fn(async () => db.rows),
  nativeDelete: vi.fn(async () => 4),
  create: vi.fn((_entity: unknown, row: object) => ({ id: 'new', ...row })),
  transactional: async (run: (inner: unknown) => unknown) => run(em),
};
const ctx = { em, app: {}, t: (key: string) => key } as never;

beforeEach(() => {
  db.find.clear();
  db.one.clear();
  db.count = 0;
  db.rows = [];
  stand.answers = {};
  vi.clearAllMocks();
});

describe('her product’s data', () => {
  it('takes facts on one line, and an address only as an https link', () => {
    expect(isDataText('Pro')).toBe(true);
    expect(isDataText('https://app.example.test/reset/k7Qm')).toBe(true);
    expect(isDataText(' ')).toBe(false);
    expect(isDataText('x'.repeat(201))).toBe(false);
    expect(isDataText('two\nlines')).toBe(false);
    expect(isDataText('javascript:alert(1)')).toBe(false);
    expect(isDataText('http://app.example.test')).toBe(false);
    expect(isDataText('https://')).toBe(false);
    expect(isDataName('reset_link')).toBe(true);
    expect(isDataName('message')).toBe(false);
    expect(isDataName('event')).toBe(false);
    expect(isDataName('Reset')).toBe(false);
  });
});

describe('what a try keeps', () => {
  it('keeps sent with its message, or none', () => {
    const row = request();
    keep(row, { do: 'next', result: 'done', reason: 'sent', detail: { message: 'm1' } }, now);
    expect(row).toMatchObject({ status: 'sent', messageId: 'm1', sentAt: now, nextAt: null });
    const bare = request();
    keep(bare, { do: 'next', result: 'done', reason: 'sent' }, now);
    expect(bare.messageId).toBeNull();
  });

  it('holds it to the gate’s time, or ten minutes on, while the day lasts', () => {
    const until = new Date(now.getTime() + 3_600_000);
    const row = request();
    keep(row, { do: 'wait', until, why: 'costShort' }, now);
    expect(row).toMatchObject({ status: 'held', reason: 'gateHeld', detail: { why: 'costShort' } });
    expect(row.nextAt).toEqual(until);
    const soon = request();
    keep(soon, { do: 'wait' }, now);
    expect(soon.detail).toEqual({});
    expect(soon.nextAt).toEqual(new Date(now.getTime() + 600_000));
    // A day after it was asked for, it is tried no more: it ends, saying so and what held it.
    const late = request({ createdAt: new Date(now.getTime() - 86_400_000) });
    keep(late, { do: 'wait', why: 'costShort' }, now);
    expect(late).toMatchObject({
      status: 'skipped',
      reason: 'dayPassed',
      detail: { why: 'costShort' },
      nextAt: null,
    });
  });

  it('says why one that waited a day ended, with what held it, or without', () => {
    const t = vi.fn((key: string, values?: { why?: string }) => `${key}|${values?.why ?? ''}`);
    const said = (detail: Record<string, string> | null) =>
      whyOf(
        { em, app: {}, t } as never,
        request({ status: 'skipped', reason: 'dayPassed', detail }),
      );
    expect(said({ why: 'costShort' })).toMatch(/^flows\.send\.dayPassed\|flows\..+costShort/);
    expect(said(null)).toBe('flows.send.dayPassed|');
  });

  it('skips it for good otherwise', () => {
    const row = request();
    keep(row, { do: 'end', reason: 'noAddress', detail: { channel: 'email' } }, now);
    expect(row).toMatchObject({ status: 'skipped', reason: 'noAddress', nextAt: null });
  });
});

describe('the worker’s job', () => {
  it('queues one job for each request that is due, under its own key', async () => {
    db.rows = [{ id: 'r1' }, { id: 'r2' }];
    await sendDue(ctx, now);
    // What was asked for a day ago or more ends first.
    expect((em.execute.mock.calls[0] as unknown[] | undefined)?.[1]).toEqual([
      'dayPassed',
      new Date(now.getTime() - 86_400_000),
    ]);
    expect(
      stand.enqueue.mock.calls.map(([, name, payload, options]) => [name, payload, options]),
    ).toEqual([
      [SEND_ONE_JOB, { send: 'r1' }, { key: 'send:r1' }],
      [SEND_ONE_JOB, { send: 'r2' }, { key: 'send:r2' }],
    ]);
  });

  it('skips one whose template is gone, and one nobody may send for', async () => {
    const gone = request();
    db.one.set(SendRequestEntity, gone);
    await sendOne(ctx, gone.id, now);
    expect(gone).toMatchObject({ status: 'skipped', reason: 'noTemplate' });
    expect(stand.step).not.toHaveBeenCalled();
    // Due a while ago: the job reads the clock.
    const refused = request({ nextAt: new Date('2026-01-01T00:00:00Z') });
    db.one.set(SendRequestEntity, refused);
    db.one.set(TemplateEntity, { id: TEMPLATE, name: 'Password reset' });
    stand.step.mockRejectedValueOnce(
      new AppError({ code: 'unauthorized', status: 401, messageKey: 'x' }),
    );
    await sendOneJob.run({ send: refused.id }, ctx);
    expect(refused).toMatchObject({ status: 'skipped', reason: 'noAccess' });
  });

  it('sends nothing for one already done, gone, or not yet due', async () => {
    db.one.set(TemplateEntity, { id: TEMPLATE, name: 'Password reset' });
    await sendOne(ctx, 'gone', now);
    for (const over of [
      { status: 'sent' as const },
      { nextAt: null },
      { nextAt: new Date(now.getTime() + 1) },
    ]) {
      db.one.set(SendRequestEntity, request(over));
      await sendOne(ctx, 'r1', now);
    }
    expect(stand.step).not.toHaveBeenCalled();
  });

  it('lets any other failure through, so the job tries again', async () => {
    db.one.set(SendRequestEntity, request({ nextAt: new Date('2026-01-01T00:00:00Z') }));
    db.one.set(TemplateEntity, { id: TEMPLATE, name: 'Password reset' });
    stand.step.mockRejectedValueOnce(new Error('down'));
    await expect(sendOne(ctx, 'r1')).rejects.toThrow('down');
  });

  it('deletes what is older than thirty days, every day', async () => {
    await forgetSendsJob.run({}, ctx);
    expect(em.nativeDelete).toHaveBeenCalledOnce();
  });
});

describe('what the route refuses before it keeps anything', () => {
  const body = {
    key: 'rn_0123456789abcdef',
    template: 'Password reset',
    to: { email: 'dana@example.test' },
    data: {},
    idempotencyKey: 'reset-1',
  };
  const said = async () => {
    try {
      await takeSend(ctx, body);
    } catch (error) {
      return (error as AppError).messageKey;
    }
    return 'kept';
  };
  const sender = { accountId: ACCOUNT, sourceId: 's1', createdBy: null };

  it('an email template only, with a version in use, for someone it could add', async () => {
    stand.sender.mockResolvedValue(sender);
    db.one.set(TemplateEntity, { id: TEMPLATE, purpose: 'transactional', channel: 'text' });
    expect(await said()).toBe('flows.send.errors.notEmail');
    db.one.set(TemplateEntity, { id: TEMPLATE, purpose: 'transactional', channel: 'email' });
    expect(await said()).toBe('flows.send.errors.template');
    db.one.set(TemplateVersionEntity, { number: 1, subject: 'Reset', body: 'Hi', fallbacks: {} });
    // `contacts` could not add them: the key is said to be wrong, and nothing is kept.
    expect(await said()).toBe('flows.send.errors.key');
    expect(em.create).not.toHaveBeenCalled();
  });

  it('reads no status for a wrong key', async () => {
    stand.sender.mockResolvedValue(undefined);
    await expect(requestOf(ctx, body.key, request().id)).rejects.toMatchObject({ status: 404 });
  });
});

describe('the lists built from rows', () => {
  it('says the person, the template and the address when each can be found, and blanks when not', async () => {
    const lost = request({ id: 'r2', templateId: 'gone', personId: 'forgotten', version: 9 });
    db.find.set(SendRequestEntity, [request({ sentAt: now }), lost]);
    db.find.set(TemplateEntity, [
      { id: TEMPLATE, name: 'Password reset', lineId: 'l2' },
      { id: 'gone', name: 'Old', lineId: null },
    ]);
    db.find.set(TemplateVersionEntity, [
      { templateId: TEMPLATE, number: 1, subject: 'Hi {first name}', body: 'B', fallbacks: {} },
    ]);
    stand.answers['contacts.find'] = { id: PERSON, name: null, email: 'dana@example.test' };
    stand.answers['channels.list_lines'] = {
      items: [
        { id: 'l1', kind: 'email', status: 'active', address: 'hello@x.test', ready: true },
        { id: 'l2', kind: 'email', status: 'active', address: 'reset@x.test' },
        { id: 'l3', kind: 'phone', status: 'active', address: '+1555' },
      ],
    };
    const items = await productSends(ctx, ACCOUNT, { person: PERSON, limit: 50 });
    expect(items[0]).toMatchObject({ to: 'dana@example.test', from: 'reset@x.test' });
    expect(items[1]).toMatchObject({ from: 'hello@x.test', subject: '', body: '' });
    // Nothing from `channels`: no address; no rows: nothing asked.
    delete stand.answers['channels.list_lines'];
    stand.answers['contacts.find'] = { id: null, name: null, email: null };
    const bare = await productSends(ctx, ACCOUNT, { limit: 50 });
    expect(bare[0]).toMatchObject({ to: null, from: '' });
    // Held for a spam signal, or with nothing said: no way to Balance; a sent one keeps its message.
    db.find.set(SendRequestEntity, [
      request({ status: 'held', reason: 'gateHeld', detail: null, messageId: 'm1' }),
      request({ id: 'r3', status: 'held', reason: 'gateHeld', detail: { why: 'costShort' } }),
    ]);
    const held = await productSends(ctx, ACCOUNT, { limit: 50 });
    expect(held.map((one) => [one.balance, one.messageId])).toEqual([
      [false, 'm1'],
      [true, null],
    ]);
    expect(held[0]?.why).not.toBe('');
    db.find.set(SendRequestEntity, []);
    expect(await productSends(ctx, ACCOUNT, { limit: 50 })).toEqual([]);
  });

  it('says when a template last went from her product, and to whom, as `contacts` can say', async () => {
    db.one.set(SendRequestEntity, request({ status: 'sent' }));
    db.count = 2;
    db.rows = [{ flow_id: 'f1', name: 'After payment', subject_id: PERSON, at: now, n: 3 }];
    const sent = await sentFromTemplate(ctx, ACCOUNT, TEMPLATE);
    expect(sent.product).toEqual({ at: now.toISOString(), count: 2, to: null });
    expect(sent.flows).toEqual([
      { id: 'f1', name: 'After payment', at: now.toISOString(), count: 3, to: null },
    ]);
    stand.answers['contacts.find'] = { name: '', email: 'dana@example.test' };
    expect((await sentFromTemplate(ctx, ACCOUNT, TEMPLATE)).product?.to).toBe('dana@example.test');
    stand.answers['contacts.find'] = { name: '', email: '' };
    expect((await sentFromTemplate(ctx, ACCOUNT, TEMPLATE)).product?.to).toBeNull();
  });
});
