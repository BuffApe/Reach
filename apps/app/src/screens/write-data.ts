/**
 * What the new email and the reply's copies read from the workspace (C-111, C-113): the addresses
 * she can send from (her own and the shared ones) and whom "To" suggests as she types, from People.
 * A teammate's own address, with their yes, is sent from by answering there (C-113).
 */
import { useShell } from '@buffcore/app-shell';
import { useRoute } from '@buffcore/sdk/react';
import { listLines } from 'channels-extension/contract';
import { audience } from 'contacts-extension/contract';
import type { WriteFrom, WriteRecipient } from './write-types.ts';
import { isAddress, type Who } from './write-work.ts';

const PAGE = 100;
const SUGGEST = 4;

/** A recipient as a line draws them: a person by name, or an address she typed (new to People). */
export const recipientOf = (one: Who): WriteRecipient => ({
  key: one.address,
  label: one.name ?? one.address,
  person: one.name ? { name: one.name } : undefined,
  isNew: one.personId === null && isAddress(one.address),
  stopped: one.stopped === true,
});

/** The address `id` names among those she can send from; her first when it names none. */
export const fromOf = (froms: WriteFrom[], id: string | null): WriteFrom =>
  froms.find((one) => one.id === id) ?? froms[0] ?? { id: '', address: '', kind: 'shared' };

/**
 * The addresses she can send from: her own first, then the shared ones, never a line that only
 * receives or is paused. Nothing is asked until `enabled` (the composer is open).
 */
export function useFromLines(me: { id: string }, enabled: boolean) {
  const { api } = useShell();
  const lines = useRoute(api, listLines, { query: { limit: PAGE } }, { enabled });
  const usable = (lines.data?.items ?? []).filter(
    (line) =>
      line.kind === 'email' &&
      line.status === 'active' &&
      line.capabilities !== 'receive_only' &&
      (!line.personal || line.ownerId === me.id),
  );
  const own = usable.filter((line) => line.personal);
  const froms: WriteFrom[] = [...own, ...usable.filter((line) => !line.personal)].map((line) => ({
    id: line.id,
    address: line.address,
    kind: line.personal ? 'own' : 'shared',
  }));
  return { froms, load: lines.isError ? 'error' : lines.isPending ? 'loading' : 'ready' };
}

/**
 * Whom "To" offers for what she typed: her people whose name or address match, then the address
 * itself when it is one nobody has (sending to it makes them a person, kind New). Those already on
 * the line are left out.
 */
export function useSuggestions(typed: string, taken: readonly string[]): Who[] {
  const { api } = useShell();
  const q = typed.trim();
  const found = useRoute(
    api,
    audience,
    { query: { q, limit: SUGGEST } },
    { enabled: q.length >= 2 },
  );
  const people: Who[] = (q.length >= 2 ? (found.data?.items ?? []) : []).flatMap((person) =>
    person.email && !taken.includes(person.email)
      ? [
          {
            address: person.email,
            name: person.name || null,
            personId: person.id,
            stopped: person.consent === 'stopped',
          },
        ]
      : [],
  );
  const address = q.toLowerCase();
  const fresh =
    isAddress(q) && !taken.includes(address) && !people.some((one) => one.address === address);
  return fresh ? [...people, { address, name: null, personId: null }] : people;
}
