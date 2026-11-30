import { createContext } from 'react';

/**
 * How tall a phone thread's dock is (its composer, and what sits over it), told to the screen's
 * toasts so they rise above it and never hide Reply, Note or Send (INBOX-13). With no screen
 * listening, nobody hears.
 */
export const DockLift = createContext<(height: number) => void>(() => undefined);
