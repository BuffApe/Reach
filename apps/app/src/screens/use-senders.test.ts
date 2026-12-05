import { describe, expect, it } from 'vitest';
import { faceOf } from './send-as-data.ts';
import { sendersOf } from './use-senders.ts';

const line = (address: string, personal = false, ownerId: string | null = null) => ({
  kind: 'email',
  address,
  personal,
  ownerId,
});
const people = [
  { id: 'maya', name: 'Maya Chen' },
  { id: 'sam', name: 'Sam Okafor' },
];

describe('the name each address on her domain carries (C-139)', () => {
  it('gives a person’s own address their name and face, a shared one the business’s, oldest first', () => {
    // `channels` lists the newest first.
    const lines = [
      line('sam@fernwood.example', true, 'sam'),
      line('maya@fernwood.example', true, 'maya'),
      line('support@fernwood.example'),
      line('hello@fernwood.example'),
    ];
    expect(sendersOf(lines, 'fernwood.example', people, 'Fernwood')).toEqual([
      { address: 'hello@fernwood.example', name: 'Fernwood', shared: true },
      { address: 'support@fernwood.example', name: 'Fernwood', shared: true },
      { address: 'maya@fernwood.example', name: 'Maya Chen', hue: faceOf(people[0] as never).hue },
      { address: 'sam@fernwood.example', name: 'Sam Okafor', hue: faceOf(people[1] as never).hue },
    ]);
  });

  it('leaves out the addresses on other domains, and a shared one while the business has no name', () => {
    const lines = [
      line('hello@fernwood.example'),
      line('hello@send.reach.example'),
      { ...line('+15550100'), kind: 'phone' },
    ];
    expect(sendersOf(lines, 'fernwood.example', people, undefined)).toEqual([]);
    expect(sendersOf(lines, 'fernwood.example', people, 'Fernwood')).toHaveLength(1);
  });
});
