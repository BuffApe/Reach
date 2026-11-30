import { uuidv7 } from '@buffcore/db';

/**
 * A UUIDv7 made at a given moment: an account's ID holds when it was made, which is how the
 * console's list says when a workspace joined (C-128). The rest of the ID is random.
 */
export function idAt(at: Date): string {
  const time = at.getTime().toString(16).padStart(12, '0');
  const random = uuidv7().replaceAll('-', '').slice(12);
  const hex = `${time}${random}`;
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
