// @vitest-environment node
import { runSeeds } from '@buffcore/db';
import { actAs, createProductTestApp, drainJobs } from '@buffcore/modules/testing';
import { expect, it, vi } from 'vitest';
import composition from '../../app.ts';
import { seedBuffApe } from './buffape.ts';
import { ownerActor } from './workspace.ts';

it('loads the BuffApe scenario once, through its routes and simulated sends', async () => {
  // A weekday morning in New York, where the seed's people live: at night the newsletter waits for
  // quiet hours to end, and the test would pass by day and fail by night.
  vi.setSystemTime(new Date('2026-11-24T15:00:00Z'));
  const t = await createProductTestApp(composition, {
    env: { APE_APP_URL: 'https://reach.example', APE_AI_MODE: 'fixture' },
  });
  const em = () => t.app.orm.em.fork();
  const sandbox = { ...t.app, env: { ...t.app.env, APE_ENV: 'development' as const } };
  const load = () => runSeeds(em(), 'buffape', t.app.seedSets(), sandbox);
  const get = async (url: string) => {
    const answer = await t.server.inject({ url, headers: actAs(ownerActor) });
    expect(answer.statusCode, answer.body).toBe(200);
    return answer.json();
  };
  const snapshot = async () => ({
    lines: (await get('/v1/ext/channels/lines?limit=100')).items,
    domains: (await get('/v1/ext/channels/domains?limit=100')).items,
    messages: (await get('/v1/ext/channels/messages?limit=100')).items,
    updates: (await get('/v1/ext/flows/updates')).updates,
    people: (await get('/v1/ext/contacts/people?limit=100')).items,
  });

  try {
    await expect(
      seedBuffApe(em(), {
        ...sandbox,
        env: { ...sandbox.env, APE_ENV: 'production' },
      }),
    ).rejects.toThrow(/production/);
    await expect(
      seedBuffApe(em(), {
        ...sandbox,
        env: { ...sandbox.env, APE_AI_MODE: 'live' },
      }),
    ).rejects.toThrow(/fixture/);
    expect((await snapshot()).domains).toEqual([]);
    await load();
    await drainJobs(t.app);
    expect((await get('/v1/ext/reach/site')).profile.businessName).toBe('BuffApe');
    expect(await get('/v1/ext/reach/setup/next')).toMatchObject({
      siteRead: true,
      emailSent: true,
    });
    const before = await snapshot();
    expect(before.domains).toEqual(
      expect.arrayContaining(
        ['buffape.example', 'buffapereach.example'].map((name) =>
          expect.objectContaining({ name, status: 'ready', lastReadyAt: expect.any(String) }),
        ),
      ),
    );
    expect(before.lines).toHaveLength(6); // Five own-domain addresses and Reach's shared address.
    const support = before.lines.find(
      (l: { address: string }) => l.address === 'support@buffapereach.example',
    );
    expect(support.hours.days).toHaveLength(5);
    const signup = before.lines.find(
      (l: { address: string }) => l.address === 'signup@buffape.example',
    );
    expect(signup).toMatchObject({ privateCodes: true, ownerId: ownerActor.id });
    const hello = before.lines.find(
      (l: { address: string }) => l.address === 'hello@buffapereach.example',
    );
    expect(before.messages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ lineId: hello.id, subject: 'Share your team email with Reach' }),
        expect.objectContaining({
          lineId: signup.id,
          body: expect.stringContaining('You paid $24.00.'),
        }),
      ]),
    );
    expect(before.updates).toHaveLength(1);
    expect(before.people).toHaveLength(1);
    expect(await get('/v1/ext/flows/playbooks')).toHaveProperty('on', 2);
    await load();
    await drainJobs(t.app);
    expect(await snapshot()).toEqual(before);
  } finally {
    await t.close();
    vi.useRealTimers();
  }
});
