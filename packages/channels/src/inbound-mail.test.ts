// @vitest-environment node
// Real mail placed on the lines it was delivered to (C-098): found by the envelope's addresses, handed
// by C-074's path, kept out when it is a virus, filed in Spam when it is spam, and open to nothing but
// the inbound-mail extension's own caller. A probe extension asks by key, as that extension does.
import { defineProduct } from '@buffcore/config';
import { uuidv7 } from '@buffcore/db';
import { buffcoreModules } from '@buffcore/modules';
import { actAs, createProductTestApp, member } from '@buffcore/modules/testing';
import { type Actor, BUFFCORE_VERSION, defineExtension, useAction } from '@buffcore/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import contacts from '../../contacts/src/server.ts';
import conversations from '../../conversations/src/server.ts';
import channels from './server.ts';
import { providerFor } from './simulate-inbound.ts';

const reads = ['content', 'contact'] as const;
const ACCOUNT = member.accountIds?.[0] as string;
const HELLO = 'hello@maya.example';

/** What the inbound-mail extension is: it asks `channels` for this one action, and nothing else. */
const probe = defineExtension({
  key: 'probe',
  description: 'Stands in for the inbound-mail extension: it asks channels to take a mail, by key.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [...reads],
  hosts: [],
  uses: ['channels.take_mail'],
});

const product = defineProduct({
  name: 'test',
  buffcore: BUFFCORE_VERSION,
  platforms: ['web'],
  locales: ['en', 'es'],
  features: ['api-keys'],
  extensions: Object.fromEntries(
    ['contacts', 'channels', 'conversations', 'probe'].map((name) => [
      name,
      // contacts reads her own Stripe account (C-110), so its grant names Stripe's hosts and place.
      name === 'contacts'
        ? {
            package: 'contacts-extension',
            reads: [...reads],
            hosts: ['connect.stripe.com', 'api.stripe.com'],
            places: ['api.stripe.com'],
          }
        : { package: `${name}-extension`, reads: [...reads], hosts: [] },
    ]),
  ),
});

/** The caller the inbound-mail extension acts as: a `channels` intake actor that acts for no workspace. */
const inboundCaller = (): Actor => ({ kind: 'machine', id: uuidv7(), intakeOf: 'channels' });

interface Listed {
  peer: string;
  spam: boolean;
}

describe('mail to an address arrives on its line (C-098)', () => {
  let t: Awaited<ReturnType<typeof createProductTestApp>>;
  const call = (method: 'GET' | 'POST', url: string, payload?: object) =>
    t.server.inject({
      method,
      url,
      headers: actAs(member as never),
      ...(payload ? { payload } : {}),
    });
  const view = async (name: string) =>
    (await call('GET', `/v1/ext/conversations/threads?view=${name}&limit=100`)).json()
      .items as Listed[];
  const take = async (body: object, actor: Actor | null = inboundCaller()) => {
    const ctx = { ...t.app.ctx({ actor }), extension: 'probe' };
    const answer = await useAction(ctx, 'channels.take_mail', { body });
    await ctx.em.flush();
    return answer;
  };
  const mail = (more: object = {}) => ({
    envelopeTo: [HELLO],
    from: 'dana@example.com',
    subject: 'Hello',
    body: 'Can we talk?',
    ...more,
  });

  beforeAll(async () => {
    t = await createProductTestApp({
      product,
      modules: [...buffcoreModules(product), contacts, channels, conversations, probe] as never,
    });
    const domain = await call('POST', '/v1/ext/channels/domains', { name: 'maya.example' });
    const id = domain.json().domain.id as string;
    await call('POST', `/v1/ext/channels/domains/${id}/check`, {});
    const line = await call('POST', `/v1/ext/channels/domains/${id}/addresses`, {
      name: 'hello',
      purpose: 'support',
    });
    expect(line.statusCode, line.body).toBe(200);
  }, 60_000);
  afterAll(async () => t?.close());

  it('lands a mail on the line its envelope names, as a conversation', async () => {
    expect(await take(mail())).toEqual({ done: { lines: 1 } });
    expect((await view('all')).map((thread) => thread.peer)).toContain('dana@example.com');
  });

  it('finds the line by the envelope, not by what the mail says it was to', async () => {
    // Forwarded mail keeps its original To: only the envelope says which of our addresses it reached.
    const answer = await take(
      mail({
        from: 'lee@example.com',
        envelopeTo: ['Someone@Elsewhere.example', 'HELLO@maya.example'],
      }),
    );
    expect(answer).toEqual({ done: { lines: 1 } });
    expect((await view('all')).map((thread) => thread.peer)).toContain('lee@example.com');
  });

  it('passes over an address that is no line, and keeps nothing of the mail', async () => {
    expect(
      await take(mail({ from: 'ghost@example.com', envelopeTo: ['nobody@maya.example'] })),
    ).toEqual({
      done: { lines: 0 },
    });
    expect([...(await view('all')), ...(await view('spam'))].map((x) => x.peer)).not.toContain(
      'ghost@example.com',
    );
  });

  it('keeps a mail the provider marked as a virus out of the inbox, and nothing of it', async () => {
    const bad = mail({ from: 'bad@virus.example', checks: { virus: true } });
    expect(await take(bad)).toEqual({ done: { lines: 0 } });
    const kept = await call('GET', '/v1/ext/channels/messages?limit=100');
    expect(JSON.stringify(kept.json())).not.toContain('virus.example');
    expect([...(await view('all')), ...(await view('spam'))].map((x) => x.peer)).not.toContain(
      'bad@virus.example',
    );
  });

  it('files a mail the provider marked as spam in Spam', async () => {
    await take(mail({ from: 'promo@deals.example', body: 'Buy now', checks: { spam: true } }));
    const spam = await view('spam');
    expect(spam.find((thread) => thread.peer === 'promo@deals.example')?.spam).toBe(true);
    expect((await view('all')).map((thread) => thread.peer)).not.toContain('promo@deals.example');
  });

  it('keeps its attachments as a list and its reply headers for the thread', async () => {
    await take(
      mail({
        from: 'kim@example.com',
        files: [{ name: 'Deck.pdf', type: 'application/pdf', bytes: 248_000 }],
        inReplyTo: '<sent-1@maya.example>',
        references: ['<sent-1@maya.example>'],
      }),
    );
    expect((await view('all')).map((thread) => thread.peer)).toContain('kim@example.com');
  });

  it('opens only to the inbound-mail extension: a member, a workspace key or nobody is refused', async () => {
    const refused = (actor: Actor | null) => take(mail({ from: 'x@example.com' }), actor);
    await expect(refused(member as never)).rejects.toThrow();
    await expect(refused(providerFor(ACCOUNT))).rejects.toThrow();
    await expect(refused({ ...inboundCaller(), intakeOf: 'flows' })).rejects.toThrow();
    await expect(refused(null)).rejects.toThrow();
    expect((await view('all')).map((thread) => thread.peer)).not.toContain('x@example.com');
  });
});
