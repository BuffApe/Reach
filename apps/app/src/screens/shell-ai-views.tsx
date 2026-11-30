/** The AI's screens inside the app shell, as views a scene can name; pushed from More. */
import { AiDialView, type AiDialViewProps } from './AiDialView.tsx';
import { AiRecordView, type AiRecordViewProps } from './AiRecordView.tsx';
import { AppShell } from './AppShell.tsx';
import type { ShellProps } from './shell-views.tsx';

/** The AI's dial for each kind of mail (C-075). */
export function ShellAiDialView(p: AiDialViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <AiDialView {...p} />
    </AppShell>
  );
}

/** What the AI did (C-032). */
export function ShellAiRecordView(p: AiRecordViewProps & ShellProps) {
  return (
    <AppShell current="more" balance={p.balance} workspace={p.workspace} onSelect={p.onSelect}>
      <AiRecordView {...p} />
    </AppShell>
  );
}
