/**
 * The part before the @ of a member's own address (C-113): their first name in small letters, no
 * accents ("Sam Okafor" is `sam`, "Inés" is `ines`); from their email's first word when they have
 * no name, and `member` when nothing is left. Pure, so the app shows the address the server makes.
 */
export function ownName(name: string | null | undefined, email: string): string {
  const slug = (text: string) =>
    text
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  const firstName = (name ?? '').trim().replace(/\s.*$/s, '');
  const emailWord = email.replace(/@.*$/s, '').replace(/[._+-].*$/s, '');
  return slug(firstName) || slug(emailWord) || 'member';
}
