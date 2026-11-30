// Written by `ape add` and `ape remove` from the extensions buffcore.config.ts grants: never edit it.
import type { AdminExtension } from '@buffcore/admin-shell';
import payments from '@buffcore/payments/admin';
import reach from 'reach-extension/admin';

/** What the extensions give the console: sections and their strings (`createAdmin`). */
export const extensions: AdminExtension[] = [reach, payments];
