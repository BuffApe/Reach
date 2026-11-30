import { accountRoles } from './roles.ts';

/**
 * The workspace is BuffCore's account, with whoever signs up as its Owner (C-001). Teammate and
 * Watcher are the two other roles (Q9); what each may do is `roles.ts`'s (C-125). Kept in a file of
 * its own so the desk's seed (C-133) can name the account's kind and prefix without importing the app.
 */
export const identity = {
  accountKind: 'workspace',
  displayPrefix: 'W',
  accountRoles,
} as const;
