/**
 * Which workspace is open on this device (C-126), and the notice that a team he was on dropped off.
 * Kept per signed-in person, so someone else signing in on the same device never finds it. A phone
 * keeps it in the secure store, the web in the browser's own storage; where neither answers (a private
 * window), the choice lasts until the app closes and nothing breaks.
 */
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/** The workspace he opened: its id, and its name as he saw it, for the notice if it drops off. */
export interface Open {
  id: string;
  name: string;
}

const key = (userId: string, what: 'open' | 'dropped') => `reach.workspace.${what}.${userId}`;

/** Memory for a device that refuses to keep anything: the choice then lasts as long as the app does. */
const memory = new Map<string, string>();

async function read(name: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return window.localStorage.getItem(name);
    return (await import('expo-secure-store')).getItemAsync(name);
  } catch {
    return memory.get(name) ?? null;
  }
}

async function write(name: string, value: string | null): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (value === null) window.localStorage.removeItem(name);
      else window.localStorage.setItem(name, value);
      return;
    }
    const store = await import('expo-secure-store');
    if (value === null) await store.deleteItemAsync(name);
    else await store.setItemAsync(name, value);
  } catch {
    // The device refused to keep it: the memory holds it until the app closes.
    if (value === null) memory.delete(name);
    else memory.set(name, value);
  }
}

/** The workspace this person opened last on this device, if any. */
export async function readOpen(userId: string): Promise<Open | null> {
  try {
    const saved = JSON.parse((await read(key(userId, 'open'))) ?? 'null') as Partial<Open> | null;
    return saved && typeof saved.id === 'string' && typeof saved.name === 'string'
      ? { id: saved.id, name: saved.name }
      : null;
  } catch {
    return null;
  }
}

/** Remember the workspace he opened, or forget it (his own opens when nothing is remembered). */
export const writeOpen = (userId: string, open: Open | null): Promise<void> =>
  write(key(userId, 'open'), open ? JSON.stringify(open) : null);

const betaWhen = (account: string) => `reaches.once.beta.${account}`;
export const readBetaWhen = async (account: string) => (await read(betaWhen(account))) === 'joins';
export const writeBetaWhen = (account: string, joins: boolean) =>
  write(betaWhen(account), joins ? 'joins' : null);

/** The workspace's address step was skipped on this device and stays available on Home. */
const skippedDomain = (accountId: string) => `reach.workspace.domain-skipped.${accountId}`;
export const readDomainSkip = async (accountId: string): Promise<boolean> =>
  (await read(skippedDomain(accountId))) === 'yes';
export const writeDomainSkip = (accountId: string): Promise<void> =>
  write(skippedDomain(accountId), 'yes');

/* The notice: a team he was on is gone. It is said once, on Home, until he dismisses it. */
let dropped: string | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  for (const listener of listeners) listener();
};

/** His team dropped off: remember its name until he has seen the notice. */
export function markDropped(userId: string, name: string): void {
  dropped = name;
  void write(key(userId, 'dropped'), name);
  emit();
}

/** He saw it. */
export function dismissDropped(userId: string): void {
  dropped = null;
  void write(key(userId, 'dropped'), null);
  emit();
}

/** A notice the app closed on before he saw it comes back until he does. */
export async function loadDropped(userId: string): Promise<void> {
  const saved = await read(key(userId, 'dropped'));
  if (saved && dropped === null) {
    dropped = saved;
    emit();
  }
}

/** Signing out forgets what is on screen; what the device kept for the person stays theirs. */
export function resetDropped(): void {
  dropped = null;
  emit();
}

/** The name of the team that dropped off, while its notice is waiting; otherwise null. */
export function useDropped(): string | null {
  return useSyncExternalStore(watchDropped, droppedNow, droppedNow);
}

function watchDropped(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const droppedNow = (): string | null => dropped;
