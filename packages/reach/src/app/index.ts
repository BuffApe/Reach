import { defineAppExtension } from '@buffcore/app-shell';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };

export { ReachView } from './ReachView.tsx';
export const catalog = { en, es };
export default defineAppExtension({ key: 'reach', catalog });
