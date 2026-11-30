// Written by `ape add` and `ape remove` from the extensions buffcore.config.ts grants: never edit it.
import payments from '@buffcore/payments';
import { addedPackages, type ModuleManifest } from '@buffcore/server';
import channels from 'channels-extension';
import contacts from 'contacts-extension';
import conversations from 'conversations-extension';
import flows from 'flows-extension';
import inboundmail from 'inboundmail-extension';
import knowledge from 'knowledge-extension';
import reach from 'reach-extension';
import topup from 'topup-extension';

/** The extensions it grants, then the packages a cloud added (`.ape/added.json`, git-ignored). */
export const extensions: ModuleManifest[] = [
  reach,
  channels,
  topup,
  knowledge,
  conversations,
  contacts,
  flows,
  payments,
  inboundmail,
  ...(await addedPackages(import.meta.url)),
];
