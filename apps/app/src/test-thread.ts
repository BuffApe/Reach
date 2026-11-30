/**
 * What a conversation's read carries since C-111, C-114 and C-116, filled in for the tests that were
 * written before them: who is replying and who replied, the note that mentioned her, the
 * conversation a forward came from, a reminder that came back, and each item's subject and Cc.
 */
const NOTHING = { forwardedFrom: null, mention: null, replying: [], noReplySince: null };

export function filled(route: string, data: unknown): unknown {
  if (route === 'list' && data) {
    const rows = data as { items?: object[] };
    return { ...rows, items: (rows.items ?? []).map((one) => ({ ...NOTHING, ...one })) };
  }
  if (route !== 'get_thread' || !data) return data;
  const read = data as { thread?: object; items?: object[] };
  return {
    replying: [],
    replied: null,
    ...read,
    thread: { ...NOTHING, ...read.thread },
    items: (read.items ?? []).map((one) => ({ subject: null, cc: [], ...one })),
  };
}
