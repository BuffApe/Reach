/** The longest name before the @ on the shared Reach domain, a number after it included. */
export const MAX_NAME = 40;

/**
 * Words as an address name: lowercase letters and digits joined by single hyphens, accents dropped
 * ("Café Año" is `cafe-ano`), at most `MAX_NAME` characters. Nothing usable in it is an empty string.
 */
export function slug(text: string | null | undefined, max = MAX_NAME): string {
  return (text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, max)
    .replace(/-+$/, '');
}

/**
 * The name to try first (LIVE-02): what the person typed first, never a machine-made ID. The
 * business's own name, else the person's name, else their email's part before the @, and `hello`
 * when none of them has anything usable in it (all symbols, or a script with no Latin letters).
 */
export function addressName(business: string, person: { name: string; email: string }): string {
  const local = person.email.replace(/@.*$/s, '');
  return slug(business) || slug(person.name) || slug(local) || 'hello';
}

/**
 * The nth try at a name: the name itself, then `-2`, `-3` and so on when another workspace has it.
 * The number is kept inside the limit by shortening the name, never by dropping the number.
 */
export function numbered(name: string, n: number): string {
  if (n <= 1) return name;
  const suffix = `-${n}`;
  return `${slug(name, MAX_NAME - suffix.length)}${suffix}`;
}
