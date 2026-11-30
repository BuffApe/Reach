/**
 * The rest of a long list, by name: the people behind "and 41 more" that the named sample doesn't
 * show. Made up, never real, and the same every time so a scene and its journey agree.
 */
const FIRST = [
  'Alex',
  'Bea',
  'Carlos',
  'Dina',
  'Eli',
  'Fatima',
  'Gus',
  'Hana',
  'Ivo',
  'Jade',
  'Karim',
  'Lena',
  'Milo',
  'Noor',
  'Oscar',
  'Pia',
  'Quinn',
  'Rafael',
  'Sara',
  'Tomas',
];
const LAST = [
  'Abbott',
  'Brooks',
  'Castro',
  'Dunn',
  'Ellis',
  'Flores',
  'Grant',
  'Hughes',
  'Ito',
  'Jensen',
  'Keller',
  'Lopez',
  'Moreau',
  'Novak',
  'Ortiz',
  'Patel',
  'Quint',
  'Rossi',
  'Silva',
  'Tanaka',
];

/** `n` names, none of them in `taken`, starting at `from` so two lists don't share names. */
export function moreNames(n: number, taken: readonly string[] = [], from = 0): string[] {
  const out: string[] = [];
  const skip = new Set(taken);
  const all = FIRST.length * LAST.length;
  for (let i = from; out.length < n && i < from + all; i++) {
    const k = i % all;
    // Walk first and last names at different steps so neighbours don't share a surname.
    const name = `${FIRST[k % FIRST.length]} ${LAST[(k * 7 + Math.floor(k / FIRST.length)) % LAST.length]}`;
    if (!skip.has(name)) {
      skip.add(name);
      out.push(name);
    }
  }
  return out;
}
