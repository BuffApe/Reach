import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
} from 'react';

/** Counts the tasks open over the section: one more, or one fewer. */
const TaskContext = createContext<((change: 1 | -1) => void) | null>(null);

/**
 * A phone's tab bar, put away while a task covers the section (DESIGN.md, Navigation: no tab bar on
 * a task). Any screen drawn as a task says so with `useTaskCoversTabs`, whatever its route, so Add
 * money, an invite or bringing people in never keep the tabs under them.
 */
export function TaskTabs({ tabs, children }: { tabs: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(0);
  const change = useCallback((by: 1 | -1) => setOpen((n) => n + by), []);
  return (
    <>
      <TaskContext.Provider value={change}>{children}</TaskContext.Provider>
      {open > 0 ? null : tabs}
    </>
  );
}

/** While `on`, the tab bar steps away; it is back as soon as the task closes. Before paint, so it never flashes. */
export function useTaskCoversTabs(on: boolean) {
  const change = useContext(TaskContext);
  useLayoutEffect(() => {
    if (!on || !change) return;
    change(1);
    return () => change(-1);
  }, [on, change]);
}
