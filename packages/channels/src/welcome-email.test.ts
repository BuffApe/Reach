import { type Ctx, sendMail } from '@buffcore/server';
import { expect, it, vi } from 'vitest';
import type { Outgoing, SendingLine } from './adapter.ts';
import { emailService, mailOf } from './email-service.ts';
import { takeFromProvider } from './messages.ts';

vi.mock('@buffcore/server', async (original) => ({
  ...(await original<typeof import('@buffcore/server')>()),
  sendMail: vi.fn(),
}));

const line: SendingLine = {
  address: 'hello@team.example',
  domain: 'team.example',
  domainReady: true,
};
const message: Outgoing = {
  to: 'person@example.com',
  subject: 'Welcome',
  body: 'Hello <Maya>\n\nThanks for signing up.',
  footer: null,
  fromName: null,
  replyTo: null,
  inReplyTo: null,
  references: [],
  cc: [],
};

it.each([
  ['plain', '1px solid #d9dde4', '#ffffff'],
  ['bold', '6px solid #293346', '#ffffff'],
  ['soft', '1px solid #d9dde4', '#f5f6f8'],
] as const)('applies the %s layout only to escaped HTML', (layoutStyle, edge, color) => {
  const rendered = mailOf(line, { ...message, layoutStyle });
  expect(rendered.text).toBe(message.body);
  expect(rendered.html).toContain(`border-top:${edge};background:${color};`);
  expect(rendered.html).toContain('<p>Hello &#60;Maya&#62;</p><p>Thanks for signing up.</p>');
});

it('keeps the idempotency key across different worker jobs for the same delivery', async () => {
  const app = {};
  const actor = { kind: 'member', id: 'owner', accountIds: ['team'] };
  const deliveryRef = 'flow-run-00000000-0000-4000-8000-000000000001-0';
  vi.mocked(sendMail).mockResolvedValue('message-1');
  for (const key of ['job-1', 'job-2']) {
    const ctx = { app, actor, job: { name: 'flows.run', key } } as unknown as Ctx;
    await expect(emailService.send(ctx, line, { ...message, deliveryRef })).resolves.toEqual({
      providerId: 'message-1',
      status: 'sent',
    });
  }
  expect(vi.mocked(sendMail).mock.calls.map(([, outgoing]) => outgoing.idempotencyKey)).toEqual([
    `team:${deliveryRef}`,
    `team:${deliveryRef}`,
  ]);
});

it('falls back to the worker job key and preserves headers and text for an ordinary send', async () => {
  vi.mocked(sendMail).mockResolvedValue(null);
  const app = {};
  const ctx = {
    app,
    actor: null,
    job: { name: 'channels.send', key: 'job-key' },
  } as unknown as Ctx;
  const thread = '<parent@team.example>';
  const sent = await emailService.send(
    ctx,
    { ...line, ownAddress: true },
    {
      ...message,
      footer: 'Lumen',
      cc: ['team@example.com'],
      inReplyTo: thread,
      references: [thread],
    },
  );
  expect(sent).toMatchObject({ providerId: expect.stringMatching(/^local_/), status: 'sent' });
  expect(sendMail).toHaveBeenLastCalledWith(
    app,
    expect.objectContaining({
      from: line.address,
      idempotencyKey: 'job-key',
      inReplyTo: thread,
      references: [thread],
      text: `Cc: team@example.com\n\n${message.body}\n\nLumen`,
    }),
  );
  expect(vi.mocked(sendMail).mock.lastCall?.[1]).not.toHaveProperty('replyTo');

  await emailService.send(
    { app, actor: null } as unknown as Ctx,
    { ...line, replyTo: 'replies@team.example' },
    message,
  );
  expect(vi.mocked(sendMail).mock.lastCall?.[1]).toMatchObject({ replyTo: 'replies@team.example' });
  expect(vi.mocked(sendMail).mock.lastCall?.[1]).not.toHaveProperty('idempotencyKey');
  expect(mailOf(line, { ...message, replyTo: 'maya@team.example' }).replyTo).toBe(
    'maya@team.example',
  );
});

it('records the first open for an outbound email without changing delivery status', async () => {
  const message = { openedAt: null, status: 'delivered' };
  const findOne = vi.fn().mockResolvedValueOnce(null).mockResolvedValue(message);
  const flush = vi.fn();
  const ctx = { em: { findOne, flush } } as unknown as Ctx;
  const opened = { type: 'email.opened', data: { email_id: 'provider-id' } };
  await expect(takeFromProvider(ctx, 'team', 'email', opened)).resolves.toBe('ignored');
  expect(flush).not.toHaveBeenCalled();
  await expect(takeFromProvider(ctx, 'team', 'email', opened)).resolves.toBe('updated');
  const first = message.openedAt;
  expect(first).toBeInstanceOf(Date);
  await expect(takeFromProvider(ctx, 'team', 'email', opened)).resolves.toBe('updated');
  expect(message.openedAt).toBe(first);
  expect(message.status).toBe('delivered');
  expect(findOne).toHaveBeenLastCalledWith(expect.anything(), {
    accountId: 'team',
    channel: 'email',
    direction: 'out',
    providerId: 'provider-id',
  });
});
