import type { Ctx } from '@buffcore/server';
import { standingOf, standingsOf } from './consent.ts';
import { type Address, AddressEntity, type Contact, TagEntity } from './entity.ts';
import { CHANNELS, CONSENT_CHANNELS } from './vocabulary.ts';

const toAddress = (row: Address) => ({
  id: row.id,
  channel: row.channel,
  value: row.addressText,
  primary: row.isPrimary,
});

/** Addresses in the order a person reads them: email first, the primary of each channel first, then as added. */
const inOrder = (rows: readonly Address[]) =>
  [...rows].sort(
    (a, b) =>
      CHANNELS.indexOf(a.channel) - CHANNELS.indexOf(b.channel) ||
      Number(b.isPrimary) - Number(a.isPrimary) ||
      a.id.localeCompare(b.id),
  );

/** What Reach suggests while a person is New; once a member has chosen, nothing waits. */
const suggestionOf = (contact: Contact) =>
  !contact.kind && contact.suggestedKind && contact.suggestedAt
    ? {
        kind: contact.suggestedKind,
        why: contact.suggestedWhy,
        at: contact.suggestedAt.toISOString(),
      }
    : null;

/** People as a list shows them, in the order given: each with their primary email and their tags. */
export async function rowsOf(ctx: Ctx, contacts: readonly Contact[]) {
  if (contacts.length === 0) return [];
  const ids = contacts.map((contact) => contact.id);
  const [emails, tags, answers] = await Promise.all([
    ctx.em.find(AddressEntity, { contactId: { $in: ids }, channel: 'email', isPrimary: true }),
    ctx.em.find(TagEntity, { contactId: { $in: ids } }, { orderBy: { tag: 'asc' } }),
    standingsOf(ctx, contacts[0]?.accountId ?? '', ids),
  ]);
  const emailOf = new Map(emails.map((row) => [row.contactId, row.addressText]));
  return contacts.map((contact) => {
    const heard = answers.get(contact.id)?.email;
    return {
      id: contact.id,
      name: contact.fullName,
      email: emailOf.get(contact.id) ?? null,
      tags: tags.filter((row) => row.contactId === contact.id).map((row) => row.tag),
      kind: contact.kind ?? null,
      consent: standingOf(answers.get(contact.id), 'email'),
      zone: { name: contact.zone, from: contact.zoneFrom },
      heard: heard
        ? { source: heard.source, evidence: heard.evidence ?? null, at: heard.at.toISOString() }
        : null,
    };
  });
}

/** One person with everything the screen shows. */
export async function detailOf(ctx: Ctx, contact: Contact) {
  const [addresses, tags, answers] = await Promise.all([
    ctx.em.find(AddressEntity, { contactId: contact.id }),
    ctx.em.find(TagEntity, { contactId: contact.id }, { orderBy: { tag: 'asc' } }),
    standingsOf(ctx, contact.accountId, [contact.id]),
  ]);
  const said = answers.get(contact.id);
  return {
    id: contact.id,
    name: contact.fullName,
    addresses: inOrder(addresses).map(toAddress),
    tags: tags.map((row) => row.tag),
    kind: contact.kind ?? null,
    suggestion: suggestionOf(contact),
    origin: {
      source: contact.originSource,
      detail: contact.originDetail,
      at: contact.originAt.toISOString(),
    },
    zone: { name: contact.zone, from: contact.zoneFrom },
    consent: CONSENT_CHANNELS.map((channel) => {
      const answer = said?.[channel];
      return {
        channel,
        state: standingOf(said, channel),
        source: answer?.source ?? null,
        evidence: answer?.evidence ?? null,
        at: answer?.at.toISOString() ?? null,
      };
    }),
    createdAt: contact.createdAt.toISOString(),
  };
}

/** People's names and their primary email and phone, in the order given, to point at them by. */
export async function suggestionsOf(ctx: Ctx, contacts: readonly Contact[]) {
  if (contacts.length === 0) return [];
  const primary = await ctx.em.find(AddressEntity, {
    contactId: { $in: contacts.map((contact) => contact.id) },
    isPrimary: true,
  });
  return contacts.map((contact) => {
    const of = (channel: Address['channel']) =>
      primary.find((row) => row.contactId === contact.id && row.channel === channel)?.addressText ??
      null;
    return { id: contact.id, name: contact.fullName, email: of('email'), phone: of('phone') };
  });
}
