/**
 * The line a template sends on when it names none, as a plain function the server and the app share: the
 * first that reaches anyone (its domain is ready, Q7) and is nobody's own address (C-113), so a run her
 * product starts can send from it; else the first, as before. `channels` lists lines newest first, and the
 * newest may be a shared address that writes only to its owner until a domain is ready. No server, no I/O.
 */
export const defaultLine = <T extends { personal?: boolean; ready?: boolean }>(
  lines: readonly T[],
): T | undefined => lines.find((one) => one.ready === true && one.personal !== true) ?? lines[0];
