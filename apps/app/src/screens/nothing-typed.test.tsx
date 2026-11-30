import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sampleFlows } from '../../../../prototype/data/flows.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json';

/**
 * Nothing typed: every dollar amount, people count, share and list of flow names comes from the one
 * model (`prototype/data/`), and a string takes it as an ICU argument. Scenes, stores, seeds,
 * journeys and screens read it; none types one. The design showcase's samples (`design.*`) aren't
 * her data, so they keep their own.
 */
// The tests run from the app's folder (or the repository's, when run from there).
const here = process.cwd();
const root = existsSync(join(here, 'prototype'))
  ? join(here, 'prototype')
  : join(here, '..', '..', 'prototype');
const mine =
  /^(scenes.*|seeds.*|journeys.*|.*-store|.*-page|.*-screens|store|went|send-gate)\.tsx?$/;

const NOUNS =
  'people|persons?|customers?|users?|beta users|contacts?|recipients?|rows?|emails?|names?|signups?|addresses|personas?|clientes?|usuarios?|contactos?|destinatarios?|filas?|correos?|nombres?|direcciones';
// "One person" says what a screen is about; from two on, it is a count.
const WORDS =
  'two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce';
const RULES: [string, RegExp][] = [
  ['a dollar amount', /\$\s?\d/],
  ['a count of people', new RegExp(`\\b\\d[\\d,]*\\s+(?:more\\s+)?(?:${NOUNS})\\b`, 'i')],
  ['a count in words', new RegExp(`\\b(?:${WORDS})\\s+(?:${NOUNS})\\b`, 'i')],
  ['a count of a count', /\b\d[\d,.]*\s+(?:of|in|de|en|de cada)\s+(?:your\s+|sus\s+)?\d[\d,.]*\b/],
  ['a total', /\b(?:of|with|de|con)\s+\d[\d,.]*\s+(?:agreed|aceptaron)\b/i],
  ['a count who agreed', /\b\d[\d,.]*\s+(?:agreed|aceptaron)\b/i],
  [
    'a list of flows',
    /\b(?:welcome|trial|thank)[\w-]*\b[^.\n]{0,20}\band\b[^.\n]{0,20}\b(?:welcome|trial|thank)[\w-]*\s+flows?\b/i,
  ],
];
const flowNames = sampleFlows().map((f) => f.name);

/** What a line says once its comments are gone. */
const code = (text: string): string[] =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.replace(/(^|\s)\/\/.*$/, ''));

/** Every rule a piece of text breaks, by name. */
function typed(text: string): string[] {
  const broken = RULES.filter(([, re]) => re.test(text)).map(([name]) => name);
  if (flowNames.filter((n) => text.includes(n)).length > 1) broken.push('a list of flow names');
  return broken;
}

describe('nothing typed: numbers and names come from the model', () => {
  it('no scene, store, seed, journey or screen types one', () => {
    const found: string[] = [];
    for (const f of readdirSync(root).filter((x) => mine.test(x))) {
      code(readFileSync(join(root, f), 'utf8')).forEach((line, i) => {
        for (const rule of typed(line)) found.push(`${f}:${i + 1} types ${rule}: ${line.trim()}`);
      });
    }
    expect(found).toEqual([]);
  });

  it('no string types one: each takes it as an argument', () => {
    const found: string[] = [];
    const catalogs: [string, Record<string, string>][] = [
      ['en', en],
      ['es', es as Record<string, string>],
    ];
    for (const [lang, cat] of catalogs) {
      for (const [key, text] of Object.entries(cat)) {
        if (key.startsWith('design.')) continue;
        for (const rule of typed(text)) found.push(`${lang} ${key} types ${rule}: ${text}`);
      }
    }
    expect(found).toEqual([]);
  });

  it('catches a typed one', () => {
    expect(typed('Held until your balance of $0.02 covers it')).toContain('a dollar amount');
    expect(typed('We email 287 people who agreed')).toContain('a count of people');
    expect(typed('Five rows have no email')).toContain('a count in words');
    expect(typed('It pauses above 5 in 100')).toContain('a count of a count');
    expect(typed('por encima de 1 de cada 1.000')).toContain('a count of a count');
    expect(typed('how many of 300 agreed')).toContain('a count who agreed');
    expect(typed('your welcome and trial flows wait')).toContain('a list of flows');
    expect(typed('We email {n} people who agreed, at most {amount}')).toEqual([]);
  });
});
