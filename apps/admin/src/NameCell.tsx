/**
 * A workspace as a list's first cell (CONSOLE-20): its name, then its owner by name under it in
 * muted words, as Workspaces' owner cell draws them, so staff see whom they'd talk to before a
 * refund or a pause opens.
 */
export function NameCell({ name, owner }: { name: string; owner: string }) {
  return (
    <span style={{ display: 'grid' }}>
      <span>{name}</span>
      <span style={{ color: 'var(--text-muted)', fontWeight: 'var(--weight-regular)' }}>
        {owner}
      </span>
    </span>
  );
}
