import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { useT } from '@buffcore/i18n/react';
import { useAction } from '@buffcore/sdk/react';
import {
  dismissKindSuggestion,
  type getPerson,
  KINDS,
  type Kind,
  setKind,
} from 'contacts-extension/contract';
import { useState } from 'react';
import type { PersonViewProps } from './PersonView.tsx';

type Person = RouteOutput<typeof getPerson>['person'];

/** The last change a member made, so Undo can put back exactly what was there. */
interface Changed {
  id: string;
  was: Kind | null;
  now: Kind | null;
}

/**
 * What a person is, on their screen (C-115): the kind in one quiet line, every kind to pick, Reach's
 * suggestion waiting while they are New, and the change with its Undo. Only a member's own tap sets
 * a kind: the suggestion is taken or dismissed, never applied. Undo to New brings the suggestion
 * back, because the server keeps it until it is dismissed.
 */
export function usePersonKind(person: Person | undefined): Pick<
  PersonViewProps,
  'kind' | 'onKindPick' | 'onKind' | 'onKindDecline' | 'onKindUndo'
> & {
  /** The kind change failed (refused, or the network): the screen says so in a toast, and stays. */
  error: unknown;
  reset: () => void;
} {
  const t = useT();
  const { api } = useShell();
  const set = useAction(api, setKind);
  const dismiss = useAction(api, dismissKindSuggestion);
  const [picking, setPicking] = useState(false);
  const [last, setLast] = useState<Changed | null>(null);
  const word = (kind: Kind | null | undefined) => t(`app.kind.${kind ?? 'new'}`);
  const error = set.error ?? dismiss.error;
  const reset = () => {
    set.reset();
    dismiss.reset();
  };
  if (!person) return { error, reset };

  const change = (next: Kind | null, remember: boolean) => {
    if (set.isPending) return;
    if (remember) setLast({ id: person.id, was: person.kind, now: next });
    else setLast(null);
    setPicking(false);
    set.mutate({ params: { id: person.id }, body: { kind: next } });
  };
  const suggestion = person.suggestion;
  return {
    error,
    reset,
    kind: {
      id: person.kind ?? 'new',
      label: word(person.kind),
      options: KINDS.map((id) => ({ id, label: word(id) })),
      picking,
      suggestion: suggestion
        ? {
            id: person.id,
            kind: suggestion.kind,
            label: word(suggestion.kind),
            why: suggestion.why,
          }
        : undefined,
      changed: last?.id === person.id ? word(last.now) : undefined,
    },
    onKindPick: setPicking,
    onKind: (id) => {
      const next = KINDS.find((kind) => kind === id);
      if (next && next !== person.kind) change(next, true);
      else setPicking(false);
    },
    onKindDecline: () => {
      if (!dismiss.isPending) dismiss.mutate({ params: { id: person.id } });
    },
    onKindUndo: () => {
      if (last?.id === person.id) change(last.was, false);
    },
  };
}
