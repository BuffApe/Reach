import type { ImportField } from './vocabulary.ts';

/** A file read into its columns' names and its rows of cells. Spreadsheets are read as text (CSV or TSV). */
export interface SheetText {
  headers: string[];
  rows: string[][];
}

/** The delimiter a text uses, judged by its first line: a comma unless a semicolon or a tab is commoner. */
function delimiterOf(text: string): string {
  // What is in quotes is a cell's own words, not a delimiter.
  const first = (text.split(/\r?\n/, 1)[0] ?? '').replace(/"[^"]*"/g, '');
  const count = (mark: string) => first.split(mark).length - 1;
  const [best] = [',', ';', '\t'].sort((a, b) => count(b) - count(a));
  return best && count(best) > 0 ? best : ',';
}

/** Split delimited text into rows of cells: quotes may hold the delimiter, a line break and a doubled quote. */
export function cellsOf(text: string): string[][] {
  const body = text.replace(/^﻿/, '');
  const mark = delimiterOf(body);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < body.length; i += 1) {
    const char = body[i] as string;
    if (quoted) {
      if (char !== '"') cell += char;
      else if (body[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"' && cell === '') quoted = true;
    else if (char === mark) {
      row.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && body[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += char;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** A column named twice or not at all still has its own name, so she can tell them apart. */
function uniqueHeaders(raw: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return raw.map((header, i) => {
    const name = header.trim() || `Column ${i + 1}`;
    const times = (seen.get(name) ?? 0) + 1;
    seen.set(name, times);
    return times === 1 ? name : `${name} (${times})`;
  });
}

/** The columns' names and the rows under them, each row as wide as the header; a blank line is not a row. */
export function readSheet(text: string): SheetText {
  const [first, ...rest] = cellsOf(text);
  const headers = uniqueHeaders(first ?? []);
  const rows = rest
    .filter((row) => row.some((cell) => cell.trim() !== ''))
    .map((row) => headers.map((_, i) => (row[i] ?? '').trim()));
  return { headers, rows };
}

const BY_NAME: readonly [ImportField, RegExp][] = [
  ['email', /e-?mail/i],
  ['name', /name/i],
  ['phone', /phone|mobile|cell|tel\b/i],
  ['signedUp', /signed[ _-]?up|sign[ -]?up (date|on)/i],
  ['consent', /newsletter|subscri|consent|opt[ _-]?in|agree/i],
];

const LOOKS_LIKE_EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

/**
 * What each column probably is, from its name; when no name says "email", the column whose cells
 * mostly look like addresses. A field is guessed once, and what we cannot tell stays `none`.
 */
export function guessFields({ headers, rows }: SheetText): ImportField[] {
  const taken = new Set<ImportField>();
  const guess = headers.map((header): ImportField => {
    const found = BY_NAME.find(([field, pattern]) => !taken.has(field) && pattern.test(header));
    if (!found) return 'none';
    taken.add(found[0]);
    return found[0];
  });
  if (!taken.has('email')) {
    const at = headers.findIndex((_, i) => {
      const cells = rows.map((row) => row[i] ?? '').filter((cell) => cell !== '');
      return (
        guess[i] === 'none' &&
        cells.length > 0 &&
        cells.filter((cell) => LOOKS_LIKE_EMAIL.test(cell)).length * 2 > cells.length
      );
    });
    if (at >= 0) guess[at] = 'email';
  }
  return guess;
}
