/** The kinds in English, as the scenes show them (C-115): the catalog's own words, never retyped. */
import en from '../apps/app/src/i18n/en.ts';
import { KINDS, type KindOrNew } from './data/kinds.ts';

export const kindEn = (k: KindOrNew) => en[`app.kind.${k}`];
export const kindsEn = (k: KindOrNew) => en[`app.kinds.${k}`];

/** Every kind to pick from, in the picker's order. */
export const kindOptionsEn = KINDS.map((id) => ({ id, label: kindEn(id) }));
