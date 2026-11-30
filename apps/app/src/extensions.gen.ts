// Written by `ape add` and `ape remove` from the extensions buffcore.config.ts grants: never edit it.
import type { AppExtension } from '@buffcore/app-shell';
import payments from '@buffcore/payments/app';
import reach from 'reach-extension/app';

/** What the extensions give the app shell: their screens' strings (`createAppShell`). */
export const extensions: AppExtension[] = [reach, payments];
